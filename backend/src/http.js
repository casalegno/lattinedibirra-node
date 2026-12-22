/**
 * 1. Moduli e avvio. Quando index.js importa questo file, Node esegue le istruzioni dall'alto
 * verso il basso. Express registra le funzioni delle rotte e le esegue solo quando arriva una
 * richiesta compatibile.
 *
 * const crea un riferimento che non possiamo riassegnare. require carica il modulo Express.
 */
const express = require('express');
// Le parentesi graffe estraggono la funzione rateLimit dal modulo. Questa sintassi si chiama
// destrutturazione.
const { rateLimit } = require('express-rate-limit');
// jwt permette di firmare i token al login e verificarli nelle richieste successive.
const jwt = require('jsonwebtoken');
// Con z costruiamo gli schemi Zod, cioè le regole che i dati in ingresso devono rispettare.
const { z } = require('zod');
// Il prefisso ./ indica un modulo locale. db è il client Prisma condiviso che interroga
// PostgreSQL.
const db = require('./db');
// Importiamo la gestione delle immagini dopo aver caricato la configurazione.
const photos = require('./photos');
// Il lettore interpreta i pixel dopo i controlli comuni alle due rotte.
const { scanPhoto } = require('./scan');
// Da auth.js importiamo due funzioni, la selezione dei campi pubblici e la regola per lo
// username.
const { adminFields, changes, userData, accessRequest, createUser, verify, publicFields, username } = require('./auth');

// express() crea l'applicazione. Sarà index.js a metterla in ascolto sulla porta 3000.
const app = express();
// process.env contiene le variabili d'ambiente. Il modulo db ha già caricato la configurazione.
const secret = process.env.JWT_SECRET;
// Una variabile vuota o assente usa dieci giorni. Rifiutiamo durate non valide all'avvio.
const days = z.coerce.number().int().positive().max(400).parse(process.env.SESSION_DAYS || 10);
// jsonwebtoken misura la durata in secondi. Express vuole millisecondi per maxAge.
const lifetime = days * 24 * 60 * 60;
// Usiamo lo stesso nome in fase di creazione, lettura e cancellazione.
const cookieName = 'birre_session';

// Il proxy inoltra il protocollo originale. In locale possiamo usare HTTP con Vite.
function cookieOptions(req) {
  // HttpOnly impedisce la lettura da JavaScript. Il browser invia il cookie solo alle API.
  return { httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/api' };
}

// Estraiamo il valore del nostro JWT tra le coppie nome=valore inviate dal browser.
function readCookie(req) {
  // Il segno di uguale evita di confondere cookie con nomi simili.
  const prefix = cookieName + '=';
  // In assenza dell'intestazione Cookie la ricerca restituisce undefined.
  const pair = req.get('cookie')?.split(/;\s*/).find(item => item.startsWith(prefix));
  // Il JWT contiene solo caratteri sicuri per un cookie e non richiede decodifica.
  return pair?.slice(prefix.length);
}
// Se la chiave manca o è troppo corta, throw interrompe l'avvio. Il controllo della lunghezza da
// solo non garantisce una chiave casuale.
if (!secret || secret.length < 32) throw new Error('JWT_SECRET richiede almeno 32 caratteri');
// Disattiviamo l'intestazione HTTP che comunicherebbe al client l'uso di Express.
app.disable('x-powered-by');
// Tra il client e il server prevediamo un solo proxy, Nginx Proxy Manager. Express ne tiene
// conto per determinare l'IP usato dal limite di login.
app.set('trust proxy', 1);
// use registra un middleware, una funzione attraversata dalle richieste. Questo legge il JSON in
// req.body e rifiuta corpi oltre 64 KiB.
app.use(express.json({ limit: '64kb' }));
/**
 * GET /health · Pubblica. Docker controlla che il server riesca a interrogare PostgreSQL. SELECT
 * 1 restituisce una costante senza leggere il catalogo. In caso di successo rispondiamo con 200
 * e {"ok":true}.
 *
 * Il primo argomento è la richiesta, chiamata _ perché qui è inutilizzata. res rappresenta la
 * risposta. async permette di usare await per attendere il database. Express 5 inoltra gli
 * errori della funzione asincrona al gestore in fondo al file.
 */
app.get('/health', async (_, res) => {
  await db.$queryRaw`SELECT 1`;
  res.json({ ok: true });
});

/**
 * GET /foto/:filename · Pubblica. Espone solo i file immagine della cartella foto.
 * La regex accetta anche i nomi già presenti nel catalogo e impedisce percorsi annidati.
 */
app.get(/^\/foto\/([\w-]+\.(?:webp|png|jpe?g))$/i, (req, res) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.sendFile(req.params[0], { root: photos.directory });
});

/**
 * 2. Accesso alle API. Express esamina i middleware nell'ordine in cui sono registrati. Una
 * funzione può rispondere, passare il controllo con next() o segnalare un errore.
 *
 * Router raggruppa rotte e middleware che condividono parte del percorso.
 */
const api = express.Router();
// Il prefisso si somma ai percorsi del router. Per esempio /auth/login diventa /api/auth/login.
app.use('/api', api);
// strictObject rifiuta campi extra. username riusa la regola importata e la password deve
// contenere da 1 a 1024 caratteri.
const login = z.strictObject({ username, password: z.string().min(1).max(1024) });

/**
 * POST /api/auth/login · Pubblica. Accetta username e password nel corpo JSON. Per ogni IP
 * consente 10 richieste in 60 secondi, comprese quelle riuscite. Oltre il limite restituisce
 * 429.
 *
 * Se i dati sono validi, cerca l'utente e verifica la password. Credenziali errate producono
 * 401. Con X-Session: cookie il browser riceve il JWT solo nel cookie HttpOnly.
 * Gli altri client ricevono il token nel JSON per continuare a usare Bearer.
 */
api.post('/auth/login', rateLimit({ windowMs: 60000, limit: 10,
  message: { error: 'Troppi tentativi' } }), async (req, res) => {
  const input = login.parse(req.body);
  const user = await db.user.findUnique({ where: { username: input.username } });
  if (!user || !await verify(input.password, user.password_hash)) {
    return res.status(401).json({ error: 'Credenziali non valide' });
  }
  const token = jwt.sign({ id: user.id }, secret, { expiresIn: lifetime });
  res.set('Cache-Control', 'no-store');
  if (req.get('X-Session') === 'cookie') {
    res.cookie(cookieName, token, { ...cookieOptions(req), maxAge: lifetime * 1000 });
    return res.json({ ok: true });
  }
  res.json({ token });
});

/**
 * POST /api/auth/logout · Cancella il cookie anche se il JWT è scaduto.
 * Non richiede dati. Risponde 204 o 403 se manca l'intestazione della webapp.
 */
api.post('/auth/logout', (req, res) => {
  if (req.get('X-Session') !== 'cookie') return res.sendStatus(403);
  res.clearCookie(cookieName, cookieOptions(req)).sendStatus(204);
});

/**
 * POST /api/access-requests · Pubblica. Accetta solo nome e numero, senza creare un account.
 * Conferma con 201 senza mostrare dati personali. Input errato 400, oltre cinque invii
 * in un minuto dallo stesso IP 429.
 */
api.post('/access-requests', rateLimit({ windowMs: 60000, limit: 5,
  message: { error: 'Troppi tentativi' } }), async (req, res) => {
  await db.accessRequest.create({ data: accessRequest.parse(req.body) });
  res.status(201).json({ ok: true });
});

// Creiamo un router dedicato all'elenco pubblico. In questo punto è ancora vuoto.
const publicCatalog = express.Router();
// Lo montiamo prima del controllo JWT. Il ciclo più sotto vi aggiungerà GET /beers. Se nessuna
// rotta corrisponde, Express prosegue verso il controllo del token.
api.use(publicCatalog);

/**
 * Autenticazione delle richieste che raggiungono questo punto. Il middleware prepara req.user
 * per tutte le rotte protette.
 *
 * req contiene i dati ricevuti, res serve per rispondere e next passa il controllo al middleware
 * successivo.
 */
api.use(async (req, res, next) => {
  // Un header esplicito ha precedenza sul cookie, anche se il Bearer è malformato.
  const authorization = req.get('authorization');
  const token = authorization === undefined ? readCookie(req) : authorization.match(/^Bearer (\S+)$/i)?.[1];
  // Un modulo HTML esterno non può aggiungere questa intestazione alle scritture con cookie.
  if (!authorization && token && !['GET', 'HEAD'].includes(req.method) && req.get('X-Session') !== 'cookie') {
    return res.status(403).json({ error: 'Intestazione X-Session mancante' });
  }
  // Il profilo e i dati riservati vanno letti dalla sessione corrente, senza cache.
  res.set('Cache-Control', 'no-store');
  // Usiamo let perché assegneremo il contenuto verificato del token dentro try e lo leggeremo
  // dopo.
  let payload;
  // try delimita l'operazione che potrebbe fallire per un token assente, alterato o scaduto.
  try {
    // verify controlla la firma con la chiave del server e la scadenza, accettando solo HS256.
    payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
  // Se verify genera un'eccezione, l'esecuzione passa qui.
  } catch {
    // return interrompe il middleware dopo la risposta 401, evitando di proseguire con un'identità
    // non verificata.
    return res.status(401).json({ error: 'Token mancante o scaduto' });
  }
  // Dal token prendiamo l'ID. Rileggere il profilo applica subito i cambi di ruolo. select esclude
  // l'hash della password.
  req.user = await db.user.findUnique({ where: { id: payload.id }, select: publicFields });
  // Un account eliminato può avere ancora un token valido. In questo caso neghiamo l'accesso.
  if (!req.user) return res.sendStatus(401);
  // Da qui in avanti le funzioni possono usare req.user per conoscere l'utente autenticato.
  next();
});

/**
 * GET /api/auth/me · Restituisce con 200 il profilo già caricato dal middleware, senza una
 * seconda query. Il client può usarlo per mostrare il nome e il ruolo dell'utente connesso.
 */
api.get('/auth/me', (req, res) => res.json(req.user));

// Express esegue in ordine i middleware dell'array prima della funzione finale.
const photoInput = [photos.parsePhoto, photos.validatePhoto];

/**
 * POST /api/photos · Richiede il token. Salva il file foto come WebP e restituisce
 * 201 con foto_path e dimensioni. Il modulo photos gestisce gli errori di caricamento.
 */
api.post('/photos', photoInput, photos.savePhoto);

/**
 * POST /api/photos/scan · Richiede il token e un file foto multipart. Restituisce
 * 200 con il primo codice letto o 422 se la foto non contiene un codice leggibile.
 * Usa i pixel originali senza salvare il WebP né modificare il catalogo.
 */
api.post('/photos/scan', photoInput, scanPhoto);

/**
 * 3. Regole riutilizzabili. Definire uno schema Zod prepara i controlli. La validazione avviene
 * quando una rotta chiama parse().
 *
 * Gli ID numerici nel JSON devono essere interi positivi entro il massimo di un INTEGER
 * PostgreSQL.
 */
const id = z.int().positive().max(2147483647);
// Nell'URL anche 12 arriva come stringa. La regex ammette cifre senza zero iniziale, transform
// converte in numero e pipe applica i controlli di id.
const param = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(id);
// trim elimina gli spazi esterni prima del controllo di lunghezza. Un nome di soli spazi viene
// rifiutato.
const nome = z.string().trim().min(1).max(250);
// nullish consente sia un campo assente sia null. In PATCH omettere il campo conserva il valore,
// inviare null lo cancella.
const note = z.string().trim().max(10000).nullish();
// Per prezzo e gradazione ammettiamo numeri non negativi in multipli di un centesimo.
const decimal = z.number().nonnegative().multipleOf(0.01);
/**
 * 4. Configurazione delle risorse. Ogni chiave diventerà parte di un URL. Il ciclo successivo
 * usa questi oggetti per costruire le rotte evitando di duplicare le funzioni.
 *
 * resources è un oggetto JavaScript che associa ciascun nome alle sue regole.
 */
const resources = {
  // La chiave beers produce il percorso /api/beers.
  beers: {
    // model indica quale oggetto Prisma interrogare. owner contiene il nome della colonna che
    // identifica l'autore.
    model: db.beer, owner: 'created_by',
    // include aggiunge gli oggetti collegati ai campi della birra. Anche l'elenco pubblico comprende
    // queste relazioni e i dati di acquisto.
    include: { birrificio: true, location: true, stile: true },
    // Le chiavi sono filtri esatti ammessi nell'URL. codice resta testuale per conservare eventuali
    // zeri iniziali.
    filters: { birrificio_id: param, location_id: param, stile_id: param, codice: nome, created_by: param },
    // Lo schema del corpo esclude campi gestiti dal server come id, created_by e timestamp.
    schema: z.strictObject({
      // nome è la forma breve di nome: nome. I tre riferimenti sono facoltativi e possono essere null.
      nome, birrificio_id: id.nullish(), stile_id: id.nullish(), location_id: id.nullish(),
      // Il codice segue le regole del nome. La gradazione arriva al massimo a 100. Il colore è testo
      // facoltativo.
      codice: nome.nullish(), abv: decimal.max(100).nullish(), colore: note,
      // Formato e descrizione sono testi. Il limite del prezzo rispetta le otto cifre intere di
      // NUMERIC(10,2).
      formato: note, descrizione: note, prezzo_acquisto: decimal.max(99999999.99).nullish(),
      // Prima controlliamo la data nel formato YYYY-MM-DD, poi la convertiamo in un oggetto Date per
      // Prisma.
      data_acquisto: z.iso.date().transform(value => new Date(value)).nullish(),
      // La regex ammette percorsi come /foto/rossa-1.webp con estensioni specifiche. Qui validiamo
      // solo il percorso, senza caricare file.
      foto_path: z.string().regex(/^\/foto\/[\w-]+\.(webp|png|jpe?g)$/i).nullish()
    })
  },
  // Per creare un birrificio basta il nome. Città e nazione possono essere omesse.
  breweries: { model: db.brewery, schema: z.strictObject({ nome, citta: note, nazione: note }) },
  // Per una location il solo campo accettato in scrittura è nome.
  locations: { model: db.location, schema: z.strictObject({ nome }) },
  // Senza schema di scrittura il ciclo genera solo le due letture degli stili.
  styles: { model: db.style },
  // Le recensioni collegano una birra al giudizio di un utente.
  reviews: {
    // L'autore è user_id. Il parametro q cerca nel commento perché le recensioni non hanno un campo
    // nome.
    model: db.review, owner: 'user_id', search: 'commento',
    // Possiamo restringere l'elenco per birra, autore o entrambi.
    filters: { beer_id: param, user_id: param },
    // La creazione richiede la birra e un voto intero da 1 a 5. Il commento è facoltativo.
    schema: z.strictObject({ beer_id: id, voto: z.int().min(1).max(5), commento: note })
  },
  // select include il telefono solo per gli amministratori. La creazione ha una rotta
  // dedicata.
  users: { model: db.user, select: adminFields, search: 'username' },
  // Le letture delle richieste ereditano paginazione e ricerca per nome.
  'access-requests': { model: db.accessRequest }
};

/**
 * 5. Autorizzazione. Una volta identificato l'utente, controlliamo quali operazioni può
 * eseguire.
 *
 * Definiamo un middleware riutilizzabile per le operazioni riservate agli amministratori.
 */
function admin(req, res, next) {
  // Se il ruolo coincide, next() prosegue e return evita di eseguire anche la risposta di rifiuto.
  if (req.user.ruolo === 'admin') return next();
  // Il codice 403 indica che conosciamo l'identità dell'utente ma il suo ruolo non consente
  // l'operazione.
  res.status(403).json({ error: 'Accesso riservato agli amministratori' });
}
// Il controllo si applica a /users e ai suoi sottopercorsi, compreso /users/:id registrato nel
// ciclo.
api.use('/users', admin);
// La POST pubblica è già stata gestita prima del controllo JWT. Da qui serve il ruolo admin.
api.use('/access-requests', admin);

/**
 * POST /api/access-requests/:id/approve · Solo admin. Riceve i dati dell'account confermati
 * dal modulo. La transazione rimuove la richiesta e crea l'utente insieme. Restituisce 201,
 * 400 per dati errati, 404 per una richiesta già gestita o 409 per username occupato.
 */
api.post('/access-requests/:id/approve', async (req, res) => {
  const id = param.parse(req.params.id);
  const data = await userData(req.body);
  if (!data.numero) return res.status(400).json({ error: 'Il numero di cellulare è obbligatorio.' });
  const [, user] = await db.$transaction([
    db.accessRequest.delete({ where: { id } }),
    db.user.create({ data, select: adminFields })
  ]);
  res.status(201).json(user);
});

/**
 * DELETE /api/access-requests/:id · Solo admin. Scarta una richiesta senza creare utenti.
 * Restituisce 204, 400 per ID errato o 404 se è già stata gestita.
 */
api.delete('/access-requests/:id', async (req, res) => {
  await db.accessRequest.delete({ where: { id: param.parse(req.params.id) } });
  res.sendStatus(204);
});

/**
 * PATCH /api/users/:id · Solo admin. Aggiorna username, numero, ruolo o password e restituisce
 * il profilo con 200. Rifiuta dati errati (400), la propria retrocessione (403), un ID
 * inesistente (404) o un nome duplicato (409).
 */
api.patch('/users/:id', async (req, res) => {
  const id = param.parse(req.params.id);
  const data = await userData(req.body, changes);
  if (id === req.user.id && data.ruolo === 'utente') {
    return res.status(403).json({ error: 'Non puoi rimuovere il tuo ruolo di amministratore.' });
  }
  res.json(await db.user.update({ where: { id }, data, select: adminFields }));
});

/**
 * POST /api/users · Solo amministratori. createUser valida il corpo, calcola l'hash della
 * password e salva il nuovo account. La risposta 201 contiene il profilo pubblico. Uno username
 * duplicato produce 409.
 */
api.post('/users', async (req, res) => res.status(201).json(await createUser(db, req.body)));

// Per ogni pagina del catalogo basta una sola interrogazione aggiuntiva, anche con 100 birre.
async function withRatings(name, result) {
  // Le altre risorse conservano esattamente il formato originale.
  if (name !== 'beers') return result;
  // Trattiamo anche la scheda singola come una lista temporanea.
  const beers = Array.isArray(result) ? result : [result];
  // Una pagina vuota non richiede alcuna lettura delle recensioni.
  if (!beers.length) return result;
  // PostgreSQL calcola media e numero di voti senza trasferire commenti o autori.
  const groups = await db.review.groupBy({
    // Ogni birra ha il proprio gruppo, indipendentemente dalla paginazione delle recensioni.
    by: ['beer_id'],
    // Limitiamo il calcolo agli ID presenti nella risposta.
    where: { beer_id: { in: beers.map(beer => beer.id) } },
    // Prisma espone i due risultati come _avg.voto e _count.voto.
    _avg: { voto: true }, _count: { voto: true }
  });
  // Una Map permette di trovare il gruppo a partire dall'ID, senza dipendere dall'ordine.
  const ratings = new Map(groups.map(group => [group.beer_id, group]));
  // Aggiungiamo i risultati mantenendo tutti i dati e l'ordine del catalogo.
  const rows = beers.map(beer => {
    // Una birra senza recensioni non ha un gruppo.
    const group = ratings.get(beer.id);
    // null distingue l'assenza di giudizi da un voto numerico.
    return { ...beer, voto_medio: group?._avg.voto ?? null, numero_voti: group?._count.voto ?? 0 };
  });
  // Solo la rotta di elenco restituisce un array.
  return Array.isArray(result) ? rows : rows[0];
}

/**
 * 6. Registrazione delle rotte. Il ciclo viene eseguito all'avvio. Ogni funzione registrata
 * conserva i riferimenti della propria iterazione anche dopo la fine del ciclo. Questo
 * comportamento di JavaScript si chiama closure.
 *
 * Object.entries produce coppie [chiave, valore]. Alla prima iterazione name vale 'beers' e
 * resource contiene la sua configurazione.
 */
for (const [name, resource] of Object.entries(resources)) {
  // La destrutturazione estrae le opzioni. Se search manca, la ricerca usa la colonna nome.
  const { model, schema, filters, owner, search = 'nome', select, include } = resource;
  // Costruiamo il percorso relativo al router. Il prefisso /api è già stato montato sopra.
  const path = '/' + name;
  // Questo schema controlla i parametri dopo il punto interrogativo nell'URL e rifiuta quelli
  // sconosciuti.
  const query = z.strictObject({
    // Lo spread ...filters copia i filtri specifici. q accetta testo, limit un intero da 1 a 100.
    ...filters, q: nome.optional(), limit: param.pipe(z.number().max(100)).optional(),
    // offset conta quanti record saltare. A differenza di un ID, può valere zero.
    offset: z.string().regex(/^\d+$/).transform(Number).pipe(z.int().max(2147483647)).optional()
  // partial rende facoltative tutte le chiavi, inclusi i filtri copiati con lo spread.
  }).partial();
  // L'operatore ternario sceglie il router pubblico solo per l'elenco delle birre. Le altre liste
  // passano dal controllo JWT.
  const listRouter = name === 'beers' ? publicCatalog : api;

  /**
   * GET /api/<risorsa> · Elenco. Per esempio GET /api/beers?q=rossa&limit=5 cerca fino a cinque
   * birre senza distinguere maiuscole e minuscole. Gli altri filtri si combinano con la ricerca e
   * devono essere tutti soddisfatti.
   *
   * La risposta 200 è un array ordinato per ID decrescente, anche vuoto. Di default prende 25
   * record e ne salta zero. Solo beers è pubblico. Per users e access-requests serve il ruolo admin.
   */

  listRouter.get(path, async (req, res) => {
    const { q, limit = 25, offset = 0, ...where } = query.parse(req.query);
    if (q) where[search] = { contains: q, mode: 'insensitive' };
    res.json(await withRatings(name, await model.findMany({ where, select, include, take: limit, skip: offset, orderBy: { id: 'desc' } })));
  });

  /**
   * GET /api/<risorsa>/:id · Dettaglio protetto anche per le birre. In /api/beers/12 il segmento
   * 12 diventa req.params.id. Restituisce un oggetto con 200, oppure 400 per un ID malformato e
   * 404 se il record manca. Per users e access-requests serve il ruolo admin.
   */
  api.get(path + '/:id', async (req, res) => {
    res.json(await withRatings(name, await model.findUniqueOrThrow({ where: { id: param.parse(req.params.id) }, select, include })));
  });
  // continue passa alla prossima risorsa. Così styles rimane in sola lettura e users mantiene la
  // creazione dedicata.
  if (!schema) continue;

  /**
   * POST /api/<risorsa> · Crea una birra, un birrificio, una location o una recensione dal JSON
   * ricevuto. Per birre e recensioni assegna l'utente autenticato come autore. Restituisce 201 con
   * il record salvato. Un riferimento inesistente produce 422.
   */
  api.post(path, async (req, res) => {
    const data = schema.parse(req.body);
    if (owner) data[owner] = req.user.id;
    res.status(201).json(await withRatings(name, await model.create({ data, include })));
  });
  // Per le recensioni omit esclude beer_id dalle modifiche, così la recensione resta collegata
  // alla birra originale.
  const patch = (name === 'reviews' ? schema.omit({ beer_id: true }) : schema)
    // partial permette aggiornamenti mirati. refine aggiunge il vincolo che almeno una chiave sia
    // presente, quindi {} viene rifiutato.
    .partial().refine(data => Object.keys(data).length > 0);

  /**
   * PATCH /api/<risorsa>/:id · Aggiorna solo i campi inviati e risponde con 200 e il record
   * aggiornato. Per birrifici e location il middleware admin richiede il ruolo amministratore.
   *
   * Per birre e recensioni il controllo avviene nella query. Per un utente ordinario devono
   * coincidere ID e autore. Se il record manca o appartiene ad altri si ottiene 404. Gli
   * amministratori possono modificare anche i record senza autore. Per le birre l'autore
   * ordinario può cambiare foto, prezzo e data di acquisto. Altri campi producono 403
   * e impediscono l'intero aggiornamento.
   */
  api.patch(path + '/:id', owner ? (req, res, next) => next() : admin, async (req, res) => {
    const where = { id: param.parse(req.params.id) };
    if (owner && req.user.ruolo !== 'admin') where[owner] = req.user.id;
    const data = patch.parse(req.body);
    if (name === 'beers' && req.user.ruolo !== 'admin') {
      const allowed = ['foto_path', 'prezzo_acquisto', 'data_acquisto'];
      if (Object.keys(data).some(key => !allowed.includes(key))) {
        return res.status(403).json({ error: 'Puoi modificare solo foto, prezzo e data di acquisto.' });
      }
    }
    res.json(await withRatings(name, await model.update({ where, data, include })));
  });
}

/**
 * 7. Risposte di errore. L'ordine conta anche qui.
 *
 * Se la richiesta arriva fin qui senza una risposta e senza errori, nessuna rotta l'ha gestita.
 * Rispondiamo con 404.
 */
app.use((req, res) => res.status(404).json({ error: 'Percorso inesistente' }));
// Express riconosce il gestore degli errori dai quattro parametri. Manteniamo next nella firma
// anche se non lo chiamiamo.
app.use((err, req, res, next) => {
  // Se parse ha sollevato un errore Zod, rispondiamo con 400 e interrompiamo il gestore con
  // return.
  if (err instanceof z.ZodError) return res.status(400).json({
    // map trasforma ogni problema nel percorso del campo interessato. join unisce i segmenti con un
    // punto.
    error: 'Dati non validi', campi: err.issues.map(issue => issue.path.join('.'))
  });
  // Usiamo il codice Prisma come chiave. P2002 indica duplicato, P2003 riferimento non valido,
  // P2025 record assente e P1001 database irraggiungibile.
  // Gli errori di inizializzazione usano errorCode, gli errori delle query usano code.
  const code = err.code ?? err.errorCode;
  const status = { P2002: 409, P2003: 422, P2025: 404, P1000: 503, P1001: 503, P1002: 503, P1003: 503 }[code]
    // Se manca una corrispondenza, conserviamo gli errori HTTP 4xx già riconosciuti, altrimenti
    // scegliamo 500.
    || (err.status >= 400 && err.status < 500 ? err.status : 500);
  // Per gli errori del server registriamo nome e codice senza stampare il corpo della richiesta.
  if (status >= 500) console.error(err.name, code);
  // STATUS_CODES associa il numero HTTP a una descrizione standard, evitando di inviare al client
  // i dettagli interni dell'eccezione.
  res.status(status).json({ error: require('node:http').STATUS_CODES[status] });
});
// Esportiamo l'app configurata. index.js e i test possono così importarla e avviarla su porte
// diverse.
module.exports = app;
