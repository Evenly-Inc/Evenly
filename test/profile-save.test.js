const assert = require('node:assert/strict')
const path = require('node:path')
const { test } = require('node:test')
const { chromium } = require('playwright-core')

async function editor (t) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  t.after(() => browser.close())
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  await page.route('http://evenly.test/', route => route.fulfill({
    path: path.join(__dirname, '../ui/index.html')
  }))
  await page.addInitScript(() => {
    window.edits = []
    window.EvenlyNative = { post: value => {
      const message = JSON.parse(value)
      if (message.cmd === 'edit') window.edits.push(message)
    } }
  })
  await page.goto('http://evenly.test/#you')
  const rank = { v: 0, pos: 1 }
  await page.evaluate(state => window.fromCore({ ev: 'state', data: state }), {
    me: {
      id: 'preview', n: 'Profile Preview', age: 30, g: 'n', sk: 'a', want: 2,
      q: 'Original question?', job: 'Original job', ph: ['photo'], prefs: { steps: 2 }
    },
    chats: [], inbox: [], passed: [], blocked: [], looks: 0, net: { peers: 0 },
    circle: { knocks: [] },
    facts: { w: 0, o: 0, st: 0, ap: 0, a: 0, done: 0 },
    ranks: { of: 1, ap: rank, st: rank, a: rank }
  })
  return {
    page,
    open: () => page.getByRole('button', { name: 'Edit profile' }).click(),
    question: page.getByRole('textbox', { name: 'A question for people who write to you' }),
    job: page.getByRole('textbox', { name: 'What you do' }),
    off: page.getByRole('button', { name: 'Not dating now' }),
    save: page.locator('[data-do="saveme"]'),
    toast: page.locator('#toast'),
    edits: () => page.evaluate(() => window.edits),
    reply: response => page.evaluate(value => window.fromCore(value), response)
  }
}

test('saving with dating off uses the default for short and empty questions', async t => {
  const { open, question, job, off, save, toast, edits, reply } = await editor(t)
  const fallback = 'What are you up to?'
  const cases = [['x', fallback], ['xy', fallback], ['', fallback], [' Why ', 'Why']]
  for (const [index, [input, expected]] of cases.entries()) {
    await open()
    await question.fill(input)
    const nextJob = 'Preview job ' + (index + 1)
    await job.fill(nextJob)
    await off.click()
    await save.click()
    const { id, args: [profile] } = (await edits())[index]
    assert.equal(profile.q, expected)
    assert.equal(profile.sk, 'x')
    assert.equal(profile.job, nextJob)
    await reply({ re: id, ok: null })
    await toast.getByText('Saved', { exact: true }).waitFor()
  }
})

test('dating still requires a question, and bridge errors keep the draft open', async t => {
  const { open, question, job, save, toast, edits, reply } = await editor(t)
  await open()
  for (const input of ['', 'x', 'xy']) {
    await question.fill(input)
    await save.click()
    await toast.getByText('Write a question.', { exact: true }).waitFor()
    assert.equal((await edits()).length, 0)
  }

  await question.fill('Why')
  await job.fill('Unsaved preview job')
  await save.click()
  const [submitted] = await edits()
  assert.equal(submitted.args[0].q, 'Why')
  assert.equal(await save.isDisabled(), true)
  assert.equal(await save.textContent(), 'Saving…')
  assert.equal(await toast.getByText('Saved', { exact: true }).isVisible(), false)

  await reply({ re: submitted.id, err: 'Could not save your profile.' })
  await toast.getByText('Could not save your profile.', { exact: true }).waitFor()
  assert.equal(await save.isEnabled(), true)
  assert.equal(await save.textContent(), 'Save')
  assert.equal(await question.inputValue(), 'Why')
  assert.equal(await job.inputValue(), 'Unsaved preview job')

  await save.click()
  const [, retried] = await edits()
  assert.deepEqual(retried.args, submitted.args)
  await job.fill('Unsaved preview job ')
  await reply({ re: retried.id, ok: null })
  await toast.getByText('Save again to keep your latest changes.', { exact: true }).waitFor()
  assert.equal(await job.inputValue(), 'Unsaved preview job ')

  await job.fill('Newer preview job')
  await save.click()
  const [, , latest] = await edits()
  assert.equal(latest.args[0].job, 'Newer preview job')
  await reply({ re: latest.id, ok: null })
  await toast.getByText('Saved', { exact: true }).waitFor()
  assert.equal(await save.isVisible(), false)
})

// The core renews a profile only while a person opens the app now and then (#297).
test('the page tells the core that someone has the app open, and not while it is out of sight', async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH }); t.after(() => browser.close()); const page = await browser.newPage(); page.setDefaultTimeout(5000)
  await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
  await page.addInitScript(() => { window.away = true; Object.defineProperty(document, 'hidden', { get: () => window.away }); window.here = 0; window.EvenlyNative = { post: v => { if (JSON.parse(v).cmd === 'here') window.here++ } } }); await page.goto('http://evenly.test/#friends')
  const state = () => page.evaluate(s => window.fromCore({ ev: 'state', data: s }), { net: { peers: 1 }, me: { id: 'me', n: 'Test', age: 30, sk: 'x', ph: [], prefs: { steps: 4 } }, within: [], inbox: [], people: [], passed: [], blocked: [], sent: [], chats: [], circle: { inside: true, knocks: [], intros: [], codes: [], adds: [], waiting: [] } })
  const here = () => page.evaluate(() => window.here); const show = (on) => page.evaluate(on => { window.away = !on; document.dispatchEvent(new Event('visibilitychange')) }, on)
  await state(); await state(); assert.equal(await here(), 0); await show(true); assert.equal(await here(), 1); await state(); await page.locator('h1').first().click(); assert.equal(await here(), 1)
  await show(false); await state(); assert.equal(await here(), 1); await show(true); assert.equal(await here(), 2)
})
