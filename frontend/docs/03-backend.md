# 3 · Da PostgreSQL alle risposte JSON

[Indice](README.md) · [Lezione precedente](02-primi-passi.md) · [Lezione successiva](04-catalogo.md)

Se stai riscrivendo anche il backend, completa questi passi nella cartella di esercizio, accanto a `frontend`. Se hai già le API avviate puoi limitarti alle verifiche in lettura del passo 6.

## Passo 1 · Isola i dati di prova

Dalla radice della cartella di esercizio esegui `mkdir -p backend/src backend/db backend/prisma backend/data/foto backend/test`. Entra in `backend`. Riporta [package.json](../../backend/package.json), [package-lock.json](../../backend/package-lock.json), [.env.example](../../backend/.env.example) e [.gitignore](../../backend/.gitignore). Esegui `npm ci` e `cp .env.example .env`.

Crea con PostgreSQL un database vuoto chiamato per esempio `birre_esercizio`. Per un server locale con ruolo autorizzato puoi usare `createdb -h localhost -U postgres birre_esercizio`. Nel nuovo `.env` configura PGHOST, PGPORT, PGUSER e PGPASSWORD per quel server. Indica `PGDATABASE=birre_esercizio` e `PORT=4000`. Genera un segreto con `openssl rand -hex 32` e assegnalo a JWT_SECRET.

**Prima delle scritture verifica la destinazione.** Una variabile DATABASE_URL già presente nel terminale prevale sui campi PG*. Anche le altre variabili già esportate prevalgono sul file. Usa un terminale pulito e verifica nome del database e host. Non copiare le credenziali reali o eseguire db:init sul catalogo esistente.

## Passo 2 · Ricostruisci lo schema

Apri [db/init.sql](../../backend/db/init.sql) e riproducilo nell'omonimo file di esercizio in ordine di dipendenza.

1. Definisci `styles`, `breweries` e `locations`. Verifica che lo stesso nome di stile possa ricorrere con diversi valori EBC. Riporta l'indice composto e i 14 stili iniziali.
2. Crea `users` con username univoco, hash, ruolo e data di creazione. Il vincolo CHECK limita i ruoli.
3. Definisci `beers`. Solo il nome è obbligatorio per l'inserimento tramite API. Le relazioni facoltative consentono un catalogo incompleto. Mantieni `codice` come testo univoco per conservare gli zeri iniziali.
4. Collega `reviews` a `beers` tramite `beer_id`. Il voto è intero da 1 a 5. Studia il comportamento di `ON DELETE CASCADE` nel file SQL. Non serve cancellare dati per provarlo.
5. Confronta gli indici e le colonne con [schema.prisma](../../backend/prisma/schema.prisma). Per ogni modello mappa il nome della tabella con `@@map`. `Int?` consente null, `@relation` descrive il collegamento e `@db.Decimal(5,2)` conserva la precisione della gradazione.

Esempio mentale: nella riga birra hai `birrificio_id = 7`. Con `include: { birrificio: true }` Prisma legge anche il record collegato. React può allora mostrare `beer.birrificio?.nome` senza un'altra chiamata.

## Passo 3 · Collega Prisma

- In [config.js](../../backend/src/config.js) carica dotenv. Se DATABASE_URL manca, componi la URL dai campi PG*. Codifica le credenziali e gestisci il caso locale senza password.
- In [db.js](../../backend/src/db.js) importa prima la configurazione, poi costruisci ed esporta una sola istanza di PrismaClient. La condizione `require.main === module` distingue lo script eseguito da terminale dal modulo importato dal server.
- Ricostruisci i rami `check`, `admin` e l'inoltro alla CLI Prisma. Scrivi anche [auth.js](../../backend/src/auth.js) prima di creare il primo amministratore.

Esegui questi comandi **solo nel backend di esercizio collegato al nuovo database vuoto**.

```sh
npm run db:generate
npm run db:init
npm run db:check
```

Il primo comando genera il client. Il secondo applica il file SQL. Il terzo prova a leggere i sei modelli. Per creare un amministratore di prova usa la procedura del [README backend](../../backend/docs/README.md). Il comando `db:admin` crea un account nuovo, quindi scegli uno username libero.

## Passo 4 · Scrivi il server a piccoli blocchi

Usa [http.js](../../backend/src/http.js) come soluzione commentata e [index.js](../../backend/src/index.js) per l'ascolto HTTP. Il backend usa CommonJS (`require` e `module.exports`), il frontend moduli ES (`import` e `export`).

| Ordine | Cosa implementare in http.js | Perché lì |
| --- | --- | --- |
| 1 | Crea Express, imposta il limite JSON ed esporta app | index.js potrà avviare il server, i test potranno scegliere una porta diversa |
| 2 | `GET /health` con `SELECT 1` | Isola i problemi di collegamento prima delle query di catalogo |
| 3 | Monta il router su `/api`, registra il login e collega il router pubblico | Il primo accesso e la lista delle birre devono funzionare senza token |
| 4 | Controlla il JWT nel cookie o nel Bearer token e rileggi il profilo | Le rotte successive trovano l'utente corrente in `req.user` |
| 5 | Definisci risorse, schemi Zod, ruoli e ciclo delle rotte | Ogni risorsa riutilizza le operazioni comuni con regole proprie |
| 6 | Gestisci i percorsi sconosciuti e infine gli errori | Express trova questi gestori dopo aver attraversato le rotte |

Durante la costruzione puoi partire da un'unica GET pubblica. **Estratto provvisorio** da mettere dopo la creazione del router pubblico, prima di generalizzare il codice nel ciclo.

```js
/**
 * GET /api/beers è pubblica. Restituisce le ultime 25 birre con le relazioni.
 * Express 5 inoltra al gestore degli errori gli eventuali problemi di Prisma.
 */
publicCatalog.get('/beers', async (req, res) => {
  const rows = await db.beer.findMany({
    include: { birrificio: true, location: true, stile: true },
    orderBy: { id: 'desc' },
    take: 25,
  })
  res.json(rows)
})
```

Quando implementi la rotta generica rimuovi quella provvisoria, altrimenti intercetta ogni GET senza applicare `limit` e `offset`. Nel ciclo controlla che solo l'elenco `beers` finisca nel router pubblico. Il dettaglio per ID resta protetto.

In [auth.js](../../backend/src/auth.js) segui il percorso della password. La creazione genera un sale casuale e calcola scrypt. La verifica ricava i parametri dall'hash salvato e confronta i byte. Al login restituisci un JWT valido otto ore. Le risposte utente devono includere soltanto `publicFields`. Per gli aggiornamenti di birre e recensioni includi il proprietario nella query quando l'utente è ordinario.

## Passo 5 · Collega le immagini

Ricostruisci [photos.js](../../backend/src/photos.js) e [scan.js](../../backend/src/scan.js). In http.js monta `GET /foto/:filename` sulla app e le POST protette sul router API.

- Multer riceve un campo `foto`. Il middleware valida tipo, dimensioni e pixel prima di cedere il controllo alla funzione finale.
- `POST /api/photos` corregge l'orientamento con Sharp, ridimensiona e scrive un WebP. La risposta contiene `foto_path`.
- `POST /api/photos/scan` prepara una copia in memoria e usa ZXing per estrarre un codice. Restituisce testo e formato. Il salvataggio della birra è un'operazione successiva.

## Passo 6 · Verifica il confine tra server e interfaccia

Avvia `npm start` e da un secondo terminale esegui queste richieste.

```sh
curl -i http://127.0.0.1:4000/health
curl -i 'http://127.0.0.1:4000/api/beers?limit=2'
curl -i http://127.0.0.1:4000/api/auth/me
```

Aspettati rispettivamente 200 con `{"ok":true}`, 200 con un array (anche `[]`) e 401 senza token. Per verificare login e POST usa gli esempi del [contratto API](../../backend/docs/API.md). Sul database vuoto inserisci una prima birra di prova con `{"nome":"Aurora Chiara"}` da utente autenticato, oppure attendi il modulo della tappa 5.

[Collega React ai dati reali →](04-catalogo.md)
