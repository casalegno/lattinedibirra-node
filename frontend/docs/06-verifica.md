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

1. Nella radice del progetto riproduci il [Dockerfile](../../Dockerfile), il [.dockerignore](../../.dockerignore) e il [Compose](../../compose.yaml). Il target api genera Prisma, mentre web-build compila React e web serve i file con Nginx.
2. Mantieni il [template Nginx](../nginx.conf.template) nella cartella frontend. La porta interna API è 3000 e quella del web è 80.
3. Controlla che la rete reverse-proxy e il volume delle foto esistano già. Il container postgres resta esterno e deve essere raggiungibile sulla stessa rete.
4. Configura le variabili del capitolo 3 della [guida Portainer](../../portainer.md). Per le verifiche CLI usa un file .env nella radice.
5. Dalla radice esegui `docker compose config --quiet` e `docker compose build`. Scegli un solo metodo di avvio, Portainer oppure `docker compose up -d` dalla radice.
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
| Una richiesta protetta risponde 401 | Verifica scadenza e percorso del cookie birre_session senza condividerne il valore |
| Il server risponde 500 anche su health | Esegui db:check e verifica PGHOST e porta del database |
| Il proxy risponde 413 | Confronta il limite di Nginx con MAX_UPLOAD_MB |
| Il container risulta unhealthy | Confronta PORT nel container e porta dell'healthcheck |

[Torna all'indice del laboratorio](README.md)
