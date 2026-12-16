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
