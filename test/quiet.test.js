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
  // an Android phone: it is told the choice, so notifications can leave out who and what
  await page.addInitScript(() => { window.told = []; window.EvenlyNative = { post () {}, plain: on => window.told.push(on) } })
  const rank = { v: 0, pos: 1 }
  const open = async () => {
    await page.goto('about:blank') // so that the next line really opens the app again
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
  assert.deepEqual(await page.evaluate(() => window.told), [false, true])
  await page.getByText('Notifications don’t say who or what. The app’s icon changes too').waitFor()

  await open()
  assert.ok(await quiet.isChecked())
  assert.ok(!pink(await main()), 'still quiet after the app opens again')
  await quiet.uncheck()
  assert.ok(pink(await main()))
  assert.deepEqual(await page.evaluate(() => window.told), [true, false])
})

// The chip on a card of someone many people are waiting for, and the tiles under Your numbers: dark words on a colour.
test('words on a coloured background are readable in both looks, light and dark', async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  t.after(() => browser.close())
  const rank = { v: 0, pos: 1 }
  const person = { id: 'aa'.repeat(32), n: 'Mila', age: 31, g: 'w', want: 0, tags: [], job: '', q: 'Sea or mountains?', bio: '', ph: [], w: 5, o: 0, st: 0, ap: 0, a: 0, done: 0, fit: 1, steps: 2, kb: [], odds: 0.5 }
  const state = {
    me: { id: 'preview', n: 'Jeroen', age: 30, g: 'm', sk: 'w', want: 0, tags: [], q: 'Why?', job: '', ph: [], prefs: { steps: 6, min: 18, max: 99 } },
    inbox: [], sent: [], passed: [], blocked: [], looks: 0, net: { peers: 1 }, within: [1, 1, 1, 1, 1, 1, 1], people: [person], eligible: 1, others: 1, chats: [],
    circle: { inside: 1, knocks: [], intros: [], adds: [], waiting: [], codes: [], wait: 0, left: 10 },
    facts: { w: 0, o: 0, st: 0, ap: 0, a: 0, done: 0 }, ranks: { of: 1, ap: rank, st: rank, a: rank }
  }
  for (const colorScheme of ['light', 'dark']) {
    for (const quiet of [false, true]) {
      const page = await browser.newPage({ viewport: { width: 390, height: 780 }, colorScheme })
      page.setDefaultTimeout(5000)
      await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
      await page.addInitScript(quiet => { window.EvenlyNative = { post () {} }; localStorage.setItem('ui', JSON.stringify({ quiet })) }, quiet)
      await page.goto('http://evenly.test/#find')
      await page.evaluate(s => window.fromCore({ ev: 'state', data: s }), state)
      const contrast = text => text.evaluate(e => {
        const light = c => { const [r, g, b] = c.match(/[\d.]+/g).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
        let back = e; while (/rgba\(.*, 0\)|transparent/.test(getComputedStyle(back).backgroundColor)) back = back.parentElement
        const a = light(getComputedStyle(e).color); const b = light(getComputedStyle(back).backgroundColor)
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      })
      const look = `${colorScheme}, ${quiet ? 'neutral look' : 'house style'}`
      const chip = page.getByText('5 people waiting')
      await chip.waitFor()
      const onCard = await contrast(chip)
      assert.ok(onCard >= 4.5, `chip, ${look}: ${onCard.toFixed(2)}`)
      // the three coloured tiles under Your numbers have small words on them
      await page.evaluate(() => { location.hash = 'you' })
      await page.getByRole('button', { name: 'Your numbers' }).click()
      for (const words of ['looked at you', 'wrote to you', 'so far']) {
        const tile = await contrast(page.locator('.big3 .s', { hasText: words }))
        assert.ok(tile >= 4.5, `"${words}", ${look}: ${tile.toFixed(2)}`)
      }
      await page.close()
    }
  }
})
