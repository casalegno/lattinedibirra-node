# Accesso persistente con cookie HttpOnly e JWT

[Indice del backend](README.md) · [Elenco delle API](API.md)

Quando riapri la webapp, come fa il server a riconoscerti? Dopo il login il server firma una credenziale chiamata **JWT**. Il browser la conserva in un **cookie persistente** e la allega alle richieste successive. Il server decide se la credenziale è ancora valida. La password resta fuori dal cookie.

- [Configurare e provare Lattine di Birra](#1-configurare-lattine-di-birra)
- [Seguire il percorso del cookie nel codice](#2-seguire-il-percorso-del-cookie)
- [Controllare la sessione in Chrome](#3-controllare-la-sessione-in-chrome)
- [Riprodurre il flusso in un progetto indipendente](#4-laboratorio-con-node-ed-express)
- [Risolvere i problemi](#5-diagnosi)

## 1. Configurare Lattine di Birra

### Passo 1 · Imposta la durata

Apri `backend/.env`. Se stai preparando il progetto per la prima volta, parti da [`.env.example`](../.env.example) e segui le [istruzioni per PostgreSQL](README.md). Se il file esiste, conserva le impostazioni del database e il valore attuale di `JWT_SECRET`. Aggiungi o modifica questa riga.

```dotenv
SESSION_DAYS=10
```

| Valore | Effetto |
| --- | --- |
| Variabile assente, vuota o uguale a `10` | Accesso valido per 10 giorni dal login |
| `17` | Accesso valido per 17 giorni dal login |
| `0`, valori negativi, frazionari, superiori a 400 o testo | La validazione blocca l’avvio del backend |

La scadenza è **fissa**. Se accedi il 2 dicembre alle 15 e la durata è di 10 giorni, la sessione scade il 12 dicembre alle 15. Consultare il catalogo l’11 dicembre non la prolunga. Dopo una modifica riavvia l’API ed esegui un nuovo login. Le credenziali già emesse mantengono la scadenza originale.

`JWT_SECRET` è la chiave segreta del server usata per firmare e verificare i token con HS256. Per una prima installazione genera un valore casuale con `openssl rand -hex 32` e inseriscilo in `JWT_SECRET` solo sul backend. Servono almeno 32 caratteri. Non pubblicare il file né inserire la chiave nel codice React. Se cambi la chiave, i token firmati con quella precedente diventano invalidi.

### Passo 2 · Avvia in locale

Con dipendenze installate, database configurato e un account esistente, apri due terminali nella radice del progetto. Nel primo avvia l’API.

```sh
cd backend
npm start
```

Nel secondo avvia il frontend.

```sh
cd frontend
npm run dev
```

Apri [la webapp locale](http://127.0.0.1:5173). [Vite](../../frontend/vite.config.js) inoltra le richieste a `/api` sulla porta 4000 del backend. Se l’API ascolta sulla 3000, usa `API_TARGET=http://127.0.0.1:3000 npm run dev`. Usa sempre lo stesso nome host nelle prove. Per il browser `localhost` e `127.0.0.1` sono host distinti.

### Passo 3 · Distribuisci con Portainer o Dockhand

1. Apri le variabili dello stack descritto in [portainer.md](../../portainer.md). Inserisci `SESSION_DAYS` con il numero desiderato oppure omettilo. [compose.yaml](../../compose.yaml) passa il valore al servizio `api` e usa 10 come predefinito.
2. Mantieni stabile `JWT_SECRET`. Per distribuire per la prima volta questa versione ricostruisci e ridistribuisci sia API sia web. Per cambiare in seguito solo la durata basta ricreare il servizio API con il nuovo ambiente. Non occorrono migrazioni.
3. Mantieni i container sulla rete esterna `reverse-proxy`, senza pubblicare porte. Usa il dominio HTTPS della webapp. Nginx Proxy Manager deve inoltrare il protocollo originale con `X-Forwarded-Proto: https` fino a Express.
4. Accedi di nuovo e verifica il flag `Secure` come illustrato nella sezione 3. La configurazione di fiducia nei proxy deve corrispondere al percorso effettivo delle richieste. I proxy di ingresso devono sovrascrivere le intestazioni di inoltro fornite dai client.

## 2. Seguire il percorso del cookie

### Passo 1 · Il frontend chiede una sessione

[LoginForm.jsx](../../frontend/src/components/account/LoginForm.jsx) raccoglie nome utente e password. Chiama `api('auth/login', credentials, false)`. Il terzo argomento evita di trattare una password errata come la scadenza di una sessione già attiva.

[client.js](../../frontend/src/services/client.js) invia una POST JSON a `/api/auth/login`. L’intestazione `X-Session: cookie` seleziona la modalità usata dalla webapp. Con `credentials: 'same-origin'`, il browser gestisce i cookie delle richieste verso la stessa origine, cioè lo stesso protocollo, host e porta. In produzione il [proxy web](../../frontend/nginx.conf.template) rende disponibili le API sul dominio della webapp.

### Passo 2 · Il server firma il JWT

In [http.js](../src/http.js) cerca `api.post('/auth/login'`. Il server cerca l’utente con Prisma e usa `verify` di [auth.js](../src/auth.js) per verificare la password. Se le credenziali sono errate risponde 401. Altrimenti esegue queste operazioni, qui riunite per mostrare il calcolo.

```js
// Zod converte il testo del file .env e controlla che i giorni siano interi da 1 a 400.
const days = z.coerce.number().int().positive().max(400).parse(process.env.SESSION_DAYS || 10)
// Il valore numerico di expiresIn è espresso in secondi.
const lifetime = days * 24 * 60 * 60
// Nel JWT inseriamo l’ID. La libreria aggiunge emissione e scadenza e firma il risultato.
const token = jwt.sign({ id: user.id }, secret, { expiresIn: lifetime })
```

La firma consente di rilevare modifiche al contenuto. Il contenuto è leggibile da chi possiede il token. Per questo vi inseriamo solo l’identificativo e lasciamo password e dati riservati fuori dal JWT.

### Passo 3 · Express scrive la risposta e il browser salva il cookie

```js
// Il nome deve coincidere in creazione, lettura e cancellazione.
const cookieName = 'birre_session'
// Lo spread copia le opzioni comuni. Express riceve maxAge in millisecondi.
res.cookie(cookieName, token, { ...cookieOptions(req), maxAge: lifetime * 1000 })
```

Dieci giorni equivalgono a **864 000 secondi** per il JWT e **864 000 000 millisecondi** per Express. Express traduce la durata in un’intestazione HTTP. Ecco un esempio semplificato su HTTPS, con il valore oscurato.

```http
Set-Cookie: birre_session=<JWT>; Max-Age=864000; Path=/api; HttpOnly; Secure; SameSite=Lax
```

| Attributo | Cosa fa |
| --- | --- |
| `HttpOnly` | Impedisce a JavaScript di leggere il valore tramite `document.cookie`. Il browser può comunque inviarlo con fetch. |
| `Secure` | Limita l’invio a HTTPS. Il progetto lo attiva quando `req.secure` è vero, così resta possibile provare in HTTP locale. |
| `SameSite=Lax` | Limita l’invio del cookie nelle richieste provenienti da altri siti. |
| `Path=/api` | Il browser lo allega a `/api` e ai suoi sottopercorsi, compreso `/api/auth/me`. |
| `Max-Age` | Indica al browser per quanti secondi conservare il cookie, anche tra aperture successive. |
| `Domain` omesso | Il cookie appartiene all’host che ha inviato la risposta al browser. |

La risposta JSON per la webapp è `{"ok":true}`. È il **browser** a salvare la credenziale nel proprio profilo. React non deve copiarla in `sessionStorage` o `localStorage`. Cancellare i dati del sito o chiudere una sessione privata può eliminare il cookie prima della scadenza.

### Passo 4 · Il server legge il cookie e ripristina il profilo

Subito dopo il login, e poi a ogni riapertura, il frontend interroga `GET /api/auth/me`. All’avvio [App.jsx](../../frontend/src/App.jsx) usa `api('auth/me', undefined, false)` per evitare un avviso di sessione scaduta a chi visita il sito per la prima volta.

Il browser invia al server soltanto le coppie nome e valore applicabili alla richiesta.

```http
Cookie: birre_session=<JWT>
```

1. In `http.js`, `readCookie(req)` legge l’intestazione `Cookie`, separa le coppie e cerca il prefisso `birre_session=`.
2. `jwt.verify(token, secret, { algorithms: ['HS256'] })` verifica la firma e la scadenza. Un cookie presente può contenere un JWT scaduto o invalido.
3. Prisma cerca l’utente tramite l’ID verificato. Il ruolo viene riletto a ogni richiesta protetta. Se l’account è stato eliminato, l’API rifiuta l’accesso.
4. Il middleware assegna il profilo a `req.user`. La rotta `/auth/me` restituisce ID, nome utente, ruolo e data di creazione. React aggiorna `user` e mostra l’area personale.
5. Con un 401 iniziale rimane disponibile il catalogo pubblico. Durante un’azione protetta, un 401 genera l’evento `expired` e l’app invita a ripetere il login.

### Passo 5 · Inviare modifiche, foto e richieste da altri client

La webapp aggiunge `X-Session: cookie` anche alle scritture e agli upload. Le scritture autenticate tramite cookie prive di questa intestazione ricevono 403. Un modulo HTML esterno non può aggiungere liberamente questo header. Mantieni il frontend e le API sulla stessa origine e non autorizzare origini arbitrarie tramite CORS. L’intestazione da sola non identifica l’utente.

Chi usa un client API può continuare a fare login senza `X-Session`. In quel caso il server risponde con `{"token":"..."}`. Il client invia poi `Authorization: Bearer <token>`. Un’intestazione Authorization esplicita ha precedenza sul cookie, anche se il valore è errato. La durata configurata vale per entrambe le modalità.

### Passo 6 · Terminare la sessione

Il pulsante **Esci** richiama `logout` in `App.jsx`. La webapp manda `POST /api/auth/logout` con `X-Session: cookie`. La rotta è registrata prima del controllo del JWT, così funziona anche se la credenziale è scaduta.

```js
// Express restituisce un cookie già scaduto con lo stesso nome e percorso.
res.clearCookie(cookieName, cookieOptions(req)).sendStatus(204)
```

Il browser rimuove il cookie. Dopo la conferma 204, `clearProfile()` chiude i moduli privati e ripristina il pulsante Accedi. Le preferite rimangono nel browser. Il logout riguarda il profilo del browser corrente. Un’eventuale copia del JWT resta valida fino alla scadenza. Per revocare singole sessioni sul server servirebbe un registro delle sessioni o un meccanismo equivalente.

## 3. Controllare la sessione in Chrome

1. Apri gli strumenti sviluppatore con **F12** oppure **⌥⌘I** su Mac. Nella scheda **Network** esegui il login e seleziona la richiesta `login`. Cerca `Set-Cookie` nelle intestazioni di risposta.
2. Apri **Application → Storage → Cookies** e scegli il dominio della webapp. Individua `birre_session`. Verifica percorso, scadenza, HttpOnly e, su HTTPS, Secure. Non condividere il valore né schermate che lo mostrano.
3. Ricarica la pagina. In **Network** seleziona `me` e controlla la richiesta e la risposta 200 con il profilo.
4. Chiudi e riapri il browser con lo stesso profilo e torna allo stesso indirizzo. L’account deve essere già riconosciuto.
5. Premi **Esci**. Verifica la risposta 204, la scomparsa del cookie e il ritorno alla modalità visitatore dopo un aggiornamento.
6. Per ripetere il test con una durata diversa, imposta `SESSION_DAYS=17`, riavvia l’API, accedi e controlla la nuova scadenza.

In fase di sviluppo sono stati provati il valore predefinito di 10 giorni, la configurazione a 17 giorni, la riapertura di Chrome e il logout con PostgreSQL temporaneo. [Il test API](../test/api.test.js) verifica anche gli attributi del cookie e il rifiuto di un token scaduto.

## 4. Laboratorio con Node ed Express

Questo esempio gira solo su `127.0.0.1` e usa un account temporaneo per isolare il meccanismo della sessione. Puoi seguirlo in una cartella nuova senza modificare il catalogo. Il browser e l’API useranno la stessa origine. Servono Node.js 22, npm e un terminale con OpenSSL.

### Passo 1 · Prepara la cartella

```sh
mkdir prova-sessione
cd prova-sessione
npm init -y
npm install express@5 jsonwebtoken@9
mkdir public
printf '.env\nnode_modules/\n' > .gitignore
printf 'JWT_SECRET=%s\nSESSION_DAYS=10\n' "$(openssl rand -hex 32)" > .env
```

Esegui questi comandi una sola volta in una cartella nuova. L’ultimo comando crea il file di configurazione. Ripeterlo sostituisce la chiave. Il laboratorio usa la funzione `--env-file` di Node per caricarlo.

### Passo 2 · Crea il server

Crea `server.cjs` accanto a `package.json` e copia tutto il blocco seguente. Il suffisso `.cjs` permette di usare `require`. Per semplicità il server genera una password casuale di prova a ogni avvio e la mostra nel terminale locale. Non usare questo sistema per gli account reali.

```js
// Express riceve le richieste HTTP e costruisce le risposte.
const express = require('express')
// La libreria JWT firma e verifica le credenziali.
const jwt = require('jsonwebtoken')
// Generiamo una password temporanea per il solo laboratorio.
const { randomBytes } = require('node:crypto')
// Creiamo il server e leggiamo la chiave caricata da Node.
const app = express()
const secret = process.env.JWT_SECRET
// Evitiamo di avviare il server con una chiave assente o troppo corta.
if (!secret || secret.length < 32) throw new Error('Controlla JWT_SECRET')
// Convertiamo i giorni da testo a numero e controlliamo il valore.
const days = Number(process.env.SESSION_DAYS || 10)
if (!Number.isInteger(days) || days < 1 || days > 400) throw new Error('Controlla SESSION_DAYS')
// Il JWT usa secondi, il cookie Express usa millisecondi.
const seconds = days * 86400
// Scegliamo un nome distinto per tenere separata la prova dal catalogo.
const name = 'demo_session'
// Il profilo pubblico non contiene la password.
const user = { id: 1, username: 'demo' }
const password = randomBytes(16).toString('hex')
// Questa stampa vale esclusivamente per la credenziale casuale del laboratorio locale.
console.log('Password temporanea di demo', password)
// Esponiamo soltanto la cartella public. Il file .env rimane fuori.
app.use(express.static('public'))
// Convertiamo in oggetti i corpi JSON di piccole dimensioni.
app.use(express.json({ limit: '8kb' }))

// Usiamo gli stessi attributi sia per salvare sia per eliminare il cookie.
function options(req) {
  // req.secure è falso sul server HTTP locale del laboratorio.
  return { path: '/api', httpOnly: true, sameSite: 'lax', secure: req.secure }
}

/**
 * POST /api/auth/login accetta username e password JSON.
 * Con X-Session valido crea il cookie e risponde 200.
 * Un header mancante produce 403 e credenziali errate producono 401.
 */
app.post('/api/auth/login', (req, res) => {
  if (req.get('X-Session') !== 'cookie') return res.sendStatus(403)
  if (req.body?.username !== user.username || req.body?.password !== password) {
    return res.sendStatus(401)
  }
  const token = jwt.sign({ id: user.id }, secret, { expiresIn: seconds })
  res.cookie(name, token, { ...options(req), maxAge: seconds * 1000 })
  res.set('Cache-Control', 'no-store').json({ ok: true })
})

/**
 * GET /api/auth/me cerca il cookie, verifica il JWT e restituisce il profilo.
 * Risponde 401 se il token manca, è invalido, è scaduto o identifica un altro account.
 */
app.get('/api/auth/me', (req, res) => {
  res.set('Cache-Control', 'no-store')
  const prefix = name + '='
  const pair = req.get('cookie')?.split(/;\s*/).find(item => item.startsWith(prefix))
  const token = pair?.slice(prefix.length)
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] })
    if (payload.id !== user.id) return res.sendStatus(401)
    res.json(user)
  } catch {
    res.sendStatus(401)
  }
})

/**
 * POST /api/auth/logout elimina la sessione locale anche con un JWT scaduto.
 * Restituisce 204 oppure 403 se manca l’intestazione richiesta.
 */
app.post('/api/auth/logout', (req, res) => {
  if (req.get('X-Session') !== 'cookie') return res.sendStatus(403)
  res.clearCookie(name, options(req)).sendStatus(204)
})

// Limitiamo l’ascolto al computer su cui stiamo facendo la prova.
app.listen(4100, '127.0.0.1')
```

### Passo 3 · Crea la pagina web

Salva questo blocco in `public/index.html`. La pagina usa JavaScript standard. Puoi riutilizzare le stesse richieste HTTP con React o con un altro framework.

```html
<!doctype html>
<html lang="it">
<meta charset="utf-8">
<title>Prova della sessione</title>
<h1>Prova della sessione</h1>
<form>
  <label>Utente <input name="username" value="demo" autocomplete="username" required></label>
  <label>Password <input type="password" name="password" autocomplete="current-password" required></label>
  <button>Accedi</button>
</form>
<button id="exit" type="button">Esci</button>
<p id="result" role="status"></p>
<script>
  // Conserviamo i riferimenti ai controlli della pagina.
  const form = document.querySelector('form')
  const exit = document.querySelector('#exit')
  const result = document.querySelector('#result')

  // Il browser allega la credenziale. Il codice della pagina non legge il JWT.
  async function profile() {
    // Questa GET parte anche quando si riapre la pagina.
    const response = await fetch('/api/auth/me', { credentials: 'same-origin' })
    // Un visitatore senza cookie riceve 401. Altri errori indicano un problema del servizio.
    if (!response.ok && response.status !== 401) throw new Error('Verifica non riuscita')
    // Leggiamo il JSON solo se contiene il profilo.
    const user = response.ok ? await response.json() : null
    // Mostriamo soltanto i comandi applicabili allo stato attuale.
    form.hidden = Boolean(user)
    exit.hidden = !user
    result.textContent = user ? 'Accesso attivo per ' + user.username : 'Visitatore'
  }

  // La stessa funzione esegue le due POST e poi chiede al server lo stato aggiornato.
  async function send(action, data) {
    // La rotta cambia in base al pulsante usato.
    const response = await fetch('/api/auth/' + action, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Session': 'cookie' },
      body: JSON.stringify(data)
    })
    // Un errore interrompe il flusso prima di aggiornare l’interfaccia.
    if (!response.ok) throw new Error('Richiesta fallita, HTTP ' + response.status)
    // Dopo il login o il logout il browser ha già applicato Set-Cookie.
    await profile()
  }

  // Mostriamo gli errori senza inserire HTML nella pagina.
  function showError(error) {
    result.textContent = error.message
  }

  // Il submit invia le credenziali e impedisce il ricaricamento del modulo.
  form.addEventListener('submit', event => {
    event.preventDefault()
    // Le chiavi dell’oggetto corrispondono agli attributi name degli input.
    const data = Object.fromEntries(new FormData(form))
    // Svuotiamo il campo dopo aver letto i dati.
    form.elements.password.value = ''
    send('login', data).catch(showError)
  })
  // Il logout funziona anche senza inviare di nuovo la password.
  exit.addEventListener('click', () => send('logout', {}).catch(showError))
  // La prima lettura ripristina una sessione già salvata.
  profile().catch(showError)
</script>
</html>
```

### Passo 4 · Avvia e verifica

Dalla cartella `prova-sessione` esegui il comando seguente.

```sh
node --env-file=.env server.cjs
```

Apri [la pagina di prova](http://127.0.0.1:4100) tramite il server. Inserisci il nome `demo` e la password temporanea stampata nel terminale. Dopo il login devi leggere **Accesso attivo per demo**. Ricarica la pagina, chiudila e riaprila. Premi **Esci** e controlla che appaia **Visitatore** anche ricaricando. Ferma il server con **Ctrl+C**.

### Passo 5 · Adatta il laboratorio a un’applicazione reale

- Sostituisci l’account temporaneo con la ricerca nel database. Verifica una password tramite il suo hash, come in [auth.js](../src/auth.js). Elimina la stampa della password e limita i tentativi di accesso.
- Sposta la verifica del JWT in un middleware condiviso dalle rotte protette. Rileggi l’utente dal database e controlla i permessi per ciascuna azione. Mantieni il logout raggiungibile anche dopo la scadenza.
- Scegli un nome di cookie specifico per l’applicazione. Se cambi il prefisso `/api`, aggiorna sia le URL sia il percorso usato per impostare e cancellare il cookie.
- Usa HTTPS in produzione. Se un proxy termina TLS, configura la fiducia in Express solo per i proxy controllati. Verifica il risultato nel browser.
- Il laboratorio implementa solo il flusso browser. Per mantenere anche i client Bearer, segui la scelta del formato di risposta e la precedenza delle credenziali in [http.js](../src/http.js).

## 5. Diagnosi

| Sintomo | Verifica |
| --- | --- |
| Al primo avvio compare 401 su `auth/me` | È previsto per un visitatore senza sessione. Dopo il login la stessa chiamata deve restituire 200. |
| Il login restituisce un token JSON ma manca il cookie | Nel catalogo verifica che il client abbia inviato `X-Session: cookie`. |
| Il browser mostra il cookie ma JavaScript non lo legge | È l’effetto previsto di HttpOnly. Controlla la richiesta `me` nella scheda Network. |
| Dopo il login torni visitatore | Confronta host, percorso, protocollo, scadenza e chiave del server. Cerca eventuali motivi di blocco del cookie in Chrome. |
| Ricevi 403 al salvataggio o al logout | Controlla `X-Session: cookie` e, per le modifiche, i permessi dell’utente. |
| La durata sembra invariata | Controlla l’ambiente del servizio API, riavvialo e crea una sessione nuova. |
| Il cookie di produzione manca del flag Secure | Controlla il protocollo inoltrato dai proxy e il valore di `req.secure`. |

Per approfondire consulta [Set-Cookie su MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie) e le [indicazioni OWASP sulle richieste tra siti](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).
