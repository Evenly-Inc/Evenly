// The screens of a backup: making one, putting one back, and what the phone shows afterwards.
const assert = require('node:assert/strict')
const path = require('node:path')
const { test } = require('node:test')
const { chromium } = require('playwright-core')

const rank = { v: 0, pos: 1 }
const me = { id: 'preview', n: 'Nora', age: 30, g: 'w', sk: 'x', want: 0, q: 'Tea?', job: '', ph: [], prefs: { steps: 6 } }
const state = (more = {}) => ({
  me, chats: [], inbox: [], passed: [], blocked: [], looks: 0, net: { peers: 0 }, within: [0, 0, 0, 0, 0, 0, 0],
  circle: { inside: 1, knocks: [], intros: [], adds: [], waiting: [], codes: [], wait: 0, left: 10 },
  facts: { w: 0, o: 0, st: 0, ap: 0, a: 0, done: 0 }, ranks: { of: 1, ap: rank, st: rank, a: rank }, ...more
})

async function screen (t, data, hash, native = {}) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  t.after(() => browser.close())
  const page = await browser.newPage(); page.setDefaultTimeout(5000)
  const errors = []; page.on('pageerror', e => errors.push(e.message))
  await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
  await page.addInitScript(native => {
    window.sent = []; window.files = []
    window.EvenlyNative = { post: value => window.sent.push(JSON.parse(value)) }
    if (native.share) window.EvenlyNative.share = () => {}
    if (native.save) window.EvenlyNative.save = (name, text) => { window.files.push([name, text]); setTimeout(() => window.saved(window.files.length > 1)) } // the first time someone closes the question where to keep it
  }, native)
  await page.goto('http://evenly.test/#' + hash)
  await page.evaluate(s => window.fromCore({ ev: 'state', data: s }), data)
  return { page, errors, sent: cmd => page.evaluate(c => window.sent.filter(m => m.cmd === c), cmd), reply: r => page.evaluate(v => window.fromCore(v), r) }
}

test('making a backup asks the password twice, says that nobody can get it back, and only says it is made when the file is there', async t => {
  const { page, errors, sent, reply } = await screen(t, state(), 'you', { share: 1, save: 1 })
  await page.getByRole('button', { name: 'Make a backup' }).click()
  await page.getByText('Nobody can get this password back for you.').waitFor()
  await page.getByText('The photos in your chats are not in it.').first().waitFor()
  await page.locator('#bk1').fill('correct horse'); await page.locator('#bk2').fill('correct horsf')
  await page.getByRole('button', { name: 'Save the file' }).click()
  await page.getByText('The two passwords are not the same.').waitFor()
  assert.equal((await sent('backup')).length, 0)
  await page.locator('#bk2').fill('correct horse'); await page.getByRole('button', { name: 'Save the file' }).click()
  const [{ id, args }] = await sent('backup'); assert.deepEqual(args, ['correct horse'])
  await reply({ re: id, err: 'Choose a password of at least 8 characters.' })
  await page.getByText('Choose a password of at least 8 characters.').waitFor()
  await page.getByRole('button', { name: 'Save the file' }).click()
  await reply({ re: (await sent('backup'))[1].id, ok: '{"evenly":"backup"}' })
  await page.getByText('The file was not saved. Try again.').waitFor(); assert.equal(await page.locator('#toast').textContent(), '')
  await page.getByRole('button', { name: 'Save the file' }).click(); await reply({ re: (await sent('backup'))[2].id, ok: '{"evenly":"backup"}' })
  await page.locator('#toast').getByText('Backup made.').waitFor()
  const saved = await page.evaluate(() => window.files); assert.equal(saved.length, 2); assert.match(saved[0][0], /^evenly-backup-\d{4}-\d\d-\d\d\.txt$/); assert.equal(saved[0][1], '{"evenly":"backup"}')
  assert.deepEqual(errors, [])
})

test('an app that can not save a file yet does not offer a backup', async t => {
  const { page } = await screen(t, state(), 'you', { share: 1 })
  await page.getByRole('heading', { name: 'Leave' }).waitFor()
  assert.equal(await page.getByRole('button', { name: 'Make a backup' }).count(), 0)
})

test('putting a backup back: file and password go to the core, and a wrong password is said in the sheet', async t => {
  const { page, errors, sent, reply } = await screen(t, { me: null, net: { peers: 0 } }, '')
  await page.getByRole('button', { name: 'I have a backup' }).click()
  await page.getByText('From then on, use Evenly only on this phone. Erase it on the old one first, if you still have it.').waitFor()
  await page.getByRole('button', { name: 'Put it back' }).click(); await page.getByText('Choose the file first.').waitFor()
  await page.locator('#bk1').fill('correct horse')
  await page.locator('#bkfile').setInputFiles({ name: 'evenly-backup.txt', mimeType: 'text/plain', buffer: Buffer.from('{"evenly":"backup"}') })
  await page.getByRole('button', { name: 'evenly-backup.txt' }).waitFor(); assert.equal(await page.locator('#bk1').inputValue(), 'correct horse')
  await page.getByRole('button', { name: 'Put it back' }).click()
  const [{ id, args }] = await sent('restore'); assert.deepEqual(args, ['{"evenly":"backup"}', 'correct horse'])
  await reply({ re: id, err: 'That did not work. Check the password and the file.' })
  await page.getByText('That did not work. Check the password and the file.').waitFor()
  await page.getByRole('button', { name: 'Not now' }).click(); await page.getByRole('button', { name: 'I have a backup' }).click()
  assert.equal(await page.locator('#bk1').inputValue(), ''); await page.getByRole('button', { name: 'Choose the file' }).waitFor() // nothing of it stays around
  assert.deepEqual(errors, [])
})

test('after a backup: the phone says it is still checking, and friends from after it can be taken back or not', async t => {
  const lost = [{ id: 'aa'.repeat(32), n: 'Carl', ph: [] }, { id: 'bb'.repeat(32), n: 'Dee', ph: [] }]
  const { page, errors, sent } = await screen(t, state({ back: { wait: 1, lost } }), 'friends')
  await page.getByText('Your backup is back.').waitFor()
  assert.equal(await page.getByText('You can let in 10 new people.').isVisible(), false) // the two would contradict each other
  await page.getByRole('heading', { name: 'Friends from after your backup' }).waitFor()
  await page.locator('[data-do="refriend"]').first().click(); await page.locator('[data-do="notfriend"]').nth(1).click()
  assert.deepEqual((await sent('refriend'))[0].args, [lost[0].id]); assert.deepEqual((await sent('notfriend'))[0].args, [lost[1].id])
  assert.deepEqual(errors, [])
})
