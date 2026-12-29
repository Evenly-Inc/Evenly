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
  const all = page.locator('.info.ans'); await all.getByText('You plan our second date. What do we do?').waitFor(); await all.getByText('We go bowling.').waitFor()
  assert.deepEqual(errors, [])
})

test('a card without an answer has no such part', async t => {
  const { page, errors } = await open(t, 'find', state([person()], []))
  await page.getByText('Sea or mountains?').waitFor()
  assert.equal(await page.getByText('answered your question').count(), 0); assert.deepEqual(errors, [])
})

test('chats no longer show the answer as a message, and point to the card', async t => {
  const p = person({ ans: 'We go bowling.', aid: 'h1' })
  const { page, errors } = await open(t, 'chats', state([p], [{ id: 'h1', a: p.id, m: 'We go bowling.', p, card: true }]))
  await page.getByText('One person answered your question.').waitFor()
  assert.equal(await page.getByText('We go bowling.').count(), 0); assert.equal(await page.getByRole('button', { name: 'Answer', exact: true }).count(), 0)
  await page.getByRole('button', { name: 'Look at the card' }).click(); await page.getByText('Mila answered your question').waitFor()
  assert.deepEqual(errors, [])
})

test('an answer whose card does not come is not announced', async t => {
  const p = person()
  const { page, errors } = await open(t, 'chats', state([], [{ id: 'h1', a: p.id, m: 'We go bowling.', p, card: false }]))
  await page.getByRole('heading', { name: 'Your chats' }).waitFor()
  assert.equal(await page.getByText('answered your question').count(), 0); assert.equal(await page.locator('#badge').textContent(), ''); assert.deepEqual(errors, [])
})

test('the question is on the first screen of the card, right above the button to answer it', async t => {
  const long = 'If we could leave tomorrow morning with one small bag and no plan at all, where would you take me first, and why there??'
  for (const [q, width, height] of [['Sea or mountains?', 390, 780], [long, 360, 640]]) {
    const { page, errors } = await open(t, 'find', state([person({ q, job: 'Teacher' })], []))
    await page.setViewportSize({ width, height })
    const ask = page.getByText(q); await ask.waitFor()
    const box = await ask.boundingBox(); const button = await page.getByRole('button', { name: 'Answer', exact: true }).boundingBox(); const name = await page.getByRole('heading', { name: 'Mila, 31' }).boundingBox()
    assert.ok(name.y > 0 && box.y > name.y && box.y + box.height <= button.y, 'the question is between the name and the button'); assert.deepEqual(errors, [])
  }
})

test('an answer is on the first screen too, under your question, and a long one leaves the name in view', async t => {
  for (const [ans, width, height] of [['We go bowling.', 390, 780], ['We take the first train and see where it stops. '.repeat(20), 360, 640]]) {
    const p = person({ ans, aid: 'h1', job: 'Teacher' })
    const { page, errors } = await open(t, 'find', state([p], [{ id: 'h1', a: p.id, m: ans, p, card: true }]))
    await page.setViewportSize({ width, height })
    const said = page.locator('.said'); await said.waitFor(); assert.match(await said.innerText(), /You plan our second date[^]*(bowling|first train)/)
    const box = await said.boundingBox(); const button = await page.getByRole('button', { name: 'Answer back' }).boundingBox(); const name = await page.getByRole('heading', { name: 'Mila, 31' }).boundingBox()
    assert.ok(name.y > 0 && box.y > name.y && box.y + box.height <= button.y, 'the answer is between the name and the button')
    assert.equal(await page.locator('.info.ans .quote').textContent(), ans); assert.equal(await page.getByText('Sea or mountains?').count(), 1); assert.deepEqual(errors, [])
  }
})
