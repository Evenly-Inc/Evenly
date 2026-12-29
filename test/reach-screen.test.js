// The slider with two ends: from your friends to everyone. And a friend's card.
const assert = require('node:assert/strict')
const path = require('node:path')
const { test } = require('node:test')
const { chromium } = require('playwright-core')

const rank = { v: 0, pos: 1 }
const person = (more) => ({ id: 'aa'.repeat(32), n: 'Mila', age: 31, g: 'w', want: 0, tags: [], job: '', q: 'Sea or mountains?', bio: '', ph: [], w: 0, o: 0, st: 0, ap: 0, a: 0, done: 0, fit: 1, steps: 2, kb: [], odds: 0.5, ...more })
const state = (people, prefs = {}, more = {}) => ({
  me: { id: 'preview', n: 'Jeroen', age: 30, g: 'm', sk: 'w', want: 0, tags: [], q: 'You plan our second date. What do we do?', job: '', ph: [], prefs: { steps: 6, min: 18, max: 99, ...prefs } },
  inbox: [], sent: [], passed: [], blocked: [], looks: 0, net: { peers: 1 }, within: [1, 4, 9, 15, 20, 22, 30], people, eligible: people.length, others: 1, chats: [],
  circle: { inside: 1, knocks: [], intros: [], adds: [], waiting: [], codes: [], wait: 0, left: 10 },
  facts: { w: 0, o: 0, st: 0, ap: 0, a: 0, done: 0 }, ranks: { of: 1, ap: rank, st: rank, a: rank }, ...more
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

const box = async (page) => { const b = await page.locator('#du').boundingBox(); return { x: v => b.x + 14 + (b.width - 28) * (v - 1) / 6, y: b.y + 22, top: b.y } }
const drag = async (page, from, to) => { const b = await box(page); await page.mouse.move(b.x(from), b.y); await page.mouse.down(); await page.mouse.move(b.x(to), b.y, { steps: 8 }); await page.mouse.up(); return b.top }
const ends = page => page.evaluate(() => [+document.getElementById('nr').value, +document.getElementById('st').value])

for (const width of [390, 320]) test(`both ends of the slider can be moved with a finger, at ${width} wide`, async t => {
  const { page, errors, sent } = await open(t, 'find', state([], { near: 2 })); await page.setViewportSize({ width, height: 640 }); await page.locator('[data-do=filters]').first().click(); await page.locator('#du').scrollIntoViewIfNeeded(); await page.waitForTimeout(400)
  assert.deepEqual(await ends(page), [2, 6]); assert.match(await page.innerText('#fl'), /^Friends of friends, up to 6 handshakes away: 21 people/)
  const top = await drag(page, 2, 1); assert.deepEqual(await ends(page), [1, 6]); assert.match(await page.innerText('#fl'), /friends who also choose this/); assert.match(await page.innerText('#fn'), /both include friends/); assert.equal((await box(page)).top, top) // the slider does not move away under a finger
  await drag(page, 6, 7); await drag(page, 1, 4); assert.deepEqual(await ends(page), [4, 7]); assert.match(await page.innerText('#fl'), /^People 4 handshakes away and further: 21 people/)
  await drag(page, 4, 7); assert.deepEqual(await ends(page), [7, 7]); await drag(page, 7, 3); assert.deepEqual(await ends(page), [3, 7]) // both at the end is no dead end
  await drag(page, 3, 1); await drag(page, 7, 1); assert.deepEqual(await ends(page), [1, 1]); assert.equal(await page.innerText('#fl'), 'Only your friends.'); await drag(page, 1, 5); assert.deepEqual(await ends(page), [1, 5])
  await page.click('[data-do=setf]'); assert.deepEqual((await sent('setPrefs'))[0].args[0], { min: 18, max: 99, steps: 5, near: 1 }); assert.deepEqual(errors, [])
})

test('with only friends around, empty cards say so', async t => {
  const { page } = await open(t, 'find', state([], {}, { others: 3, mates: 3 })); const text = await page.innerText('#deck')
  assert.match(text, /You know everyone here/); assert.match(text, /Do you want your friends to come by too/); assert.doesNotMatch(text, /No match with your settings/)
  await page.evaluate(s => window.fromCore({ ev: 'state', data: s }), state([], {}, { others: 3, mates: 2 })); assert.match(await page.innerText('#deck'), /No match with your settings/)
})

test('a friend can be liked on the card, and is written to in the chat you have', async t => {
  const p = person({ steps: 1 }); const { page, sent, errors } = await open(t, 'find', state([p], { near: 1 })); const text = await page.innerText('#deck')
  assert.match(text, /You are friends. Mila only hears it when you both like each other/); assert.match(text, /You know each other/); assert(!await page.isVisible('#mb'))
  await page.click('[data-do=like]'); await page.waitForTimeout(500); assert.deepEqual((await sent('glance')).map(m => m.args[0]), [p.id]); assert.deepEqual(errors, [])
})
