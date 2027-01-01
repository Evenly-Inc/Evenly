// Replies and reactions in a chat: both phones mean the same message, also after a restart and with odd contents.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert')
const Room = require('../core/room'); const c = require('../core/crypto'); const R = require('../core/records')
const ok = (m) => console.log('  ok ', m); let now = Date.now(); const dirs = []; const rooms = []; const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'reply-')); dirs.push(d); return d }
const con = { chats: new Map(), budget: 1e9 }; const JPG = 'data:image/jpeg;base64,' + Buffer.from('a photo').toString('base64')
const make = (dir = tmp()) => { const r = new Room({ dir, now: () => now, fast: 50, swarm: { bootstrap: [] } }); rooms.push(r); r.open = async () => {}; r.sent = []; r.notes = []; r._send = (_, m) => r.sent.push(m); r.direct = () => con; r.note = (kind, who, x) => r.notes.push({ kind, ...x }); return r }
const prof = (n) => ({ n, age: 30, g: 'w', sk: 'x', want: 0, tags: [], job: '', q: 'Tea?', bio: '', photos: [] })

async function main () {
  R.BITS.m = 0
  const Anna = make(); const Max = make(); await Anna.signup(prof('Anna'), 'x1', null); await Max.signup(prof('Max'), 'x1', null); const A = Anna.me.id; const M = Max.me.id; const ck = c.hex(c.random(32))
  // Two messages from before this version, with the times a little apart
  const chat = (m) => ({ fr: 1, ks: [ck], m, out: 0, in: 0, un: 0, t: now, end: 0, box: {}, p: {} })
  Anna.S.chats[M] = chat([{ s: 'm', m: 'Hello', t: now - 5000 }, { s: 't', m: 'Hi!', t: now - 4000 }, { s: 'n', m: 'Hi!' }, { s: 't', m: 'Hi!', t: now - 1000 }]); Max.S.chats[A] = chat([{ s: 't', m: 'Hello', t: now - 4900 }, { s: 'm', m: 'Hi!', t: now - 4003 }, { s: 'm', m: 'Hi!', t: now - 1002 }])
  for (const r of [Anna, Max]) r.rm = 'x1'; Anna._expect(M); Max._expect(A)
  const a = () => Anna.S.chats[M].m; const m = () => Max.S.chats[A].m; const row = (x) => ({ s: x.s, t: x.t, m: x.m, p: x.p })
  const pass = async (from, to, what) => { from.sent = []; now += 1000; await what(); for (const x of from.sent.filter(x => x.a === 'mail')) { to.sent = []; to._mail(x.r, con); for (const g of to.sent.filter(x => x.a === 'got')) from._acked(g.pre) } }

  await pass(Anna, Max, () => Anna.say(M, 'To the second', row(a()[3]))); assert.deepStrictEqual(a().at(-1).q, { s: 't', t: a()[3].t, m: 'Hi!' }); assert.deepStrictEqual(m().at(-1).q, { s: 'm', t: m()[2].t, m: 'Hi!' }); assert.strictEqual(m().at(-1).m, 'To the second')
  await pass(Max, Anna, () => Max.say(A, 'To mine', row(m()[1]))); assert.deepStrictEqual(a().at(-1).q, { s: 't', t: a()[1].t, m: 'Hi!' })
  await pass(Max, Anna, () => Max.say(A, 'Just so')); assert(!a().at(-1).q && !m().at(-1).q)
  ok('a reply points at the same message on both phones, also at an older one and one that was written twice')

  await pass(Max, Anna, () => Max.say(A, 'Green', null, 'Tea?')); assert.deepStrictEqual([a().at(-1).ask, m().at(-1).ask], ['Tea?', 'Tea?']); await pass(Max, Anna, () => Max.say(A, 'And black', null, 'Tea?')); assert(!a().at(-1).ask)
  ok('an answer stands with the question, in the words of my own phone, and only the first time')

  const long = '👩‍❤️‍👩'.repeat(300) + 'end'; await pass(Max, Anna, () => Max.say(A, long)); await pass(Anna, Max, () => Anna.say(M, 'Long!', row(a().at(-1)))); const q = m().at(-1).q; assert(q.m && long.startsWith(q.m) && q.m.length < 260 && q.m.isWellFormed())
  ok('of a long message only the start is kept, and no emoji is cut in half')

  const un = Max.S.chats[A].un; await pass(Anna, Max, () => Anna.react(M, row(a()[3]), '❤️')); assert.deepStrictEqual(a()[3].r, { m: '❤️' }); assert.deepStrictEqual(m()[2].r, { t: '❤️' }); assert(!m()[1].r); assert.strictEqual(Max.S.chats[A].un, un + 1); assert.deepStrictEqual(Max.notes.at(-1), { kind: 'reacted', e: '❤️' })
  await pass(Max, Anna, () => Max.react(A, row(m()[2]), '👍')); assert.deepStrictEqual(a()[3].r, { m: '❤️', t: '👍' }); assert(!Anna.S.chats[M].rn) // their own message: nothing to tell me about
  await pass(Anna, Max, () => Anna.react(M, row(a()[3]), '😂')); assert.deepStrictEqual(m()[2].r, { m: '👍', t: '😂' }); assert.strictEqual(Max.S.chats[A].un, un + 1)
  for (const r of [Anna, Max]) r.save(true); for (const [r, who, i] of [[Anna, M, 3], [Max, A, 2]]) assert(make(r.dir).S.chats[who].m[i].r.t)
  await pass(Anna, Max, () => Anna.react(M, row(a()[3]), '😂')); assert.deepStrictEqual(m()[2].r, { m: '👍' }); assert.deepStrictEqual(a()[3].r, { t: '👍' }); assert.strictEqual(Max.S.chats[A].un, un); assert(!Max.S.chats[A].rn)
  ok('a reaction arrives, changes, is on disk, and is taken back by choosing it again')

  // Reactions to two messages of mine. Taking one back leaves the other one new, until the chat is opened.
  const mx = Max.S.chats[A]; const seen = () => [mx.un, mx.rn]; const first = row(a()[1]); const second = row(a()[3]); const put = (x, e) => pass(Anna, Max, () => Anna.react(M, x, e))
  Max.read(A); await put(first, '❤️'); await put(second, '👍'); assert.deepStrictEqual(seen(), [1, '👍']); await put(first, '❤️'); assert.deepStrictEqual(seen(), [1, '👍']); await put(second, '👍'); assert.deepStrictEqual(seen(), [0, undefined])
  await put(first, '❤️'); await put(second, '👍'); await put(second, '👍'); assert.deepStrictEqual(seen(), [1, '❤️']) // the newest was taken back, so the older one shows
  Max.save(true); assert(make(Max.dir).S.chats[A].m[1].nr); Max.read(A); assert.deepStrictEqual(seen(), [0, undefined]); Max.save(true); assert(!make(Max.dir).S.chats[A].m.some(x => x.nr))
  await put(second, '😂'); await put(second, '😂'); assert.deepStrictEqual(seen(), [0, undefined]); assert.deepStrictEqual(m()[1].r, { t: '❤️' }) // the first was seen already
  await put(first, '❤️'); assert.deepStrictEqual(seen(), [0, undefined])
  // A message in between: the list shows the message, and the count stays one for the message and one for all new reactions together.
  const text = () => pass(Anna, Max, () => Anna.say(M, 'And?')); await put(first, '❤️'); await text(); assert.deepStrictEqual(seen(), [2, undefined]); await put(first, '❤️'); assert.deepStrictEqual(seen(), [1, undefined])
  await put(second, '👍'); assert.deepStrictEqual(seen(), [2, '👍']); await put(second, '👍'); assert.deepStrictEqual(seen(), [1, undefined])
  await put(first, '❤️'); await text(); await put(second, '👍'); assert.deepStrictEqual(seen(), [3, '👍']); await put(second, '👍'); assert.deepStrictEqual(seen(), [3, undefined]) // the message came after the ❤️ that is left
  await put(first, '❤️'); assert.deepStrictEqual(seen(), [2, undefined]); await put(first, '❤️')
  Max._photo({ who: A, box: c.lock(Max._lockKey(Max.keysOf(A)[0], A, 'photo'), { p: JPG, i: 'dd'.repeat(12) }) }, con); assert.deepStrictEqual(seen(), [4, undefined]); Max.read(A); assert.deepStrictEqual(seen(), [0, undefined]); await put(first, '❤️'); assert.deepStrictEqual(seen(), [0, undefined])
  ok('taking one reaction back does not hide another one that was not seen yet')

  Anna.S.chats[M].m.push({ s: 'm', p: 'aa'.repeat(12), t: now }, { s: 't', p: 'bb'.repeat(12), t: now }); Max.S.chats[A].m.push({ s: 't', p: 'cc'.repeat(12), oi: 'aa'.repeat(12), t: now + 9 })
  await pass(Max, Anna, () => Max.react(A, row(m().at(-1)), '🔥')); assert.deepStrictEqual(a().at(-2).r, { t: '🔥' }); await pass(Max, Anna, () => Max.say(A, 'Nice', row(m().at(-1)))); assert.deepStrictEqual(a().at(-1).q, { s: 'm', t: a().at(-3).t, p: 'aa'.repeat(12) })
  Anna.sent = []; await Anna.react(M, row(a().at(-2)), '🔥'); assert(!a().at(-2).r && !Anna.sent.length) // came from an old version, without a name that both know
  Anna.direct = () => null; Anna.photo(M, JPG); await Anna.react(M, row(a().at(-1)), '🔥'); assert(!a().at(-1).r); Anna.direct = () => con
  ok('photos too, once they are there')

  const before = JSON.stringify(a()); for (const b of [{ k: 'react' }, { k: 'react', re: 5, e: '👍' }, { k: 'react', re: { by: 1, t: 'x', m: {} }, e: '👍' }, { k: 'react', re: { by: 1, t: now, m: 'Hi!' }, e: 'you fool' }, { k: 'react', re: { by: 1, t: now, m: 'Hi!' }, e: ['👍'] }, { k: 'react', re: { by: 1, t: now, m: 'Hi!' }, e: '👍'.repeat(40) }, { k: 'react', re: { by: 0, t: now, m: 'I never wrote this' }, e: '👍' }]) Anna._incoming(M, b, now)
  assert.strictEqual(JSON.stringify(a()), before)
  Anna._incoming(M, { m: 'Look what you said', re: { by: 0, t: now, m: 'I owe you money' } }, now); assert.deepStrictEqual(a().at(-1).q, { s: 'm' }); Anna._incoming(M, { m: 'Odd', re: 7 }, now); assert(!a().at(-1).q)
  ok('a reaction is only an emoji, and a quote never shows words that were not written')

  await Max.wrap(A); Max.sent = []; const n = m().length; await Max.react(A, row(m()[2]), '😂'); await Max.say(A, 'x', row(m()[2])); assert.strictEqual(Max.sent.length, 0); assert.strictEqual(m().length, n); assert.deepStrictEqual(m()[2].r, { m: '👍' })
  ok('nothing changes in a chat that ended')

  for (const r of rooms) { r.closed = true; for (const t of r.timers || []) clearTimeout(t) }
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true })
  console.log('reply: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
