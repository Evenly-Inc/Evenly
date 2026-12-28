// Four real preview peers. Only the timing of requests entering the host core is controlled.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')
const { chromium } = require('playwright-core')

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'evenly-intro-recovery-'))
const profile = n => ({ n, age: 30, g: 'n', sk: 'x', want: 2, tags: [], job: '', q: 'Test?', bio: '', photos: [] })
const names = ['Birch QA', 'Cedar QA', 'Aspen QA']
const key = 'evenly-introductions-v1'
const timeout = 12000
let request = 20000
const call = (api, cmd, ...args) => api.handle({ id: ++request, cmd, args })
const visible = locator => locator.waitFor({ state: 'visible', timeout })
const open = page => page.getByRole('button', { name: 'Introduce friends', exact: true }).click()
const more = page => page.getByRole('button', { name: 'Continue with remaining pairs', exact: true }).click()
const status = (page, text) => visible(page.locator('#intro-progress').getByText(text, { exact: true }))
const journal = page => page.evaluate(k => localStorage.getItem(k), key)
const statuses = async page => JSON.parse(await journal(page))?.pairs.map(p => p.status)
const withoutLocks = page => page.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }))

async function eraseProfile (page) {
  await page.locator('#n-you').click()
  await page.getByRole('button', { name: 'Delete my profile', exact: true }).click()
  await page.getByRole('button', { name: 'Erase everything', exact: true }).click()
}
const waitReply = (page, id) => page.waitForFunction(id => window.replyIds.includes(id), id, { timeout })
const toast = (page, message) => visible(page.locator('#toast').getByText(message, { exact: true }))

async function until (description, check) {
  const end = Date.now() + timeout
  while (!(await check())) {
    assert(Date.now() < end, 'Timed out waiting for ' + description)
    await delay(25)
  }
}

async function start (page) {
  await open(page)
  for (const name of names) await page.locator('#dlg').getByRole('button', { name, exact: true }).click()
  await page.getByRole('button', { name: 'Introduce them', exact: true }).click()
}

async function ready (page, reload = false, index = 0) {
  if (reload) await page.reload()
  else await page.goto('http://127.0.0.1:' + (4100 + index) + '/#friends')
  await visible(page.locator('#friends h1'))
}

async function finishRound (page, held, getCommand, handle, count) {
  const last = await getCommand(count)
  await handle(last)
  await waitReply(page, last.id)
  await until('the current request to be saved', async () => (await statuses(page))?.at(-1) === 'queued')
  assert.equal(new Set(held.map(m => m.args.join(':'))).size, count)
}

async function main () {
  process.argv[2] = '4'
  process.argv[3] = root
  const { net, apis } = await require('../tools/preview')
  const [host, ...peers] = apis
  let browser
  try {
    assert(net.bootstrap.every(node => node.host === '127.0.0.1'))
    await call(host, 'signup', profile('Aster QA'), 'intro-recovery')
    for (const [i, guest] of peers.entries()) {
      await call(guest, 'signup', profile(names[i]), 'intro-recovery', host.room.invite())
      const id = guest.room.me.id
      await until(names[i] + ' invitation', () => host.room.state().circle.knocks.some(k => k.id === id))
      await call(host, 'accept', id)
      await until(names[i] + ' friendship', () => host.room.state().chats.some(c => c.id === id && c.fr))
    }
    const handle = host.handle.bind(host)
    const held = []
    host.handle = async message => {
      if (message.cmd === 'introduce') held.push(message)
      else await handle(message)
    }
    const getCommand = async count => {
      await until('request ' + count, () => held.length >= count)
      return held[count - 1]
    }
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
    const scenario = async (check, { index = 0, noLocks = false } = {}) => {
      held.length = 0
      const context = await browser.newContext({ viewport: { width: 390, height: 810 } })
      await context.addInitScript(() => {
        window.replyIds = []
        const Source = window.EventSource
        window.EventSource = class extends Source {
          constructor (...args) {
            super(...args)
            this.addEventListener('message', event => {
              const message = JSON.parse(event.data)
              if (message.re) window.replyIds.push(message.re)
            })
          }
        }
      })
      const page = await context.newPage()
      try {
        if (noLocks) await withoutLocks(page)
        await ready(page, false, index)
        await check(page, context)
      } finally { await context.close() }
    }

    await scenario(async a => {
      await start(a)
      const old = await getCommand(1)
      assert.deepEqual(await statuses(a), ['sending', 'pending', 'pending'])
      await ready(a, true)
      await open(a)
      await status(a, '0 introductions requested · 1 not confirmed · 2 left')
      await more(a)
      const current = await getCommand(2)
      assert.notDeepEqual(current.args, old.args)
      assert.notEqual(current.id, old.id)
      const controlId = 20888
      await handle({ cmd: 'state', id: controlId })
      await waitReply(a, controlId)
      assert.deepEqual(await statuses(a), ['unknown', 'sending', 'pending'])
      await handle(old)
      await waitReply(a, old.id)
      assert.deepEqual(await statuses(a), ['unknown', 'sending', 'pending'])
      assert.equal(held.length, 2)
      await handle(current)
      await waitReply(a, current.id)
      await finishRound(a, held, getCommand, handle, 3)
      console.log('recovery: unrelated and old-document replies left the current pair untouched, and its real reply advanced')
    })

    await scenario(async (a, context) => {
      await start(a)
      await getCommand(1)
      await ready(a, true)
      await open(a)
      const b = await context.newPage()
      await ready(b)
      await open(b)
      await status(b, '0 introductions requested · 1 not confirmed · 2 left')
      await more(a)
      await getCommand(2)
      await more(b)
      await toast(b, 'Introductions are running in another tab. Try again when they stop.')
      assert.equal(held.length, 2)
      await a.close()
      await more(b)
      await toast(b, 'Introduction progress changed. Check it before continuing.')
      await status(b, '0 introductions requested · 2 not confirmed · 1 left')
      assert.equal(held.length, 2)
      await more(b)
      await finishRound(b, held, getCommand, handle, 3)
      console.log('recovery: second tab could not dispatch during ownership or from a stale view after tab shutdown')
    })

    await scenario(async a => {
      await a.evaluate(key => {
        const set = Storage.prototype.setItem
        Storage.prototype.setItem = function (name, value) {
          if (name === key && JSON.parse(value).pairs.some(p => p.status === 'queued')) throw new DOMException('Full', 'QuotaExceededError')
          return set.call(this, name, value)
        }
      }, key)
      await start(a)
      const sent = await getCommand(1)
      await handle(sent)
      await toast(a, 'Could not save introduction progress on this device. Sending stopped.')
      assert.deepEqual(await statuses(a), ['sending', 'pending', 'pending'])
      assert.equal(held.length, 1)
      await ready(a, true)
      await open(a)
      await status(a, '0 introductions requested · 1 not confirmed · 2 left')
      assert.equal(held.length, 1)
      await more(a)
      await handle(await getCommand(2))
      await finishRound(a, held, getCommand, handle, 3)
      console.log('recovery: storage failure after a real send preserved the uncertain pair and explicit untouched-only resume')
    })

    const identities = apis.map(api => api.room.me.id)
    const seedJournal = async (page, index, round = 1) => {
      const owner = identities[index], [a, b] = identities.filter(id => id !== owner).sort()
      const raw = JSON.stringify({ v: 1, owner, round: 'intro-' + 'a'.repeat(32) + '-' + round, pairs: [{ a, b, status: 'unknown' }] })
      await page.evaluate(([key, raw]) => localStorage.setItem(key, raw), [key, raw])
      return raw
    }

    await scenario(async (a, context) => {
      await start(a)
      const first = await getCommand(1)
      const intercept = host.handle
      let pendingErase
      host.handle = async m => { if (m.cmd === 'erase') pendingErase = m; else await intercept(m) }
      const b = await context.newPage()
      await withoutLocks(b)
      await ready(b)
      await open(b)
      await status(b, '0 introductions requested · 1 not confirmed · 2 left')
      await b.getByRole('button', { name: 'Done', exact: true }).click()
      assert.deepEqual(await statuses(b), ['sending', 'pending', 'pending'])
      await eraseProfile(b)
      await until('held erase during dispatch', () => !!pendingErase)
      await handle(first)
      const late = await getCommand(2)
      assert.deepEqual(await statuses(b), ['queued', 'sending', 'pending'])
      await handle(pendingErase)
      await visible(b.locator('#join'))
      await visible(a.locator('#join'))
      await waitReply(b, pendingErase.id)
      assert(await journal(b) === null, 'successful no-lock erase must clear its interrupted journal')
      await handle(late)
      await waitReply(b, late.id)
      assert.equal(await journal(b), null)
      assert.equal(await journal(a), null)
      assert.equal(held.length, 2)
      console.log('erase: no-lock erase cleared a journal that advanced during the erase, and a late reply did not recreate it')
    })

    await scenario(async a => {
      const raw = await seedJournal(a, 1)
      const room = peers[0].room, erase = room.erase
      try {
        room.erase = async () => { throw Error('Fixture refused erase') }
        await eraseProfile(a)
        await toast(a, 'Fixture refused erase')
        assert.equal(await journal(a), raw)
        assert.equal(peers[0].room.me.id, identities[1])
      } finally { room.erase = erase }
      await a.reload()
      await visible(a.locator('#you'))
      await eraseProfile(a)
      await visible(a.locator('#join'))
      await until('locked erase clears its journal', async () => (await journal(a)) === null)
      console.log('erase: failed erase kept progress, and normal erase cleared the journal after success')
    }, { index: 1 })

    await scenario(async a => {
      const other = await seedJournal(a, 0)
      await eraseProfile(a)
      await visible(a.locator('#join'))
      assert.equal(await journal(a), other)
      console.log('erase: a different account’s journal survived successful erase without Web Locks')
    }, { index: 2, noLocks: true })

    await scenario(async a => {
      const account = peers[2], handle = account.handle.bind(account)
      let pending
      account.handle = async m => { if (m.cmd === 'erase') pending = m; else await handle(m) }
      await seedJournal(a, 3)
      await eraseProfile(a)
      await until('held erase', () => !!pending)
      const replacement = await seedJournal(a, 3, 2)
      await handle(pending)
      await waitReply(a, pending.id)
      await visible(a.locator('#join'))
      assert.equal(await journal(a), replacement)
      console.log('erase: a replacement round survived successful erase without Web Locks')
    }, { index: 3, noLocks: true })


  } finally {
    try { if (browser) await browser.close() }
    finally { try { await Promise.all(apis.map(api => api.room.close())) } finally { await net.destroy() } }
  }
}

const watchdog = setTimeout(() => { console.error('Introduction recovery journey timed out'); process.exit(1) }, 180000)
main().catch(error => { console.error(error); process.exitCode = 1 }).finally(() => {
  clearTimeout(watchdog)
  fs.rmSync(root, { recursive: true, force: true })
  process.exit(process.exitCode || 0)
})
