// Small things on the screens that went wrong once: see #256.
const assert = require('node:assert/strict'); const path = require('node:path'); const { test } = require('node:test'); const { chromium } = require('playwright-core')

const PERSON = { id: 'me', n: 'Test', age: 30, g: 'w', sk: 'x', want: 0, tags: [], job: '', q: 'Tea or coffee?', bio: '', ph: [], prefs: { steps: 4, min: 18, max: 99 } }
async function open (t) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH }); t.after(() => browser.close()); const page = await browser.newPage({ viewport: { width: 360, height: 700 } }); page.setDefaultTimeout(5000)
  await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
  await page.addInitScript(() => { window.sent = []; window.stays = []; window.EvenlyNative = { post: v => { const m = JSON.parse(v); window.sent.push(m); setTimeout(() => window.fromCore({ re: m.id, ok: null })) }, stay: on => window.stays.push(on) } })
  await page.goto('http://evenly.test/')
  const say = ({ me, circle, ...more } = {}) => page.evaluate(state => window.fromCore({ ev: 'state', data: state }), { net: { peers: 1 }, me: me === null ? null : { ...PERSON, ...me }, within: [], inbox: [], people: [], passed: [], blocked: [], sent: [], chats: [], looks: 0, facts: { w: 0, o: 0, st: 0, ap: 0, a: 0, done: 0 }, ranks: { of: 1, ap: { pos: 0, v: 0 }, st: { pos: 0, v: 0 }, a: { pos: 0, v: 0 } }, circle: { inside: true, by: null, alone: false, late: '', yes: null, left: 0, wait: 0, adds: [], waiting: [], knocks: [], intros: [], codes: [], ...circle }, ...more })
  return { page, say, sent: (cmd) => page.evaluate(cmd => window.sent.filter(m => m.cmd === cmd).map(m => m.args), cmd), text: (id) => page.locator('#' + id).innerText() }
}

test('a name with an apostrophe is shown as it is', async t => {
  const { page, say, text } = await open(t); await say()
  await page.evaluate(() => window.fromCore({ ev: 'note', data: { kind: 'code', who: 'x', name: '', n: 'D’Arcy & D\'Arcy', why: 'old' } })); assert.match(await text('toast'), /Ask D’Arcy & D'Arcy for a new one/)
})
test('who starts dating through the filters needs a photo first', async t => {
  const { page, say, sent, text } = await open(t); await say()
  const pick = async () => { await page.locator('#n-find').click(); await page.getByRole('button', { name: 'Filters' }).click(); await page.locator('#e-fsk-w').click(); await page.getByRole('button', { name: 'Show', exact: true }).click() }
  await pick(); await page.getByRole('heading', { name: 'Edit profile' }).waitFor(); assert.deepEqual(await sent('edit'), []); assert.match(await text('toast'), /Add at least one photo/); assert.equal(await page.locator('#e-sk-w').getAttribute('aria-pressed'), 'true')
  await page.locator('#you').getByRole('button', { name: 'Cancel' }).click(); await say({ me: { ph: ['ab'] } }); await pick(); assert.deepEqual(await sent('edit'), [[{ sk: 'w' }]])
})
test('erasing everything also ends staying connected', async t => {
  const { page, say } = await open(t); const stays = () => page.evaluate(() => window.stays); await say(); await page.locator('#n-you').click(); await page.locator('#stay').check(); assert.deepEqual(await stays(), [true])
  await page.getByRole('button', { name: 'Delete my profile' }).click(); await page.getByRole('button', { name: 'Erase everything' }).click(); assert.deepEqual(await stays(), [true, false]); assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('ui')).stay), false)
})
test('when the core can not start, the screen says so, and goes on when it can', async t => {
  const { page, say, text } = await open(t); await page.evaluate(() => window.fromCore({ re: 0, err: 'ENOSPC' })); assert.match(await text('join'), /could not start[\s\S]*Do not remove the app/); assert.equal(await page.locator('nav').isVisible(), false)
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT }); await say(); assert.equal(await page.locator('#join').isVisible(), false); assert.equal(await page.locator('nav').isVisible(), true)
})
test('a new code says what goes from this phone', async t => {
  const { page, say, text } = await open(t); const blocked = [{ id: 'b', n: 'Bo' }]
  const read = async (state) => { await say(state); await page.locator('#n-friends').click(); await page.locator('#friends [data-do="enter"]').first().click(); const s = await text('dlg'); await page.locator('#dlg').getByRole('button', { name: 'Cancel' }).click(); return s }
  assert.doesNotMatch(await read({ circle: { late: 'used', by: 'Max' } }), /go from this phone/)
  assert.match(await read({ circle: { late: 'used', by: 'Max' }, blocked }), /Your profile stays the same\. You start again as someone new, so your chats, your friends and the people you blocked go from this phone/)
  assert.match(await read({ blocked }), /You’ll become friends/)
})
test('someone you wrote to can be blocked', async t => {
  const { page, say, sent } = await open(t); await say({ me: { sk: 'a' }, sent: [{ id: 'ab', p: { n: 'D\'Arcy', age: 31, ph: [] } }] }); await page.locator('#n-chats').click()
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT }); await page.getByRole('button', { name: 'Block D\'Arcy' }).click(); await page.getByRole('button', { name: 'Just block' }).click(); assert.deepEqual(await sent('block'), [['ab']])
})
test('the invitation says it is for 18 and over, and its code can still be read', async t => {
  const { page, say } = await open(t); const Code = require('../core/code'); const code = Code.write('ab'.repeat(32), 'cd'.repeat(16), 'Max'); await say()
  await page.evaluate(code => { EvenlyNative.share = x => { window.out = x }; EvenlyNative.post = v => { const m = JSON.parse(v); setTimeout(() => window.fromCore({ re: m.id, ok: m.cmd === 'invite' ? code : null })) } }, code)
  await page.locator('#n-friends').click(); await page.getByRole('button', { name: 'Add a friend' }).click(); await page.waitForFunction(() => window.out); const out = await page.evaluate(() => window.out)
  assert.match(out, /18 and over/); assert.equal(Code.read(out).name, 'Max')
})
test('warning friends names someone who seems under 18, and says that the reason stays here', async t => {
  const { page, say, sent, text } = await open(t); await say({ me: { sk: 'a' }, sent: [{ id: 'ab', p: { n: 'Bo', age: 18, ph: [] } }] }); await page.locator('#n-chats').click(); await page.getByRole('button', { name: 'Block Bo' }).click()
  assert.match(await text('dlg'), /seems to be under 18\. Your friends’ phones don’t hear the reason/); if (process.env.SHOT) { await page.waitForTimeout(600); await page.screenshot({ path: process.env.SHOT }) }
  await page.getByRole('button', { name: 'Block and warn my friends' }).click(); assert.deepEqual(await sent('warn'), [['ab']])
})
