# Photos 
Implementato nel backend l’API per il caricamento e il ridimensionamento delle immagini utilizzando Multer e Sharp.

## 1. Configurazione .env
Ho utilizzato le variabili che avevi già predisposto, aggiungendo un limite per il caricamento.
```env
WIDTH=500
HEIGHT=500
QUALITY=80
MAX_UPLOAD_MB=10
```
Il ridimensionamento mantiene le proporzioni originali, senza deformazioni o ritagli.
Immagine originale	Risultato
1200 × 1800	333 × 500
1920 × 1080	500 × 281
1000 × 1000	500 × 500
300 × 400	300 × 400

Le immagini vengono convertite in WebP e salvate in backend/data/foto/ con un nome univoco.
2. Chiamata API
POST /api/photos

Richiede autenticazione Bearer Token.

In Postman seleziona Body → form-data e configura il campo seguente.
Key	Tipo	Value
foto	File	Seleziona immagine


Formati accettati JPEG, PNG e WebP.
3. Risposta
{
  "foto_path": "/foto/68b1a807-6174-4453-8c09-698c471af561.webp",
  "width": 333,
  "height": 500,
  "size": 24512
}
Potrai utilizzare direttamente foto_path nella chiamata di creazione o modifica della birra.

Ho reso pubblica la visualizzazione delle immagini tramite GET /foto/nomefile.webp, coerentemente con il catalogo pubblico.
4. File aggiornati
- src/photos.js — caricamento, validazione e ridimensionamento.
- src/http.js — nuove rotte.
- .env.example — configurazione.
- docs/API.md e docs/README.md — documentazione.
- test/photos.test.js — test automatici.
Test superati, compresi autenticazione, ridimensionamento, download e rifiuto dei file non validi.

Restano due segnalazioni npm di gravità moderata relative a Nodemon, dipendenza di sviluppo.

Riavvia il server con npm run dev per caricare le modifiche. Il tuo .env è rimasto invariato.
## Scansione senza salvataggio

Per ottenere il valore di un codice a barre o QR da una foto usare [POST /api/photos/scan](API.md#lettura-di-codici-a-barre-e-qr). Il lettore ZXing funziona localmente e usa una copia in memoria con lato massimo di 2400 pixel, indipendentemente da WIDTH, HEIGHT e QUALITY.
