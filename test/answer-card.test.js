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

test('an answer is counted at Discover, where the card is, and Dates says so while it is empty', async t => {
  const p = person({ ans: 'We go bowling.', aid: 'h1' })
  const { page, errors } = await open(t, 'chats', state([p], [{ id: 'h1', a: p.id, m: 'We go bowling.', p, card: true }]))
  await page.getByText('Someone answered your question. Look at their card in Discover.').waitFor(); assert.equal(await page.locator('#db').textContent(), '1'); assert.equal(await page.locator('#badge').textContent(), '')
  assert.equal(await page.getByText('We go bowling.').count(), 0); assert.equal(await page.getByRole('button', { name: 'Write your answer' }).count(), 0)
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

test('the question is on the first screen of the card, right above the box to answer it', async t => {
  const long = 'If we could leave tomorrow morning with one small bag and no plan at all, where would you take me first, and why there??'
  for (const [q, width, height] of [['Sea or mountains?', 390, 780], [long, 360, 640]]) {
    const { page, errors } = await open(t, 'find', state([person({ q, job: 'Teacher' })], []))
    await page.setViewportSize({ width, height })
    const ask = page.getByText(q); await ask.waitFor()
    const box = await ask.boundingBox(); const button = await page.getByRole('button', { name: 'Write your answer' }).boundingBox(); const name = await page.getByRole('heading', { name: 'Mila, 31' }).boundingBox()
    assert.ok(name.y > 0 && box.y > name.y && box.y + box.height <= button.y, 'the question is between the name and the box'); assert.deepEqual(errors, [])
  }
})

test('an answer to your question is on the photo too: above their question, the name stays in view, and it is read out once', async t => {
  const long = 'We take the first train and see where it stops. '.repeat(20).trim(); const ask = 'If we could leave tomorrow morning with one small bag and no plan at all, where would you take me first, and why there??'
  for (const [ans, q, warned, width, height] of [['We go bowling.', 'Sea or mountains?', false, 390, 780], [long, ask, true, 360, 640]]) {
    const p = person({ ans, q, warned, aid: 'h1', job: 'Teacher' })
    const { page, errors } = await open(t, 'find', state([p], [{ id: 'h1', a: p.id, m: ans, p, card: true }]))
    await page.setViewportSize({ width, height })
    const got = page.locator('#card .got'); await got.waitFor(); assert.match(await got.innerText(), /You plan our second date[^]*(bowling|first train)/)
    const at = async l => { const b = await l.boundingBox(); return [b.y, b.y + b.height] }
    const top = await at(page.locator('#deck')); const name = await at(page.getByRole('heading', { name: 'Mila, 31' })); const mine = await at(got); const theirs = await at(page.locator('#card .ask')); const button = await at(page.getByRole('button', { name: 'Answer back' }))
    assert.ok(top[0] < name[0] && name[1] <= mine[0] && mine[1] <= theirs[0] && theirs[1] <= button[0], JSON.stringify({ top, name, mine, theirs, button }))
    if (warned) { const w = await at(page.locator('#card .cap .warn')); assert.ok(name[1] <= w[0] && w[1] <= mine[0], 'a warning comes before the answer') } else assert.equal(await page.locator('#card .warn').count(), 0)
    const read = await page.locator('#card').ariaSnapshot(); assert.equal(read.split(ans).length, 2, 'the whole answer, once'); assert.equal(read.split('bad experience').length, warned ? 2 : 1); assert.deepEqual(errors, [])
  }
})

test('a plain like is never on a card, and neither is an answer without its text', async t => {
  const { page, errors } = await open(t, 'find', state([person({ aid: 'h1', at: 1 })], [])); await page.getByText('Sea or mountains?').waitFor()
  assert.equal(await page.locator('#card .got').count(), 0); assert.equal(await page.locator('#card .chips').count(), 1); assert.deepEqual(errors, [])
})

test('the box under the question opens the sheet, keeps what you started, and “Not today” stands between pass and like', async t => {
  const p = person({ job: 'Teacher' }); const { page, errors, sent } = await open(t, 'find', state([p], []))
  await page.getByRole('button', { name: 'Write your answer' }).click(); await page.locator('#hi').fill('Mountains, always'); await page.keyboard.press('Escape'); await page.getByRole('button', { name: 'Mountains, always' }).click()
  assert.equal(await page.locator('#hi').inputValue(), 'Mountains, always'); await page.getByRole('button', { name: 'Send', exact: true }).click()
  assert.deepEqual((await sent('hello')).map(m => m.args), [[p.id, 'Mountains, always']]); assert.deepEqual(errors, [])
})

test('pass, “Not today” and like stand next to each other, under the box, on a small phone too', async t => {
  const { page, errors } = await open(t, 'find', state([person()], [])); await page.setViewportSize({ width: 320, height: 568 })
  const at = n => page.getByRole('button', { name: n, exact: true }).boundingBox(); const [box, no, later, yes] = [await at('Write your answer'), await at('Pass'), await at('Not today'), await at('Like')]
  assert.ok(box.y + box.height <= yes.y && no.x + no.width <= later.x && later.x + later.width <= yes.x && yes.x + yes.width <= 320, JSON.stringify({ box, no, later, yes })); assert.ok(later.height >= 44); assert.deepEqual(errors, [])
})

test('a friend’s card has no box: they only hear it when you like each other', async t => {
  const { page, errors } = await open(t, 'find', state([person({ steps: 1 })], [])); await page.getByText('Sea or mountains?').waitFor()
  assert.equal(await page.locator('#card .box').count(), 0); assert.deepEqual(errors, [])
})

test('a tap on the photo hides the text and the buttons, and another tap brings them back', async t => {
  const a = person({ ph: ['ab'.repeat(32)] }); const b = person({ id: 'bb'.repeat(32), n: 'Sanne', ph: ['cd'.repeat(32)] })
  const { page, errors, sent } = await open(t, 'find', state([a, b], [])); const seen = async () => { await page.waitForTimeout(250); return page.evaluate(() => ['#card .cap', '#acts'].map(q => getComputedStyle(document.querySelector(q)).opacity).join()) }
  const tip = page.getByText('Tap the photo to see it'); await tip.waitFor(); assert.equal(await seen(), '1,1')
  await page.mouse.click(195, 200); assert.equal(await seen(), '0,0'); assert.equal(await tip.count(), 0)
  const like = await page.locator('[data-do=like]').boundingBox(); await page.mouse.click(like.x + 38, like.y + 38); assert.equal(await seen(), '1,1', 'a tap where a hidden button is only brings it back'); assert.deepEqual(await sent('glance'), [])
  await page.mouse.click(195, 200); await page.evaluate(s => window.fromCore({ ev: 'state', data: s }), state([{ ...a, w: 3 }, b], [])); assert.equal(await seen(), '0,0', 'news from the core does not bring the text back')
  await page.mouse.move(195, 200); await page.mouse.down(); await page.mouse.move(260, 200, { steps: 4 }); await page.mouse.move(340, 200, { steps: 4 }); await page.mouse.up()
  await page.waitForFunction(() => document.querySelector('#card h2').innerText.startsWith('Sanne')); assert.equal((await sent('glance')).length, 1); assert.equal(await seen(), '1,1', 'the next card starts with its text'); assert.equal(await tip.count(), 0)
  await page.mouse.click(195, 200); await page.locator('#card').evaluate(c => { c.scrollTop = 300 }); assert.equal(await seen(), '1,1', 'who scrolls on gets the buttons back'); assert.deepEqual(errors, [])
})

test('the photo alone also works with a keyboard, and a screen reader keeps everything', async t => {
  const { page, errors } = await open(t, 'find', state([person({ ph: ['ab'.repeat(32)] })], [])); const peek = page.getByRole('button', { name: 'Show only the photo' })
  await peek.focus(); await page.keyboard.press('Enter'); assert.equal(await peek.getAttribute('aria-pressed'), 'true'); assert.equal(await page.locator('#deck.bare').count(), 1)
  const read = await page.locator('#find').ariaSnapshot(); for (const s of ['Mila, 31', 'Sea or mountains?', 'Write your answer', 'Not today', 'Like']) assert.ok(read.includes(s), s)
  await page.keyboard.press('Tab'); assert.equal(await page.locator('#deck.bare').count(), 0); assert.equal(await peek.getAttribute('aria-pressed'), 'false'); assert.deepEqual(errors, [])
})

test('a card without a photo has nothing to hide', async t => {
  const { page, errors } = await open(t, 'find', state([person()], [])); await page.getByText('Sea or mountains?').waitFor(); await page.mouse.click(195, 200)
  assert.equal(await page.locator('#deck.bare').count(), 0); assert.equal(await page.locator('.tip').count(), 0); assert.deepEqual(errors, [])
})

/* a moment of rest, and "I met someone": see #289 */
const many = (n, from = 0) => Array.from({ length: n }, (_, i) => person({ id: (from + i + 16).toString(16).padStart(2, '0').repeat(32), n: 'P' + (from + i) }))
test('after twenty cards the app asks if it is enough, and one tap goes on', async t => {
  const all = many(45); const { page, errors, sent } = await open(t, 'find', state(all, [])); const rest = page.getByRole('heading', { name: 'Enough for today?' }); const card = (i) => page.waitForFunction(n => document.querySelector('#card h2')?.innerText.startsWith(n + ','), 'P' + i)
  const pass = async (from, to) => { for (let i = from; i < to; i++) { await card(i); await page.locator('#card').evaluate(c => { c.style.transition = 'none' }); await page.locator(i % 2 ? '[data-do=pass]' : '[data-do=like]').click() } }
  await pass(0, 19); await card(19); assert.equal(await rest.count(), 0); await page.locator('[data-do=pass]').click(); await rest.waitFor(); if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + 'rest.png' })
  await page.keyboard.press('ArrowRight'); assert.equal((await sent('glance')).length, 10) // nobody is liked unseen
  await page.locator('#undo').click(); await page.evaluate(s => window.fromCore({ ev: 'state', data: s }), state(all, [])); await card(19); await page.locator('[data-do=pass]').click(); await rest.waitFor()
  await page.getByRole('button', { name: 'Keep looking' }).click(); await pass(20, 39); await card(39); await page.locator('[data-do=pass]').click(); await rest.waitFor(); assert.deepEqual(errors, [])
})
test('the moment of rest is over the next day, and someone who answered you does not wait behind it', async t => {
  const { page } = await open(t, 'find', state(many(1), [])); const seen = async (d, people) => { await page.evaluate(d => localStorage.setItem('ui', JSON.stringify({ rest: { d, n: 20 } })), d); await page.reload(); await page.evaluate(s => window.fromCore({ ev: 'state', data: s }), state(people, [])) }; const today = await page.evaluate(() => new Date().toDateString()); const rest = page.getByRole('heading', { name: 'Enough for today?' })
  await seen(today, many(1)); await rest.waitFor(); await seen('Mon Jan 01 2024', many(1)); await page.locator('#card').waitFor(); assert.equal(await rest.count(), 0)
  await seen(today, [person({ ans: 'We go bowling.', aid: 'h1' }), ...many(1)]); await page.locator('#card').waitFor(); assert.equal(await rest.count(), 0)
  await seen(today, []); await page.getByRole('heading', { name: 'Nobody new nearby' }).or(page.getByRole('heading', { name: 'No match with your settings' })).waitFor()
})
test('“I met someone” turns dating off and nothing else', async t => {
  const s = state([], []); const { page, sent, errors } = await open(t, 'you', s); const dlg = page.locator('#dlg'); const button = page.getByRole('button', { name: 'I met someone' })
  await button.click(); await dlg.getByRole('button', { name: 'Not yet' }).click(); assert.equal((await sent('edit')).length, 0); await button.click(); if (process.env.SHOT) { await page.waitForTimeout(600); await page.screenshot({ path: process.env.SHOT + 'met.png' }) }
  await dlg.getByRole('button', { name: 'Turn dating off' }).click(); const m = (await sent('edit'))[0]; assert.deepEqual(m.args, [{ sk: 'x' }]); await page.evaluate(([id, s]) => { window.fromCore({ re: id, ok: null }); window.fromCore({ ev: 'state', data: s }) }, [m.id, { ...s, me: { ...s.me, sk: 'x' } }])
  await page.getByText('Enjoy it, you two!').waitFor(); assert.equal(await button.count(), 0); assert.deepEqual(errors, [])
})
