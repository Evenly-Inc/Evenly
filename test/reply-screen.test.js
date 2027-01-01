// Holding a message in a chat: replying to it and reacting with an emoji.
const assert = require('node:assert/strict')
const path = require('node:path')
const { test } = require('node:test')
const { chromium } = require('playwright-core')

const rank = { v: 0, pos: 1 }
const state = (m, more) => ({
  me: { id: 'preview', n: 'Nora', age: 30, g: 'w', sk: 'x', want: 0, q: 'Tea?', job: '', ph: [], prefs: { steps: 6 } }, inbox: [], sent: [], passed: [], blocked: [], looks: 0, net: { peers: 0 }, within: [0, 0, 0, 0, 0, 0, 0],
  circle: { inside: 1, knocks: [], intros: [], adds: [], waiting: [], codes: [], wait: 0, left: 10 },
  facts: { w: 0, o: 0, st: 0, ap: 0, a: 0, done: 0 }, ranks: { of: 1, ap: rank, st: rank, a: rank },
  chats: [{ id: 'friend', p: { id: 'friend', n: 'Bowen', age: 0, job: '', tags: [], ph: [] }, fr: true, live: true, m, more: 0, ...more }]
})

async function chat (t, m, more) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, hasTouch: true }); page.setDefaultTimeout(5000)
  const errors = []; page.on('pageerror', e => errors.push(e.message))
  await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
  await page.addInitScript(() => { window.sent = []; window.EvenlyNative = { post: value => window.sent.push(JSON.parse(value)) } })
  await page.goto('http://evenly.test/#friends')
  const show = (m, more) => page.evaluate(s => window.fromCore({ ev: 'state', data: s }), state(m, more)); await show(m, more)
  const list = await page.locator('#friends').innerText()
  await page.getByText('Bowen').first().click(); await page.locator('#log').waitFor()
  const hold = async (n, ms = 600) => { const b = await page.locator(`[data-message="${n}"]`).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(ms); await page.mouse.up() }
  return { page, errors, show, hold, list, sent: async cmd => (await page.evaluate(c => window.sent.filter(m => m.cmd === c), cmd)).map(m => m.args) }
}
const open = page => page.evaluate(() => document.getElementById('dlg').open)

test('hold a message, choose Reply, and its start stands above the answer', async t => {
  const { page, errors, sent, hold, show } = await chat(t, [{ s: 't', m: 'Coffee <b>tomorrow</b>?', t: 1 }, { s: 'm', m: 'Hm', t: 2 }])
  await hold(0, 150); assert.equal(await open(page), false, 'a tap does nothing')
  await hold(0); assert.equal(await open(page), true); await page.getByRole('button', { name: 'Reply', exact: true }).click()
  assert.equal(await page.evaluate(() => document.activeElement.id), 'ci'); assert.equal(await page.locator('#re .qt').innerText(), 'Bowen\nCoffee <b>tomorrow</b>?')
  await page.getByRole('button', { name: 'Don’t reply to this message' }).click(); assert.equal(await page.locator('#re').isHidden(), true)
  await hold(0); await page.getByRole('button', { name: 'Reply', exact: true }).click(); await page.locator('#ci').fill('Yes!'); await page.locator('#ci').press('Enter')
  await page.locator('#ci').fill('At ten'); await page.locator('#ci').press('Enter')
  assert.deepEqual(await sent('say'), [['friend', 'Yes!', { s: 't', t: 1, m: 'Coffee <b>tomorrow</b>?' }], ['friend', 'At ten']]); assert.equal(await page.locator('#re').isHidden(), true)
  await show([{ s: 't', m: 'Coffee <b>tomorrow</b>?', t: 1 }, { s: 'm', m: 'Yes!', t: 3, q: { s: 't', t: 1, m: 'Coffee <b>tomorrow</b>?' } }, { s: 't', m: 'What?', t: 4, q: { s: 'm' } }])
  await page.locator('[data-message="1"] .qt').click(); assert.match(await page.locator('[data-message="0"]').getAttribute('class'), /hit/)
  await page.locator('[data-message="2"] .qt').click(); await page.getByText('That message is not on this phone.').waitFor(); assert.deepEqual(errors, [])
})

test('the question stands in the same bubble as the answer, for both', async t => {
  const long = 'What is the best thing that happened to you this year, and who was there with you when it did? Tell me all of it, please!'
  const { page, errors } = await chat(t, [{ s: 'm', m: 'Beach!!', t: 1, ask: 'Forest or <b>beach</b>?' }, { s: 't', m: 'I won’t tell', t: 2, ask: long }, { s: 't', m: 'Hi', t: 3 }])
  assert.equal(await page.locator('[data-message="0"]').innerText(), 'Bowen asked\nForest or <b>beach</b>?\nBeach!!'); assert.equal(await page.locator('[data-message="1"]').innerText(), `You asked\n${long}\nI won’t tell`)
  assert.equal(await page.locator('[data-message="1"] .ask span').evaluate(e => e.scrollHeight <= e.clientHeight), true, 'the whole question can be read'); assert.equal(await page.locator('[data-message="2"] .ask').count(), 0)
  if (process.env.ASKSHOT) await page.screenshot({ path: process.env.ASKSHOT }); assert.deepEqual(errors, [])
})

test('the emoji someone uses most come first, and the others are below them', async t => {
  const m = [{ s: 't', m: 'Hello', t: 1 }]; const { page, errors, sent, hold, show } = await chat(t, m)
  const top = () => page.locator('.em.top button').allInnerTexts()
  const pick = async e => { await hold(0); if (!(await top()).includes(e)) await page.getByRole('button', { name: 'More emoji' }).click(); await page.locator('#dlg').getByRole('button', { name: e, exact: true }).first().click() }
  await hold(0); assert.deepEqual((await top()).slice(0, 6), ['👍', '❤️', '😂', '😮', '😢', '🙏']); await page.keyboard.press('Escape')
  await pick('🔥'); await pick('🍕'); await pick('🍕'); await hold(0); assert.deepEqual((await top()).slice(0, 6), ['🍕', '🔥', '👍', '❤️', '😂', '😮']); await page.keyboard.press('Escape')
  assert.deepEqual((await sent('react'))[0], ['friend', { s: 't', t: 1, m: 'Hello' }, '🔥'])
  await show([{ ...m[0], r: { m: '👍', t: '👍' } }, { s: 'm', m: 'Hi', t: 2, r: { t: '❤️' } }]); assert.deepEqual(await page.locator('.rx').allInnerTexts(), ['👍 2', '❤️'])
  await page.locator('.rx').first().click(); assert.equal(await page.locator('.em.top [aria-pressed=true]').innerText(), '👍'); assert.deepEqual(errors, [])
})

test('holding a photo that opens once does not open it, and what can not be done is not offered', async t => {
  const { page, sent, hold, list } = await chat(t, [{ s: 't', p: 'aabbccddeeff', oi: '112233445566', o: 1, t: 1 }, { s: 't', p: 'bbbbccddeeff', o: 2, t: 2 }, { s: 'n', m: 'You ended this chat.' }, { s: 'm', m: 'Bye', t: 3 }], { un: 1, rn: '😂' })
  assert.match(list, /Reacted 😂 to your message/)
  await hold(0); assert.equal(await open(page), true); assert.equal((await sent('once')).length, 0); assert.equal(await page.getByRole('button', { name: 'Copy' }).count(), 0); assert.equal(await page.locator('.em.top').count(), 1); await page.keyboard.press('Escape')
  await hold(1); assert.equal(await page.locator('.em.top').count(), 0); await page.getByRole('button', { name: 'Reply', exact: true }).waitFor(); await page.keyboard.press('Escape')
  await hold(2); assert.equal(await open(page), false)
  await hold(3); await page.getByRole('button', { name: 'Copy' }).click(); await page.getByText('Copied').waitFor()
})
