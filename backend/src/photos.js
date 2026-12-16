/**
 * Come leggere questo modulo
 *
 * All'avvio Node esegue le importazioni e prepara le regole per le immagini.
 * Quando arriva una richiesta, Express esegue le funzioni registrate in http.js.
 * Seguiamo il viaggio di una foto attraverso queste due fasi.
 */

// 1. Gli strumenti che useremo

// require carica un modulo. Il prefisso node: identifica un modulo integrato in Node.js.
// Con le graffe estraiamo solo randomUUID, che genera un identificatore casuale per il file.
const { randomUUID } = require('node:crypto');

// mkdir crea la cartella e writeFile scrive i byte. Entrambe restituiscono una Promise,
// quindi possiamo usare await per aspettare che il disco abbia completato ogni operazione.
const { mkdir, writeFile } = require('node:fs/promises');

// Qui importiamo l'intero modulo. Useremo path.resolve per ottenere un percorso assoluto
// e path.join per comporre il percorso del file usando i separatori del sistema operativo.
const path = require('node:path');

// Multer legge le richieste multipart/form-data, il formato usato dai moduli HTML con file.
const multer = require('multer');

// Sharp decodifica l'immagine, ne corregge l'orientamento e produce il WebP ridimensionato.
const sharp = require('sharp');

// z raccoglie gli strumenti di Zod con cui descriviamo e verifichiamo la configurazione.
const { z } = require('zod');

// 2. Dalle variabili d'ambiente ai valori utilizzati da Sharp e Multer

// Le variabili d'ambiente arrivano come testo. coerce.number() converte ad esempio "500"
// nel numero 500. int(), min() e max() richiedono un intero tra 1 e 8192 inclusi.
// Per ora definiamo solo una regola, che riutilizzeremo per entrambe le dimensioni.
const dimension = z.coerce.number().int().min(1).max(8192);

// Leggi questa istruzione partendo da destra. z.object descrive le proprietà attese.
// Le graffe a sinistra estraggono dal risultato quattro costanti (destrutturazione).
const { WIDTH, HEIGHT, QUALITY, MAX_UPLOAD_MB } = z.object({
  // Larghezza massima in pixel. default(500) interviene se WIDTH è assente.
  WIDTH: dimension.default(500),

  // Altezza massima indipendente dalla larghezza. Possiamo quindi usare anche un rettangolo.
  HEIGHT: dimension.default(500),

  // La qualità WebP varia da 1 a 100. Il valore 80 regola la compressione e non indica
  // che il file finale occuperà l'80% dello spazio originale.
  QUALITY: z.coerce.number().int().min(1).max(100).default(80),

  // Limite del file in ingresso espresso in MiB. Il valore predefinito è 10.
  MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(50).default(10)

// parse applica le regole a process.env, già popolato durante il caricamento di db.js.
// Un valore fuori intervallo blocca l'avvio. Per rileggere il file .env riavvia Node.
}).parse(process.env);

// 3. Dove salvare la foto e come riceverla

// __dirname indica la cartella di questo file, cioè backend/src. Con .. risaliamo a
// backend e poi entriamo in data/foto. Nel container il percorso diventa /app/data/foto.
// resolve calcola il percorso anche quando la cartella deve ancora essere creata.
const directory = path.resolve(__dirname, '../data/foto');

// Prepariamo una funzione da richiamare per ogni upload. In questa fase non arrivano file.
const receive = multer({
  // memoryStorage raccoglie i byte originali in req.file.buffer, in RAM per la richiesta.
  storage: multer.memoryStorage(),

  // fileSize richiede byte. ** è l'elevamento a potenza, quindi 1 MiB equivale a 1024² byte.
  // files ammette un file e fields esclude i campi di testo. parts conta tutte le sezioni
  // multipart. Il limite di 2 fa scattare il rifiuto quando arriva una seconda sezione.
  limits: { fileSize: MAX_UPLOAD_MB * 1024 ** 2, files: 1, fields: 0, parts: 2 }

  // single associa l'unico file al campo chiamato foto. In Postman è la chiave del campo
  // di tipo File. Il nome del file sul computer può essere, ad esempio, lattina.jpg.
}).single('foto');

/**
 * POST /api/photos e POST /api/photos/scan · Prima fase del caricamento, dopo il controllo del token in http.js.
 *
 * parsePhoto è un middleware, cioè una funzione che può rispondere subito oppure passare
 * la richiesta al passaggio successivo. req rappresenta la richiesta e res la risposta.
 *
 * La funzione controlla il formato della richiesta e affida la lettura a Multer. Quando
 * la lettura termina, Multer richiama la funzione che riceve error. Se tutto è andato
 * bene, req.file contiene il file e next() passa il controllo a validatePhoto.
 *
 * La richiesta si ferma con 415 se manca il formato multipart, con 413 se il file supera
 * il limite o con 400 se il campo foto manca o la struttura del modulo è errata.
 */
function parsePhoto(req, res, next) {
  if (!req.is('multipart/form-data')) {
    return res.status(415).json({ error: 'Usa multipart/form-data con il campo foto' });
  }
  receive(req, res, error => {
    if (error?.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'Foto troppo grande', maxMB: MAX_UPLOAD_MB });
    }
    if (error || !req.file) {
      return res.status(400).json({ error: 'Invia un solo file nel campo foto' });
    }
    next();
  });
}

/**
 * POST /api/photos e POST /api/photos/scan · Dopo il token e Multer, esaminiamo la firma
 * del file e i metadati reali. Rifiutiamo con 415 i formati non ammessi o le immagini
 * multipagina rilevate. Un file illeggibile o oltre 40 megapixel produce 422.
 * res.locals conserva l'immagine Sharp solo per questa richiesta. Il passaggio successivo
 * può scegliere se salvarla o cercare un codice, senza ripetere questi controlli.
 */
async function validatePhoto(req, res, next) {
  const input = req.file.buffer;
  const signature = input.subarray(0, 12).toString('hex');
  if (!/^(ffd8ff|89504e470d0a1a0a|52494646.{8}57454250)/.test(signature)) {
    return res.status(415).json({ error: 'Formati ammessi: JPEG, PNG e WebP' });
  }

  try {
    const image = sharp(input, { limitInputPixels: 40000000 });
    const metadata = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(metadata.format) || metadata.pages > 1) {
      return res.status(415).json({ error: 'Usa una foto statica JPEG, PNG o WebP' });
    }
    res.locals.image = image;
  } catch {
    return res.status(422).json({ error: 'Foto illeggibile o superiore a 40 megapixel' });
  }
  next();
}

/**
 * POST /api/photos · Per l'utente autenticato corregge l'orientamento EXIF e ridimensiona
 * senza ritagli né ingrandimenti. Con limiti 500 × 500, una foto 1200 × 600 diventa 500 × 250.
 * Una conversione fallita produce 422. Il flag wx impedisce di sovrascrivere file esistenti.
 * Gli errori del disco passano a Express. La risposta 201 include il percorso pubblico,
 * le dimensioni in pixel e il peso in byte. L'associazione alla birra resta separata.
 */
async function savePhoto(req, res) {
  let output;
  try {
    output = await res.locals.image.rotate()
      .resize(WIDTH, HEIGHT, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: QUALITY })
      .toBuffer({ resolveWithObject: true });
  } catch {
    return res.status(422).json({ error: 'Foto illeggibile o superiore a 40 megapixel' });
  }

  const filename = randomUUID() + '.webp';
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, filename), output.data, { flag: 'wx' });
  const { width, height, size } = output.info;
  res.status(201).json({ foto_path: '/foto/' + filename, width, height, size });
}

// http.js condivide la cartella e i due middleware tra le rotte che ne hanno bisogno.
module.exports = { directory, parsePhoto, validatePhoto, savePhoto };
