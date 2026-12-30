const assert = require('node:assert/strict')
const path = require('node:path')
const { test } = require('node:test')
const { chromium } = require('playwright-core')

const rank = { v: 0, pos: 1 }
const state = {
  me: { id: 'preview', n: 'Vera', age: 30, g: 'n', sk: 'x', want: 2, q: 'Why?', job: '', ph: [], prefs: { steps: 2 } },
  chats: [], inbox: [], passed: [], blocked: [], looks: 0, net: { peers: 0 }, circle: { knocks: [] },
  facts: { w: 0, o: 0, st: 0, ap: 0, a: 0, done: 0 }, ranks: { of: 1, ap: rank, st: rank, a: rank }
}

test('the bottom of You says which version this is', async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  t.after(() => browser.close())
  const open = async phone => {
    const page = await browser.newPage({ viewport: { width: 320, height: 640 } })
    page.setDefaultTimeout(5000)
    await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
    await page.addInitScript(phone)
    await page.goto('http://evenly.test/#you')
    await page.evaluate(s => window.fromCore({ ev: 'state', data: s }), state)
    await page.getByRole('button', { name: 'Delete my profile' }).waitFor()
    return page
  }
  const android = await open(() => { window.EvenlyNative = { post () {}, version: () => '0.2.0 (308, trial 273 a1b2c3d)' } })
  const line = android.getByText('Version 0.2.0 (308, trial 273 a1b2c3d)', { exact: true })
  await line.scrollIntoViewIfNeeded()
  if (process.env.SHOT) await android.screenshot({ path: process.env.SHOT })
  const box = await line.boundingBox()
  const bar = await android.locator('nav').boundingBox()
  assert.ok(box.y + box.height <= bar.y, 'not behind the buttons at the bottom')

  const iphone = await open(() => { window.webkit = { messageHandlers: { core: { postMessage () {} } } }; window.appVersion = '0.2.0 (3)' })
  await iphone.getByText('Version 0.2.0 (3)', { exact: true }).waitFor()

  // an older app around the page, or a browser: no empty line
  const older = await open(() => { window.EvenlyNative = { post () {} } })
  assert.equal(await older.getByText('Version').count(), 0)
})
