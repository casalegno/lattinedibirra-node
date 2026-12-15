const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

test('catalogo su PostgreSQL di prova', { skip: !process.env.TEST_DATABASE_URL }, async t => {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  process.env.JWT_SECRET = randomUUID();
  const app = require('../src/http');
  const db = require('../src/db');
  const server = app.listen(0, '127.0.0.1');
  t.after(async () => { server.close(); await db.$disconnect(); });
  await require('node:events').once(server, 'listening');
  let token;
  async function call(path, body, status = body ? 201 : 200, method = body ? 'POST' : 'GET') {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method, headers: { ...(token && { authorization: 'Bearer ' + token }), 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await response.json();
    assert.equal(response.status, status, path + ' ' + JSON.stringify(data));
    return data;
  }
  const nome = randomUUID();
  const credentials = { username: nome, password: randomUUID() };
  await require('../src/auth').createUser(db, { ...credentials, ruolo: 'admin' });
  assert.ok(Array.isArray(await call('beers?limit=1')));
  await call('beers/1', undefined, 401);
  await call('beers', { nome }, 401);
  await call('beers/1', { nome }, 401, 'PATCH');
  await call('breweries', undefined, 401);
  token = (await call('auth/login', credentials, 200)).token;
  const other = { ...credentials, username: nome + 'b' };
  assert.equal((await call('users', other)).password_hash, undefined);
  const birrificio_id = (await call('breweries', { nome })).id;
  const location_id = (await call('locations', { nome })).id;
  const stile_id = (await call('styles'))[0].id;
  const beer = { nome, birrificio_id, location_id, stile_id, codice: nome, abv: 5.2, data_acquisto: '2026-01-02' };
  const { id } = await call('beers', beer);
  await call('beers', beer, 409);
  assert.equal((await call('beers?codice=' + nome))[0].id, id);
  token = (await call('auth/login', other, 200)).token;
  await call('users', undefined, 403);
  await call('beers/' + id, { nome }, 404, 'PATCH');
  await call('reviews', { beer_id: id, voto: 6 }, 400);
  const review = await call('reviews', { beer_id: id, voto: 4 });
  await call('reviews/' + review.id, { voto: 5 }, 200, 'PATCH');
  assert.equal((await call('reviews?beer_id=' + id))[0].voto, 5);
});
