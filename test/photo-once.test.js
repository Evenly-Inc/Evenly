// A photo that opens once: the choice when sending, opening it one time, and screenshots while it is open.
const assert = require('node:assert/strict')
const path = require('node:path')
const { test } = require('node:test')
const { chromium } = require('playwright-core')

const JPG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AN//Z'
const rank = { v: 0, pos: 1 }
const state = (m) => ({
  me: { id: 'preview', n: 'Nora', age: 30, g: 'w', sk: 'x', want: 0, q: 'Tea?', job: '', ph: [], prefs: { steps: 6 } }, inbox: [], sent: [], passed: [], blocked: [], looks: 0, net: { peers: 0 }, within: [0, 0, 0, 0, 0, 0, 0],
  circle: { inside: 1, knocks: [], intros: [], adds: [], waiting: [], codes: [], wait: 0, left: 10 },
  facts: { w: 0, o: 0, st: 0, ap: 0, a: 0, done: 0 }, ranks: { of: 1, ap: rank, st: rank, a: rank },
  chats: [{ id: 'friend', p: { id: 'friend', n: 'Bowen', age: 0, job: '', tags: [], ph: [] }, fr: true, live: true, m, more: 0 }]
})

async function chat (t, m) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  t.after(() => browser.close())
  const page = await browser.newPage(); page.setDefaultTimeout(5000)
  const errors = []; page.on('pageerror', e => errors.push(e.message))
  await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
  await page.addInitScript(() => {
    window.sent = []; window.secured = []
    window.EvenlyNative = { post: value => window.sent.push(JSON.parse(value)), secure: on => window.secured.push(on) }
  })
  await page.goto('http://evenly.test/#friends')
  await page.evaluate(s => window.fromCore({ ev: 'state', data: s }), state(m))
  await page.getByText('Bowen').first().click(); await page.locator('#log').waitFor()
  return { page, errors, sent: cmd => page.evaluate(c => window.sent.filter(m => m.cmd === c), cmd), reply: r => page.evaluate(v => window.fromCore(v), r) }
}

test('a photo that opens once is not loaded into the chat, opens one time with screenshots blocked, and a screenshot is told only while it is open', async t => {
  const { page, errors, sent, reply } = await chat(t, [{ s: 't', p: 'aabbccddeeff', o: 1, t: 1 }, { s: 'm', p: '112233445566', o: 1, t: 2 }, { s: 'm', p: '665544332211', o: 2, t: 3 }])
  await page.getByText('Photo that opens once. Not opened yet.').waitFor(); await page.getByText('Photo that opens once. Opened.').waitFor()
  assert.equal((await sent('photoData')).length, 0)
  await page.evaluate(() => window.shot()); assert.equal((await sent('shot')).length, 0)
  await page.getByRole('button', { name: 'Photo that opens once. Tap to open it.' }).click()
  const [{ id, args }] = await sent('once'); assert.deepEqual(args, ['friend', 'aabbccddeeff'])
  await reply({ re: id, ok: JPG }); await page.locator('#once img').waitFor()
  assert.deepEqual(await page.evaluate(() => window.secured), [true])
  await page.evaluate(() => window.shot()); assert.deepEqual((await sent('shot'))[0].args, ['friend'])
  await page.locator('#once').click(); assert.equal(await page.locator('#once').count(), 0)
  assert.deepEqual(await page.evaluate(() => window.secured), [true, false])
  await page.evaluate(() => window.shot()); assert.equal((await sent('shot')).length, 1)
  assert.deepEqual(errors, [])
})

test('how long a photo stays open is only said when it is open, and then it counts down and closes by itself', async t => {
  const { page, errors, sent, reply } = await chat(t, [{ s: 't', p: 'aabbccddeeff', o: 1, sec: 3, t: 1 }])
  const open = page.getByRole('button', { name: 'Photo that opens once. Tap to open it.', exact: true }); await open.waitFor(); assert(!/second/.test(await page.locator('#log').innerText()))
  await open.click(); await reply({ re: (await sent('once'))[0].id, ok: JPG }); const from = Date.now()
  for (const left of ['3 seconds', '2 seconds', '1 second']) await page.getByText(`This photo closes in ${left}. Then it is gone.`).waitFor()
  await page.locator('#once').waitFor({ state: 'detached' }); assert(Date.now() - from > 2800); assert.deepEqual(await page.evaluate(() => window.secured), [true, false]); assert.deepEqual(errors, [])
})

test('a timed photo that was closed by hand does not end the protection of the next photo', async t => {
  const { page, sent, reply } = await chat(t, [{ s: 't', p: 'aabbccddeeff', o: 1, sec: 2, t: 1 }, { s: 't', p: '112233445566', o: 1, t: 2 }])
  await page.getByRole('button', { name: 'Photo that opens once. Tap to open it.' }).first().click()
  await reply({ re: (await sent('once'))[0].id, ok: JPG }); await page.locator('#once').click(); await page.locator('#once').waitFor({ state: 'detached' })
  await page.getByRole('button', { name: 'Photo that opens once. Tap to open it.' }).nth(1).click()
  await reply({ re: (await sent('once'))[1].id, ok: JPG }); await page.locator('#once img').waitFor()
  await page.waitForTimeout(2300)
  assert.equal(await page.locator('#once').count(), 1, 'the second photo is still open')
  assert.deepEqual(await page.evaluate(() => window.secured), [true, false, true], 'and screenshots are still blocked')
  await page.evaluate(() => window.shot()); assert.equal((await sent('shot')).length, 1, 'and a screenshot is still told')
})

test('a second photo cannot be opened while one is being opened or is open', async t => {
  const { page, sent, reply } = await chat(t, [{ s: 't', p: 'aabbccddeeff', o: 1, sec: 2, t: 1 }, { s: 't', p: '112233445566', o: 1, t: 2 }])
  await page.getByRole('button', { name: 'Photo that opens once. Tap to open it.' }).first().click()
  await page.getByRole('button', { name: 'Photo that opens once. Tap to open it.' }).nth(1).click()
  assert.equal((await sent('once')).length, 1, 'the second photo is not used up while the first is on its way')
  await reply({ re: (await sent('once'))[0].id, ok: JPG }); await page.locator('#once img').waitFor()
  assert.equal(await page.locator('#once').count(), 1)
  await page.evaluate(() => window.shot()); assert.equal((await sent('shot')).length, 1)
  await page.locator('#once').waitFor({ state: 'detached' }); assert.deepEqual(await page.evaluate(() => window.secured), [true, false])
  await page.getByRole('button', { name: 'Photo that opens once. Tap to open it.' }).nth(1).click()
  await reply({ re: (await sent('once'))[1].id, ok: JPG }); await page.locator('#once img').waitFor()
  assert.deepEqual(await page.evaluate(() => window.secured), [true, false, true], 'after the first closed, the next one opens and is protected')
})

test('a photo that could not be opened leaves the next one free to open', async t => {
  const { page, sent, reply } = await chat(t, [{ s: 't', p: 'aabbccddeeff', o: 1, t: 1 }, { s: 't', p: '112233445566', o: 1, sec: 3, t: 2 }])
  await page.getByRole('button', { name: 'Photo that opens once. Tap to open it.' }).first().click()
  await reply({ re: (await sent('once'))[0].id, ok: null }); await page.getByText('This photo is gone.').waitFor()
  await page.getByRole('button', { name: 'Photo that opens once. Tap to open it.' }).nth(1).click()
  await reply({ re: (await sent('once'))[1].id, ok: JPG }); await page.locator('#once img').waitFor()
})

test('an opened photo offers nothing to tap', async t => {
  const { page, errors } = await chat(t, [{ s: 't', p: 'aabbccddeeff', o: 2, t: 1 }])
  await page.getByText('Photo that opened once. It is gone.').waitFor()
  assert.equal(await page.getByRole('button', { name: /Tap to open/ }).count(), 0); assert.deepEqual(errors, [])
})

const choose = async (page) => { await page.locator('#file').setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(JPG.split(',')[1], 'base64') }); await page.getByRole('heading', { name: 'Send this photo to Bowen?' }).waitFor() }

test('a chosen photo is shown first, you say how it goes, and only Send sends it', async t => {
  const { page, errors, sent } = await chat(t, [{ s: 't', m: 'Hi', t: 1 }])
  const how = name => page.getByRole('button', { name, exact: true }); const send = () => page.locator('#pf').getByRole('button', { name: 'Send', exact: true }).click()
  await choose(page); assert.match(await page.getByAltText('The photo you chose').getAttribute('src'), /^data:image\/jpeg/)
  assert.equal(await how('Normal').getAttribute('aria-pressed'), 'true'); await page.getByText('It stays in the chat').waitFor()
  await how('Don’t send').click(); assert.equal(await page.locator('#dlg').evaluate(d => d.open), false)
  await choose(page); await how('Once').click(); assert.equal(await how('Normal').getAttribute('aria-pressed'), 'false'); await page.getByText('Bowen can open it one time. Then it is gone from both phones').waitFor()
  await page.evaluate(() => window.goBack()); assert.equal((await sent('photo')).length, 0, 'choosing, closing and going back send nothing')
  await choose(page); assert.equal(await how('Normal').getAttribute('aria-pressed'), 'true', 'a new photo starts again'); await send()
  await choose(page); await how('Once').click(); await send()
  await choose(page); await how('10 sec').click(); await how('3 sec').click(); await page.getByText('one time, for 3 seconds').waitFor(); await send()
  const all = await sent('photo'); assert.deepEqual(all.map(m => m.args.slice(2)), [[], [true], [3]])
  for (const m of all) { assert.equal(m.args[0], 'friend'); assert.match(m.args[1], /^data:image\/jpeg/) }
  assert.equal(await page.locator('#dlg img').count(), 0, 'the photo does not stay behind in the page'); assert.deepEqual(errors, [])
})

test('words go with the photo, and with a photo that opens once they are only shown while it is open', async t => {
  const { page, errors, sent, reply } = await chat(t, [{ s: 'm', p: '665544332211', c: 'My <b>cat</b>', t: 1 }, { s: 't', p: 'aabbccddeeff', o: 1, c: 'Only for you', t: 2 }])
  const send = () => page.locator('#pf').getByRole('button', { name: 'Send', exact: true }).click(); const words = page.getByLabel('Words with the photo')
  await page.getByText('My <b>cat</b>').waitFor(); assert.equal(await page.getByText('Only for you').count(), 0)
  await choose(page); await words.fill(' Look '); await send()
  await choose(page); assert.equal(await words.inputValue(), '', 'the next photo starts without words')
  await page.getByRole('button', { name: 'Once', exact: true }).click(); await words.fill('Hi'); await page.getByText('gone from both phones, with your words').waitFor(); await words.press('Enter')
  assert.deepEqual((await sent('photo')).map(m => m.args.slice(2)), [[null, 'Look'], [true, 'Hi']]); assert.equal((await sent('say')).length, 0)
  await page.getByRole('button', { name: 'Photo that opens once. Tap to open it.' }).click(); await reply({ re: (await sent('once'))[0].id, ok: JPG })
  await page.locator('#once').getByText('Only for you').waitFor(); await page.locator('#once').click(); assert.equal(await page.getByText('Only for you').count(), 0); assert.deepEqual(errors, [])
})

test('the words stand under the photo, clear of everything else, in the chat and while a photo that opens once is open', async t => {
  const { page, sent, reply } = await chat(t, [{ s: 'm', p: '665544332211', c: 'Test with the new camera, and it looks great for now.', o: 1, w: 1, wait: 1, old: 1, t: 1 }, { s: 't', p: 'aabbccddeeff', o: 1, c: 'Only for you', t: 2 }])
  await page.setViewportSize({ width: 372, height: 800 })
  const jpg = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; return c.toDataURL('image/jpeg') })
  const box = async (l) => { const b = await l.boundingBox(); return { top: b.y, end: b.y + b.height } }
  await page.waitForFunction(() => window.sent.some(m => m.cmd === 'photoData')); await reply({ re: (await sent('photoData'))[0].id, ok: jpg }); await page.locator('#log img').waitFor()
  const photo = await box(page.locator('#log img')); const words = await box(page.getByText('Test with the new camera')); const row = await box(page.locator('#log p').first()); const line = await box(page.getByText('Not sent yet.'))
  assert(words.top >= photo.end && words.end <= row.end && line.top >= row.end, JSON.stringify({ photo, words, row, line }))
  await page.getByRole('button', { name: 'Cancel this photo' }).click(); assert.deepEqual((await sent('unphoto'))[0].args, ['friend', '665544332211'], 'nothing lies over the button')
  await page.getByRole('button', { name: 'Photo that opens once. Tap to open it.' }).click(); await reply({ re: (await sent('once'))[0].id, ok: jpg }); await page.locator('#once img').waitFor()
  const open = await box(page.locator('#once img')); const under = await box(page.locator('#once').getByText('Only for you')); const tip = await box(page.getByText('This photo opens once.'))
  assert(under.top >= open.end && tip.top >= under.end, JSON.stringify({ open, under, tip }))
})

test('the photo, the choices and Send fit on the screen without scrolling', async t => {
  const { page } = await chat(t, [{ s: 't', m: 'Hi', t: 1 }])
  for (const [width, height] of [[320, 480], [412, 915]]) for (const [w, h] of [[600, 1800], [1800, 600]]) {
    await page.setViewportSize({ width, height })
    const jpg = await page.evaluate(([w, h]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').fillRect(0, 0, w, h); return c.toDataURL('image/jpeg') }, [w, h])
    await page.locator('#file').setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg.split(',')[1], 'base64') }); await page.locator('#pf img').waitFor()
    await page.getByRole('button', { name: '10 sec' }).click(); await page.getByLabel('Words with the photo').fill('Hi') // the longest text
    const d = await page.locator('#dlg').evaluate(d => ({ more: d.scrollHeight - d.clientHeight, wide: d.scrollWidth - d.clientWidth, photo: d.querySelector('img').clientHeight, end: d.querySelector('.row').getBoundingClientRect().bottom }))
    assert(d.more <= 0 && d.wide <= 0 && d.photo >= 80 && d.end <= height, JSON.stringify([width, height, w, h, d]))
    await page.evaluate(() => window.goBack())
  }
})

test('a match that comes in while you look at a photo waits, and neither gets lost', async t => {
  const { page, errors, sent } = await chat(t, [{ s: 't', m: 'Hi', t: 1 }])
  const s = state([{ s: 't', m: 'Hi', t: 1 }]); s.chats.push({ id: 'match', p: { id: 'match', n: 'Casey', age: 30, job: '', q: 'Tea?', tags: [], ph: [] }, live: true, m: [], more: 0 })
  const comes = () => page.evaluate(s => { window.fromCore({ ev: 'state', data: s }); window.fromCore({ ev: 'note', data: { kind: 'glance', name: 'Casey', who: 'match' } }) }, s)
  const like = page.getByRole('heading', { name: 'You like each other' }); const photo = page.getByAltText('The photo you chose'); const later = page.getByRole('button', { name: 'Keep looking' })
  await choose(page); await page.getByRole('button', { name: '10 sec' }).click(); await page.getByLabel('Words with the photo').fill('Look at this'); await comes()
  assert.equal(await like.count(), 0); assert.equal(await photo.count(), 1); assert.equal(await page.getByRole('button', { name: '10 sec' }).getAttribute('aria-pressed'), 'true')
  await page.locator('#pf').getByRole('button', { name: 'Send', exact: true }).click(); await like.waitFor(); assert.deepEqual((await sent('photo'))[0].args.slice(2), [10, 'Look at this']); await later.click()
  await choose(page); await comes(); await page.getByRole('button', { name: 'Don’t send' }).click(); await like.waitFor()
  // The gallery was open when the match came in: the photo goes first, and the match comes back after it.
  await choose(page); assert.equal(await like.count(), 0); await page.evaluate(() => window.goBack()); await like.waitFor(); await later.click()
  assert.equal(await page.locator('#dlg').evaluate(d => d.open), false); assert.equal((await sent('photo')).length, 1); assert.deepEqual(errors, [])
})

test('a photo is not sent into a chat that ended meanwhile', async t => {
  const { page, sent } = await chat(t, [{ s: 't', m: 'Hi', t: 1 }]); await choose(page)
  const s = state([{ s: 't', m: 'Hi', t: 1 }]); s.chats[0].end = 1; await page.evaluate(s => window.fromCore({ ev: 'state', data: s }), s)
  await page.locator('#pf').getByRole('button', { name: 'Send', exact: true }).click(); await page.getByText('This chat has ended.').waitFor(); assert.equal((await sent('photo')).length, 0)
})

test('the camera button opens the camera, and its photo goes the same way as a chosen one', async t => {
  const { page, errors, sent } = await chat(t, [{ s: 't', m: 'Hi', t: 1 }])
  await page.evaluate(() => { window.read = 0; window.EvenlyNative.picked = () => window.read++ })
  const file = { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(JPG.split(',')[1], 'base64') }
  const chosen = page.waitForEvent('filechooser'); await page.getByRole('button', { name: 'Take a photo' }).click()
  const chooser = await chosen; assert.equal(await chooser.element().getAttribute('capture'), 'environment'); await chooser.setFiles(file)
  await page.getByRole('heading', { name: 'Send this photo to Bowen?' }).waitFor(); assert.equal((await sent('photo')).length, 0, 'nothing goes before you say so')
  assert.equal(await page.evaluate(() => window.read), 1, 'Android hears that the file of the camera can go')
  await page.locator('#pf').getByRole('button', { name: 'Send', exact: true }).click()
  const { args } = (await sent('photo'))[0]; assert.equal(args[0], 'friend'); assert.match(args[1], /^data:image\/jpeg/)
  const gallery = page.waitForEvent('filechooser'); await page.getByRole('button', { name: 'Send a photo' }).click()
  assert.equal(await (await gallery).element().getAttribute('capture'), null, 'the other button still opens the gallery'); assert.deepEqual(errors, [])
})
