// Prova automatica di Salvadanaio su un telefono simulato (gira prima di ogni pubblicazione).
// Uso: avvia "npx vite preview --port 4183" e poi "node tests/smoke.e2e.mjs"
// Variabili: BASE, CHROME (percorso di Chromium, facoltativo), SHOTS (cartella degli screenshot)
import { chromium } from 'playwright-core'

const BASE = process.env.BASE ?? 'http://localhost:4183/'
const SHOTS = process.env.SHOTS
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {})
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'it-IT' })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('dialog', (d) => d.accept())

let passed = 0
const failed = []
async function step(name, fn) {
  try {
    await fn()
    passed++
    console.log('OK  ', name)
  } catch (e) {
    failed.push(name)
    console.log('FAIL', name, '\n     ', String(e.message).split('\n')[0])
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/fail-${failed.length}.png` }).catch(() => {})
  }
}
const shot = async (n) => SHOTS && (await page.screenshot({ path: `${SHOTS}/${n}.png` }))
const go = async (h) => {
  await page.goto(BASE + '#' + h)
  await page.waitForTimeout(500)
}
const typeAmount = async (s) => {
  for (const k of s) await page.click(`.keypad .key[aria-label="${k === ',' ? 'Virgola' : k}"]`)
}
const text = async (sel) => (await page.locator(sel).first().textContent())?.replace(/\s+/g, ' ').trim()

await step('Benvenuto: scrivo il saldo di partenza', async () => {
  await go('/')
  await page.waitForSelector('.welcome')
  await shot('01-benvenuto')
  await typeAmount('100')
  await page.click('button:has-text("Inizia")')
  await page.waitForSelector('.balance')
  if (!(await text('.balance .big'))?.includes('100,00')) throw new Error(await text('.balance .big'))
})

await step('Segno una spesa con il tastierino', async () => {
  await page.click('.fab')
  await page.waitForSelector('.keypad')
  await typeAmount('5,50')
  await page.fill('.note input', 'Busta Pokémon')
  await page.click('.chip:has-text("Carte")')
  await shot('02-spesa')
  await page.click('button:has-text("Salva spesa")')
  await page.waitForSelector('.balance')
  if (!(await text('.balance .big'))?.includes('94,50')) throw new Error(await text('.balance .big'))
  if (!(await page.locator('.tx-row:has-text("Busta Pokémon")').count())) throw new Error('non è in Oggi')
})

await step('Segno un’entrata', async () => {
  await go('/aggiungi?tipo=in')
  await typeAmount('20')
  await page.click('.chip:has-text("Paghetta")')
  await page.click('button:has-text("Salva entrata")')
  await page.waitForSelector('.balance')
  if (!(await text('.balance .big'))?.includes('114,50')) throw new Error(await text('.balance .big'))
  await shot('03-oggi')
})

await step('Modifico e poi elimino un movimento', async () => {
  await page.click('.tx-row:has-text("Busta Pokémon")')
  await page.waitForSelector('.keypad')
  // 5,50 → 5, (cioè 5,00 €)
  await page.click('.keypad .key[aria-label="Cancella"]')
  await page.click('.keypad .key[aria-label="Cancella"]')
  await page.click('button:has-text("Salva modifiche")')
  await page.waitForSelector('.balance')
  if (!(await text('.balance .big'))?.includes('115,00')) throw new Error(`dopo la modifica: ${await text('.balance .big')}`)
  await page.click('.tx-row:has-text("Busta Pokémon")')
  await page.click('button[aria-label="Elimina"]')
  await page.waitForSelector('.balance')
  if (!(await text('.balance .big'))?.includes('120,00')) throw new Error(`dopo l'eliminazione: ${await text('.balance .big')}`)
})

await step('Il mese: risparmio e categorie', async () => {
  await go('/aggiungi')
  await typeAmount('12')
  await page.click('.chip:has-text("Cibo")')
  await page.click('button:has-text("Salva spesa")')
  await go('/mese')
  await page.waitForSelector('.saved')
  if (!(await text('.saved .big'))?.includes('8,00')) throw new Error(await text('.saved .big'))
  if (!(await page.locator('.bar-row:has-text("Cibo")').count())) throw new Error('manca la barra Cibo')
  await shot('04-mese')
})

await step('Spesa fissa: si segna da sola', async () => {
  await go('/fisse')
  await page.click('button:has-text("+ Nuova")')
  // un tocco vero sulla casella del nome (anche per le entrate) non deve chiudere il foglio
  await page.click('.sheet .switch button:has-text("Entrata")')
  await page.tap('.sheet input[placeholder^="es. Paghetta"]')
  await page.waitForTimeout(400)
  if (!(await page.locator('.sheet').count())) throw new Error('il foglio si è chiuso toccando il nome')
  await page.click('.sheet .switch button:has-text("Spesa")')
  await page.fill('.sheet input[placeholder^="es. Netflix"]', 'Netflix')
  // con un tocco vero sul nome i pulsanti non devono spostarsi
  const before = await page.locator('.sheet .switch').boundingBox()
  await page.tap('.sheet input[placeholder^="es. Netflix"]')
  await page.waitForTimeout(300)
  const after = await page.locator('.sheet .switch').boundingBox()
  if (Math.abs(before.y - after.y) > 1) throw new Error(`il foglio si è spostato: ${before.y} → ${after.y}`)
  await page.selectOption('.sheet .field-row select', '1')
  await page.waitForTimeout(500)
  const top = await page.locator('.sheet').evaluate((el) => el.getBoundingClientRect().bottom)
  if (Math.abs(top - 844) > 2) throw new Error('il foglio non è appoggiato in basso: ' + top)
  await page.click('.sheet .key[aria-label="5"]')
  await page.click('.sheet .key[aria-label="Virgola"]')
  await page.click('.sheet .key[aria-label="4"]')
  await page.click('.sheet .key[aria-label="9"]')
  await page.click('.sheet button:has-text("Salva")')
  await page.waitForSelector('.fixed-row:has-text("Netflix")')
  await shot('05-fisse')
  await go('/mese')
  if (!(await page.locator('.tx-row:has-text("Netflix")').count())) throw new Error('Netflix non segnato nel mese')
})

await step('Viaggio: spese divise e chi deve a chi', async () => {
  await go('/viaggi')
  await page.click('button:has-text("+ Nuovo")')
  await page.fill('.sheet input[placeholder="es. Gita a Roma"]', 'Gita a Roma')
  for (const n of ['Luca', 'Giulia']) {
    await page.fill('.sheet input[placeholder="Nome e invio"]', n)
    await page.click('.sheet button:has-text("Aggiungi")')
  }
  await page.click('.sheet button:has-text("Crea il viaggio")')
  await page.waitForSelector('.trip-totals')
  await page.click('a:has-text("Spesa del viaggio")')
  await typeAmount('90')
  await page.fill('.note input', 'Treno')
  await page.click('button:has-text("Salva spesa del viaggio")')
  await page.waitForSelector('.debt')
  const debts = await page.locator('.debt').allTextContents()
  if (debts.length !== 2 || !debts.every((d) => d.includes('30,00'))) throw new Error(debts.join(' | '))
  if (!(await text('.sticker.yellow b'))?.includes('30,00')) throw new Error('la tua parte')
  await shot('06-viaggio')
  await page.click('button:has-text("Metti la mia parte")')
  await go('/mese')
  if (!(await page.locator('.tx-row:has-text("Gita a Roma")').count())) throw new Error('la parte non è tra le spese')
})

await step('Cerca tra i movimenti', async () => {
  await go('/cerca')
  await page.fill('.trip-head .input', 'netf')
  await page.waitForSelector('.tx-row:has-text("Netflix")')
})

await step('PIN: blocca e sblocca', async () => {
  await go('/impostazioni')
  await page.click('button:has-text("Imposta un PIN")')
  for (let i = 0; i < 2; i++) for (const k of '1234') await page.click(`.sheet .key[aria-label="${k}"]`)
  await page.waitForTimeout(400)
  await page.evaluate(() => sessionStorage.removeItem('unlocked'))
  await page.reload()
  await page.waitForSelector('.lock')
  await shot('07-blocco')
  for (const k of '1111') await page.click(`.lock .key[aria-label="${k}"]`)
  await page.waitForSelector('.lock-wrong')
  for (const k of '1234') await page.click(`.lock .key[aria-label="${k}"]`)
  await page.waitForSelector('.lock', { state: 'detached', timeout: 5000 })
  await go('/')
  await page.waitForSelector('.balance')
})

await step('Nessun errore JavaScript', async () => {
  if (errors.length) throw new Error(errors.join(' | '))
})

await browser.close()
console.log(`\n${passed} prove superate, ${failed.length} fallite`)
if (failed.length) {
  console.log('Fallite:', failed.join(', '))
  process.exit(1)
}
