# 6 · Verifica e pubblicazione

[Indice](README.md) · [Lezione precedente](05-area-personale.md)

## Passo 1 · Prova prima il server

Nella cartella `backend` di esercizio ricostruisci i test [api.test.js](../../backend/test/api.test.js) e [photos.test.js](../../backend/test/photos.test.js). Usa `npm run db:check` per verificare la lettura delle tabelle. Esegui `npm test` e controlla quante prove risultano saltate.

Il test del catalogo usa `TEST_DATABASE_URL`. Se manca viene saltato. Per eseguirlo usa un database dedicato, già inizializzato con lo schema SQL. Il test crea record persistenti. I test delle foto simulano l'utente e usano immagini di prova.

## Passo 2 · Verifica il frontend

Riporta [smoke.mjs](../smoke.mjs) nella cartella `frontend`. Usa Chrome installato, il backend locale avviato e almeno una birra. Tieni aperto `npm run dev` sulla porta 5173. Da un secondo terminale, sempre in frontend, esegui

```sh
npm run build
npm test
```

La build produce `dist`. Il test Playwright apre la pagina di sviluppo, cattura due schermate e interagisce con i controlli reali. Il catalogo è letto dal backend. Login, profilo, recensioni, menu, scansione, upload e scritture vengono intercettati. Per verificare anche la persistenza ripeti l'inserimento manualmente sul database di esercizio e aggiorna la pagina.

| Prova manuale | Risultato da osservare |
| --- | --- |
| Cerca una parola con e senza accento | Stesse corrispondenze |
| Seleziona un cuore e ricarica la pagina | La preferita resta salvata |
| Apri la scheda e premi Escape | Torni ai risultati filtrati |
| Accedi dalla scheda e vota | Ritrovi la birra selezionata |
| Inserisci 0% e un codice con zeri iniziali | Entrambi vengono conservati |
| Scansiona una foto senza codice | Messaggio di errore, modulo ancora compilato |
| Visualizza una birra priva di foto | Compare il disegno SVG della lezione 1 |
| Riduci la finestra a 390 px | Due colonne e nessuno scorrimento orizzontale |

## Passo 3 · Ricostruisci il deploy

1. Riproduci [Dockerfile backend](../../backend/Dockerfile), [.dockerignore backend](../../backend/.dockerignore) e [Compose backend](../../backend/compose.yaml). Genera Prisma nell'immagine, tieni il database esterno e monta il volume su `/app/data`.
2. Nel file ambiente del container backend usa `PORT=3000` per allinearti al controllo di salute. Con avvio locale il valore predefinito è 4000. PGHOST deve essere raggiungibile dal container.
3. Riproduci [Dockerfile frontend](../Dockerfile), [.dockerignore frontend](../.dockerignore), [configurazione Nginx](../nginx.conf.template) e [Compose frontend](../compose.yaml). Lo stadio Node compila React, Nginx serve il contenuto di `dist`.
4. Sul nodo Docker controlla `docker network inspect reverse-proxy` e `docker volume inspect lattinedibirra-data`. Se è una nuova installazione e manca il volume, crealo con `docker volume create lattinedibirra-data`. Se hai configurato DATA_VOLUME usa il nome corrispondente.
5. Dalle due cartelle esegui separatamente `docker compose config --quiet`. Per avviare gli stack sulla macchina di destinazione usa `docker compose up -d --build` prima nel backend e poi nel frontend. Verifica lo stato con `docker compose ps`. I file forniti non pubblicano porte sull'host.
6. In Nginx Proxy Manager configura il dominio HTTPS e instrada le richieste sulla rete esterna come indicato sotto. Il limite upload del proxy deve superare il peso massimo dell'immagine, per esempio 11 MiB per file da 10 MiB.

| Percorso sul dominio | Destinazione HTTP |
| --- | --- |
| `/api/` e `/foto/` | `lattinedibirra-api:3000` mantenendo il prefisso |
| `/health` se vuoi verificare il backend dal dominio | `lattinedibirra-api:3000` |
| Le altre richieste | `lattinedibirra-web:80` |

Le destinazioni dirette per le API mantengono un solo proxy davanti a Express. In caso di dubbi confronta le istruzioni nel [README del frontend](../README.md) e nel [README del backend](../../backend/docs/README.md).

## Se qualcosa non funziona

| Sintomo | Primo controllo |
| --- | --- |
| La pagina restituisce HTML invece dell'array JSON | Verifica il proxy e il prefisso `/api/` nel pannello Rete |
| `GET /beers` restituisce 404 | Usa `GET /api/beers` |
| Il login risponde 400 | Controlla Content-Type application/json e le proprietà username e password |
| Una richiesta protetta risponde 401 | Controlla sessione e intestazione Bearer senza condividere il token |
| Il server risponde 500 anche su health | Esegui db:check e verifica PGHOST e porta del database |
| Il proxy risponde 413 | Confronta il limite di Nginx con MAX_UPLOAD_MB |
| Il container risulta unhealthy | Confronta PORT nel container e porta dell'healthcheck |

[Torna all'indice del laboratorio](README.md)
