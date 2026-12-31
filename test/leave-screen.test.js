// Leaving: one question that can be skipped, a gift after "yes", feedback after "no", and nothing of it is stored or sent.
const assert = require('node:assert/strict')
const path = require('node:path')
const { test } = require('node:test')
const { chromium } = require('playwright-core')

const rank = { v: 0, pos: 1 }
const state = {
  me: { id: 'preview', n: 'Nora', age: 30, g: 'w', sk: 'm', want: 0, q: 'Tea?', job: '', ph: [], prefs: { steps: 6 } }, inbox: [], sent: [], passed: [], blocked: [], looks: 0, net: { peers: 0 }, within: [0, 0, 0, 0, 0, 0, 0],
  circle: { inside: 1, knocks: [], intros: [], adds: [], waiting: [], codes: [], wait: 0, left: 10 },
  facts: { w: 0, o: 0, st: 0, ap: 0, a: 0, done: 0 }, ranks: { of: 1, ap: rank, st: rank, a: rank }, chats: []
}

async function leave (t, iphone) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } }); page.setDefaultTimeout(5000)
  const errors = []; page.on('pageerror', e => errors.push(e.message))
  await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
  await page.addInitScript(iphone => {
    window.sent = []; const post = value => window.sent.push(JSON.parse(value))
    if (iphone) window.webkit = { messageHandlers: { core: { postMessage: post } } }
    else window.EvenlyNative = { post }
  }, iphone)
  await page.goto('http://evenly.test/#you')
  await page.evaluate(s => window.fromCore({ ev: 'state', data: s }), state)
  const before = await page.evaluate(() => window.sent.length)
  await page.getByRole('button', { name: 'Delete my profile' }).click()
  const press = name => page.getByRole('button', { name, exact: true })
  return { page, errors, press, news: () => page.evaluate(n => window.sent.slice(n).map(m => m.cmd), before) }
}

test('the question can be skipped: erasing takes as many taps as before', async t => {
  const { page, errors, press, news } = await leave(t)
  await page.getByText('Did you find someone here?').waitFor()
  await press('Erase everything').click()
  assert.deepEqual(await news(), ['erase']); assert.deepEqual(errors, [])
})

test('yes offers a gift, no asks for feedback without asking for money, and the answer is not stored or sent', async t => {
  const { page, errors, press, news } = await leave(t)
  await press('Yes').click(); await press('A donation button can go here').waitFor(); assert(await press('Erase everything').isVisible())
  await press('No').click(); await press('A feedback button can go here').waitFor(); assert.equal(await press('A donation button can go here').count(), 0); assert(await press('Erase everything').isVisible())
  assert.deepEqual(await news(), []); assert(!/found/.test(await page.evaluate(() => JSON.stringify(localStorage))))
  await press('Keep it').click(); await press('Delete my profile').click()
  assert.equal(await page.locator('#found [aria-pressed=true]').count(), 0); assert.deepEqual(errors, [])
})

test('the placeholders open nothing', async t => {
  const { page, press, news } = await leave(t)
  for (const [answer, button] of [['Yes', 'A donation button can go here'], ['No', 'A feedback button can go here']]) {
    await press(answer).click(); await press(button).click(); await page.getByText('This button does nothing yet.').waitFor()
  }
  assert.equal(page.url(), 'http://evenly.test/#you'); assert.deepEqual(await news(), [])
})

test('the iPhone app shows no donation button', async t => {
  const { page, errors, press } = await leave(t, true)
  await press('Yes').click(); await page.getByText('We’re happy for you both.').waitFor()
  assert.equal(await press('A donation button can go here').count(), 0); assert.deepEqual(errors, [])
})
