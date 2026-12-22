# Lattine di Birra · Frontend

[Guida passo passo al progetto](docs/README.md) · [Come vengono disegnate le lattine SVG](docs/01-lattine-svg.md)

Webapp React 19 e Vite. Con il backend attivo eseguire dalla cartella frontend

```sh
npm ci
npm run dev
```

Aprire http://127.0.0.1:5173. Il proxy di sviluppo usa http://127.0.0.1:4000 per /api e /foto. Per una porta diversa usare ad esempio `API_TARGET=http://127.0.0.1:3000 npm run dev`.

Il catalogo legge l'elenco pubblico a pagine di 100 record. Le schede usano gli stessi dati. Le lattine illustrate sostituiscono le foto mancanti. Le preferite restano nel browser, condivise tra gli account dello stesso profilo. La sessione resta attiva alla riapertura del browser tramite un [cookie HttpOnly](docs/05-area-personale.md). La durata predefinita è di 10 giorni dal login.

Accedere con un account esistente. Premere il nome utente per aggiungere birrifici, location e birre. Creare prima le voci che si desidera selezionare nel modulo birra. Si può leggere il codice da una foto e allegare una foto separata per il catalogo. Per commentare aprire la scheda, selezionare le stelle e scrivere il testo. Utenti e amministratori condividono queste funzioni.

## Come leggere il frontend React

1. Partire da `index.html`. Il browser esegue `src/main.jsx`, che collega React al nodo HTML con id app.
2. In `src/App.jsx` seguire lo stato condiviso e il passaggio delle proprietà ai componenti. Per esempio, aprendo una birra il componente BeerCard chiama onDetail e App mostra BeerDetail nel Dialog.
3. In `src/components/` ogni cartella raccoglie una parte dell'interfaccia.

| Cartella | Componenti e responsabilità |
| --- | --- |
| layout | Header per la navigazione e Dialog per le finestre |
| catalog | Catalog, Filters, BeerCard, BeerDetail e Can per il catalogo e le illustrazioni |
| account | LoginForm e Account per accesso e menu personale |
| forms | EntryForm per la logica comune, BeerForm, BreweryForm e LocationForm per gli inserimenti |
| reviews | Reviews e StarRating per commenti e voto |

La logica separata dalla grafica si trova in `src/hooks/useCatalog.js` (filtri e preferite), `src/hooks/useRequest.js` (letture asincrone), `src/services/client.js` (API e sessione) e `src/utils/format.js` (date, gradazione e formato). Il foglio globale `style.css` contiene le regole responsive.

## Verifiche

`npm run build` genera dist. Con Chrome installato, server Vite avviato sulla porta 5173 e almeno una birra registrata, usare `npm test`. Il test apre una sessione isolata, legge il catalogo pubblico e simula login e scritture. Le schermate di prova vengono salvate nella cartella temporanea del sistema.

## Container

Per lo [stack unico Portainer](../portainer.md) usa il [Compose della radice](../compose.yaml). Il web ascolta sulla porta interna 80 e inoltra /api/ e /foto/ verso lattinedibirra-api:3000. Per /health configura una Custom Location diretta verso l'API. I file della sottocartella servono solo per l'avvio separato.

In Nginx Proxy Manager indirizzare il dominio a lattinedibirra-web sulla porta HTTP 80, con TLS sul dominio. Configurare due custom location /api/ e /foto/ direttamente verso lattinedibirra-api sulla porta HTTP 3000 per conservare un singolo proxy davanti ad Express e il limite di login per IP. Consentire richieste di almeno 11 MiB per i file da 10 MiB. Senza custom location il proxy incluso nel frontend inoltra comunque queste richieste, ma il backend può applicare il limite di login all'intero proxy. Il Compose non pubblica porte.

## Leggi codice

Nel catalogo scegli **Leggi codice** e consenti l'accesso alla fotocamera. Il browser richiede HTTPS o localhost. Da telefono un indirizzo HTTP della rete locale può impedire l'accesso alla fotocamera. In alternativa digita il codice a mano.

[BarcodeScanner.jsx](src/components/catalog/BarcodeScanner.jsx) avvia la fotocamera posteriore se disponibile. [barcode.js](src/services/barcode.js) decodifica i fotogrammi localmente con ZXing. Solo il codice viene inviato alla ricerca pubblica, indipendentemente da filtri e preferite.

Se il server trova la birra si apre la scheda. Se il codice manca puoi confermare l'inserimento e accedere, se necessario. Il codice resta modificabile nel modulo. Per registrare una birra senza codice usa il menu personale.

Esegui `node scanner.test.mjs` con Chrome installato per simulare il flusso video e le API. Il test avvia autonomamente un server temporaneo.
