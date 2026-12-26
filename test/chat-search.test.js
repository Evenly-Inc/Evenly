const assert = require('node:assert/strict')
const fs = require('fs')
const os = require('os')
const path = require('path')
const start = require('../core/api')
const { search } = require('../core/chat-search')

const a = '11'.repeat(32), b = '22'.repeat(32), absent = '33'.repeat(32)
const row = (m, t, s = 't') => ({ s, m, t })
const msgs = Array.from({ length: 2200 }, (_, i) => row('other', i))
msgs[0] = row('Before the visible history: CaFÉ', 0)
msgs[1] = row('<script>alert(1)</script> CAFE', 1, 'm')
msgs[2190] = row('café again', 2190, 'm')
msgs[2191] = row('café again', 2191)
msgs[2192] = row('café announcement', 2192, 'n')
msgs[2193] = { s: 't', p: 'café' }
const state = { chats: { [a]: { m: msgs, end: 1 }, [b]: { m: [row('café secret from another chat', 1)] } }, blocked: [a] }
const original = JSON.stringify(state)

const page = search(state, a, '  CAFÉ  ', null, 1)
assert.deepEqual(page, { chat: a, results: [{ index: 2191, s: 't', t: 2191, m: 'café again' }], nextBefore: 2191 })
const page2 = search(state, a, 'café', page.nextBefore, 2)
assert.deepEqual(page2.results.map(m => m.index), [2190])
assert.equal(page2.nextBefore, 143)
const page3 = search(state, a, 'café', page2.nextBefore)
assert.deepEqual(page3.results.map(m => m.index), [0])
assert.equal(page3.nextBefore, null)
assert.equal(search(state, a, 'script', 200).results[0].m, msgs[1].m)
assert.equal(search(state, a, 'nothing').results.length, 0)
assert.equal(search(state, a, 'nothing').nextBefore, 152) // bounded scan; continue even on empty page
assert.deepEqual(search(state, a, 'café', 0).results, [])
assert.equal(search(state, b, 'café').results[0].m, state.chats[b].m[0].m)
assert.equal(JSON.stringify(state), original)

// A search result remains at the same local index after appending new messages.
msgs.push(row('another café', 2200))
assert.deepEqual(msgs[page.results[0].index], { s: page.results[0].s, t: page.results[0].t, m: page.results[0].m })
assert.deepEqual(search(state, a, 'café', page.nextBefore, 1).results.map(m => m.index), [2190])

for (const query of ['', ' ', null, 5, {}, 'x'.repeat(257)]) assert.throws(() => search(state, a, query), /Enter search text/)
for (const who of [null, '__proto__', 'constructor', '../me.json', a.toUpperCase() + 'X']) assert.throws(() => search(state, who, 'x'), /Choose a chat/)
for (const cursor of [-1, 1.5, '2', 2202]) assert.throws(() => search(state, a, 'x', cursor), /Invalid search cursor/)
for (const limit of [0, 51, 1.5, '2']) assert.throws(() => search(state, a, 'x', null, limit), /Invalid search result limit/)
assert.throws(() => search(state, absent, 'x'), /not available/)
assert.throws(() => search(null, a, 'x'), /not available/)
// No search reaches deleted chats, other account data, or stale storage files.
const erased = { chats: {} }
assert.throws(() => search(erased, a, 'x'), /not available/)

async function main () {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evenly-search-'))
  try {
    const events = []
    // Test the actual screen/core API without a DHT or a phone; no existing identity means
    // opening the Room never starts network activity.
    const api = start({ dir }, m => events.push(m))
    api.room.S = state
    const unchanged = JSON.stringify(state)
    await api.handle({ id: 1, cmd: 'searchMessages', args: [a, 'CAFÉ', null, 2] })
    assert.deepEqual(events.pop(), { re: 1, ok: search(state, a, 'CAFÉ', null, 2) })
    await api.handle({ id: 2, cmd: 'searchMessages', args: [absent, 'CAFÉ'] })
    assert.deepEqual(events.pop(), { re: 2, err: 'That chat is not available.' })
    await api.handle({ id: 3, cmd: 'searchMessages', args: { 0: a, 1: 'CAFÉ' } })
    assert.deepEqual(events.pop(), { re: 3, err: 'Invalid search arguments.' })
    assert.equal(JSON.stringify(state), unchanged)
    assert.equal(events.length, 0)
    assert.deepEqual(fs.readdirSync(dir), [])
    console.log('chat-search: local history, cursor, input bounds, retained ended/blocked chat, isolation and actual API passed')
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}
main().catch(e => { console.error(e); process.exitCode = 1 })
