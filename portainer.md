# Lattine di Birra su Portainer

Questa guida usa **Portainer con Docker Standalone**. Un solo stack gestisce due container. Il [Dockerfile](Dockerfile) contiene gli stadi `api`, `web-build` e `web`. Il [compose.yaml](compose.yaml) seleziona i due stadi finali tramite `build.target`. Lo stadio intermedio compila React e termina. Vedi la [guida Docker ai target di build](https://docs.docker.com/reference/compose-file/build/#target).

```text
Browser → HTTPS → Nginx Proxy Manager
                    ├── /                → lattinedibirra-web:80
                    └── /api/ e /foto/   → lattinedibirra-api:3000
                                              ├── postgres:5432
                                              └── /app/data/foto
```

Il frontend include anche un proxy per `/api/` e `/foto/`. Per esporre `/health` dal dominio configura il percorso diretto del capitolo 5. Gli alias Docker restano gli stessi del deploy precedente. Le porte dei due servizi sono interne. PostgreSQL, Nginx Proxy Manager, la rete e il volume restano esterni allo stack.

## 1. Prima di sostituire i due stack

1. In Portainer seleziona l'ambiente Docker sul quale girano PostgreSQL e Nginx Proxy Manager. Apri **Networks → reverse-proxy**. Controlla che entrambi siano connessi e che il database sia raggiungibile con il nome `postgres`.
2. Apri il vecchio container API e controlla **Volumes** o **Inspect → Mounts**. Annota il nome esatto del volume collegato a `/app/data`. Se usi già `lattinedibirra-data`, riutilizzalo. Un altro nome farebbe apparire vuota la raccolta di foto. Se usi una directory host, trasferisci i dati nel volume prima del passaggio.
3. Solo per una prima installazione senza volume, apri **Volumes → Add volume**, scegli il driver locale e crea `lattinedibirra-data`. L'utente `node` del container deve poter scrivere in `foto/`. Il contenuto di `backend/data` del Mac non viene copiato durante la build.
4. Conserva una copia delle configurazioni dei vecchi stack e delle variabili. Verifica i backup del volume e del database. Il nuovo stack usa lo schema esistente e non lancia migrazioni. Non eseguire `db:init` per il deploy.
5. Prepara la nuova configurazione prima di fermare i vecchi servizi. Subito prima del passaggio ferma solo i vecchi container web e API. Evita due coppie attive con gli stessi alias DNS. Lascia attivi PostgreSQL, Nginx Proxy Manager e Portainer. Conserva i vecchi stack finché i test finali non sono riusciti.

## 2. Scegli come distribuire il codice

**Percorso A** usa il repository Git. È adatto se l'ambiente permette di costruire le immagini dal checkout. **Percorso B** usa immagini costruite in anticipo. È utile se Portainer non riesce a eseguire la build. Scegli un solo percorso.

### A. Repository Git

Portainer deve poter leggere sia il Compose sia i sorgenti. Il solo contenuto di compose.yaml nell'editor non comprende il Dockerfile e le cartelle da copiare. Vedi [Portainer, creazione di uno stack](https://docs.portainer.io/user/docker/stacks/add).

Prima di procedere, verifica su GitHub che il branch selezionato contenga **nella radice** `Dockerfile`, `compose.yaml`, `.dockerignore`, `backend/` e `frontend/`. Il branch di lavoro al momento della migrazione si chiama `singleDocker`. Se è ancora solo locale, pubblica il commit con le modifiche prima di selezionarlo. Se la migrazione è già stata integrata in `main`, seleziona `main`.

**Controllo dei file prima del push.** Verifica con `git status --short` e `git diff --cached --stat` quali modifiche verranno pubblicate. I file Docker nelle sottocartelle servono soltanto per i deploy separati. Dopo il collaudo puoi rimuovere Dockerfile, compose.yaml e .dockerignore da backend e frontend se i vecchi stack non li usano più. Mantieni frontend/nginx.conf.template. Evita credenziali, fotografie e dump. Nel repository è già tracciato un dump SQL sotto `backend/db`. Il [.dockerignore](.dockerignore) lo esclude dalla build, ma Portainer scarica il repository. Valuta il contenuto e la visibilità del repository prima di distribuirlo.

1. In Portainer apri **Stacks → Add stack**. Assegna il nome `lattinedibirra` e seleziona **Repository**.
2. Compila i campi della tabella. Se GitHub richiede autenticazione, usa credenziali con accesso in lettura al repository. Evita di inserire il token nella URL.
3. Imposta le variabili del capitolo 3 prima di premere **Deploy the stack**.

| Campo | Valore |
| --- | --- |
| Name | `lattinedibirra` |
| Repository URL | `https://github.com/casalegno/lattinedibirra-node.git` |
| Repository reference | `refs/heads/singleDocker` se pubblicato, oppure `refs/heads/main` dopo il merge |
| Compose path | `compose.yaml` |
| Additional paths | Lascia vuoto |

Se la build fallisce con errori di contesto o Dockerfile assente, ricontrolla branch e percorso. Se la build non è disponibile nell'ambiente, passa al percorso B.

### B. Web editor con immagini già pronte

Sul **nodo Docker gestito da Portainer**, da un checkout aggiornato nella radice di `lattineDiBirra`, esegui

```sh
docker build --target api -t lattinedibirra-api:v1 .
docker build --target web -t lattinedibirra-web:v1 .
```

Il punto finale è la radice del progetto. Le immagini costruite sul Mac non compaiono automaticamente su un server remoto. In quel caso pubblicale in un registry accessibile al nodo con l'architettura giusta e usa i riferimenti completi.

In **Stacks → Add stack → Web editor** assegna `lattinedibirra` come nome e incolla [compose.yaml](compose.yaml). Soltanto nella copia dell'editor sostituisci ciascun blocco `build:` comprese le righe `context` e `target` con la riga `image` corrispondente. Mantieni tutte le altre impostazioni. Ecco un estratto delle sole righe da ottenere.

```yaml
services:
  api:
    image: lattinedibirra-api:v1
    # Qui restano restart, init, environment, volumes, networks e healthcheck.
  web:
    image: lattinedibirra-web:v1
    # Qui restano restart, environment e networks.
```

Con immagini presenti soltanto sul nodo lascia disattivata l'opzione di pull forzato. Passa al capitolo 3. Per aggiornare in seguito crea tag nuovi, ad esempio `v2`, e aggiorna le due righe image. Conserva i tag precedenti per il ripristino.

## 3. Variabili dello stack

Apri **Environment variables** nella schermata dello stack. Con **Add an environment variable** aggiungi le coppie nome e valore. Puoi usare la modalità avanzata per inserire più righe. Le variabili vengono sostituite nel Compose e inoltrate ai rispettivi servizi. Non serve avere `backend/.env` su GitHub. Il file locale continua a servire per lo sviluppo con Node.

| Variabile | Valore o indicazione |
| --- | --- |
| PGDATABASE | Nome effettivo del database esistente. Default `birre` |
| PGUSER | Ruolo PostgreSQL dell'app. Default `birre` |
| PGPASSWORD | Password del ruolo PostgreSQL, distinta da quella di accesso alla webapp |
| JWT_SECRET | Segreto dell'API di almeno 32 caratteri. Campo necessario |
| SESSION_DAYS | Durata della sessione in giorni, da 1 a 400. Predefinito 10 |
| DOCKER_PGHOST | `postgres`, nome DNS sulla rete condivisa |
| DOCKER_PGPORT | `5432`, porta interna del database |
| DATA_VOLUME | Nome del volume esistente. Default `lattinedibirra-data` |
| API_HOST | `lattinedibirra-api:3000`, senza protocollo |
| WIDTH e HEIGHT | Due variabili separate, predefinite a `500` |
| QUALITY | `80` |
| MAX_UPLOAD_MB | `10` |
| DATABASE_URL | Facoltativa. Omettila se usi i campi PG. Se valorizzata ha precedenza su questi campi |

Per una prima installazione genera il valore di JWT_SECRET con `openssl rand -hex 32`. Se stai migrando puoi riusare quello precedente per mantenere le sessioni valide. Cambiandolo sarà necessario accedere nuovamente. Limita l'accesso allo stack perché le variabili sono ispezionabili dagli amministratori.

Il servizio API imposta `PORT=3000`. Per il database del container non usare `localhost`. Se importi variabili dal file di sviluppo controlla soprattutto DATABASE_URL e le credenziali. Il web riceve soltanto API_HOST dalle variabili di configurazione dello stack.

## 4. Avvia e controlla i servizi

Dopo aver fermato la vecchia coppia web/API, premi **Deploy the stack**. Apri lo stack e cerca i servizi `api` e `web`. I nomi completi possono contenere il prefisso dello stack e un numero.

- **api** deve passare da `starting` a `healthy`. L'healthcheck esegue una richiesta locale a `/health` che verifica anche PostgreSQL.
- **web** può restare `running`. Verifica che il catalogo risponda con i test seguenti.

Nel container API apri **Console**, scegli `/bin/sh` e premi **Connect**. Esegui

```sh
node -e "require('node:dns').lookup('postgres',console.log)"
npm run db:check
node -e "fetch('http://127.0.0.1:3000/health').then(async r=>console.log(r.status,await r.text()))"
```

Verifica che il nome postgres si risolva, che i sei modelli restituiscano OK e che l'ultima risposta sia `200 {"ok":true}`.

Nella console `/bin/sh` del container web controlla prima il collegamento diretto e poi il proxy incluso nell'immagine.

```sh
wget -qO- http://lattinedibirra-api:3000/health
wget -qO- 'http://127.0.0.1/api/beers?limit=1'
```

La prima richiesta deve restituire JSON con `ok` uguale a `true`. La seconda deve restituire un array JSON anche quando il catalogo è vuoto.

## 5. Nginx Proxy Manager

Modifica il Proxy Host del dominio esistente oppure creane uno in **Hosts → Proxy Hosts**. Usa lo schema `http`, Forward Hostname `lattinedibirra-web` e Forward Port `80`. Attiva il certificato TLS e Force SSL. HTTPS permette di usare la fotocamera anche sullo smartphone.

Per lasciare un solo proxy davanti a Express, configura le Custom Locations che seguono. Mantieni il percorso originale, inclusi i prefissi.

| Location | Scheme | Forward Hostname | Forward Port |
| --- | --- | --- | --- |
| `/api/` | http | lattinedibirra-api | 3000 |
| `/foto/` | http | lattinedibirra-api | 3000 |
| `/health` | http | lattinedibirra-api | 3000 |

Per il limite predefinito da 10 MiB consenti il margine del corpo multipart nelle impostazioni avanzate del Proxy Host.

```nginx
client_max_body_size 11m;
```

Senza le Custom Locations il [proxy web](frontend/nginx.conf.template) inoltra le richieste /api/ e /foto/. Per /health il web restituisce la pagina React se manca il percorso diretto. Con due proxy il limite di login per IP potrebbe essere condiviso tra utenti diversi. Se aumenti MAX_UPLOAD_MB allinea i limiti di entrambi i proxy utilizzati.

Apri il dominio, controlla `/health`, `/api/beers?limit=1` e una foto già registrata. Prova il login. Dopo il cambio di container, se Nginx Proxy Manager continua a puntare a un vecchio indirizzo IP, salva nuovamente il Proxy Host e ripeti i controlli.

## 6. Aggiornamenti e ripristino

Per lo stack Git pubblica la revisione sul branch configurato, poi in Portainer apri lo stack e usa **Pull and redeploy** se disponibile. Controlla nei log che le immagini siano state ricostruite. Il download del repository e la ricostruzione delle immagini sono operazioni distinte. Se lo stack riutilizza immagini precedenti usa il percorso B con tag versionati.

Per tornare ai due stack precedenti, ferma prima i nuovi servizi web e API, quindi riavvia quelli precedenti con il volume e le variabili originali. Non eliminare il volume, la rete o il container postgres. Evita `docker compose down -v` durante la migrazione.

| Sintomo | Verifica |
| --- | --- |
| Build assente o Dockerfile non trovato | Controlla che la radice del branch selezionato contenga entrambi i file. Usa il percorso B se necessario |
| Volume esterno mancante | Verifica il nome esatto sotto Volumes e il valore DATA_VOLUME |
| API unhealthy | Leggi logs e healthcheck. Controlla host postgres, credenziali e DATABASE_URL |
| Web risponde 502 | Dal web prova la chiamata diretta all'alias API. Verifica rete e porta interna |
| API restituisce HTML | Controlla la location /api/ e che la configurazione Nginx sia stata aggiornata |
| Foto mancanti | Controlla il volume montato in /app/data, la cartella foto e i permessi di UID 1000 |
| Upload restituisce 413 | Confronta il limite del proxy con MAX_UPLOAD_MB |

## Verifica facoltativa da terminale

Se preferisci eseguire una prova separata su un host con Docker Compose, configura un file `.env` nella radice con i valori del capitolo 3. La radice è anche la directory da cui eseguire i comandi. Usa solo `config --quiet` se non vuoi stampare le credenziali.

```sh
docker compose config --quiet
docker compose build
```

Per il deploy Portainer fermati qui con la CLI. Avviare anche `docker compose up` da un altro progetto sullo stesso host creerebbe una seconda coppia con gli stessi alias.

