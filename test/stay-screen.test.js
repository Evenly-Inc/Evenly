// Ending a chat with a date, and staying friends when both want that.
const assert = require('node:assert/strict'); const path = require('node:path'); const { test } = require('node:test'); const { chromium } = require('playwright-core')

test('staying friends after a date that ended', async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH }); t.after(() => browser.close()); const page = await browser.newPage({ viewport: { width: 390, height: 780 } }); page.setDefaultTimeout(5000)
  await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
  await page.addInitScript(() => { window.sent = []; window.EvenlyNative = { post: v => window.sent.push(JSON.parse(v)) } })
  await page.goto('http://evenly.test/#chats')
  const chat = (id, n, more) => ({ id, fr: 0, end: 0, stay: 0, un: 0, t: Date.now(), sure: 0, m: [{ s: 't', m: 'Hi', t: Date.now() }], p: { id, n, age: 30, job: '', tags: [], ph: [] }, ...more })
  const show = (...chats) => page.evaluate(state => window.fromCore({ ev: 'state', data: state }), { net: { peers: 1 }, me: { id: 'me', n: 'Test', age: 30, sk: 'a', ph: [], prefs: { steps: 4 } }, within: [], inbox: [], people: [], passed: [], blocked: [], sent: [], chats, circle: { knocks: [], intros: [], codes: [], adds: [], waiting: [] } })
  const sent = () => page.evaluate(() => window.sent.filter(m => ['wrap', 'stay', 'endSoon', 'goOn'].includes(m.cmd)).map(m => [m.cmd, ...m.args])); const shot = async (n) => { if (process.env.SHOT) { await page.waitForTimeout(600); await page.screenshot({ path: process.env.SHOT + n + '.png' }) } }
  const dlg = page.locator('#dlg'); const open = async (id) => { await page.evaluate(h => { location.hash = h }, id === 'a' ? 'friends' : 'chats'); await page.locator('#c-' + id).click() }; const end = async (id) => { await open(id); await page.locator('[data-do="more"]').click(); await dlg.getByRole('button', { name: 'End this chat' }).click(); await dlg.getByText('Shall we move to the friendzone?').waitFor() }

  await show(chat('b', 'Ben')); await end('b'); await shot('1'); await dlg.getByRole('button', { name: 'Cancel' }).click(); assert.deepEqual(await sent(), [])
  await end('b'); await dlg.getByRole('button', { name: 'Just end this chat' }).click(); assert.deepEqual(await sent(), [['endSoon', 'b']])
  await show(chat('b', 'Ben', { end: 1, undo: 1, stay: 1 })); await open('b'); await shot('6'); assert.equal(await page.locator('#cf').count(), 0); await page.getByRole('button', { name: 'Undo' }).click(); assert.deepEqual((await sent()).slice(1), [['goOn', 'b']])
  await show(chat('b', 'Ben', { end: 1, stay: 1 })); assert.equal(await page.getByRole('button', { name: 'Undo' }).count(), 0); await page.evaluate(() => { window.sent = window.sent.filter(m => m.cmd !== 'goOn') }); await show(chat('b', 'Ben'))
  await end('b'); await dlg.getByRole('button', { name: 'End, and stay friends if Ben wants to' }).click(); assert.deepEqual((await sent()).slice(1), [['wrap', 'b'], ['stay', 'b']])

  // While the chat goes on, under More.
  const more = async () => { await open('b'); await page.locator('[data-do="more"]').click(); await dlg.locator('[data-do="zone"]').click() }
  await show(chat('b', 'Ben', { stay: 1 })); assert.equal(await page.locator('#chat #stay').count(), 0); await open('b'); await page.locator('[data-do="more"]').click(); await shot('4'); await dlg.locator('[data-do="zone"]').click(); await dlg.getByText('Shall we move to the friendzone?').waitFor(); await shot('5'); await dlg.getByRole('button', { name: 'Become friends' }).click(); assert.deepEqual((await sent()).at(-1), ['stay', 'b']); assert.equal(await dlg.evaluate(d => d.open), false)
  await show(chat('b', 'Ben', { stay: 2 })); await more(); await dlg.getByRole('button', { name: 'Take it back' }).click(); assert.deepEqual((await sent()).at(-1), ['stay', 'b', false])

  await show(chat('b', 'Ben', { end: 1, stay: 1 })); await open('b'); await shot('2'); await page.locator('#stay').getByRole('button', { name: 'Stay friends' }).click(); assert.deepEqual((await sent()).at(-1), ['stay', 'b'])
  await show(chat('b', 'Ben', { end: 1, stay: 2 })); await shot('3'); assert.match(await page.locator('#stay').innerText(), /Ben only hears that by choosing it too/); await page.getByRole('button', { name: 'Take it back' }).click(); assert.deepEqual((await sent()).at(-1), ['stay', 'b', false])
  await show(chat('b', 'Ben', { end: 1 })); assert.equal(await page.locator('#stay').count(), 0)
  await show(chat('a', 'Max', { fr: 1 })); await open('a'); await page.locator('[data-do="more"]').click(); await dlg.getByRole('button', { name: 'End this friendship' }).click(); assert.deepEqual((await sent()).at(-1), ['wrap', 'a'])
})
