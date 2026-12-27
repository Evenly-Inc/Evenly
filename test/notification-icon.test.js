// Build with npm run ui. Run with npm run test:ui, see chat-scroll.test.js.
const assert = require('node:assert/strict')
const path = require('node:path')
const { test } = require('node:test')
const { chromium } = require('playwright-core')

test('matches and messages each get their own icon while Stay connected is on, and it is remembered', async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 390, height: 810 } })
  await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
  await page.addInitScript(() => {
    window.icons = []
    window.EvenlyNative = { post () {}, stay () {}, icon: (what, name) => window.icons.push([what, name]), notices: () => window.icons.push('settings'), hideLine: () => window.icons.push('line') }
  })
  const open = async () => {
    await page.goto('http://evenly.test/')
    await page.evaluate(data => { window.fromCore({ ev: 'state', data }); location.hash = 'you' }, {
      me: { id: 'me', n: 'Test', age: 30, sk: 'x', ph: [], prefs: { steps: 2 } },
      within: [], inbox: [], chats: [], people: [], passed: [], blocked: [], looks: 0, net: { peers: 1 },
      facts: { w: 0, o: 0, st: 0, ap: 0, a: 0, done: 0 }, ranks: { of: 1, ap: { v: 0, pos: 1 }, st: { v: 0, pos: 1 }, a: { v: 0, pos: 1 } },
      circle: { inside: true, adds: [], waiting: [], knocks: [], intros: [], codes: [] }
    })
  }
  const matches = page.getByRole('group', { name: 'Icon for matches' })
  const messages = page.getByRole('group', { name: 'Icon for messages' })
  const chosen = async () => [await matches.locator('[aria-pressed=true]').getAttribute('aria-label'), await messages.locator('[aria-pressed=true]').getAttribute('aria-label')]

  await open()
  await page.getByText('Stay connected').waitFor()
  assert.equal(await matches.count(), 0, 'without Stay connected there is nothing to choose')
  await page.locator('#stay').check()
  assert.deepEqual(await chosen(), ['Heart', 'Heart'], 'the heart is the default')
  await messages.getByRole('button', { name: 'Bell' }).click()
  assert.deepEqual(await chosen(), ['Heart', 'Bell'], 'the other one stays as it was')
  await matches.getByRole('button', { name: 'Dot' }).click()
  await page.getByRole('button', { name: 'Choose sounds, or turn off' }).click()
  assert.deepEqual(await page.evaluate(() => window.icons), [['message', 'bell'], ['match', 'dot'], 'settings'], 'the phone is told')
  await page.getByRole('button', { name: 'Hide “Staying connected”' }).click()
  assert.equal(await page.evaluate(() => window.icons.at(-1)), 'line', 'the line that says you are connected can be hidden by itself')
  if (process.env.SHOT) { await messages.scrollIntoViewIfNeeded(); await page.screenshot({ path: process.env.SHOT }) }

  await open()
  assert.deepEqual(await chosen(), ['Dot', 'Bell'], 'the choice is still there after opening the app again')
})
