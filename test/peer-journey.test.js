// Three independent browser pages using the real Evenly UI and private preview DHT.
// Run after npm run ui and installing Chromium, or set CHROMIUM_PATH.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')
const { chromium } = require('playwright-core')

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'evenly-peer-journey-'))
const profile = n => ({ n, age: 30, g: 'n', sk: 'x', want: 2, tags: [], job: '', q: 'Test?', bio: '', photos: [] })
const timeout = 30000
let request = 0
const call = (api, cmd, ...args) => api.handle({ id: ++request, cmd, args })
const chat = (api, id) => api.room.state().chats.find(c => c.id === id && c.fr && !c.end)
async function until (description, check) {
  const end = Date.now() + timeout
  while (!(await check())) {
    assert(Date.now() < end, 'Timed out waiting for ' + description)
    await delay(50)
  }
}

async function join (host, guest, name) {
  await call(guest, 'signup', profile(name), 'preview-test', host.room.invite())
  const id = guest.room.me.id
  await until(name + ' invitation', () => host.room.state().circle.knocks.some(k => k.id === id))
  await call(host, 'accept', id)
  await until(name + ' friendship', () => chat(host, id) && chat(guest, host.room.me.id))
}

const friendRow = (page, id) => page.locator('#friends button[data-do="chat"][data-i="' + id + '"]')
const introRow = (page, id) => page.locator('#friends .req').filter({ has: page.locator('button[data-do="meet"][data-i="' + id + '"]') })
const visible = locator => locator.waitFor({ state: 'visible', timeout })
const openChat = async (page, id, name) => {
  await visible(friendRow(page, id))
  await friendRow(page, id).click()
  // Hash navigation settles asynchronously. Wait for the intended recipient.
  await visible(page.locator('#chat .hd h3').filter({ hasText: name }))
}

async function main () {
  process.argv[2] = '3'
  process.argv[3] = root
  const { net, apis } = await require('../tools/preview')
  let browser
  try {
    assert(net.bootstrap.every(node => node.host === '127.0.0.1'))
    const [host, birch, cedar] = apis
    // Establish the two starting relationships through the real application API.
    // The test below exercises introductions, messaging and read state only via UI.
    await call(host, 'signup', profile('Aster QA'), 'preview-test')
    await join(host, birch, 'Birch QA')
    await join(host, cedar, 'Cedar QA')
    await Promise.all(apis.map(async api => {
      const dht = api.room.swarm.dht
      await dht.fullyBootstrapped()
      assert.equal(dht.address().host, '127.0.0.1')
    }))
    const B = birch.room.me.id, C = cedar.room.me.id
    assert.equal(new Set([host.room.me.id, B, C]).size, 3)
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
    const pages = await Promise.all(apis.map(() => browser.newPage({ viewport: { width: 390, height: 810 } })))
    const [a, b, c] = pages
    for (const [i, page] of pages.entries()) {
      page.setDefaultTimeout(timeout)
      await page.goto('http://127.0.0.1:' + (4100 + i) + '/#friends')
      await visible(page.locator('#friends h1'))
    }
    await visible(friendRow(a, B))
    await visible(friendRow(a, C))
    assert.equal(await friendRow(b, C).count(), 0)
    assert.equal(await friendRow(c, B).count(), 0)

    const dialog = a.locator('#dlg')
    const introduce = async () => {
      await a.getByRole('button', { name: 'Introduce friends', exact: true }).click()
      await dialog.getByRole('button', { name: 'Birch QA', exact: true }).click()
      await dialog.getByRole('button', { name: 'Cedar QA', exact: true }).click()
      // The Friends list can reorder by chat activity. Compare the selection's copy
      // and selected names separately from that order, and compare the full result.
      const selected = await dialog.locator('button[aria-pressed="true"]').allTextContents()
      assert.deepEqual(selected.sort(), ['Birch QA', 'Cedar QA'])
      const before = await dialog.locator('h2, p').allTextContents()
      await dialog.getByRole('button', { name: 'Introduce them', exact: true }).click()
      await visible(dialog.getByText('1 introduction requested', { exact: true }))
      const after = await dialog.innerText()
      await dialog.getByRole('button', { name: 'Done', exact: true }).click()
      return { before, after }
    }
    console.log('peer journey: host introduces two friends')
    const first = await introduce()
    await visible(introRow(b, C).getByRole('button', { name: 'Become friends' }))
    await visible(introRow(c, B).getByRole('button', { name: 'Become friends' }))

    console.log('peer journey: one-sided acceptance, second friend reloads')
    await introRow(b, C).getByRole('button', { name: 'Become friends' }).click()
    await until('first acceptance recorded', () =>
      !!birch.room.S.friends[C] && !birch.room.state().circle.intros.some(k => k.id === C))
    // Cedar's phone must have Birch's letter, or this would only show that nothing arrived yet. It puts the letter aside until Cedar agrees.
    await until('the letter of Birch at Cedar, put aside', () => { const g = birch.room.S.friends[C].g; return !!g && [...cedar.room.letters.values()].some(r => r.box === g.box) })
    assert(!birch.room.S.friends[C].ok && !cedar.room.S.friends[B]?.ok, 'one-sided acceptance must not establish a friendship')
    assert(cedar.room.state().circle.intros.some(k => k.id === B), 'other friend still has the introduction')
    assert(!chat(birch, C) && !chat(cedar, B), 'one-sided acceptance must not establish a chat')
    assert.equal(await friendRow(b, C).count(), 0)
    // Browser reload (not core restart): pending introduction must still appear.
    await c.reload()
    await visible(introRow(c, B).getByRole('button', { name: 'Become friends' }))
    assert.equal(await friendRow(c, B).count(), 0)

    console.log('peer journey: both accept, friendship appears on both screens')
    await introRow(c, B).getByRole('button', { name: 'Become friends' }).click()
    await until('both friendships complete', () => chat(birch, C) && chat(cedar, B))
    await visible(friendRow(b, C))
    await visible(friendRow(c, B))

    // Resubmitting the exact pair after mutual consent produces the same host
    // dialogue. Both recipient cores ignore the repeated introduction.
    const nextMail = [B, C].map(id => host.room.S.chats[id].out)
    assert.deepEqual(await introduce(), first)
    await until('repeat introduction delivered', () => [B, C].every((id, i) => {
      const ch = host.room.S.chats[id]
      return ch.out > nextMail[i] && !Object.keys(ch.box).length
    }))
    assert.equal(await introRow(b, C).count(), 0)
    assert.equal(await introRow(c, B).count(), 0)
    console.log('peer journey: identical host result for the same pair before and after mutual consent')

    console.log('peer journey: new message and read indicators')
    // Clear Cedar's initial friendship unread marker by opening and leaving the chat.
    await openChat(c, B, 'Birch QA')
    await until('initial friendship read', () => {
      const ch = chat(cedar, B)
      return ch && !ch.un
    })
    await c.getByRole('button', { name: 'Back', exact: true }).click()
    await visible(friendRow(c, B))
    await friendRow(c, B).locator('[aria-label="New"]').waitFor({ state: 'detached', timeout })
    await openChat(b, C, 'Cedar QA')
    const message = 'Hello from the introduced friend'
    await b.getByRole('textbox', { name: 'Message' }).fill(message)
    await b.locator('#cf').getByRole('button', { name: 'Send', exact: true }).click()
    await until('incoming unread message', () => {
      const ch = chat(cedar, B)
      return ch?.un && ch.m.some(m => m.s === 't' && m.m === message)
    })
    await visible(friendRow(c, B).locator('[aria-label="New"]'))
    await openChat(c, B, 'Birch QA')
    const received = c.locator('#log p.t').filter({ hasText: message })
    await visible(received)
    assert.equal(await received.textContent(), message)
    await until('message read', () => {
      const ch = chat(cedar, B)
      return ch && !ch.un
    })
    await c.getByRole('button', { name: 'Back', exact: true }).click()
    await visible(friendRow(c, B))
    await friendRow(c, B).locator('[aria-label="New"]').waitFor({ state: 'detached', timeout })
    console.log('peer journey: introduction, reload, two-party consent, delivered text and read marker passed')
  } finally {
    try {
      if (browser) await browser.close()
    } finally {
      try { await Promise.all(apis.map(api => api.room.close())) } finally { await net.destroy() }
    }
  }
}

const watchdog = setTimeout(() => { console.error('Peer journey timed out'); process.exit(1) }, 180000)
main().catch(error => {
  console.error(error)
  process.exitCode = 1
}).finally(() => {
  clearTimeout(watchdog)
  fs.rmSync(root, { recursive: true, force: true })
  // Existing preview helper owns its HTTP listeners. Process exit releases them.
  process.exit(process.exitCode || 0)
})
