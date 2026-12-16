const { randomUUID } = require('node:crypto');
const { mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');
const multer = require('multer');
const sharp = require('sharp');
const { z } = require('zod');

// db.js ha già caricato .env. Validiamo le dimensioni una volta, all'avvio.
const dimension = z.coerce.number().int().min(1).max(8192);
const { WIDTH, HEIGHT, QUALITY, MAX_UPLOAD_MB } = z.object({
  WIDTH: dimension.default(500),
  HEIGHT: dimension.default(500),
  QUALITY: z.coerce.number().int().min(1).max(100).default(80),
  MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(50).default(10)
}).parse(process.env);

const directory = path.resolve(__dirname, '../data/foto');
// Multer tiene in memoria una sola foto per richiesta. L'originale non viene salvato.
const receive = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_MB * 1024 ** 2, files: 1, fields: 0, parts: 2 }
}).single('foto');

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

async function savePhoto(req, res) {
  const input = req.file.buffer;
  // Controlliamo i byte prima di passare il file al decoder, ignorando nome e MIME dichiarati.
  const signature = input.subarray(0, 12).toString('hex');
  if (!/^(ffd8ff|89504e470d0a1a0a|52494646.{8}57454250)/.test(signature)) {
    return res.status(415).json({ error: 'Formati ammessi: JPEG, PNG e WebP' });
  }

  let output;
  try {
    // Il limite sui pixel protegge anche da file piccoli che si espandono molto in memoria.
    const image = sharp(input, { limitInputPixels: 40000000 });
    const metadata = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(metadata.format) || metadata.pages > 1) {
      return res.status(415).json({ error: 'Usa una foto statica JPEG, PNG o WebP' });
    }
    // Correggiamo l'orientamento EXIF prima di adattare la foto al rettangolo massimo.
    output = await image.rotate()
      .resize(WIDTH, HEIGHT, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: QUALITY })
      .toBuffer({ resolveWithObject: true });
  } catch {
    return res.status(422).json({ error: 'Foto illeggibile o superiore a 40 megapixel' });
  }

  // Un nome generato dal server evita collisioni e percorsi scelti dal client.
  const filename = randomUUID() + '.webp';
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, filename), output.data, { flag: 'wx' });
  const { width, height, size } = output.info;
  res.status(201).json({ foto_path: '/foto/' + filename, width, height, size });
}

module.exports = { directory, parsePhoto, savePhoto };
