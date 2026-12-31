// A date gets the numbers too, with words of its own: they do not say who someone is.
const assert = require('node:assert/strict'); const path = require('node:path'); const { test } = require('node:test'); const { chromium } = require('playwright-core')

test('comparing numbers with a friend and with a date', async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH }); t.after(() => browser.close()); const page = await browser.newPage(); page.setDefaultTimeout(5000)
  await page.route('http://evenly.test/', route => route.fulfill({ path: path.join(__dirname, '../ui/index.html') }))
  await page.addInitScript(() => { window.sent = []; window.EvenlyNative = { post: v => { const m = JSON.parse(v); window.sent.push(m); if (m.cmd === 'digits') setTimeout(() => window.fromCore({ re: m.id, ok: '123456789012345678901234' })) } } })
  await page.goto('http://evenly.test/#chats')
  const chat = (id, n, fr, end) => ({ id, fr, end, un: 0, t: Date.now(), sure: 0, m: [{ s: 't', m: 'Hi', t: Date.now() }], p: { id, n, age: 30, job: '', tags: [], ph: [] } })
  await page.evaluate(state => window.fromCore({ ev: 'state', data: state }), { net: { peers: 1 }, me: { id: 'me', n: 'Test', age: 30, sk: 'a', ph: [], prefs: { steps: 4 } }, within: [], inbox: [], people: [], passed: [], blocked: [], sent: [], chats: [chat('a', 'Max', 1, 0), chat('b', 'Ben', 0, 0), chat('c', 'Tom', 0, 1)], circle: { knocks: [], intros: [], codes: [], adds: [], waiting: [] } })
  const open = async (id) => { await page.evaluate(h => { location.hash = h }, id === 'a' ? 'friends' : 'chats'); await page.locator('#c-' + id).click(); await page.locator('[data-do="more"]').click() }
  const check = page.locator('[data-do="check"]'); const text = () => page.locator('#dlg').innerText()

  await open('b'); assert.equal(await check.innerText(), 'Check that nobody is in between'); await check.click(); await page.getByText('Is anybody between you and Ben?').waitFor()
  assert.match(await text(), /cameras on/); assert.match(await text(), /doesn’t tell you whether someone is honest/); assert.match(await text(), /1234\s*5678/)
  await page.getByRole('button', { name: 'They don’t match' }).click(); const last = await page.evaluate(() => window.sent.at(-1)); assert.equal(last.cmd, 'checked'); assert.deepEqual(last.args, ['b', false]); assert.match(await page.locator('#toast').innerText(), /read along/)

  await open('a'); assert.equal(await check.innerText(), 'Check that it’s really Max'); await check.click(); await page.getByText('Is it really Max?').waitFor(); assert.match(await text(), /recognise the voice/); await page.locator('#dlg').getByRole('button', { name: 'Later' }).click()
  await open('c'); assert.equal(await check.count(), 0, 'a chat that ended has no numbers')

  // Their backup was put back while the numbers were on the screen: the core refuses, and the numbers come again.
  await page.locator('#dlg').getByRole('button', { name: 'Cancel' }).click(); await open('b'); await check.click(); await page.getByText('Is anybody between you and Ben?').waitFor()
  await page.evaluate(() => { const post = window.EvenlyNative.post; window.asked = 0; window.EvenlyNative.post = v => { const m = JSON.parse(v); if (m.cmd === 'digits') window.asked++; if (m.cmd === 'checked' && m.args[1] && !window.refused) { window.refused = 1; return setTimeout(() => window.fromCore({ re: m.id, err: 'Something changed in this chat. Compare the numbers once more.' })) } post(v); if (m.cmd === 'checked') setTimeout(() => window.fromCore({ re: m.id, ok: null })) } })
  await page.getByRole('button', { name: 'They match' }).click(); await page.locator('#dlg').getByText('Compare the numbers once more').waitFor(); assert.equal(await page.evaluate(() => window.asked), 1); assert.doesNotMatch(await page.locator('#toast').innerText(), /^Checked/)
  await page.getByRole('button', { name: 'They match' }).click(); await page.locator('#toast').getByText('Checked').waitFor(); assert.equal(await page.locator('#dlg').evaluate(d => d.open), false); await open('b')
  if (process.env.SHOT) { await page.locator('#dlg').getByRole('button', { name: 'Cancel' }).click(); await page.setViewportSize({ width: 390, height: 780 }); await open('b'); await check.click(); await page.waitForTimeout(500); await page.screenshot({ path: process.env.SHOT }) }
})
