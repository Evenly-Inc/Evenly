// Android 17 asks before an app may reach phones on the same Wi-Fi. We explain that first, once.
const assert = require('node:assert/strict')
const path = require('node:path')
const { test } = require('node:test')
const { chromium } = require('playwright-core')

const state = (inside) => ({
  me: { sk: 'x', prefs: { steps: 2 } }, within: [], inbox: [], chats: [], people: [],
  circle: { inside, adds: [], waiting: [], knocks: [], intros: [], codes: [] }
})
async function open (t, allowed) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH }); t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 390, height: 780 } })
  await page.route('http://evenly.test/', r => r.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
  await page.addInitScript(a => { window.asked = 0; window.EvenlyNative = { post () {}, near: () => a, askNear: () => { window.asked++ } } }, allowed)
  await page.goto('http://evenly.test/')
  const say = inside => page.evaluate(d => window.fromCore({ ev: 'state', data: d }), state(inside))
  return { page, say, title: page.getByRole('heading', { name: 'Phones on the same Wi-Fi' }) }
}

test('asks once, and only after someone is in', async t => {
  const { page, say, title } = await open(t, false)
  await say(false); assert.equal(await title.count(), 0)
  await say(true); await title.waitFor()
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
