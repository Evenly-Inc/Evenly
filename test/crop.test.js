const assert = require('node:assert/strict')
const path = require('node:path')
const { test } = require('node:test')
const { chromium } = require('playwright-core')

// A wide photo: the left third red, the middle green, the right third blue.
async function editor (t) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 390, height: 800 }, hasTouch: true })
  page.setDefaultTimeout(5000)
  await page.route('http://evenly.test/', route => route.fulfill({
    path: path.join(__dirname, '../ui/index.html')
  }))
  await page.addInitScript(() => { window.EvenlyNative = { post () {} } })
  await page.goto('http://evenly.test/#you')
  const rank = { v: 0, pos: 1 }
  await page.evaluate(state => window.fromCore({ ev: 'state', data: state }), {
    me: { id: 'preview', n: 'Crop', age: 30, g: 'n', sk: 'x', want: 2, q: 'Why?', job: '', ph: [], prefs: { steps: 2 } },
    chats: [], inbox: [], passed: [], blocked: [], looks: 0, net: { peers: 0 },
    circle: { knocks: [] },
    facts: { w: 0, o: 0, st: 0, ap: 0, a: 0, done: 0 },
    ranks: { of: 1, ap: rank, st: rank, a: rank }
  })
  await page.getByRole('button', { name: 'Edit profile' }).click()
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 500
    const g = c.getContext('2d')
    for (const [i, colour] of ['#f00', '#0f0', '#00f'].entries()) { g.fillStyle = colour; g.fillRect(i * 400, 0, 400, 500) }
    return c.toDataURL('image/png').split(',')[1]
  })
  const choose = async () => {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Add a photo' }).click()])
    await chooser.setFiles({ name: 'wide.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  }
  // the colour in the middle of the last saved profile photo, and its size
  const saved = () => page.evaluate(async () => {
    const all = document.querySelectorAll('#you .pg img'); const img = all[all.length - 1]
    await img.decode()
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight
    const g = c.getContext('2d'); g.drawImage(img, 0, 0)
    const [r, gr, b] = g.getImageData(c.width >> 1, c.height >> 1, 1, 1).data
    return { colour: r > 200 ? 'red' : gr > 200 ? 'green' : b > 200 ? 'blue' : 'other', width: c.width, height: c.height, count: all.length }
  })
  return { page, choose, saved, frame: page.locator('#crop'), use: page.getByRole('button', { name: 'Use this photo' }) }
}

test('a profile photo starts in the middle and keeps its 4:5 shape', async t => {
  const { choose, saved, frame, use } = await editor(t)
  await choose()
  await frame.waitFor()
  await use.click()
  assert.deepEqual(await saved(), { colour: 'green', width: 400, height: 500, count: 1 })
})

test('sliding the photo chooses another part', async t => {
  const { page, choose, saved, frame, use } = await editor(t)
  await choose()
  const box = await frame.boundingBox()
  const x = box.x + box.width / 2; const y = box.y + box.height / 2
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 2000, y, { steps: 4 }); await page.mouse.up()
  await use.click()
  assert.equal((await saved()).colour, 'red')
  await frame.waitFor({ state: 'detached' })

  await choose()
  await frame.focus()
  for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowRight')
  await use.click()
  assert.deepEqual(await saved(), { colour: 'blue', width: 400, height: 500, count: 2 })
})

test('zooming in keeps the photo inside the frame, and stopping adds nothing', async t => {
  const { page, choose, saved, frame, use } = await editor(t)
  await choose()
  await page.locator('#zoom').fill('4')
  const inside = await page.evaluate(() => {
    const f = document.querySelector('#crop').getBoundingClientRect(); const m = document.querySelector('#crop img').getBoundingClientRect()
    return m.left <= f.left + 1 && m.top <= f.top + 1 && m.right >= f.right - 1 && m.bottom >= f.bottom - 1
  })
  assert.ok(inside)
  await use.click()
  assert.deepEqual(await saved(), { colour: 'green', width: 100, height: 125, count: 1 })

  await choose()
  await page.getByRole('button', { name: 'Not this one' }).click()
  await frame.waitFor({ state: 'detached' })
  assert.equal((await saved()).count, 1)
})

test('zooming out shows the whole photo, with a soft background around it', async t => {
  const { page, choose, use } = await editor(t)
  await choose()
  await page.locator('#zoom').fill(await page.locator('#zoom').getAttribute('min'))
  const fits = await page.evaluate(() => {
    const f = document.querySelector('#crop').getBoundingClientRect(); const m = document.querySelector('#crop img').getBoundingClientRect()
    return Math.abs(m.left - f.left) <= 1 && Math.abs(m.right - f.right) <= 1 && m.top > f.top + 20 && m.bottom < f.bottom - 20
  })
  assert.ok(fits)
  await use.click()
  const seen = await page.evaluate(async () => {
    const img = document.querySelector('#you .pg img'); await img.decode()
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight
    const g = c.getContext('2d'); g.drawImage(img, 0, 0)
    const at = (x, y) => { const [r, gr, b] = g.getImageData(x, y, 1, 1).data; return r > 200 && gr < 60 ? 'red' : gr > 200 && r < 60 ? 'green' : b > 200 && r < 60 ? 'blue' : 'soft' }
    const y = c.height >> 1
    return { size: [c.width, c.height], left: at(20, y), middle: at(c.width >> 1, y), right: at(c.width - 20, y), top: at(20, 20) }
  })
  assert.deepEqual(seen, { size: [800, 1000], left: 'red', middle: 'green', right: 'blue', top: 'soft' }) // around it: the middle of the photo, made darker
})
