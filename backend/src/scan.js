// readFileSync legge all'avvio i byte del lettore installato insieme alle dipendenze.
const { readFileSync } = require('node:fs');

// Importiamo il lettore, la sua configurazione e i nomi dei codici lineari supportati.
const { prepareZXingModule, readBarcodes, linearBarcodeFormats } = require('zxing-wasm/reader');

// require.resolve trova il file WebAssembly nel pacchetto anche dentro il container.
const wasmPath = require.resolve('zxing-wasm/reader/zxing_reader.wasm');

// Passiamo direttamente i byte a ZXing per poter lavorare anche senza accesso a Internet.
prepareZXingModule({ overrides: { wasmBinary: readFileSync(wasmPath) } });

// Lo spread copia i formati lineari (EAN, UPC, Code 128 e altri) e aggiungiamo il QR.
const formats = [...linearBarcodeFormats, 'QRCode'];

/**
 * POST /api/photos/scan · Dopo autenticazione e controlli sul campo foto, Sharp corregge
 * l'orientamento e crea in memoria un PNG in scala di grigi. Il limite di 2400 pixel
 * sul lato lungo contiene il lavoro di decodifica senza usare la miniatura del catalogo.
 * Lo sfondo bianco rende leggibili anche i QR neri con trasparenza.
 *
 * ZXing cerca un solo simbolo. Plain conserva il testo del codice, inclusi gli zeri
 * iniziali. Un link QR resta una stringa e il server non lo apre. In caso di successo
 * rispondiamo con 200 e i campi tipo, formato e codice. Una foto illeggibile o senza
 * simboli riconosciuti produce 422. Nessun file viene scritto sul disco.
 */
async function scanPhoto(req, res) {
  let pixels;
  try {
    pixels = await res.locals.image.rotate()
      .resize(2400, 2400, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: 'white' }).greyscale().png().toBuffer();
  } catch {
    return res.status(422).json({ error: 'Foto illeggibile' });
  }
  const [result] = await readBarcodes(pixels, { formats, maxNumberOfSymbols: 1, textMode: 'Plain' });
  if (!result) {
    return res.status(422).json({ error: 'Nessun codice leggibile nella foto' });
  }
  res.json({
    tipo: result.format === 'QRCode' ? 'qrcode' : 'barcode',
    formato: result.format,
    codice: result.text
  });
}

// Rendiamo disponibile la funzione a http.js, dove Express registra il percorso.
module.exports = { scanPhoto };
