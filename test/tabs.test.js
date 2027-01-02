// Friends, Discover and Dates: every chat is in one tab, and every tab counts its own news.
const assert = require('node:assert/strict'); const path = require('node:path'); const { test } = require('node:test'); const { chromium } = require('playwright-core')

const chat = (id, n, more = {}) => ({ id, fr: 0, end: 0, stay: 0, un: 0, t: 1, sure: 0, mut: 0, more: 0, m: [{ s: 't', m: 'Hi from ' + n, t: 1 }], p: { id, n, age: 30, job: '', tags: [], ph: [] }, ...more })
const state = (chats, more = {}) => ({ net: { peers: 1 }, me: { id: 'me', n: 'Test', age: 30, sk: 'a', tags: [], ph: [], prefs: { steps: 4, near: 2, min: 18, max: 99 } }, within: [2, 5, 9, 12, 12, 12, 12], inbox: [], people: [], passed: [], blocked: [], sent: [], chats, circle: { inside: 1, left: 3, wait: 0, knocks: [], intros: [], codes: [], adds: [], waiting: [] }, ...more })
async function open (t, data, hash = 'friends') {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH }); t.after(() => browser.close()); const page = await browser.newPage({ viewport: { width: 390, height: 780 } }); page.setDefaultTimeout(5000)
  const errors = []; page.on('pageerror', e => errors.push(e.message))
  await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
  await page.addInitScript(() => { window.sent = []; window.EvenlyNative = { post: v => window.sent.push(JSON.parse(v)) } })
  await page.goto('http://evenly.test/#' + hash); const show = d => page.evaluate(s => window.fromCore({ ev: 'state', data: s }), d); await show(data)
  const at = async (tab) => { await page.locator('#n-' + tab).click(); await page.locator('#' + tab).waitFor(); return page.locator('#' + tab).innerText() }
  const counts = async () => [await page.locator('#fb').textContent(), await page.locator('#db').textContent(), await page.locator('#badge').textContent()]
  const lit = () => page.locator('nav [aria-current=page]').allInnerTexts().then(a => a.map(x => x.replace(/\d+/g, '').trim()))
  const shot = async (n) => { if (process.env.SHOT) { await page.waitForTimeout(500); await page.screenshot({ path: process.env.SHOT + n + '.png' }) } }
  return { page, errors, show, at, counts, lit, shot }
}
const where = async (o, name) => { const f = (await o.at('friends')).includes(name); const d = (await o.at('chats')).includes(name); return [f && 'friends', d && 'dates'].filter(Boolean) }

test('a chat is in one tab only, also after it ended', async t => {
  const o = await open(t, state([chat('a', 'Anna', { fr: 1, un: 2 }), chat('b', 'Ben', { un: 1 }), chat('c', 'Carl', { fr: 1, m: [], mut: 2 }), chat('d', 'Dora', { m: [{ s: 'n', m: 'You like each other.' }], un: 1 }), chat('e', 'Eva', { fr: 1, end: 1 }), chat('f', 'Finn', { end: 1 })]))
  for (const n of ['Anna', 'Carl', 'Eva']) assert.deepEqual(await where(o, n), ['friends'], n)
  for (const n of ['Ben', 'Dora', 'Finn']) assert.deepEqual(await where(o, n), ['dates'], n)
  await o.shot('dates'); const f = await o.at('friends'); await o.shot('friends'); assert(f.indexOf('Ended') > f.indexOf('Carl') && f.indexOf('Eva') > f.indexOf('Ended')); assert.match(f, /Hi from Anna/); assert.match(f, /Knows 2 of your friends/)
  assert.deepEqual(o.errors, [])
})

test('every tab counts its own news, and an ended chat counts nowhere', async t => {
  const knock = { id: '9a', n: 'Mila', age: 27, ph: [], nw: 1 }; const answer = { id: 'h', a: 'x', m: 'Yes', p: {}, card: true }; const more = { inbox: [answer, { ...answer, id: 'i', card: false }] }
  const s = state([chat('a', 'Anna', { fr: 1, un: 2 }), chat('b', 'Ben', { un: 1 }), chat('c', 'Carl', { un: 4 }), chat('d', 'Dora', { fr: 1, end: 1, un: 1 }), chat('e', 'Eva', { end: 1, un: 1 })], more); s.circle.knocks = [knock, { ...knock, id: '9b', yes: 1 }]
  const o = await open(t, s); assert.deepEqual(await o.counts(), ['2', '1', '2'])
  assert.equal(await o.page.locator('#c-a .cnt').innerText(), '2'); assert.equal(await o.page.locator('#c-d .cnt').count(), 0)
  assert.doesNotMatch(await o.at('chats'), /answered your question/); await o.show(state([chat('a', 'Anna', { fr: 1 }), chat('b', 'Ben')])); assert.deepEqual(await o.counts(), ['', '', '']); assert.deepEqual(o.errors, [])
})

test('a date who becomes a friend moves with all messages, also while the chat is open', async t => {
  const m = [{ s: 't', m: 'Coffee?', t: 1 }, { s: 'm', m: 'Yes!', t: 2 }]; const o = await open(t, state([chat('b', 'Ben', { m })]), 'chats')
  await o.page.locator('#c-b').click(); assert.deepEqual(await o.lit(), ['Dates'])
  await o.show(state([chat('b', 'Ben', { fr: 1, m: [...m, { s: 'n', m: 'You’re friends now.', t: 3 }] })])); assert.deepEqual(await o.lit(), ['Friends']); const log = await o.page.locator('#log').innerText(); for (const x of ['Coffee?', 'Yes!', 'friends now']) assert(log.includes(x), x)
  await o.page.getByRole('button', { name: 'Back' }).click(); await o.page.locator('#friends').waitFor(); assert.deepEqual(await where(o, 'Ben'), ['friends']); assert.deepEqual(o.errors, [])
})

test('a friendship that ends while you look keeps its chat under Friends', async t => {
  const o = await open(t, state([chat('a', 'Anna', { fr: 1 })])); await o.page.locator('#c-a').click(); await o.show(state([chat('a', 'Anna', { fr: 1, end: 1 })])); assert.deepEqual(await o.lit(), ['Friends'])
  await o.page.evaluate(() => window.goBack()); await o.page.locator('#friends').waitFor(); await o.page.locator('#c-a').click(); assert.match(await o.page.locator('#log').innerText(), /Hi from Anna/); assert.deepEqual(o.errors, [])
})

test('online is said in the chat and not in the lists, and a phone going offline moves nothing', async t => {
  const on = (live) => state([chat('a', 'Anna', { fr: 1, live }), chat('b', 'Ben', { live, un: 1 })]); const o = await open(t, on(1)); const both = async () => [await o.at('friends'), await o.at('chats'), await o.counts()]; const before = await both()
  assert.equal(await o.page.locator('.on').count(), 0); await o.page.locator('#c-b').click(); assert.equal(await o.page.locator('#cs').innerText(), 'Online')
  await o.show(on(0)); assert.match(await o.page.locator('#cs').innerText(), /^Offline/); assert.deepEqual(await both(), before); assert.deepEqual(o.errors, [])
})

test('your reach is with the settings of the cards, and follows the slider', async t => {
  const o = await open(t, state([])); assert.doesNotMatch(await o.at('friends'), /Your reach/); await o.page.locator('#n-find').click(); await o.page.getByRole('button', { name: 'Filters' }).click(); const lit = () => o.page.locator('#rg .y').count(); assert.equal(await lit(), 3)
  await o.page.locator('#rg').scrollIntoViewIfNeeded(); await o.shot('filters'); await o.page.locator('#st').focus(); await o.page.keyboard.press('ArrowRight'); assert.equal(await lit(), 4); assert.deepEqual(o.errors, [])
})

test('the app opens on Dates when there is a match or a chat with a date, and otherwise on Friends', async t => {
  const match = { m: [{ s: 'n', m: 'You like each other.' }] }; const friend = chat('a', 'Anna', { fr: 1, un: 1 })
  for (const [tab, ...chats] of [['friends'], ['friends', friend], ['friends', friend, chat('b', 'Ben', { end: 1 })], ['chats', friend, chat('b', 'Ben')], ['chats', chat('b', 'Ben', match)]]) {
    const o = await open(t, state(chats), ''); await o.page.locator('#' + tab).waitFor(); assert.deepEqual(await o.lit(), [tab === 'chats' ? 'Dates' : 'Friends'])
    // Something new does not pull someone to another tab, and Back from Discover leads here before it leaves the app.
    await o.at('find'); await o.show(state([...chats, chat('z', 'Zoe')])); assert.deepEqual(await o.lit(), ['Discover']); await o.show(state(chats))
    assert.equal(await o.page.evaluate(() => window.goBack()), true); await o.page.locator('#' + tab).waitFor(); assert.equal(await o.page.evaluate(() => window.goBack()), false); assert.deepEqual(o.errors, [])
  }
})
