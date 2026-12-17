# Lattine di Birra

Backend REST Node.js 22, Express e Prisma per PostgreSQL esterno. Il frontend è previsto in una fase successiva. Vedi [API ed esempi](API.md).

## Configurazione

Eseguire i comandi da backend. Copiare .env.example in .env e compilare PGHOST, PGPORT, PGDATABASE, PGUSER e PGPASSWORD. Dal container localhost indica il container stesso. Per opzioni TLS usare DATABASE_URL con credenziali codificate per URL. Ha precedenza sui campi PG*. Impostare JWT_SECRET con il risultato di `openssl rand -hex 32`. Non versionare .env.

Se PostgreSQL locale accetta connessioni senza password, lasciare `PGPASSWORD=` vuoto oppure omettere la variabile.

## Database già popolato

```sh
npm ci
npm run db:generate
npm run db:check
npm run db:inspect
```

Il controllo legge al massimo una riga per tabella senza stampare dati. L'ispezione stampa lo schema rilevato senza sovrascrivere prisma/schema.prisma. Confrontarlo con il modello locale prima di intervenire. Il server non esegue migrazioni. I CHECK su ruoli e voti e l'indice parziale su codice restano gestiti in SQL.

Solo per inizializzare un database vuoto usare `npm run db:init`. Esegue db/init.sql tramite Prisma, inserisce 14 stili e include ALTER per vecchie versioni, tra cui la rimozione del vincolo univoco sul solo nome dello stile. Su database storici valutare prima le differenze e fare un backup. Evitare db push e reset sui dati reali. Per esplorare i dati localmente usare `npm run db:studio` in ambiente fidato.

## Avvio

```sh
npm run dev
# oppure
npm start
```

Il processo usa PORT oppure 4000 in locale. Il Compose imposta direttamente PORT=3000 nel container. Per creare un amministratore da terminale Bash senza scrivere la password nella cronologia usare

```bash
export ADMIN_USERNAME=admin
read -rs -p "Password admin (almeno 12 caratteri) " ADMIN_PASSWORD
export ADMIN_PASSWORD
npm run db:admin
unset ADMIN_PASSWORD ADMIN_USERNAME
```

Il comando inserisce un nuovo account e non sostituisce utenti esistenti. Autenticazione locale scrypt con sale e digest esadecimali. Il login accetta anche base64 con N 16384, 32768 o 65536, r 8 e p 1. Verificare la codifica dei vecchi account prima del passaggio. Il progetto non integra Keycloak.

## Portainer e Dockhand

Sul nodo Docker verificare la rete esistente e preparare una volta il volume esterno, adattando il nome se si cambia DATA_VOLUME.

```sh
docker network inspect reverse-proxy
docker volume create lattinedibirra-data
docker compose build
docker compose run --rm server npm run db:check
docker compose up -d
docker compose ps
```

Distribuire lo stack dalla directory backend con .env disponibile sul nodo di deploy. Se il gestore non supporta la build, preparare l'immagine sul nodo o in un registry, impostare BACKEND_IMAGE e rimuovere build dal Compose dello stack. Con variabili inserite solo nella UI sostituire env_file con environment che inoltri PG*, JWT_SECRET o DATABASE_URL e JWT_SECRET. Per creare il primo admin dal nodo usare gli export sopra e sostituire il comando npm con `docker compose run --rm -e ADMIN_USERNAME -e ADMIN_PASSWORD server npm run db:admin`.

In Nginx Proxy Manager configurare un Proxy Host HTTPS, destinazione HTTP, hostname lattinedibirra-api e porta 3000. Mantenere i percorsi /api e /health. Nessuna porta pubblicata sull'host. Il server considera attendibile un proxy per il limite di login. Verificare gli header inoltrati e limitare l'accesso alla rete a container fidati.

Il volume è montato in /app/data. Garantire scrittura all'utente node (UID 1000) su foto/ e includere il volume nei backup. Il proxy deve inoltrare anche /foto/ e accettare richieste più grandi del limite del file per includere i dati multipart. La cartella locale data non viene copiata nel volume automaticamente.

## Test

Usare un database di prova separato già inizializzato con db:init. Eseguire `TEST_DATABASE_URL='postgresql://...' npm test`. Il test crea record che restano nel database. Senza questa variabile viene saltato.

## Foto delle birre

Impostare WIDTH e HEIGHT (da 1 a 8192 pixel, predefiniti 500), QUALITY (da 1 a 100, predefinito 80) e MAX_UPLOAD_MB (da 1 a 50 MiB, predefinito 10). Riavviare Node dopo le modifiche o ricreare il container. Le impostazioni valgono per i nuovi caricamenti. Con il limite predefinito si può usare `client_max_body_size 11m;` in Nginx Proxy Manager.

[Caricamento foto](API.md#foto-delle-birre) con Multer e Sharp. I file in data/foto sono pubblici. Il server conserva solo il WebP generato. Cambiare foto o abbandonare la creazione della birra lascia il file sul volume.

## Collegamento dei container

Collegare postgres, lattinedibirra-api e lattinedibirra-web alla stessa rete esterna reverse-proxy. Il Compose del backend imposta la porta interna 3000 e usa postgres sulla porta interna 5432, anche quando il file .env locale contiene PGHOST=localhost. Si possono cambiare host e porta del database con DOCKER_PGHOST e DOCKER_PGPORT. Con DATABASE_URL valorizzata prevale la URL completa, che deve puntare al database raggiungibile da Docker.

Nel file .env dello stack backend impostare PGDATABASE, PGUSER e PGPASSWORD per il database del container postgres e un JWT_SECRET dedicato. Se il gestore usa solo variabili della UI, inoltrarle al servizio con environment e rimuovere env_file quando il file manca. Ricreare il servizio dopo aver modificato il Compose. Non inizializzare il database per risolvere un problema di rete.

Nella console del container API eseguire i controlli in ordine.

```sh
node -e "console.log(process.env.PORT, process.env.PGHOST, process.env.PGPORT, Boolean(process.env.DATABASE_URL))"
node -e "require('node:dns').lookup('postgres',console.log)"
npm run db:check
node -e "fetch('http://127.0.0.1:3000/health').then(async r=>console.log(r.status,await r.text()))"
```

Con i valori predefiniti attendersi 3000, postgres, 5432, false. Se la risoluzione DNS fallisce verificare la rete e l'alias. Un 5xx da /health indica che Node ha risposto ma la query di controllo non è riuscita. Nei log Prisma P1000 indica credenziali rifiutate, P1001 server irraggiungibile e P1003 database assente.

Nella console del container web verificare il collegamento diretto e il passaggio attraverso il suo Nginx.

```sh
wget -qO- http://lattinedibirra-api:3000/health
wget -qO- http://127.0.0.1/health
wget -qO- 'http://127.0.0.1/api/beers?limit=1'
```

Le prime due prove devono restituire JSON con ok uguale a true. Se arriva HTML, controllare che il frontend usi il template aggiornato. Se la prova diretta funziona e il proxy fallisce, controllare API_HOST e la configurazione generata in /etc/nginx/conf.d/default.conf. Dal dominio Nginx Proxy Manager deve inoltrare le richieste al web sulla porta 80, con eventuali percorsi diretti /api/ e /foto/ verso lattinedibirra-api sulla porta 3000 senza riscrivere il percorso.
