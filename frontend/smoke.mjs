import { tmpdir } from 'node:os'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1300, height: 850 } })
  p.setDefaultTimeout(10000)
  p.on('pageerror', console.error)
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  await p.goto('http://127.0.0.1:5173')
  await p.waitForSelector('article')
  const click = (text) => p.getByText(text, { exact: true }).first().click()
  console.log(await p.locator('h1').innerText())
  await p.evaluate(() => document.fonts.ready)
  await p.screenshot({ path: tmpdir() + '/beer-desktop.png' })
  await p.setViewportSize({ width: 390, height: 844 })
  await p.screenshot({ path: tmpdir() + '/beer-mobile.png' })
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    390,
  )
  // Le operazioni di scrittura vengono intercettate prima che raggiungano il database.
  const writes = []
  await p.route('**/api/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      key = url.pathname.slice(5)
    if (key === 'beers' && req.method() === 'GET') return route.continue()
    if (key === 'auth/login') return route.fulfill({ json: { token: 'test' } })
    if (key === 'auth/me')
      return route.fulfill({
        json: { username: 'tester', ruolo: 'admin', id: 1 },
      })
    // Due riferimenti consentono di provare sia una tacca esatta sia un EBC intermedio.
    if (key === 'styles')
      return route.fulfill({
        json: [
          { id: 7, nome: 'Pilsener tedesca', ebc: 6, srm: 3 },
          { id: 8, nome: 'Weissbier', ebc: 16, srm: 8 },
        ],
      })
    // Simuliamo le altre relazioni del modulo birra con ID numerici.
    if (['breweries', 'locations'].includes(key) && req.method() === 'GET') {
      return route.fulfill({ json: [{ id: 7, nome: 'Esempio' }] })
    }
    // Le recensioni precedenti sono vuote per rendere prevedibile il test.
    if (req.method() === 'GET') return route.fulfill({ json: [] })
    // Verifichiamo il campo multipart e il token su entrambe le operazioni fotografiche.
    if (key.startsWith('photos')) {
      assert.equal(req.headers().authorization, 'Bearer test')
      assert.ok(req.postDataBuffer().includes('name="foto"'))
      writes.push(key)
      return route.fulfill({
        json:
          key === 'photos'
            ? { foto_path: '/foto/test.webp' }
            : { codice: '00123456' },
      })
    }
    const body = req.postDataJSON()
    if (key === 'reviews') {
      assert.equal(body.voto, 5)
      assert.equal(body.commento, 'Ottima')
      assert.ok(body.beer_id)
    } else assert.equal(body.nome, 'Test')
    // Accertiamoci che il modulo converta i numeri e conservi gli zeri del codice.
    if (key === 'beers') {
      assert.equal(body.birrificio_id, 7)
      assert.equal(body.location_id, 7)
      assert.equal(body.stile_id, 7)
      // Alla POST arriva il colore manuale, senza campi estranei allo schema.
      assert.equal(body.colore, '4 EBC')
      assert.ok(!('colore_indice' in body))
      assert.equal(body.codice, '00123456')
      assert.equal(body.prezzo_acquisto, 2.95)
      assert.equal(body.abv, 0)
      assert.equal(body.foto_path, '/foto/test.webp')
    }
    writes.push(key)
    return route.fulfill({
      status: 201,
      json: { ...req.postDataJSON(), id: 900 },
    })
  })
  await p.locator('input[type=search]').fill('xyz-inesistente-10000')
  await p.getByText('Nessuna birra trovata').waitFor()
  await p.locator('input[type=search]').fill('')
  await p.locator('.heart').first().click()
  await click('Preferite')
  assert.equal(await p.locator('.card').count(), 1)
  await click('Catalogo')
  await p.locator('.card').first().click()
  await click('Accedi per leggere e commentare')
  await p.locator('[autocomplete=username]').fill('tester')
  await p.locator('input[type=password]').fill('test')
  await p.locator('form .primary').click()
  await p.locator('.stars button').last().click()
  await p.locator('textarea').fill('Ottima')
  await click('Pubblica recensione')
  await p.waitForSelector('.review')
  await p.locator('.close').click()
  for (const name of ['birrificio', 'location', 'birra']) {
    await p.locator('.access').click()
    await p
      .locator('.account')
      .getByText('Aggiungi ' + name)
      .click()
    await p.locator('form input').first().fill('Test')
    // Solo per la birra compiliamo i dati aggiuntivi e le due immagini.
    if (name === 'birra') {
      // Attendiamo le opzioni simulate prima di selezionare le relazioni.
      for (const field of ['birrificio_id', 'location_id', 'stile_id']) {
        await p.locator('select[name="' + field + '"]').selectOption('7')
      }
      // La Pilsener deve impostare la seconda tacca e mostrare il riferimento SRM.
      const range = p.locator('#colore_indice')
      const style = p.locator('[name=stile_id]')
      assert.equal(await range.inputValue(), '1')
      assert.match(await p.locator('.ebc-reference').innerText(), /SRM 3/)
      // EBC 16 è più vicino a 18 che a 12.
      await style.selectOption('8')
      assert.equal(await p.locator('[name=colore]').inputValue(), '18 EBC')
      // Cambiare lo stile riposiziona il cursore.
      await style.selectOption('7')
      assert.equal(await p.locator('[name=colore]').inputValue(), '6 EBC')
      // La tastiera modifica solo il colore, compresi entrambi gli estremi.
      await range.press('End')
      assert.equal(await p.locator('[name=colore]').inputValue(), '79 EBC')
      await range.press('Home')
      assert.equal(await style.inputValue(), '7')
      // Lo zero è una gradazione valida e deve arrivare al backend.
      await p.locator('[name=abv]').fill('0')
      await p.locator('[name=prezzo_acquisto]').fill('2.95')
      // Usiamo un pixel PNG in memoria. L'API di scansione è simulata.
      const photo = {
        name: 'test.png',
        mimeType: 'image/png',
        buffer: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
          'base64',
        ),
      }
      // La foto simulata può essere letta anche nella scheda appena creata.
      await p.route('**/foto/test.webp', (route) =>
        route.fulfill({ contentType: 'image/png', body: photo.buffer }),
      )
      // La scansione aggiorna il campo codice senza ricaricare il form.
      await p.locator('.pick input').setInputFiles(photo)
      await p.waitForFunction(
        () => document.querySelector('[name=codice]')?.value === '00123456',
      )
      // Il secondo file serve invece per la copertina della birra.
      await p.locator('[name=foto]').setInputFiles(photo)
    }
    await click('Salva')
    if (name !== 'birra') await p.waitForSelector('dialog', { state: 'hidden' })
  }
  await p.locator('dialog h2').getByText('Test', { exact: true }).waitFor()
  assert.deepEqual(writes, [
    'reviews',
    'breweries',
    'locations',
    'photos/scan',
    'photos',
    'beers',
  ])
  console.log('OK', writes)
} finally {
  await browser.close()
}
