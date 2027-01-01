// Staying clear of the tricks of dating apps: see #289.
const assert = require('node:assert/strict'); const path = require('node:path'); const { test } = require('node:test'); const { chromium } = require('playwright-core')

const none = { w: 0, o: 0, st: 0, ap: 0, a: 0, done: 0 }; const person = (more) => ({ id: 'aa'.repeat(32), n: 'Mila', age: 31, g: 'w', want: 0, tags: [], job: '', q: 'Sea or mountains?', bio: '', ph: [], ...none, fit: 1, steps: 2, kb: [], odds: 0.5, ...more })
async function open (t, people = [], before) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH }); t.after(() => browser.close()); const page = await browser.newPage({ viewport: { width: 360, height: 700 } }); page.setDefaultTimeout(5000)
  await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
  await page.addInitScript(before => { window.EvenlyNative = { post () {} }; if (before && !localStorage.getItem('ui')) localStorage.setItem('ui', before) }, before)
  const r = (pos, v) => ({ pos, v }); const state = { net: { peers: 1 }, me: { id: 'me', n: 'Test', age: 30, g: 'm', sk: 'w', want: 1, tags: [], job: '', q: 'Tea?', bio: '', ph: [], prefs: { steps: 4, min: 18, max: 99 } }, within: [], inbox: [], people, eligible: people.length, others: 19, passed: [], blocked: [], sent: [], chats: [], looks: 3, facts: none, ranks: { of: 20, ap: r(17, 0), st: r(4, 1), a: r(2, 1) }, circle: { inside: true, by: null, alone: false, late: '', yes: null, left: 0, wait: 0, adds: [], waiting: [], knocks: [], intros: [], codes: [] } }
  const load = async () => { await page.goto('http://evenly.test/#find'); await page.reload(); await page.evaluate(s => window.fromCore({ ev: 'state', data: s }), state) }; await load()
  const shot = async (n) => { if (process.env.SHOT) { await page.waitForTimeout(600); await page.screenshot({ path: process.env.SHOT + n + '.png' }) } }
  return { page, load, shot, text: (id) => page.locator('#' + id).innerText() }
}

// Before this the ranking was on, and every phone had that written down without anyone choosing it.
test('your ranking is off until you ask for it, also on a phone from before, and the tip stays', async t => {
  const { page, load, shot, text } = await open(t, [], '{"ranks":true}'); const stats = async () => { await page.locator('#n-you').click(); await page.locator('#pg-stats').click() }
  await stats(); await shot('stats'); assert.match(await text('you'), /What could help\s+Fuller profiles/); assert.doesNotMatch(await text('you'), /Popularity|17th/)
  await page.getByRole('button', { name: 'Show my ranking' }).click(); assert.match(await text('you'), /Popularity: 17th of 20/); await load(); await stats(); assert.match(await text('you'), /Popularity: 17th of 20/)
  await page.getByRole('button', { name: 'Hide my ranking' }).click(); assert.doesNotMatch(await text('you'), /Popularity/)
})
test('a card never says that nobody waits for someone', async t => {
  const { page, shot, text } = await open(t, [person()]); await shot('card'); assert.equal((await text('chips')).match(/Good moment to write/g).length, 1); const live = await page.locator('#live').textContent()
  assert.match(live, /Good moment to write/); assert.doesNotMatch(live, /waiting|nobody|Nobody/); assert.equal(await page.locator('#live .sig > div').count(), 3)
})
test('a card says how many wait when someone is busy, and promises no good moment with someone who hardly answers', async t => {
  const busy = await open(t, [person({ w: 5, done: 9, a: 80, odds: 0.3 })]); assert.match(await busy.text('chips'), /5 people waiting/); assert.equal(await busy.page.locator('#live .sig > div').count(), 4)
  const quiet = await open(t, [person({ done: 9, a: 5, odds: 0.05 })]); assert.doesNotMatch(await quiet.text('chips'), /Good moment|waiting/); assert.match(await quiet.page.locator('#live').textContent(), /A long shot today/)
})
test('the app says what it never does', async t => {
  const { page, shot, text } = await open(t); await page.locator('#n-you').click(); await page.locator('#pg-about').click(); await shot('never'); assert.match(await text('never'), /never do[\s\S]*pay for a better place[\s\S]*sell your data/)
})
