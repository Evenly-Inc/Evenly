// Android 17 asks before an app may reach phones on the same Wi-Fi. We explain that first, once.
const assert = require('node:assert/strict')
const path = require('node:path')
const { test } = require('node:test')
const { chromium } = require('playwright-core')

const state = (inside, peers = 1) => ({
  me: { sk: 'x', prefs: { steps: 2 } }, within: [], inbox: [], chats: [], people: [],
  passed: [], net: { peers, off: 0 }, circle: { inside, adds: [], waiting: [], knocks: [], intros: [], codes: [] }
})
async function open (t, allowed) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH }); t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 390, height: 780 } })
  await page.route('http://evenly.test/', r => r.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
  await page.addInitScript(a => { window.asked = 0; window.EvenlyNative = { post () {}, near: () => a, askNear: () => { window.asked++ } } }, allowed)
  await page.goto('http://evenly.test/')
  const say = (inside, peers) => page.evaluate(d => window.fromCore({ ev: 'state', data: d }), state(inside, peers))
  return { page, say, title: page.getByRole('heading', { name: 'Phones on the same Wi-Fi' }) }
}

test('asks once, also someone who still waits to get in', async t => {
  const { page, say, title } = await open(t, false)
  await say(false); await title.waitFor()
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
  await page.getByRole('button', { name: 'Continue' }).click()
  assert.equal(await page.evaluate(() => window.asked), 1)
  await say(true); assert.equal(await title.isVisible(), false)
  await page.reload(); await say(true); assert.equal(await title.isVisible(), false)
})
test('does not ask when it is already allowed', async t => {
  const { say, title } = await open(t, true)
  await say(true); assert.equal(await title.count(), 0)
})
test('someone who waits without a connection reads what to do', async t => {
  const { page, say } = await open(t, false); const allow = page.getByRole('button', { name: 'Allow phones on the same Wi-Fi' })
  await say(false, 0); await page.getByRole('button', { name: 'Not now' }).click()
  await allow.waitFor(); if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '.wait.png' })
  await allow.click(); assert.equal(await page.evaluate(() => window.asked), 1)
  await say(false, 1); assert.equal(await allow.count(), 0) // connected: nothing to do
  await say(true, 0); assert.equal(await allow.count(), 0) // in, and under Friends: it is under You
})
test('nothing about Wi-Fi when it is allowed', async t => {
  const { page, say } = await open(t, true)
  await say(false, 0); await page.getByText('Almost in').first().waitFor()
  assert.equal(await page.getByText('same Wi-Fi').count(), 0)
})
test('on a small phone everything on that screen can be reached', async t => {
  const { page } = await open(t, false); await page.setViewportSize({ width: 320, height: 568 })
  const d = state(false, 0); d.me.sk = 'w'
  await page.evaluate(d => window.fromCore({ ev: 'state', data: d }), d); await page.getByRole('button', { name: 'Not now' }).click(); await page.locator('#n-find').click(); await page.locator('#deck .none').waitFor()
  const [top, bottom] = await page.evaluate(() => { const n = document.querySelector('#deck .none'); const box = n.getBoundingClientRect(); n.scrollTop = 0; const first = n.firstElementChild.getBoundingClientRect().top - box.top; n.scrollTop = 1e6; return [first, box.bottom - n.lastElementChild.getBoundingClientRect().bottom] })
  assert(top >= 0, 'the top is cut off'); assert(bottom >= 0, 'the end is cut off')
})
