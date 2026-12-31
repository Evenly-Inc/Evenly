// Someone's answer to your question shows on their card, not as a message. You like or write back from the card.
const assert = require('node:assert/strict')
const path = require('node:path')
const { test } = require('node:test')
const { chromium } = require('playwright-core')

const rank = { v: 0, pos: 1 }
const person = (more) => ({ id: 'aa'.repeat(32), n: 'Mila', age: 31, g: 'w', want: 0, tags: [], job: '', q: 'Sea or mountains?', bio: '', ph: [], w: 0, o: 0, st: 0, ap: 0, a: 0, done: 0, fit: 1, steps: 2, kb: [], odds: 0.5, ...more })
const state = (people, inbox) => ({
  me: { id: 'preview', n: 'Jeroen', age: 30, g: 'm', sk: 'w', want: 0, tags: [], q: 'You plan our second date. What do we do?', job: '', ph: [], prefs: { steps: 6, min: 18, max: 99 } },
  inbox, sent: [], passed: [], blocked: [], looks: 0, net: { peers: 1 }, within: [1, 1, 1, 1, 1, 1, 1], people, eligible: people.length, others: 1, chats: [],
  circle: { inside: 1, knocks: [], intros: [], adds: [], waiting: [], codes: [], wait: 0, left: 10 },
  facts: { w: 0, o: 0, st: 0, ap: 0, a: 0, done: 0 }, ranks: { of: 1, ap: rank, st: rank, a: rank }
})

async function open (t, hash, data) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 390, height: 780 } }); page.setDefaultTimeout(5000)
  const errors = []; page.on('pageerror', e => errors.push(e.message))
  await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
  await page.addInitScript(() => { window.sent = []; window.EvenlyNative = { post: value => window.sent.push(JSON.parse(value)) } })
  await page.goto('http://evenly.test/#' + hash)
  await page.evaluate(s => window.fromCore({ ev: 'state', data: s }), data)
  return { page, errors, sent: cmd => page.evaluate(c => window.sent.filter(m => m.cmd === c), cmd) }
}

test('the answer to your question is on their card, with your question above it', async t => {
  const p = person({ ans: 'We go bowling.', aid: 'h1' })
  const { page, errors } = await open(t, 'find', state([p], [{ id: 'h1', a: p.id, m: 'We go bowling.', p, card: true }]))
  await page.getByText('Mila answered your question').waitFor()
  await page.getByText('You plan our second date. What do we do?').waitFor(); await page.getByText('We go bowling.').waitFor()
  assert.deepEqual(errors, [])
})

test('a card without an answer has no such part', async t => {
  const { page, errors } = await open(t, 'find', state([person()], []))
  await page.getByText('Sea or mountains?').waitFor()
  assert.equal(await page.getByText('answered your question').count(), 0); assert.deepEqual(errors, [])
})

test('an answer is counted at Discover, where the card is, and Dates says so while it is empty', async t => {
  const p = person({ ans: 'We go bowling.', aid: 'h1' })
  const { page, errors } = await open(t, 'chats', state([p], [{ id: 'h1', a: p.id, m: 'We go bowling.', p, card: true }]))
  await page.getByText('Someone answered your question. Look at their card in Discover.').waitFor(); assert.equal(await page.locator('#db').textContent(), '1'); assert.equal(await page.locator('#badge').textContent(), '')
  assert.equal(await page.getByText('We go bowling.').count(), 0); assert.equal(await page.getByRole('button', { name: 'Answer', exact: true }).count(), 0)
  await page.locator('#n-find').click(); await page.getByText('Mila answered your question').waitFor()
  assert.deepEqual(errors, [])
})

test('an answer whose card does not come is not announced', async t => {
  const p = person()
  const { page, errors } = await open(t, 'chats', state([], [{ id: 'h1', a: p.id, m: 'We go bowling.', p, card: false }]))
  await page.getByRole('heading', { name: 'Your chats' }).waitFor(); assert.equal(await page.locator('#db').textContent(), '')
  assert.equal(await page.getByText('answered your question').count(), 0); assert.equal(await page.locator('#badge').textContent(), ''); assert.deepEqual(errors, [])
})

const chatWith = (more, chat) => { const p = person({ job: 'Teacher', bio: 'I bake too much bread.', want: 1, tags: [0, 1], ph: ['p1', 'p2', 'p3', 'p4'], ...more }); const s = state([], []); s.me.tags = [0]; return { ...s, chats: [{ id: p.id, p, m: [{ s: 't', m: 'Hi!', t: 1 }], more: 0, ...chat }] } }
async function openCard (t, data) {
  const o = await open(t, data.chats[0].fr ? 'friends' : 'chats', data); await o.page.locator('#c-' + data.chats[0].id).click(); await o.page.locator('#chat [data-do="who"]').click()
  return { ...o, dlg: o.page.locator('#dlg') }
}

test('after a match the whole card opens from the chat', async t => {
  const { page, errors, sent, dlg } = await openCard(t, chatWith())
  await dlg.getByRole('heading', { name: 'Mila, 31' }).waitFor()
  for (const s of ['Teacher', '1 in common', 'I bake too much bread.', 'Sea or mountains?', 'A date', 'cooking', 'live music']) await dlg.getByText(s, { exact: true }).waitFor()
  assert.equal(await dlg.locator('img').count(), 4, 'all the photos'); assert.equal(await dlg.getByText(/How busy|waiting/).count(), 0)
  if (process.env.SHOT) {
    await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 80; c.height = 100; const x = c.getContext('2d'); for (const m of window.sent.filter(m => m.cmd === 'img')) { x.fillStyle = 'hsl(' + m.id * 70 + ',50%,60%)'; x.fillRect(0, 0, 80, 100); window.fromCore({ re: m.id, ok: c.toDataURL('image/jpeg') }) } }); await page.waitForTimeout(300)
    await page.screenshot({ path: process.env.SHOT }); await dlg.evaluate(d => { d.scrollTop = 560 }); await page.waitForTimeout(200); await page.screenshot({ path: process.env.SHOT.replace('.png', '-2.png') })
  }
  await dlg.evaluate(d => { d.scrollTop = d.scrollHeight }); await dlg.getByRole('button', { name: 'Close' }).click(); assert.equal(await dlg.isVisible(), false, 'the way out stays in view')
  assert.equal((await sent('skip')).length + (await sent('glance')).length, 0); assert.deepEqual(errors, [])
})

test('a friend keeps the short sheet, without the question from the cards', async t => {
  const { errors, dlg } = await openCard(t, chatWith({}, { fr: 1 }))
  await dlg.getByRole('heading', { name: 'Mila, 31' }).waitFor(); assert.equal(await dlg.getByText('Sea or mountains?').count(), 0); assert.deepEqual(errors, [])
})

test('“Not today” puts a card away, and undo brings it back', async t => {
  const a = person(); const b = person({ id: 'bb'.repeat(32), n: 'Sanne' }); const { page, errors, sent } = await open(t, 'find', state([a, b], [])); const top = () => page.locator('#card h2').first().innerText(); const now = (s) => page.evaluate(s => window.fromCore({ ev: 'state', data: s }), s)
  await page.getByRole('button', { name: 'Not today' }).click(); await page.waitForFunction(() => document.querySelector('#card h2').innerText.startsWith('Sanne')); assert.deepEqual((await sent('hide')).map(m => m.args), [[a.id]]); assert.equal((await sent('skip')).length, 0)
  await now(state([b], [])); await page.locator('#undo').click(); await now(state([a, b], [])); assert.match(await top(), /^Mila/); assert.deepEqual((await sent('unhide')).map(m => m.args), [[a.id]])
  // The app can stay open until tomorrow. Then the card comes by again by itself.
  await page.getByRole('button', { name: 'Not today' }).click(); await page.waitForFunction(() => document.querySelector('#card h2').innerText.startsWith('Sanne')); await now(state([b], [])); await now(state([b, a], [])); await page.locator('[data-do=pass]').click(); await page.waitForFunction(() => document.querySelector('#card h2').innerText.startsWith('Mila')); assert.deepEqual(errors, [])
})
