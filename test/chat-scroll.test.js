// Build with npm run ui. Run with npm run test:ui after npx playwright-core install chromium,
// or set CHROMIUM_PATH to an installed Chromium executable.
const assert = require('node:assert/strict')
const path = require('node:path')
const { test } = require('node:test')
const { chromium } = require('playwright-core')

async function friendChat (t, viewport) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport })
  // Load the same built page as the preview, with synthetic state from the app bridge.
  await page.route('http://evenly.test/', route => route.fulfill({
    path: path.join(__dirname, '../ui/index.html')
  }))
  await page.addInitScript(() => {
    window.requested = []
    window.EvenlyNative = { post: message => window.requested.push(JSON.parse(message)) }
  })
  await page.goto('http://evenly.test/')

  const history = Array.from({ length: 200 }, (_, t) => ({ s: 't', m: `History message ${t}`, t }))
  const chat = { id: 'friend', p: { n: 'Bowen Preview' }, fr: true, live: true }
  const state = {
    me: { sk: 'x', prefs: { steps: 2 } }, within: [], inbox: [], chats: [chat],
    circle: { inside: true, adds: [], waiting: [], knocks: [], intros: [], codes: [] }
  }
  let limit = 200
  const refresh = () => {
    // The core keeps a 200-message window until the reader requests more.
    chat.m = history.slice(-limit)
    chat.more = history.length - chat.m.length
    return page.evaluate(data => window.fromCore({ ev: 'state', data }), state)
  }
  const append = (message, side = 't') => {
    history.push({ s: side, t: history.length, ...message })
    return refresh()
  }
  const updateLast = changes => {
    Object.assign(history.at(-1), changes)
    return refresh()
  }
  const requested = async (cmd, arg) => {
    const request = await page.waitForFunction(({ cmd, arg }) =>
      window.requested.find(message => message.cmd === cmd && message.args[0] === arg), { cmd, arg })
    return request.jsonValue()
  }
  const open = () => page.locator('#friends').getByRole('button', { name: /Bowen Preview/ }).click()
  const log = page.locator('#log')
  const fromBottom = () => log.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)
  const showOlder = async () => {
    await log.getByRole('button', { name: 'Older messages' }).click()
    await requested('more', chat.id)
    limit += 200
    await refresh()
  }
  await refresh()
  await open()
  return { page, log, fromBottom, append, updateLast, open, showOlder, requested, chat, refresh, state }
}

test('friend chat follows incoming messages only when reading at the bottom', async t => {
  const { page, log, fromBottom, append, open, showOlder } = await friendChat(t, { width: 1024, height: 720 })
  assert.ok(await fromBottom() <= 1, 'opening a chat shows its latest messages')

  const earlier = log.getByText('History message 35', { exact: true })
  await earlier.evaluate(el => el.scrollIntoView({ block: 'center' }))
  const previousTop = (await earlier.boundingBox()).y
  assert.ok(await fromBottom() > 100, 'reader is well away from the latest message')

  await append({ m: 'New message while reading' })
  assert.equal(await log.getByText('New message while reading').count(), 1)
  assert.ok(Math.abs((await earlier.boundingBox()).y - previousTop) <= 1, 'the same earlier message stays in place')

  await log.evaluate(el => { el.scrollTop = el.scrollHeight })
  await append({ m: 'New message at the bottom' })
  assert.ok(await fromBottom() <= 1, 'a reader at the bottom continues to see new messages')

  await earlier.evaluate(el => el.scrollIntoView({ block: 'center' }))
  await append({ m: 'My reply' }, 'm')
  assert.ok(await fromBottom() <= 1, 'a message I sent still brings my chat to the bottom')

  await showOlder()
  assert.ok(await log.getByText('History message 0', { exact: true }).isVisible(), 'the earlier window can be opened')
  assert.ok(await log.evaluate(el => el.scrollTop) <= 1, 'loading older messages leaves the reader in the older window')
  await page.getByRole('button', { name: 'Back' }).click()
  await open()
  assert.ok(await fromBottom() <= 1, 'reopening a chat shows its latest messages')
})

test('a delayed chat photo keeps readers at their chosen position', async t => {
  const { page, log, fromBottom, append, requested } = await friendChat(t, { width: 390, height: 810 })
  const jpeg = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 180
    canvas.height = 320
    return canvas.toDataURL('image/jpeg')
  })
  const revealPhoto = async ({ id, args: [hash] }) => {
    await page.evaluate(reply => window.fromCore(reply), { re: id, ok: jpeg })
    await page.waitForFunction(hash => {
      const image = document.querySelector(`#log img[data-h="${hash}"]`)
      return image?.complete && !image.hidden && image.naturalHeight === 320
    }, hash)
  }

  await append({ p: 'photo-bottom' })
  const bottomPhoto = await requested('photoData', 'photo-bottom')
  assert.ok(await fromBottom() <= 1, 'the chat is at the bottom while the image data is pending')
  await revealPhoto(bottomPhoto)
  const gapAfterPhoto = await fromBottom()
  await append({ m: 'Text after the photo' })
  const gapAfterText = await fromBottom()
  assert.ok(gapAfterPhoto <= 1 && gapAfterText <= 1,
    `the chat stays at the bottom after photo and text (gaps ${gapAfterPhoto} and ${gapAfterText} px)`)

  const composer = page.getByRole('textbox', { name: 'Message' })
  await composer.fill('Unsent draft')
  await composer.evaluate(el => el.setSelectionRange(1, 5))
  await append({ p: 'photo-reading' })
  const readingPhoto = await requested('photoData', 'photo-reading')
  const earlier = log.getByText('History message 35', { exact: true })
  await earlier.evaluate(el => el.scrollIntoView({ block: 'center' }))
  const previousTop = (await earlier.boundingBox()).y
  assert.ok(await fromBottom() > 100, 'the reader scrolls away before the second photo arrives')

  await revealPhoto(readingPhoto)
  const topAfterPhoto = (await earlier.boundingBox()).y
  await append({ m: 'Text while reading' })
  assert.ok(Math.abs(topAfterPhoto - previousTop) <= 1, 'the photo alone preserves the reading position')
  assert.ok(Math.abs((await earlier.boundingBox()).y - previousTop) <= 1, 'the following text also preserves it')
  assert.deepEqual(await composer.evaluate(el => [document.activeElement === el, el.value, el.selectionStart, el.selectionEnd]),
    [true, 'Unsent draft', 1, 5], 'photo and text updates preserve the draft and input focus')
})

test('the latest messages stay in view when the keyboard opens', async t => {
  const { page, log, fromBottom } = await friendChat(t, { width: 390, height: 810 })
  const resize = async height => {
    await page.setViewportSize({ width: 390, height })
    // Two frames: one for the new layout, one for what follows from it.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  }
  const composer = page.getByRole('textbox', { name: 'Message' })
  await composer.fill('Half a message')
  await resize(440)
  assert.ok(await fromBottom() <= 1, 'the latest message is still in view above the keyboard')
  const box = await composer.boundingBox()
  assert.ok(box.y + box.height <= 440, 'so is the box with the message')
  await resize(810)
  assert.ok(await fromBottom() <= 1, 'and after the keyboard closes')

  const earlier = log.getByText('History message 35', { exact: true })
  await earlier.evaluate(el => el.scrollIntoView({ block: 'start' }))
  const previousTop = (await earlier.boundingBox()).y
  await resize(440)
  assert.ok(Math.abs((await earlier.boundingBox()).y - previousTop) <= 1, 'someone reading earlier messages stays there')
})

test('a friend whose profile is not on this phone still opens', async t => {
  const { page } = await friendChat(t, { width: 390, height: 810 })
  await page.evaluate(() => {
    window.fromCore({ ev: 'state', data: {
      me: { sk: 'x', prefs: { steps: 2 } }, within: [], inbox: [], people: [],
      chats: [{ id: 'friend', p: { id: 'friend', n: 'Bowen Preview', age: 0, job: '', tags: [], ph: [] }, fr: true, live: false, m: [], more: 0 }],
      circle: { inside: true, adds: [], waiting: [], knocks: [], intros: [], codes: [] }
    } })
  })
  await page.locator('#chat [data-do="who"]').click()
  const sheet = page.locator('#dlg')
  await sheet.getByRole('heading', { name: 'Bowen Preview', exact: true }).waitFor()
  assert.match(await sheet.innerText(), /isn’t on your phone right now/)
})

test('the chat says that an earlier message is still on its way', async t => {
  const { log, chat, refresh, fromBottom } = await friendChat(t, { width: 390, height: 810 })
  const line = log.getByText('An earlier message from them is still on its way.', { exact: true })
  assert.equal(await line.count(), 0)
  chat.gap = 1; await refresh()
  await line.waitFor()
  assert.ok(await fromBottom() <= 1, 'whoever reads the latest messages sees it')
  chat.gap = 0; await refresh()
  assert.equal(await line.count(), 0)
  const earlier = log.getByText('History message 35', { exact: true })
  await earlier.evaluate(el => el.scrollIntoView({ block: 'center' }))
  const top = (await earlier.boundingBox()).y
  chat.gap = 1; await refresh()
  assert.ok(Math.abs((await earlier.boundingBox()).y - top) <= 1, 'whoever reads something older stays there')
})

test('a phone with the wrong time says so on the first screen', async t => {
  const { page, refresh, state } = await friendChat(t, { width: 390, height: 810 })
  await page.getByRole('button', { name: 'Back' }).click()
  const said = page.locator('#friends .warn')
  assert.equal(await said.count(), 0)
  state.net = { peers: 2, off: 2 * 864e5 }; await refresh()
  assert.match(await said.innerText(), /about 2 days behind the phones around you/)
  state.net = { peers: 2, off: -72 * 6e4 }; await refresh()
  assert.match(await said.innerText(), /about 72 minutes ahead of/)
  state.net = { peers: 2 }; await refresh()
  assert.equal(await said.count(), 0)
})

test('chat messages expose local time, honest text delivery and accessible photo states', async t => {
  const { page, log, fromBottom, append, updateLast, requested } = await friendChat(t, { width: 390, height: 810 })
  const stamp = Date.UTC(2026, 11, 25, 16, 5)
  const row = () => log.locator('.message-row').last()
  await append({ t: stamp, m: 'Waiting text', i: 0, wait: 1 }, 'm')
  assert.equal(await row().locator('p.m').textContent(), 'Waiting text')
  assert.equal(await row().getByText('Waiting to deliver', { exact: true }).count(), 1)
  assert.equal(await row().locator('time').getAttribute('datetime'), new Date(stamp).toISOString())
  assert.ok(await fromBottom() <= 1, 'a pending outgoing text stays at the bottom')
  await updateLast({ wait: 0 })
  assert.equal(await row().getByText('Delivered', { exact: true }).count(), 1)
  assert.equal(await row().getByText('Waiting to deliver', { exact: true }).count(), 0)
  assert.ok(await fromBottom() <= 1, 'a receipt update preserves the bottom position')

  await append({ t: stamp, m: 'Historical text without receipt index' }, 'm')
  assert.equal(await row().getByText('Delivered', { exact: true }).count(), 0)
  for (const invalid of [0, Math.floor(stamp / 1000), 'not-a-date', 1e99]) {
    await append({ t: invalid, m: 'Invalid timestamp' })
    assert.equal(await row().locator('time').count(), 0)
  }

  const jpeg = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 32
    canvas.height = 32
    return canvas.toDataURL('image/jpeg')
  })
  for (const [hash, side, name] of [['photo-incoming', 't', 'Received photo'], ['photo-outgoing', 'm', 'Sent photo']]) {
    await append({ t: stamp, p: hash, i: 1 }, side)
    const req = await requested('photoData', hash)
    assert.ok(await row().getByText(name + ' (loading)', { exact: true }).isVisible())
    await page.evaluate(reply => window.fromCore(reply), { re: req.id, ok: jpeg })
    const image = row().getByRole('img', { name, exact: true })
    await image.waitFor({ state: 'visible' })
    assert.ok(await image.evaluate(el => el.complete && el.naturalWidth === 32))
    assert.ok(!(await row().getByText(name + ' (loading)', { exact: true }).isVisible()))
    assert.equal(await row().getByText('Delivered', { exact: true }).count(), 0)
  }

  await append({ t: stamp, p: 'photo-unavailable' })
  const req = await requested('photoData', 'photo-unavailable')
  await page.evaluate(reply => window.fromCore(reply), { re: req.id, err: 'no photo' })
  await row().getByText('Received photo (not available)', { exact: true }).waitFor({ state: 'visible' })

  await append({ t: stamp, p: 'photo-corrupt' })
  const corrupt = await requested('photoData', 'photo-corrupt')
  assert.ok(await row().getByText('Received photo (loading)', { exact: true }).isVisible())
  // Looks like an image data URL to the bridge, but image.decode() must reject.
  await page.evaluate(reply => window.fromCore(reply), { re: corrupt.id, ok: 'data:image/jpeg;base64,bm90LWFuLWltYWdl' })
  await row().getByText('Received photo (not available)', { exact: true }).waitFor({ state: 'visible' })
  assert.ok(!(await row().locator('img').isVisible()), 'a corrupt photo must not reveal a broken image')
})
