# API del catalogo

Usare JSON con Content-Type application/json per POST e PATCH, salvo il caricamento multipart (massimo 64 KiB). Tutti i percorsi tranne health, login, logout, `POST /api/access-requests`, `GET /foto/:filename` e `GET /api/beers` richiedono una sessione valida o `Authorization: Bearer <token>`. Identificativi interi positivi. GET e PATCH restituiscono 200, le creazioni 201 con il record salvato. La cancellazione è disponibile solo per le richieste di accesso.

## Accesso

| Metodo | Percorso | Risultato |
|---|---|---|
| GET | /health | Verifica SELECT 1 e restituisce {"ok":true} |
| POST | /api/auth/login | Riceve username e password, avvia la sessione web o restituisce un token Bearer. Massimo 10 richieste al minuto per IP |
| GET | /api/auth/me | Profilo corrente con id, username, ruolo, created_at |
| POST | /api/auth/logout | Termina la sessione web. Risponde 204 oppure 403 se manca l’intestazione richiesta. |

Per configurazione, intestazioni, durata e implementazione consulta la [guida alla gestione dei cookie di sessione](cookie.md).

## Richieste di accesso e gestione utenti

| Metodo | Percorso | Permessi e risultato |
| --- | --- | --- |
| POST | /api/access-requests | Pubblico. Corpo `{"nome":"Anna","numero":"+39 333 1234567"}`. Restituisce 201 con `{"ok":true}`. Limite di 5 richieste al minuto per IP. |
| GET | /api/access-requests | Admin. Elenco in attesa con id, nome, numero e created_at. Accetta q, limit e offset. |
| GET | /api/access-requests/:id | Admin. Legge una richiesta. |
| POST | /api/access-requests/:id/approve | Admin. Crea un utente con i dati confermati ed elimina la richiesta nella stessa transazione. Risponde 201 con l'account. |
| DELETE | /api/access-requests/:id | Admin. Scarta la richiesta senza creare l'account. Risposta 204 senza corpo. |
| PATCH | /api/users/:id | Admin. Aggiorna uno o più campi tra username, numero, ruolo e password. Restituisce 200 con il profilo aggiornato. |

Il nome richiesto accetta da 1 a 100 caratteri. Il telefono è una stringa di 6–15 cifre con eventuale + iniziale. Spazi, parentesi, punti e trattini vengono rimossi. Non viene verificata la titolarità. La POST pubblica rifiuta campi aggiuntivi e non abilita l'accesso.

Esempio per approvare una richiesta dopo la verifica manuale del recapito

```json
{"username":"anna","numero":"+393331234567","ruolo":"utente","password":"sostituire-con-password-unica"}
```

Il numero è obbligatorio per l'approvazione e facoltativo per la creazione diretta tramite POST /api/users. PATCH accetta numero nullo per cancellare il recapito. Omettere password per mantenere quella in uso. La risposta amministrativa include numero senza hash. Un amministratore non può retrocedere il proprio account. Una richiesta già gestita produce 404 e un nome utente occupato produce 409 lasciando disponibile la richiesta.

[Configurazione su database esistenti](README.md#richieste-di-accesso-su-un-database-esistente) · [Procedura manuale e notifiche future](../../docs/messaggi.md)

## Catalogo e permessi

`GET /api/beers` è pubblico anche con ricerca, filtri e paginazione. La risposta include tutti i campi della birra, compresi prezzo, data di acquisto, location e created_by. Il dettaglio per ID e le scritture richiedono il token.

Ogni GET di elenco restituisce un array, anche vuoto, ordinato per id decrescente. Per ogni elenco è disponibile anche GET sul singolo elemento aggiungendo /:id, ad esempio GET /api/beers/12. PATCH richiede almeno un campo modificabile. I campi omessi rimangono invariati, null cancella un valore facoltativo. Campi sconosciuti nel corpo vengono rifiutati.

| Elenco GET | Dettaglio GET | Creazione POST | Modifica PATCH | Permessi |
|---|---|---|---|---|
| /api/beers | /api/beers/:id | /api/beers | /api/beers/:id | Elenco pubblico, modifica per autore o admin |
| /api/breweries | /api/breweries/:id | /api/breweries | /api/breweries/:id | Modifica solo admin |
| /api/locations | /api/locations/:id | /api/locations | /api/locations/:id | Modifica solo admin |
| /api/styles | /api/styles/:id | — | — | Lettura degli stili con srm ed ebc |
| /api/reviews | /api/reviews/:id | /api/reviews | /api/reviews/:id | Modifica per autore o admin |
| /api/users | /api/users/:id | /api/users | /api/users/:id | Tutte le operazioni solo admin |

Le risposte di elenco, dettaglio, creazione e modifica delle birre includono `voto_medio` e `numero_voti` in sola lettura. La media aritmetica usa tutte le votazioni della birra da 1 a 5, anche senza commento. In assenza di voti i valori sono rispettivamente `null` e `0`. La lista pubblica non include i testi delle recensioni.

Con `PATCH /api/beers/:id` un amministratore può modificare tutti i campi di creazione. L'autore ordinario può cambiare soltanto `foto_path`, `prezzo_acquisto` e `data_acquisto`. Se mescola questi dati con altri campi di creazione il server rifiuta tutta la richiesta con 403.

I record senza autore sono modificabili solo dagli admin. Il server ricava created_by e user_id dal token. Gli hash delle password non sono restituiti.

## Ricerca

Tutti gli elenchi accettano limit (1–100, default 25), offset (da 0, default 0) e q (ricerca parziale senza distinzione di maiuscole su nome, username o commento). I filtri aggiuntivi si combinano in AND.

- Birre supportano birrificio_id, stile_id, location_id, created_by e codice esatto. Per scansioni usare ad esempio `GET /api/beers?codice=0080012345678`. Codificare i QR per URL.
- Recensioni supportano beer_id e user_id. Esempio `GET /api/reviews?beer_id=12&limit=10&offset=0`.

## Corpi delle richieste

**Birra** richiede solo nome. Esempio completo con riferimenti da sostituire con ID esistenti

```json
{
  "nome": "Luppolo Rosso",
  "birrificio_id": 1,
  "stile_id": 4,
  "location_id": 2,
  "codice": "0080012345678",
  "abv": 5.2,
  "colore": "12 EBC",
  "formato": "33cl",
  "descrizione": "Note agrumate",
  "data_acquisto": "2026-12-15",
  "prezzo_acquisto": 3.5,
  "foto_path": "/foto/rossa.webp"
}
```

Codice univoco testuale, massimo 250 caratteri come nome. ABV tra 0 e 100 e prezzo tra 0 e 99999999.99, con massimo due decimali. Le risposte includono birrificio, stile e location, decimali come stringhe e date ISO UTC. Per data_acquisto inviare YYYY-MM-DD. Il percorso foto accetta nomi alfanumerici con trattini o underscore e file webp, jpg, jpeg o png. Non carica il file.

| Risorsa | Esempio POST | Regole |
|---|---|---|
| Birrificio | `{"nome":"Alpi","citta":"Torino","nazione":"Italia"}` | Solo nome obbligatorio e univoco |
| Location | `{"nome":"Cantina"}` | Nome obbligatorio e univoco |
| Recensione | `{"beer_id":12,"voto":4,"commento":"Finale secco"}` | beer_id e voto intero da 1 a 5 obbligatori. PATCH accetta solo voto e commento |
| Utente | `{"username":"anna","password":"sostituire-con-password-unica","ruolo":"utente"}` | username univoco 1–100 caratteri, password 12–256, ruolo facoltativo utente (default) o admin |

## Esempio da terminale

```sh
BASE=https://birre.example.org/api
curl -H 'Content-Type: application/json' -d '{"username":"anna","password":"sostituire-con-password-unica"}' "$BASE/auth/login"
TOKEN='inserire-il-token-ricevuto'
curl "$BASE/beers?q=rossa"
curl -X PATCH -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"prezzo_acquisto":5.4}' "$BASE/beers/12"
```

## Errori

Le risposte di errore usano la proprietà error, con campi per gli errori di validazione. 400 indica input non valido, 401 login o token non valido, 403 permesso amministrativo richiesto, 404 percorso o record assente oppure non modificabile dall'autore corrente, 409 duplicato, 413 corpo eccessivo, 422 riferimento inesistente, 429 troppi tentativi, 500 errore interno e 503 database non raggiungibile.

## Foto delle birre

Inviare `POST /api/photos` con autenticazione e un unico campo file `foto` in multipart/form-data. In Postman selezionare Body → form-data → File e lasciare al client la generazione del Content-Type con il boundary.

```sh
curl -H "Authorization: Bearer $TOKEN" -F "foto=@/percorso/birra.jpg" "$BASE/photos"
```

La risposta 201 per una foto 1200 × 1800 con impostazioni predefinite sarà simile a

```json
{"foto_path":"/foto/68b1a807-6174-4453-8c09-698c471af561.webp","width":333,"height":500,"size":24512}
```

size è in byte. Il server corregge l'orientamento, mantiene le proporzioni entro WIDTH × HEIGHT, evita ingrandimenti e ritagli e applica QUALITY alla conversione WebP. Il file è subito accessibile tramite GET sul percorso restituito, senza prefisso /api e senza token.

Per associarlo alla birra copiare solo foto_path nel JSON di POST /api/beers oppure PATCH /api/beers/12. L'upload da solo non modifica il database.

Gli errori includono 400 per campo errato o mancante, 401 senza token valido, 413 oltre MAX_UPLOAD_MB, 415 per formati diversi da JPEG, PNG o WebP o invio senza multipart, 422 per immagini illeggibili o oltre 40 megapixel.

## Lettura di codici a barre e QR

`POST /api/photos/scan` richiede autenticazione. In Postman selezionare **Body → form-data**, aggiungere la chiave **foto** di tipo **File** e scegliere una foto JPEG, PNG o WebP. Lasciare che Postman imposti Content-Type e boundary. Valgono gli stessi limiti di POST /api/photos.

```sh
# BASE termina con /api
curl -H "Authorization: Bearer $TOKEN" -F "foto=@/percorso/etichetta.jpg" "$BASE/photos/scan"
```

La risposta 200 contiene un solo risultato, il primo riconosciuto. Due possibili risposte sono

```json
{"tipo":"barcode","formato":"EAN-13","codice":"4006381333931"}
```

```json
{"tipo":"qrcode","formato":"QRCode","codice":"https://example.org/birra?id=001&lang=it"}
```

Mantenere codice come stringa per preservare gli zeri iniziali. Per cercare una birra usare una seconda richiesta, per esempio `GET /api/beers?codice=4006381333931`. Per testi QR usare URLSearchParams per codificare i caratteri speciali. Il campo codice delle birre ammette al massimo 250 caratteri, anche quando il QR contiene un testo più lungo.

Il server legge la foto in memoria senza archiviarla, aprire link o modificare il database. Risponde con 400 per campo errato o mancante, 401 senza token valido, 413 oltre il limite di peso, 415 per formato non supportato e 422 per foto illeggibile, oltre 40 megapixel o senza codice riconoscibile. Inquadrare un solo codice intero, con margini visibili e senza riflessi.

### Inserimento di una birra con nuovo birrificio o location

Nel frontend, i pulsanti `+` del dialog `dialog-beers` aprono rispettivamente `dialog-breweries` e `dialog-locations`. La finestra della birra resta montata con i campi e il file selezionato. Chiudendo la finestra secondaria si torna alla birra.

Il salvataggio secondario esegue subito `POST /api/breweries` o `POST /api/locations`. Il menu seleziona l’ID restituito, che verrà inviato come `birrificio_id` o `location_id` con `POST /api/beers`. Se si annulla la birra, le voci già salvate restano disponibili nel catalogo.

### Modifica di birrifici e location

Nell’area personale gli amministratori trovano **Gestione utenti**, **Gestione location**, **Gestione birrificio** e **Gestione birre**. Le ultime tre finestre offrono un pulsante **Aggiungi** e un selettore con ricerca per modificare una voce esistente. Cerca la voce per nome, selezionala e premi **Salva** dopo aver corretto i dati. Le modifiche si applicano a tutte le birre collegate allo stesso ID.

Il modulo invia i soli campi cambiati. Per esempio, `PATCH /api/breweries/7` con `{"citta":null,"nazione":"Italia"}` elimina la città e conserva il nome. Per rinominare una location usa `PATCH /api/locations/4` con `{"nome":"Enoteca Centrale"}`. Un utente ordinario può aggiungere voci e riceve 403 se prova a modificarle.
