// Build with npm run ui. Run with npm run test:ui after npx playwright-core install chromium,
// or set CHROMIUM_PATH to an installed Chromium executable.
const assert = require('node:assert/strict')
const path = require('node:path')
const { test } = require('node:test')
const { chromium } = require('playwright-core')

test('friend chat follows incoming messages only when reading at the bottom', async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  try {
    const page = await browser.newPage({ viewport: { width: 1024, height: 720 } })
    // Load the same built page as the preview, with synthetic state from the app bridge.
    await page.route('http://evenly.test/', route => route.fulfill({
      path: path.join(__dirname, '../ui/index.html')
    }))
    await page.addInitScript(() => { window.EvenlyNative = { post () {} } })
    await page.goto('http://evenly.test/')

    const history = Array.from({ length: 200 }, (_, t) => ({ s: 't', m: `History message ${t}`, t }))
    const chat = { id: 'friend', p: { n: 'Bowen Preview' }, m: history.slice(), more: 0, fr: true, live: true }
    const state = {
      me: { sk: 'x', prefs: { steps: 2 } }, within: [], inbox: [], chats: [chat],
      circle: { inside: true, adds: [], waiting: [], knocks: [], intros: [], codes: [] }
    }
    const refresh = () => page.evaluate(data => window.fromCore({ ev: 'state', data }), state)
    const append = async (message, side = 't') => {
      history.push({ s: side, m: message, t: history.length })
      // The core keeps a 200-message window until the reader requests more.
      chat.m = history.slice(-200)
      chat.more = history.length - chat.m.length
      await refresh()
    }

    await refresh()
    await page.getByRole('button', { name: /Bowen Preview/ }).click()
    const log = page.locator('#log')
    const fromBottom = () => log.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)
    assert.ok(await fromBottom() <= 1, 'opening a chat shows its latest messages')

    const earlier = log.getByText('History message 35', { exact: true })
    await earlier.evaluate(el => el.scrollIntoView({ block: 'center' }))
    const previousTop = (await earlier.boundingBox()).y
    assert.ok(await fromBottom() > 100, 'reader is well away from the latest message')

    await append('New message while reading')
    assert.equal(await log.getByText('New message while reading').count(), 1)
    assert.ok(Math.abs((await earlier.boundingBox()).y - previousTop) <= 1, 'the same earlier message stays in place')

    await log.evaluate(el => { el.scrollTop = el.scrollHeight })
    await append('New message at the bottom')
    assert.ok(await fromBottom() <= 1, 'a reader at the bottom continues to see new messages')

    await earlier.evaluate(el => el.scrollIntoView({ block: 'center' }))
    await append('My reply', 'm')
    assert.ok(await fromBottom() <= 1, 'a message I sent still brings my chat to the bottom')
  } finally {
    await browser.close()
  }
})
