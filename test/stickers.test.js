// Emoji and stickers in a chat: choosing them, sending them, and how they look.
const assert = require('node:assert/strict')
const path = require('node:path')
const { test } = require('node:test')
const { chromium } = require('playwright-core')

const rank = { v: 0, pos: 1 }
const state = (m) => ({
  me: { id: 'preview', n: 'Nora', age: 30, g: 'w', sk: 'x', want: 0, q: 'Tea?', job: '', ph: [], prefs: { steps: 6 } }, inbox: [], sent: [], passed: [], blocked: [], looks: 0, net: { peers: 0 }, within: [0, 0, 0, 0, 0, 0, 0],
  circle: { inside: 1, knocks: [], intros: [], adds: [], waiting: [], codes: [], wait: 0, left: 10 },
  facts: { w: 0, o: 0, st: 0, ap: 0, a: 0, done: 0 }, ranks: { of: 1, ap: rank, st: rank, a: rank },
  chats: [{ id: 'friend', p: { id: 'friend', n: 'Bowen', age: 0, job: '', tags: [], ph: [] }, fr: true, live: true, m, more: 0 }]
})

async function chat (t, m) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  t.after(() => browser.close())
  const page = await browser.newPage(); page.setDefaultTimeout(5000)
  const errors = []; page.on('pageerror', e => errors.push(e.message))
  await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
  await page.addInitScript(() => {
    window.sent = []; window.secured = []
    window.EvenlyNative = { post: value => window.sent.push(JSON.parse(value)), secure: on => window.secured.push(on) }
  })
  await page.goto('http://evenly.test/#friends')
  await page.evaluate(s => window.fromCore({ ev: 'state', data: s }), state(m))
  await page.getByText('Bowen').first().click(); await page.locator('#log').waitFor()
  return { page, errors, sent: cmd => page.evaluate(c => window.sent.filter(m => m.cmd === c), cmd), reply: r => page.evaluate(v => window.fromCore(v), r) }
}


test('an emoji goes into the message where the cursor is, and the delete button takes a whole one away', async t => {
  const { page, errors, sent } = await chat(t, [{ s: 't', m: 'Hello', t: 1 }])
  await page.locator('#ci').fill('Tea now'); await page.evaluate(() => document.getElementById('ci').setSelectionRange(3, 3))
  const open = page.getByRole('button', { name: 'Emoji and stickers' }); await open.click()
  assert.equal(await page.evaluate(() => document.activeElement.id === 'ci'), false) // the keyboard of the phone goes away
  await page.locator('#pk').getByRole('button', { name: '☕', exact: true }).click(); assert.equal(await page.locator('#ci').inputValue(), 'Tea☕ now')
  for (const e of ['❤️', '👩‍❤️‍👩', '🤷‍♀️', '👍']) {
    await page.locator('#pk').getByRole('button', { name: e, exact: true }).first().click(); assert.equal(await page.locator('#ci').inputValue(), `Tea☕${e} now`)
    await page.getByRole('button', { name: 'Delete' }).click(); assert.equal(await page.locator('#ci').inputValue(), 'Tea☕ now')
  }
  await page.getByRole('button', { name: 'Send', exact: true }).click(); assert.deepEqual((await sent('say'))[0].args, ['friend', 'Tea☕ now'])
  await open.click(); await open.click(); await page.getByText('Used before').waitFor()
  assert.equal(await page.locator('#pk .em').first().locator('button').first().textContent(), '👍')
  await page.locator('#ci').focus(); assert.equal(await page.locator('#pk').isHidden(), true)
  await open.click(); assert.equal(await page.evaluate(() => window.goBack()), true); assert.equal(await page.locator('#pk').isHidden(), true); assert.equal(await page.locator('#log').isVisible(), true)
  assert.deepEqual(errors, [])
})

for (const old of [false, true]) {
  test(`the delete button takes away a whole character that came from the keyboard${old ? ', also on a phone without Intl.Segmenter' : ''}`, async t => {
    const { page, errors } = await chat(t, [{ s: 't', m: 'Hello', t: 1 }]); if (old) await page.evaluate(() => { delete Intl.Segmenter })
    assert.equal(await page.evaluate(() => !Intl.Segmenter), old)
    for (const e of ['1️⃣', '#️⃣', 'e\u0301', '❤️', '👩‍❤️‍👩', '👍🏽', '🇳🇱', '🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}', 'x']) {
      await page.locator('#ci').fill('Tea🇧🇪' + e); await page.getByRole('button', { name: 'Emoji and stickers' }).click()
      await page.getByRole('button', { name: 'Delete' }).click(); assert.equal(await page.locator('#ci').inputValue(), 'Tea🇧🇪', e)
      await page.getByRole('button', { name: 'Delete' }).click(); assert.equal(await page.locator('#ci').inputValue(), 'Tea', e)
    }
    assert.deepEqual(errors, [])
  })
}

test('a sticker goes out as a line of text, keeps the message that was being typed, and is drawn', async t => {
  const { page, errors, sent } = await chat(t, [{ s: 't', m: '👋 Hi! (sticker)', t: 1 }, { s: 'm', m: '😂👍', t: 2 }, { s: 't', m: 'Nice 👍', t: 3 }, { s: 't', m: '12', t: 4 }, { s: 'm', m: 'Hi! (sticker)', t: 5 }])
  assert.deepEqual(await page.locator('#log p').evaluateAll(ps => ps.map(p => p.className)), ['t only', 'm only big', 't', 't', 'm'])
  await page.locator('#log').getByRole('img', { name: 'Sticker: Hi!' }).waitFor()
  await page.locator('#ci').fill('Half a mess')
  await page.getByRole('button', { name: 'Emoji and stickers' }).click(); await page.getByRole('button', { name: 'Stickers', exact: true }).click()
  await page.getByRole('button', { name: 'Send sticker: Coffee?' }).click()
  assert.deepEqual((await sent('say')).map(m => m.args), [['friend', '☕ Coffee? (sticker)']]); assert.equal(await page.locator('#ci').inputValue(), 'Half a mess')
  await page.evaluate(s => window.fromCore({ ev: 'state', data: s }), state([{ s: 'm', m: '☕ Coffee? (sticker)', t: 6 }]))
  await page.locator('#log').getByRole('img', { name: 'Sticker: Coffee?' }).waitFor()
  await page.getByRole('button', { name: 'Back' }).click(); await page.getByText('Sticker: Coffee?').waitFor(); assert.deepEqual(errors, [])
})
