// Il lettore WebAssembly viene incluso da Vite nella build e servito dallo stesso dominio.
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
// Usiamo i formati lineari, tra cui EAN-13, EAN-8, UPC e Code 128.
import {
  prepareZXingModule,
  readBarcodes,
  linearBarcodeFormats,
} from 'zxing-wasm/reader'

// locateFile indirizza il lettore al file locale anche quando il nome contiene un hash.
prepareZXingModule({
  overrides: {
    /**
     * Indica al lettore dove caricare WebAssembly.
     * @returns {string}
     * @see barcode → prepareZXingModule.locateFile
     */
    locateFile: () => wasmUrl,
  },
})

// Una sola tela temporanea per sessione consente di elaborare un fotogramma alla volta.
/**
 * Prepara un canvas e restituisce la funzione che decodifica un fotogramma.
 * @param {HTMLVideoElement} video - Video della fotocamera già in riproduzione.
 * @returns {() => Promise<string|undefined>}
 * @see start — caricamento dinamico in Camera (../components/catalog/BarcodeScanner.jsx)
 */
export function createReader(video) {
  // La tela resta in memoria e non compare nella pagina.
  const canvas = document.createElement('canvas')
  // Limitiamo il lato lungo senza deformare le barre in modalità verticale.
  const scale = Math.min(
    1,
    1280 / Math.max(video.videoWidth, video.videoHeight),
  )
  // La dimensione effettiva del video è disponibile dopo video.play().
  canvas.width = Math.round(video.videoWidth * scale)
  canvas.height = Math.round(video.videoHeight * scale)
  // willReadFrequently informa il browser che leggeremo spesso i pixel.
  const context = canvas.getContext('2d', { willReadFrequently: true })
  // Restituiamo la funzione che leggerà il fotogramma corrente a ogni chiamata.
  /**
   * Decodifica il fotogramma e restituisce il codice se presente.
   * @returns {Promise<string|undefined>}
   * @see Camera → tick (../components/catalog/BarcodeScanner.jsx)
   */
  return async () => {
    // Copiamo solo i pixel visibili della fotocamera, senza registrare il video.
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    // ImageData contiene i valori di colore attesi da ZXing.
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height)
    // Fermiamoci al primo codice a barre valido.
    const [result] = await readBarcodes(pixels, {
      formats: linearBarcodeFormats,
      maxNumberOfSymbols: 1,
      textMode: 'Plain',
    })
    // Manteniamo il codice come testo per conservare gli zeri iniziali.
    return result?.text.trim()
  }
}
