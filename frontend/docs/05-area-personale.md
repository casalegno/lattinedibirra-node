# 5 · Accesso, moduli e recensioni

[Indice](README.md) · [Lezione precedente](04-catalogo.md) · [Lezione successiva](06-verifica.md)

**Obiettivo.** Passare da una scheda pubblica a una recensione autenticata, poi creare birrificio, location e birra. Per provare gli inserimenti usa il database di esercizio. Le richieste simulate del capitolo successivo permettono anche di verificare la UI senza inserire righe.

## Passo 1 · Decidi dove conservare lo stato

Apri [App.jsx](../src/App.jsx#L42). Prima di scrivere il JSX disegna su carta le transizioni.

```text
Catalogo → clic su una birra → detail → login → detail con recensioni
Catalogo → Accedi            → login  → account → breweries o locations
Catalogo → Leggi codice → birra trovata → detail
Catalogo → Leggi codice → codice assente → Aggiungi birra → login → beers
```

Con una sessione valida salti il login. Una sola variabile `page` indica la finestra aperta. La stringa vuota chiude tutto. `current` contiene la birra, `destination` la schermata da ripristinare dopo il login. Se azzerassi `current` quando mostri il login, perderesti la birra da commentare.

| Stato | Chi lo possiede | Motivo |
| --- | --- | --- |
| `user`, `current`, `page`, `destination` | App | Servono a più componenti |
| `busy`, `error`, `notice` | App | Ogni modulo offre lo stesso comportamento durante un invio |
| `rating`, `comment`, `published` | Reviews | Riguardano soltanto la scheda aperta |
| `code`, `uploaded` | BeerForm | Servono solo durante la creazione della birra |

Sostituisci gradualmente il dialog provvisorio con quello di `App.jsx`. Trascrivi `open`, `detail` e `logout`. Poi scrivi `run(action)`. Questa funzione imposta `busy`, aspetta la Promise, mostra eventuali errori e in `finally` riabilita i pulsanti. `run` riceve una funzione da eseguire, ad esempio `run(async () => { … })`.

## Passo 2 · Autentica l'utente

1. In [LoginForm.jsx](../src/components/account/LoginForm.jsx) collega `onSubmit` al form. Chiama `preventDefault()` per mantenere la pagina. Leggi `new FormData(event.currentTarget)` prima delle operazioni asincrone.
2. Estrai `username` e `password`. Applica `trim()` solo al nome. Passa a `api('auth/login', credentials, false)` un oggetto JSON con queste due proprietà. Il terzo argomento rende pubblica la richiesta.
3. In [client.js](../src/services/client.js) aggiungi `X-Session: cookie` alle richieste. Con `credentials: 'same-origin'` il browser può ricevere e inviare cookie alla stessa origine. In locale Vite inoltra /api al backend. Nel container lo fa Nginx.
4. Dopo il login attendi `api('auth/me')` e passa il profilo a `onLogin`. In [App.jsx](../src/App.jsx) aggiorna `user` e apri la destinazione richiesta. Al caricamento chiama `api('auth/me', undefined, false)`. Il terzo argomento evita l'avviso di sessione scaduta per chi visita il sito senza aver mai eseguito il login.
5. In [Account.jsx](../src/components/account/Account.jsx) genera i pulsanti dall'oggetto `actions`. Il ruolo decide l'etichetta. Il server resta responsabile dei permessi.

**Prova.** Da visitatore scegli «Leggi codice», cerca un codice assente e conferma «Aggiungi birra». Dopo il login dovrai trovarti direttamente nel modulo. Verifica anche «Esci». Il cookie deve sparire e le preferite devono rimanere disponibili.

### Come nasce e come viene letta la sessione

1. **Creazione.** In [http.js](../../backend/src/http.js), dopo la verifica della password, `jwt.sign` firma un token con l'ID utente e la scadenza. La password resta fuori dal cookie. Il server converte `SESSION_DAYS` in secondi per il JWT e in millisecondi per `res.cookie`. Dieci giorni equivalgono a 864 000 secondi.
2. **Salvataggio.** Express invia l'intestazione `Set-Cookie` con nome `birre_session` e durata `Max-Age`. Il browser la salva nel proprio profilo. `HttpOnly` impedisce al codice React di leggere il valore. `SameSite=Lax` limita l'invio da altri siti. Su HTTPS il server aggiunge `Secure`.
3. **Lettura.** Alla riapertura il browser allega automaticamente l'intestazione `Cookie` a `GET /api/auth/me`. Sul server `readCookie` estrae il JWT, `jwt.verify` verifica firma e scadenza e Prisma rilegge l'utente con il ruolo attuale. React riceve il profilo. Senza sessione valida si resta visitatori.
4. **Uscita.** Il pulsante Esci chiama `POST /api/auth/logout`. Express usa `clearCookie` con lo stesso nome e percorso e una data già trascorsa. Il browser elimina la voce e React chiude i moduli privati.

Per controllare la durata in Chrome apri gli strumenti sviluppatore, poi **Application → Cookies → dominio della webapp**. Cerca `birre_session` e verifica la scadenza e il percorso `/api`. Chiudi e riapri Chrome con lo stesso profilo per verificare il ripristino. Evita di condividere il valore del cookie.

## Passo 3 · Aggiungi le recensioni

Scrivi [StarRating.jsx](../src/components/reviews/StarRating.jsx) con cinque pulsanti `type="button"`. Al clic passa al genitore un numero da 1 a 5 tramite `onChange(n)`. Con `value = 3` le prime tre stelle risultano colorate perché la condizione è `n <= value`.

In [Reviews.jsx](../src/components/reviews/Reviews.jsx) carica `reviews?beer_id=` seguito dall'ID, usando `useRequest`. Collega `value` e `onChange` della textarea a `comment` e `setComment`. Disabilita l'invio finché il voto è zero o il testo contiene soltanto spazi.

**Estratto della pubblicazione** da inserire nel gestore asincrono del modulo.

```jsx
// Il backend identifica l'autore dal token.
const row = await api('reviews', {
  beer_id: beerId,
  voto: rating,
  commento: comment.trim(),
})
// La funzione riceve la lista precedente e crea un array con la nuova recensione in testa.
setPublished(previous => [row, ...previous])
// Solo dopo la conferma cancelliamo voto e testo.
setRating(0)
setComment('')
```

Ripristina l'import e il ramo autenticato di [BeerDetail.jsx](../src/components/catalog/BeerDetail.jsx). Dopo la pubblicazione verifica che la recensione compaia subito e rimanga presente alla riapertura, quando viene riletta dal server.

## Passo 4 · Costruisci un modulo riutilizzabile

In [EntryForm.jsx](../src/components/forms/EntryForm.jsx) scrivi una volta sola il campo nome e il pulsante Salva. Inserisci `{children}` tra i due. I campi aggiuntivi arrivano dai componenti figli. Alla conferma, copia in `data` solo le stringhe non vuote, esegui `prepare` se presente, poi invia la POST a `resource`.

| Modulo | Destinazione | Prova minima |
| --- | --- | --- |
| [LocationForm.jsx](../src/components/forms/LocationForm.jsx) | `POST /api/locations` | `{"nome":"Cantina di prova"}` |
| [BreweryForm.jsx](../src/components/forms/BreweryForm.jsx) | `POST /api/breweries` | `{"nome":"Aurora","citta":"Torino","nazione":"Italia"}` |
| [BeerForm.jsx](../src/components/forms/BeerForm.jsx) | `POST /api/beers` | `{"nome":"Aurora Rossa"}` |

Inizia da LocationForm, che riusa direttamente il nome. Aggiungi città e nazione in BreweryForm. Nel menu personale verifica i due salvataggi prima di implementare la birra. Un 409 indica che hai scelto un nome o un codice già presente.

## Passo 5 · Completa la birra e le due operazioni fotografiche

In [BeerForm.jsx](../src/components/forms/BeerForm.jsx) costruisci prima i menu con `Promise.all`. Ogni opzione visualizza il nome ma invia l'ID. Per gli stili omonimi mostra anche EBC. Scegli i record creati al passo 4.

Nel metodo `prepare` converti in numeri solo `birrificio_id`, `location_id`, `stile_id`, `abv` e `prezzo_acquisto` presenti. Il codice deve restare stringa.

```json
{
  "nome": "Aurora Rossa",
  "birrificio_id": 7,
  "location_id": 2,
  "abv": 0,
  "prezzo_acquisto": 2.95,
  "codice": "00123456"
}
```

Sostituisci gli ID di esempio con quelli reali dell'ambiente di prova. Ora aggiungi i due selettori file.

| Azione | Chiamata | Effetto sul form |
| --- | --- | --- |
| Leggi codice da una foto | `sendPhoto(file, 'photos/scan')` | `setCode(codice)` aggiorna il campo testo. Un QR oltre 250 caratteri va segnalato |
| Foto della birra | `sendPhoto(file, 'photos')` durante il salvataggio | `data.foto_path` riceve la URL relativa. La successiva POST salva la birra |

Il primo valore deve aggiornare l'input visibile, quindi usa `useState`. Il secondo può restare in `useRef` perché serve soltanto per riutilizzare l'upload dopo una POST fallita. Quando cambia il file, azzera `uploaded.current`. Se interrompi la creazione dopo l'upload, la foto già salvata rimane sul volume.

## Passo 6 · Chiudi il ciclo

Confronta [App.jsx](../src/App.jsx#L162) con il tuo esercizio. Completa la mappa `forms`, il gestore `saved` e le notifiche temporanee. All'arrivo di una nuova birra aggiungila in testa, azzera i filtri e apri il dettaglio. `key={page}` fa ripartire il dialog al cambio di schermata. Controlla che il testo di una recensione non riappaia nel modulo di creazione.

[Verifica e pubblica →](06-verifica.md)

## Colore della birra e stile

[StyleColor.jsx](../src/components/forms/StyleColor.jsx) gestisce separatamente lo stile e la posizione del cursore. La scelta dello stile porta il cursore alla più vicina delle dodici tacche EBC. A parità di distanza prevale quella più chiara. Il riferimento EBC e SRM dello stile rimane visibile anche dopo una correzione manuale. Uno stile privo di EBC lascia invariata la scelta.

Per esempio, seleziona Pilsener tedesca (6 EBC, SRM 3) e sposta il cursore su 12 EBC. Il modulo conserva lo stile Pilsener e invia il campo colore come testo `12 EBC`. Il cursore iniziale propone 8 EBC ma il campo resta facoltativo finché non confermi il valore, muovi il cursore o scegli uno stile con EBC.
