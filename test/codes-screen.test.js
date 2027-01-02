// What someone reads whose code was used already, is too old, or whose inviter said yes but has to wait.
const assert = require('node:assert/strict'); const path = require('node:path'); const { test } = require('node:test'); const { chromium } = require('playwright-core')

test('a code that does not work says why, whom to ask, and where to put the new one', async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH }); t.after(() => browser.close()); const page = await browser.newPage({ viewport: { width: 360, height: 700 } }); page.setDefaultTimeout(5000)
  await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
  await page.addInitScript(() => { window.sent = []; window.EvenlyNative = { post: v => { const m = JSON.parse(v); window.sent.push(m); setTimeout(() => window.fromCore({ re: m.id, ok: m.cmd === 'whose' ? 'Max' : null })) } } })
  await page.goto('http://evenly.test/#find')
  const say = (circle, sk = 'a') => page.evaluate(state => window.fromCore({ ev: 'state', data: state }), { net: { peers: 1 }, me: { id: 'me', n: 'Test', age: 30, sk, ph: [], prefs: { steps: 4 } }, within: [], inbox: [], people: [], passed: [], blocked: [], sent: [], chats: [], circle: { inside: false, by: 'Max', alone: false, late: '', yes: null, left: 0, wait: 0, adds: [], waiting: [], knocks: [], intros: [], codes: [], ...circle } })
  const deck = () => page.locator('#deck').innerText(); const go = async (h) => { await page.evaluate(h => { location.hash = h }, h) }

  await say({}); assert.match(await deck(), /Ask Max to open Evenly and tap “Yes, I know them”. Keep Evenly open on your phone too/)
  await say({ yes: { from: Date.now() + 864e5 } }); assert.match(await deck(), /Max said yes\. You get in from \w+day/); assert.doesNotMatch(await deck(), /Ask Max to open/)
  await say({ yes: { from: 0 } }); assert.match(await deck(), /as soon as their phone can let someone in/)
  await say({ late: 'used' }); assert.match(await deck(), /already used\. Ask Max for a new one\. Your profile stays the same/); if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
  await say({ late: 'old' }); assert.match(await deck(), /too old\. A code works for 24 hours\. Ask Max/)
  await page.getByRole('button', { name: 'Enter a new code' }).click(); await page.locator('#ec').fill('EVENLY123'); await page.locator('#dlg').getByRole('button', { name: 'Join' }).click(); await page.waitForFunction(() => window.sent.some(m => m.cmd === 'rejoin' && m.args[0] === 'EVENLY123')); assert(!(await page.evaluate(() => window.sent.some(m => m.cmd === 'addFriend'))))
  await go('friends'); assert.match(await page.locator('#friends').innerText(), /too old/); assert.equal(await page.locator('#friends').getByRole('button', { name: 'Enter a new code' }).count(), 1)

  // For the inviter: somebody else tried the code too, and until when an open one works.
  await say({ inside: true, by: null, knocks: [{ id: 'a', n: 'Ann', age: 30, job: '', ph: [], nw: 1, yes: 0, more: 1 }], codes: [{ k: 'abc', t: Date.now() }] }); const text = await page.locator('#friends').innerText(); assert.match(text, /Someone else tried this code too/); assert.match(text, /Works for one person, until \w+day/)
  await page.evaluate(() => window.fromCore({ ev: 'note', data: { kind: 'code', who: 'x', name: '', n: 'Max', why: 'used' } })); assert.match(await page.locator('#toast').innerText(), /already used\. Ask Max for a new one/)
})
