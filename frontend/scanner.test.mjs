// Il test avvia Vite su una porta libera e non richiede un database né una camera fisica.
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { prepareZXingModule, writeBarcode } from 'zxing-wasm/writer'

// Creiamo un EAN reale con una copia locale del generatore per evitare richieste esterne.
const require = createRequire(import.meta.url)
prepareZXingModule({
  overrides: {
    wasmBinary: readFileSync(
      require.resolve('zxing-wasm/writer/zxing_writer.wasm'),
    ),
  },
})
const code = '4006381333931'
const { image } = await writeBarcode(code, { format: 'EAN-13', scale: 4 })
const png = Buffer.from(await image.arrayBuffer()).toString('base64')
// Isoliamo il test dal server di sviluppo già aperto.
const server = await createServer({ server: { port: 0, host: '127.0.0.1' } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  // Verifichiamo la pagina in modalità smartphone.
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  page.setDefaultTimeout(9000)
  page.on('pageerror', console.error)
  // Una sorgente video da canvas sostituisce la webcam. Il decodificatore rimane quello reale.
  await page.addInitScript(async (base64) => {
    navigator.mediaDevices.getUserMedia = async () => {
      // Dopo il primo test simuliamo anche il rifiuto del permesso.
      if (window.denied) throw new DOMException('Denied', 'NotAllowedError')
      const img = new Image()
      img.src = 'data:image/png;base64,' + base64
      await img.decode()
      // Manteniamo il codice alla risoluzione originale.
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const stream = canvas.captureStream(10)
      canvas.getContext('2d').drawImage(img, 0, 0)
      window.track = stream.getVideoTracks()[0]
      return stream
    }
  }, png)
  // Simuliamo le risposte HTTP, tenendo traccia del codice richiesto.
  let found = true
  let requested
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const query = url.searchParams.get('codice')
    if (query) {
      requested = query
      return route.fulfill({
        json: found ? [{ id: 1, nome: 'Birra letta', codice: query }] : [],
      })
    }
    // Il browser conserva la sessione simulata solo dopo il login.
    if (url.pathname === '/api/auth/login')
      return route.fulfill({ headers: { 'Set-Cookie': 'birre_session=test; Path=/api; HttpOnly' }, json: { ok: true } })
    // La prima verifica del profilo avviene anche per i visitatori.
    if (url.pathname === '/api/auth/me' && !(await route.request().headerValue('cookie'))?.includes('birre_session=test'))
      return route.fulfill({ status: 401, json: {} })
    if (url.pathname === '/api/auth/me')
      return route.fulfill({
        json: { id: 1, username: 'Test', ruolo: 'utente' },
      })
    return route.fulfill({ json: [] })
  })
  await page.goto(server.resolvedUrls.local[0])
  // Una birra già registrata deve essere visibile senza login.
  const scan = () => page.locator('.title button').click()
  await scan()
  await page.getByRole('heading', { name: 'Birra letta' }).waitFor()
  assert.equal(requested, code)
  assert.equal(await page.evaluate(() => window.track.readyState), 'ended')
  await page.locator('dialog[open] .close').click()
  // Ora lo stesso fotogramma rappresenta un codice assente dal catalogo.
  found = false
  await scan()
  await page.getByRole('button', { name: 'Aggiungi birra' }).click()
  await page.locator('[autocomplete=username]').fill('Test')
  await page.locator('[type=password]').fill('esempio')
  await page.locator('form .primary').click()
  assert.equal(await page.locator('[name=codice]').inputValue(), code)
  await page.locator('dialog[open] .close').click()
  // Controlliamo anche il percorso manuale senza webcam e senza un nuovo login.
  await page.evaluate(() => (window.denied = true))
  await scan()
  await page.getByText(/Accesso alla fotocamera negato/).waitFor()
  await page.locator('[name=barcode]').fill('000123')
  await page.getByText('Cerca nel catalogo').click()
  await page.getByRole('button', { name: 'Aggiungi birra' }).click()
  assert.equal(await page.locator('[name=codice]').inputValue(), '000123')
  console.log(
    'OK: video EAN, dettaglio, chiusura camera, login, modulo precompilato e codice manuale',
  )
} finally {
  // Liberiamo il browser e la porta anche quando fallisce una verifica.
  await browser.close()
  await server.close()
}
