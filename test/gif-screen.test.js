// Sending a GIF from your own phone, and seeing one (#245).
const assert = require('node:assert/strict'); const path = require('node:path'); const { test } = require('node:test'); const { chromium } = require('playwright-core'); const G = require('./gif-made')

const good = G.url(G.plain); const rank = { v: 0, pos: 1 }
async function chat (t, m, calm) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH }); t.after(() => browser.close()); const page = await browser.newPage({ viewport: { width: 360, height: 700 }, reducedMotion: calm ? 'reduce' : 'no-preference' }); page.setDefaultTimeout(5000); const errors = []; page.on('pageerror', e => errors.push(e.message))
  await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') })); await page.addInitScript(gif => { window.sent = []; window.EvenlyNative = { post: v => { const m = JSON.parse(v); window.sent.push(m); setTimeout(() => window.fromCore({ re: m.id, ok: m.cmd === 'photoData' ? gif : null })) } } }, good); await page.goto('http://evenly.test/#friends')
  await page.evaluate(s => window.fromCore({ ev: 'state', data: s }), { me: { id: 'me', n: 'Nora', age: 30, g: 'w', sk: 'x', want: 0, q: 'Tea?', job: '', ph: [], prefs: { steps: 6 } }, inbox: [], sent: [], passed: [], blocked: [], people: [], looks: 0, net: { peers: 1 }, within: [], circle: { inside: 1, knocks: [], intros: [], adds: [], waiting: [], codes: [], wait: 0, left: 10 }, facts: {}, ranks: { of: 1, ap: rank, st: rank, a: rank }, chats: [{ id: 'friend', p: { id: 'friend', n: 'Bowen', age: 0, job: '', tags: [], ph: [] }, fr: true, live: true, m, more: 0 }] })
  await page.locator('#c-friend').click(); await page.locator('#log').waitFor(); return { page, errors, sent: cmd => page.evaluate(c => window.sent.filter(m => m.cmd === c).map(m => m.args), cmd), pick: (b, name = 'a.gif', mimeType = 'image/gif') => page.locator('#file').setInputFiles({ name, mimeType, buffer: Buffer.from(b) }) }
}
const row = { s: 't', p: 'ab'.repeat(12), g: 1, t: Date.now() }

test('a chosen GIF is shown first, and goes as it is, with your words', async t => {
  const { page, errors, sent, pick } = await chat(t, []); await page.locator('[data-do=pick]').click(); await pick(G.plain); await page.getByText('Send this GIF to Bowen?').waitFor(); assert.equal(await page.locator('#pf [data-do=howpic]').count(), 0); assert.match(await page.locator('#ph').innerText(), /stays in the chat/)
  await page.locator('#pc').fill('Ha!'); await page.locator('#pf').getByRole('button', { name: 'Send', exact: true }).click(); assert.deepEqual(await sent('photo'), [['friend', good, null, 'Ha!']]); assert.deepEqual(errors, [])
})
test('one that is too large, or broken, says so and is not sent', async t => {
  const { page, sent, pick } = await chat(t, []); await page.locator('[data-do=pick]').click(); await pick(Buffer.alloc(2097153)); await page.getByText('larger than 2 MB').waitFor(); await page.locator('[data-do=pick]').click(); await pick([1, 2, 3]); await page.getByText('can’t open that GIF').waitFor(); assert.equal(await page.locator('#pf').count(), 0); assert.deepEqual(await sent('photo'), [])
})
test('a GIF plays in the chat, and stands still until you play it when your phone asks for less movement', async t => {
  const src = (page) => page.locator('#log img').evaluate(i => i.src.slice(0, 15)); const one = await chat(t, [row]); await one.page.locator('#log img[src]').waitFor(); assert.equal(await src(one.page), 'data:image/gif;'); assert.equal(await one.page.locator('[data-do=play]').count(), 0)
  const two = await chat(t, [row], true); await two.page.locator('#log img[src]').waitFor(); assert.equal(await src(two.page), 'data:image/png;'); const play = two.page.getByRole('button', { name: 'Play or stop this GIF' }); await play.click(); assert.equal(await src(two.page), 'data:image/gif;'); await play.click(); assert.equal(await src(two.page), 'data:image/png;'); assert.deepEqual(two.errors, [])
})
test('a GIF that waits for a newer version says why, and can be cancelled', async t => {
  const { page, sent } = await chat(t, [{ ...row, s: 'm', w: 1, wait: 1, old: 1 }]); await page.getByText('A GIF only goes to the newest Evenly, and Bowen has an older one.').waitFor(); await page.getByRole('button', { name: 'Cancel this GIF' }).click(); assert.deepEqual(await sent('unphoto'), [['friend', row.p]])
})
