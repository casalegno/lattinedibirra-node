const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const { unlink } = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const jwt = require('jsonwebtoken');

test('upload protetto e lettura pubblica del WebP senza database reale', async t => {
  const secret = randomUUID();
  Object.assign(process.env, {
    JWT_SECRET: secret, DATABASE_URL: 'postgresql://localhost/test',
    WIDTH: '120', HEIGHT: '90', QUALITY: '75', MAX_UPLOAD_MB: '1'
  });
  const db = require('../src/db');
  db.user.findUnique = async () => ({ id: 1, ruolo: 'utente' });
  const server = require('../src/http').listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const authorization = 'Bearer ' + jwt.sign({ id: 1 }, secret);
  function upload(bytes, field = 'foto', headers = { authorization }) {
    const body = new FormData();
    body.append(field, new Blob([bytes], { type: 'image/png' }), 'foto.png');
    return fetch(base + '/api/photos', { method: 'POST', headers, body });
  }
  const image = await sharp({ create: { width: 400, height: 200, channels: 3, background: 'red' } }).png().toBuffer();
  assert.equal((await upload(image, 'foto', {})).status, 401);
  assert.equal((await upload(image, 'altro')).status, 400);
  assert.equal((await upload('testo')).status, 415);
  assert.equal((await upload(Buffer.alloc(1024 ** 2 + 1))).status, 413);
  assert.equal((await upload(image.subarray(0, 12))).status, 422);
  const response = await upload(image);
  assert.equal(response.status, 201);
  const { foto_path, width, height, size } = await response.json();
  assert.match(foto_path, /^\/foto\/[a-f0-9-]{36}\.webp$/);
  t.after(() => unlink(path.join(__dirname, '../data', foto_path)));
  assert.deepEqual([width, height], [120, 60]);
  const photo = await fetch(base + foto_path);
  assert.equal(photo.status, 200);
  const bytes = Buffer.from(await photo.arrayBuffer());
  assert.equal(bytes.length, size);
  const meta = await sharp(bytes).metadata();
  assert.deepEqual([meta.format, meta.width, meta.height], ['webp', 120, 60]);
});

test('scansione autenticata di QR e codici a barre in memoria', async t => {
  const { readFileSync } = require('node:fs');
  const writer = require('zxing-wasm/writer');
  writer.prepareZXingModule({ overrides: {
    wasmBinary: readFileSync(require.resolve('zxing-wasm/writer/zxing_writer.wasm'))
  } });
  // Simuliamo il profilo senza collegarci al database.
  process.env.JWT_SECRET ||= randomUUID();
  process.env.DATABASE_URL ||= 'postgresql://localhost/test';
  require('../src/db').user.findUnique = async () => ({ id: 1, ruolo: 'utente' });
  const server = require('../src/http').listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/api/photos/scan';
  const authorization = 'Bearer ' + jwt.sign({ id: 1 }, process.env.JWT_SECRET);
  function scan(blob, headers = { authorization }) {
    const body = new FormData();
    body.append('foto', blob, 'foto.png');
    return fetch(url, { method: 'POST', headers, body });
  }
  const blank = await sharp({ create: { width: 100, height: 100, channels: 3, background: 'white' } }).png().toBuffer();
  assert.equal((await scan(new Blob([blank]), {})).status, 401);
  assert.equal((await scan(new Blob([blank]))).status, 422);
  assert.equal((await scan(new Blob(['testo']))).status, 415);
  for (const [formato, codice, tipo] of [
    ['QRCode', 'https://example.org/birra?id=001&lang=it', 'qrcode'],
    ['EAN-13', '4006381333931', 'barcode'],
    ['Code128', '0001234', 'barcode']
  ]) {
    const { image } = await writer.writeBarcode(codice, { format: formato, scale: 5 });
    const rotated = await sharp(Buffer.from(await image.arrayBuffer())).rotate(90).jpeg().toBuffer();
    const response = await scan(new Blob([rotated], { type: 'image/jpeg' }));
    assert.deepEqual(await response.json(), { tipo, formato, codice });
    assert.equal(response.status, 200);
  }
});
