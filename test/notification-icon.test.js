// Build with npm run ui. Run with npm run test:ui, see chat-scroll.test.js.
const assert = require('node:assert/strict')
const path = require('node:path')
const { test } = require('node:test')
const { chromium } = require('playwright-core')

test('the notification icon can be chosen while Stay connected is on, and is remembered', async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 390, height: 810 } })
  await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
  await page.addInitScript(() => {
    window.icons = []
    window.EvenlyNative = { post () {}, stay () {}, icon: name => window.icons.push(name) }
  })
  const open = async () => {
    await page.goto('http://evenly.test/')
    await page.evaluate(data => { window.fromCore({ ev: 'state', data }); location.hash = 'you' }, {
      me: { id: 'me', n: 'Test', age: 30, sk: 'x', ph: [], prefs: { steps: 2 } },
      within: [], inbox: [], chats: [], people: [], passed: [], blocked: [], looks: 0, net: { peers: 1 },
      facts: { ap: 0, a: 0, done: 0 }, ranks: { of: 1, ap: { v: 0, pos: 1 }, st: { v: 0, pos: 1 }, a: { v: 0, pos: 1 } },
      circle: { inside: true, adds: [], waiting: [], knocks: [], intros: [], codes: [] }
    })
  }
  const group = page.getByRole('group', { name: 'Notification icon' })
  const chosen = () => group.locator('[aria-pressed=true]').innerText()

  await open()
  await page.getByText('Stay connected').waitFor()
  assert.equal(await group.count(), 0, 'without Stay connected there is nothing to choose')
  await page.locator('#stay').check()
  assert.equal(await chosen(), 'Heart', 'the heart is the default')
  await group.getByRole('button', { name: 'Bell' }).click()
  assert.equal(await chosen(), 'Bell')
  assert.deepEqual(await page.evaluate(() => window.icons), ['bell'], 'the phone is told')
  if (process.env.SHOT) { await group.scrollIntoViewIfNeeded(); await page.screenshot({ path: process.env.SHOT }) }

  await open()
  assert.equal(await chosen(), 'Bell', 'the choice is still there after opening the app again')
})
