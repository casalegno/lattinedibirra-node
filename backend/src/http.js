const express = require('express');
const { rateLimit } = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const db = require('./db');
const { createUser, verify, publicFields, username } = require('./auth');

const app = express();
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) throw new Error('JWT_SECRET richiede almeno 32 caratteri');
app.disable('x-powered-by');
// Con un solo proxy davanti a Express, il limite di login usa l'IP inoltrato da Nginx Proxy Manager.
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));
// Il controllo di Docker verifica anche che PostgreSQL risponda.
app.get('/health', async (_, res) => {
  await db.$queryRaw`SELECT 1`;
  res.json({ ok: true });
});

const api = express.Router();
app.use('/api', api);
// Registriamo il login prima del controllo JWT per consentire il primo accesso.
const login = z.strictObject({ username, password: z.string().min(1).max(1024) });
api.post('/auth/login', rateLimit({ windowMs: 60000, limit: 10,
  message: { error: 'Troppi tentativi' } }), async (req, res) => {
  const input = login.parse(req.body);
  const user = await db.user.findUnique({ where: { username: input.username } });
  if (!user || !await verify(input.password, user.password_hash)) {
    return res.status(401).json({ error: 'Credenziali non valide' });
  }
  res.json({ token: jwt.sign({ id: user.id }, secret, { expiresIn: '8h' }) });
});

// Tutte le rotte API successive richiedono un token valido.
api.use(async (req, res, next) => {
  const token = req.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  let payload;
  try {
    payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ error: 'Token mancante o scaduto' });
  }
  // Rileggiamo il profilo a ogni richiesta per applicare subito eventuali cambi di ruolo.
  req.user = await db.user.findUnique({ where: { id: payload.id }, select: publicFields });
  if (!req.user) return res.sendStatus(401);
  next();
});
api.get('/auth/me', (req, res) => res.json(req.user));

// Gli ID PostgreSQL sono interi a 32 bit. I parametri URL arrivano come stringhe.
const id = z.int().positive().max(2147483647);
const param = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(id);
const nome = z.string().trim().min(1).max(250);
const note = z.string().trim().max(10000).nullish();
const decimal = z.number().nonnegative().multipleOf(0.01);
// Ogni risorsa definisce i filtri ammessi, i dati da restituire e le regole di scrittura.
const resources = {
  beers: {
    model: db.beer, owner: 'created_by',
    include: { birrificio: true, location: true, stile: true },
    filters: { birrificio_id: param, location_id: param, stile_id: param, codice: nome, created_by: param },
    schema: z.strictObject({
      nome, birrificio_id: id.nullish(), stile_id: id.nullish(), location_id: id.nullish(),
      codice: nome.nullish(), abv: decimal.max(100).nullish(), colore: note,
      formato: note, descrizione: note, prezzo_acquisto: decimal.max(99999999.99).nullish(),
      data_acquisto: z.iso.date().transform(value => new Date(value)).nullish(),
      foto_path: z.string().regex(/^\/foto\/[\w-]+\.(webp|png|jpe?g)$/i).nullish()
    })
  },
  breweries: { model: db.brewery, schema: z.strictObject({ nome, citta: note, nazione: note }) },
  locations: { model: db.location, schema: z.strictObject({ nome }) },
  styles: { model: db.style },
  reviews: {
    model: db.review, owner: 'user_id', search: 'commento',
    filters: { beer_id: param, user_id: param },
    schema: z.strictObject({ beer_id: id, voto: z.int().min(1).max(5), commento: note })
  },
  users: { model: db.user, select: publicFields, search: 'username' }
};

function admin(req, res, next) {
  if (req.user.ruolo === 'admin') return next();
  res.status(403).json({ error: 'Accesso riservato agli amministratori' });
}
// Il controllo copre sia la creazione degli utenti sia le letture registrate nel ciclo.
api.use('/users', admin);
api.post('/users', async (req, res) => res.status(201).json(await createUser(db, req.body)));

// Generiamo le rotte comuni usando la configurazione della singola risorsa.
for (const [name, resource] of Object.entries(resources)) {
  const { model, schema, filters, owner, search = 'nome', select, include } = resource;
  const path = '/' + name;
  const query = z.strictObject({
    ...filters, q: nome.optional(), limit: param.pipe(z.number().max(100)).optional(),
    offset: z.string().regex(/^\d+$/).transform(Number).pipe(z.int().max(2147483647)).optional()
  }).partial();
  api.get(path, async (req, res) => {
    // Separiamo paginazione e ricerca dai filtri di uguaglianza passati a Prisma.
    const { q, limit = 25, offset = 0, ...where } = query.parse(req.query);
    if (q) where[search] = { contains: q, mode: 'insensitive' };
    res.json(await model.findMany({ where, select, include, take: limit, skip: offset, orderBy: { id: 'desc' } }));
  });
  api.get(path + '/:id', async (req, res) => {
    res.json(await model.findUniqueOrThrow({ where: { id: param.parse(req.params.id) }, select, include }));
  });
  // Gli stili sono in sola lettura e la creazione degli utenti richiede la gestione della password.
  if (!schema) continue;
  api.post(path, async (req, res) => {
    const data = schema.parse(req.body);
    // L'autore proviene dalla sessione autenticata e non può essere scelto nel corpo della richiesta.
    if (owner) data[owner] = req.user.id;
    res.status(201).json(await model.create({ data, include }));
  });
  // Una modifica deve includere almeno un campo e preservare la birra associata alla recensione.
  const patch = (name === 'reviews' ? schema.omit({ beer_id: true }) : schema)
    .partial().refine(data => Object.keys(data).length > 0);
  api.patch(path + '/:id', owner ? (req, res, next) => next() : admin, async (req, res) => {
    const where = { id: param.parse(req.params.id) };
    // Per gli utenti ordinari verifichiamo la proprietà nella stessa query che aggiorna il record.
    if (owner && req.user.ruolo !== 'admin') where[owner] = req.user.id;
    res.json(await model.update({ where, data: patch.parse(req.body), include }));
  });
}

app.use((req, res) => res.status(404).json({ error: 'Percorso inesistente' }));
// Traduciamo gli errori in risposte HTTP senza esporre al client i dettagli interni del database.
app.use((err, req, res, next) => {
  if (err instanceof z.ZodError) return res.status(400).json({
    error: 'Dati non validi', campi: err.issues.map(issue => issue.path.join('.'))
  });
  const status = { P2002: 409, P2003: 422, P2025: 404, P1001: 503 }[err.code]
    || (err.status >= 400 && err.status < 500 ? err.status : 500);
  if (status >= 500) console.error(err.name, err.code);
  res.status(status).json({ error: require('node:http').STATUS_CODES[status] });
});
module.exports = app;
