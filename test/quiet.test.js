const assert = require('node:assert/strict')
const path = require('node:path')
const { test } = require('node:test')
const { chromium } = require('playwright-core')

test('the neutral look can be switched on under You, and is remembered', async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  t.after(() => browser.close())
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
  await page.addInitScript(() => { window.EvenlyNative = { post () {} } })
  const rank = { v: 0, pos: 1 }
  const open = async () => {
    await page.goto('http://evenly.test/#you')
    await page.evaluate(state => window.fromCore({ ev: 'state', data: state }), {
      me: { id: 'preview', n: 'Quiet', age: 30, g: 'n', sk: 'x', want: 2, q: 'Why?', job: '', ph: [], prefs: { steps: 2 } },
      chats: [], inbox: [], passed: [], blocked: [], looks: 0, net: { peers: 0 },
      circle: { knocks: [] },
      facts: { w: 0, o: 0, st: 0, ap: 0, a: 0, done: 0 },
      ranks: { of: 1, ap: rank, st: rank, a: rank }
    })
  }
  // the colour of the main button, as red, green, blue
  const main = () => page.evaluate(() => getComputedStyle(document.querySelector('[data-do="edit"]')).backgroundColor.match(/\d+/g).map(Number))
  const pink = ([r, g, b]) => r > 180 && r > b + 60
  const quiet = page.getByRole('checkbox', { name: 'Neutral look' })

  await open()
  assert.ok(pink(await main()), 'the house style is what you get first')
  await quiet.check()
  assert.ok(!pink(await main()))

  await open()
  assert.ok(await quiet.isChecked())
  assert.ok(!pink(await main()), 'still quiet after the app opens again')
  await quiet.uncheck()
  assert.ok(pink(await main()))
})
