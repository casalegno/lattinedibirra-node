# Lattine di Birra

Backend REST Node.js 22, Express e Prisma per PostgreSQL esterno. Il frontend React è distribuito nello stesso stack. Vedi [API ed esempi](API.md) e [tutorial sui cookie di sessione](cookie.md).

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

## Richieste di accesso su un database esistente

Prisma descrive le tabelle ma la generazione del client non cambia PostgreSQL. Per un database già in uso verifica prima la struttura e il backup. Esegui una volta nel database dell'applicazione le sole istruzioni seguenti prima di attivare la nuova API. Non occorre rieseguire tutto init.sql.

```sql
BEGIN;
ALTER TABLE users ADD COLUMN IF NOT EXISTS numero TEXT;
CREATE TABLE IF NOT EXISTS access_requests (
    id SERIAL PRIMARY KEY,
    nome TEXT NOT NULL,
    numero TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMIT;
```

I vecchi utenti mantengono il valore NULL finché un amministratore compila il recapito. La tabella delle richieste non ha chiavi esterne. Per un database nuovo le definizioni sono già in [init.sql](../db/init.sql).

In locale esegui `npm run db:generate` dalla cartella backend e riavvia l'API. In Portainer ricostruisci e ridistribuisci API e web. Non sono richieste variabili aggiuntive. Vedi [flusso manuale e proposte per i messaggi](../../docs/messaggi.md).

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

Usa la [guida Portainer](../../portainer.md) e il [Compose unico](../../compose.yaml) nella radice di lattineDiBirra. L'API e il web sono due servizi separati. Per una verifica da terminale, configura le variabili Docker nella radice e dalla stessa cartella esegui

```sh
docker compose config --quiet
docker compose build
docker compose run --rm api npm run db:check
```

Per creare il primo amministratore da terminale dopo gli export indicati sopra usa `docker compose run --rm -e ADMIN_USERNAME -e ADMIN_PASSWORD api npm run db:admin`. Non avviare un secondo stack con gli stessi alias.

Il volume è montato in /app/data. Garantire scrittura all'utente node (UID 1000) su foto/ e includere il volume nei backup. Il proxy deve inoltrare anche /foto/ e accettare richieste più grandi del limite del file per includere i dati multipart. La cartella locale data non viene copiata nel volume automaticamente.

## Test

Usare un database di prova separato già inizializzato con db:init. Eseguire `TEST_DATABASE_URL='postgresql://...' npm test`. Il test crea record che restano nel database. Senza questa variabile viene saltato.

## Foto delle birre

Impostare WIDTH e HEIGHT (da 1 a 8192 pixel, predefiniti 500), QUALITY (da 1 a 100, predefinito 80) e MAX_UPLOAD_MB (da 1 a 50 MiB, predefinito 10). Riavviare Node dopo le modifiche o ricreare il container. Le impostazioni valgono per i nuovi caricamenti. Con il limite predefinito si può usare `client_max_body_size 11m;` in Nginx Proxy Manager.

[Caricamento foto](API.md#foto-delle-birre) con Multer e Sharp. I file in data/foto sono pubblici. Il server conserva solo il WebP generato. Cambiare foto o abbandonare la creazione della birra lascia il file sul volume.

## Collegamento dei container

Collegare postgres, lattinedibirra-api e lattinedibirra-web alla stessa rete esterna reverse-proxy. Il Compose del backend imposta la porta interna 3000 e usa postgres sulla porta interna 5432, anche quando il file .env locale contiene PGHOST=localhost. Si possono cambiare host e porta del database con DOCKER_PGHOST e DOCKER_PGPORT. Con DATABASE_URL valorizzata prevale la URL completa, che deve puntare al database raggiungibile da Docker.

In Portainer imposta le variabili dello stack seguendo la [guida](../../portainer.md). Il Compose le trasmette al servizio API. Il file backend/.env resta destinato allo sviluppo locale.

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
wget -qO- 'http://127.0.0.1/api/beers?limit=1'
```

La prima prova deve restituire JSON con ok uguale a true e la seconda un array JSON. Per /health dal dominio configura il percorso diretto verso l'API. Se la prova diretta funziona e il proxy fallisce, controllare API_HOST e la configurazione generata in /etc/nginx/conf.d/default.conf. Dal dominio Nginx Proxy Manager deve inoltrare le richieste al web sulla porta 80, con eventuali percorsi diretti /api/ e /foto/ verso lattinedibirra-api sulla porta 3000 senza riscrivere il percorso.
