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
    const data = response.status === 204 ? null : await response.json();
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
  // Simuliamo il login della webapp dietro un proxy HTTPS e leggiamo Set-Cookie.
  const base = 'http://127.0.0.1:' + server.address().port + '/api/';
  const headers = { 'X-Session': 'cookie', 'X-Forwarded-Proto': 'https', 'Content-Type': 'application/json' };
  const login = await fetch(base + 'auth/login', { method: 'POST', headers, body: JSON.stringify(credentials) });
  // Il frontend non deve ricevere una seconda copia leggibile del JWT.
  assert.deepEqual(await login.json(), { ok: true });
  const cookie = login.headers.get('set-cookie');
  // Cookie e firma devono scadere dopo lo stesso numero di secondi.
  const seconds = Number(process.env.SESSION_DAYS || 10) * 86400;
  assert.ok(cookie.includes('Max-Age=' + seconds + ';'));
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/api']) assert.ok(cookie.includes(flag));
  const pair = cookie.split(';')[0];
  const jwt = require('jsonwebtoken');
  const claims = jwt.verify(pair.split('=')[1], process.env.JWT_SECRET);
  assert.equal(claims.exp - claims.iat, seconds);
  // Solo la coppia nome=valore torna nella richiesta HTTP successiva.
  headers.Cookie = 'other=abc; ' + pair;
  const profile = await fetch(base + 'auth/me', { headers });
  assert.equal((await profile.json()).username, nome);
  // Le scritture prive dell'intestazione della webapp devono essere respinte.
  const blocked = await fetch(base + 'locations', { method: 'POST', headers: { Cookie: pair } });
  assert.equal(blocked.status, 403);
  // Un token già scaduto non autorizza il profilo.
  const expired = jwt.sign({ id: claims.id }, process.env.JWT_SECRET, { expiresIn: -1 });
  assert.equal((await fetch(base + 'auth/me', { headers: { Cookie: 'birre_session=' + expired } })).status, 401);
  // Il logout ordina al browser di eliminare il cookie dallo stesso percorso.
  const logout = await fetch(base + 'auth/logout', { method: 'POST', headers });
  assert.equal(logout.status, 204);
  assert.match(logout.headers.get('set-cookie'), /^birre_session=; Path=\/api; Expires=Thu, 01 Jan 1970/);
  // Un amministratore non può togliersi da solo l'accesso al pannello.
  await call('users/' + claims.id, { ruolo: 'utente' }, 403, 'PATCH');
  const adminToken = token;
  token = null;
  // La richiesta è pubblica, ma non permette di assegnarsi un ruolo né di leggere i contatti.
  const request = { nome, numero: '+39 333 000 1111' };
  await call('access-requests', undefined, 401);
  await call('access-requests', { ...request, numero: 'abc' }, 400);
  await call('access-requests', { ...request, ruolo: 'admin' }, 400);
  assert.deepEqual(await call('access-requests', request), { ok: true });
  token = adminToken;
  // La ricerca individua la richiesta appena creata anche su un DB di test non vuoto.
  const [pending] = await call('access-requests?q=' + nome);
  assert.equal(pending.numero, '+393330001111');
  const path = 'access-requests/' + pending.id;
  const approve = path + '/approve';
  // Il conflitto con il nome dell'admin deve annullare anche la cancellazione.
  await call(approve, { ...credentials, numero: pending.numero }, 409);
  assert.equal((await call(path)).id, pending.id);
  const approved = { ...credentials, username: nome + 'test', numero: pending.numero };
  const profileRow = await call(approve, approved);
  assert.equal(profileRow.numero, pending.numero);
  assert.equal(profileRow.password_hash, undefined);
  await call(path, undefined, 404);
  await call(approve, approved, 404);
  // Cambiare il recapito senza inviare password conserva le credenziali.
  const userPath = 'users/' + profileRow.id;
  const updated = await call(userPath, { numero: '0123456789' }, 200, 'PATCH');
  assert.equal(updated.numero, '0123456789');
  assert.equal(updated.password_hash, undefined);
  await call('auth/login', { username: approved.username, password: approved.password }, 200);
  // Anche il rifiuto rimuove solo la richiesta.
  await call('access-requests', request);
  const [rejected] = await call('access-requests?q=' + nome);
  await call('access-requests/' + rejected.id, undefined, 204, 'DELETE');
  await call(userPath);
  const other = { ...credentials, username: nome + 'b' };
  assert.equal((await call('users', other)).password_hash, undefined);
  const birrificio_id = (await call('breweries', { nome })).id;
  const location_id = (await call('locations', { nome })).id;
  const stile_id = (await call('styles'))[0].id;
  const beer = { nome, birrificio_id, location_id, stile_id, codice: nome, abv: 5.2, data_acquisto: '2026-01-02' };
  const { id } = await call('beers', beer);
  await call('beers', beer, 409);
  // L'admin modifica le anagrafiche mantenendo i collegamenti alla birra.
  const breweryPath = 'breweries/' + birrificio_id;
  const locationPath = 'locations/' + location_id;
  await call(breweryPath, { nome: nome + ' A', citta: 'Torino', nazione: 'Italia' }, 200, 'PATCH');
  await call(locationPath, { nome: nome + ' B' }, 200, 'PATCH');
  const linked = await call('beers/' + id);
  assert.equal(linked.birrificio.nome, nome + ' A');
  assert.equal(linked.birrificio.citta, 'Torino');
  assert.equal(linked.location.nome, nome + ' B');
  // Azzerare la città non cancella la nazione.
  const changed = await call(breweryPath, { citta: null }, 200, 'PATCH');
  assert.equal(changed.citta, null);
  assert.equal(changed.nazione, 'Italia');
  assert.equal((await call('beers?codice=' + nome))[0].id, id);
  token = (await call('auth/login', other, 200)).token;
  await call('users', undefined, 403);
  // Il server rifiuta entrambe le modifiche anche aggirando il menu amministrativo.
  await call(breweryPath, { nome }, 403, 'PATCH');
  await call(locationPath, { nome }, 403, 'PATCH');
  // Un account ordinario non può gestire utenti né leggere o decidere richieste.
  await call(userPath, { ruolo: 'admin' }, 403, 'PATCH');
  await call('access-requests', undefined, 403);
  await call(approve, approved, 403);
  await call(path, undefined, 403, 'DELETE');
  // Un campo consentito resta protetto dal controllo sull'autore.
  await call('beers/' + id, { prezzo_acquisto: 3 }, 404, 'PATCH');
  // Creiamo una seconda birra senza voti per verificare anche la separazione delle medie.
  const own = await call('beers', { nome: other.username });
  assert.equal(own.voto_medio, null);
  // Una richiesta mista non deve modificare neppure i campi consentiti.
  await call('beers/' + own.id, { nome, prezzo_acquisto: 1 }, 403, 'PATCH');
  assert.equal((await call('beers/' + own.id)).prezzo_acquisto, null);
  // L'autore può aggiornare i tre dati di acquisto.
  await call('beers/' + own.id, { prezzo_acquisto: 2, data_acquisto: '2026-01-03', foto_path: '/foto/test.webp' }, 200, 'PATCH');
  await call('reviews', { beer_id: id, voto: 6 }, 400);
  const review = await call('reviews', { beer_id: id, voto: 4 });
  await call('reviews/' + review.id, { voto: 5 }, 200, 'PATCH');
  assert.equal((await call('reviews?beer_id=' + id))[0].voto, 5);
  // Il secondo utente vota e può modificare anche una birra altrui come admin.
  token = (await call('auth/login', credentials, 200)).token;
  await call('beers/' + own.id, { abv: 6 }, 200, 'PATCH');
  await call('reviews', { beer_id: id, voto: 2 });
  assert.equal((await call('beers/' + id)).voto_medio, 3.5);
  // Anche un visitatore vede la media dei due voti senza scaricare le recensioni.
  token = null;
  const [rated] = await call('beers?codice=' + nome);
  assert.equal(rated.numero_voti, 2);
  assert.equal(rated.voto_medio, 3.5);
  assert.equal(rated.reviews, undefined);
});
