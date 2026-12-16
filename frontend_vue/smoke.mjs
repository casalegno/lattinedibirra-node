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
    if (req.method() === 'GET') return route.fulfill({ json: [] })
    const body = req.postDataJSON()
    if (key === 'reviews') {
      assert.equal(body.voto, 5)
      assert.equal(body.commento, 'Ottima')
      assert.ok(body.beer_id)
    } else assert.equal(body.nome, 'Test')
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
    await click('Salva')
    if (name !== 'birra') await p.waitForSelector('dialog', { state: 'hidden' })
  }
  await p.locator('dialog h2').getByText('Test', { exact: true }).waitFor()
  assert.deepEqual(writes, ['reviews', 'breweries', 'locations', 'beers'])
  console.log('OK', writes)
} finally {
  await browser.close()
}
