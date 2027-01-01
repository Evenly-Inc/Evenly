// GIFs from someone's own phone in a chat (#245): checked on both sides, and nothing in them that is not needed.
const assert = require('assert'); const fs = require('fs'); const os = require('os'); const path = require('path')
const Room = require('../core/room'); const Gif = require('../core/gif'); const c = require('../core/crypto'); const R = require('../core/records'); const G = require('./gif-made')
const ok = (s) => console.log('  ok  ' + s); const JPG = 'data:image/jpeg;base64,' + Buffer.from('a photo').toString('base64'); const good = G.url(G.plain); const dirs = []
const make = (d = fs.mkdtempSync(path.join(os.tmpdir(), 'gif-'))) => { dirs.push(d); const r = new Room({ dir: d, fast: 50, swarm: { bootstrap: [] } }); r.open = async () => {}; r.went = []; r._send = (con, m) => r.went.push(m); return r }

async function main () {
  R.BITS.m = R.BITS.p = 0
  assert.strictEqual(Gif.read(G.url(G.full)), good); assert.strictEqual(Gif.read(good), good); ok('comments, a place and whatever stands behind the end are left out, and the pictures stay as they are')
  const bad = (b, why) => assert.strictEqual(Gif.clean(Buffer.from(b)), null, why); const { HEAD, LOOP, A, B, plain } = G
  for (let i = 0; i < plain.length; i++) bad(plain.slice(0, i), 'cut off at ' + i)
  bad([...HEAD(), ...LOOP, 0x3b], 'no picture'); bad([...HEAD(0, 2), ...A, 0x3b], 'no width'); bad([...HEAD(1281, 2), ...A, 0x3b], 'too wide'); bad([...HEAD(), ...G.frame([0], { x: 1 }), 0x3b], 'a picture outside the frame'); bad([...HEAD(), ...G.frame([0], { w: 0 }), 0x3b], 'an empty picture'); bad([...HEAD(), 7, ...A, 0x3b], 'an unknown part')
  const many = (n, w, h) => Buffer.concat([Buffer.from(HEAD(w, h)), ...Array(n).fill(Buffer.from(A)), Buffer.from([0x3b])]); assert(Gif.clean(many(500, 2, 2))); bad(many(501, 2, 2), 'too many pictures'); assert(Gif.clean(many(122, 1280, 1280))); bad(many(123, 1280, 1280), 'too much work')
  bad(Buffer.concat([Buffer.from(HEAD()), Buffer.from([0x21, 0xfe]), ...Array(9000).fill(Buffer.concat([Buffer.from([255]), Buffer.alloc(255)])), Buffer.from([0, ...A, 0x3b])]), 'too large')
  for (const x of [null, 5, '', JPG, good + '"', good.replace('gif', 'svg+xml'), 'data:image/gif;base64,' + Buffer.from('<svg onload=1>').toString('base64')]) assert.strictEqual(Gif.read(x), null)
  let seed = 9; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n }; for (let i = 0; i < 20000; i++) { const b = Buffer.from(G.full); for (let k = 0; k < 3; k++) b[rnd(b.length)] = rnd(256); const x = Gif.clean(b); if (x) assert(Gif.clean(x).equals(x)) } ok('a damaged, too large or too heavy one is refused, whatever is in it')

  const Anna = make(); const Max = make(); for (const [r, n] of [[Anna, 'Anna'], [Max, 'Max']]) { await r.signup({ n, age: 30, g: 'w', sk: 'x', want: 0, tags: [], job: '', q: 'Tea?', bio: '', photos: [] }, 'x1', null); r.rm = 'x1' } const A1 = Anna.me.id; const M = Max.me.id; const ck = c.hex(c.random(32))
  Anna.S.chats[M] = { fr: 1, ks: [ck], m: [], out: 0, in: 0, un: 0, t: 1, end: 0, box: {}, p: {} }; Max.S.chats[A1] = JSON.parse(JSON.stringify(Anna.S.chats[M])); const line = (more) => ({ chats: new Set(), budget: 1e9, ...more }); let con = line({ rcpt: 1, once: 1, words: 1 }); const back = line({ rcpt: 1, gif: 1 }); Anna.direct = () => con; Max.direct = () => back
  assert.throws(() => Anna.photo(M, G.url(HEAD())), /damaged, or larger/); assert.throws(() => Anna.photo(M, good, true), /can’t be sent/); assert.strictEqual(Anna.S.chats[M].m.length, 0)
  Anna.photo(M, G.url(G.full), null, 'Ha!'); Anna.photo(M, JPG); assert.strictEqual(Anna.went.filter(x => x.a === 'photo').length, 1); const row = Anna.S.chats[M].m[0]; assert(row.old && row.w && row.g && !row.out); ok('to an older version it waits, says so, and holds nothing else up')
  con = line({ rcpt: 1, once: 1, words: 1, gif: 1 }); Anna.went = []; Anna._photosOut(M); const sent = Anna.went.filter(x => x.a === 'photo'); assert.strictEqual(sent.length, 2); assert(!JSON.stringify(sent).includes('R0lGOD')); const mail = sent.find(x => JSON.stringify(c.unlock(Anna._lockKey(Anna.keysOf(M)[0], A1, 'photo'), x.box)).includes('image/gif'))
  Max._photo(mail, back); const got = Max.S.chats[A1].m.at(-1); assert.deepStrictEqual([got.g, got.c, got.s], [1, 'Ha!', 't']); assert.strictEqual(Max.photoData(got.p), good); Max._photo(mail, back); assert.strictEqual(Max.S.chats[A1].m.length, 1); Anna._photoGot(Max.went.find(x => x.a === 'pgot')); assert(!Anna.S.chats[M].m[0].w); ok('the other phone gets it once, locked on the way, and says that it arrived')
  await Max.say(A1, 'Lol', { s: 't', t: got.t, p: got.p }); assert.deepStrictEqual(Max.S.chats[A1].m.at(-1).q.g, 1)
  const n = Max.S.chats[A1].m.length; const push = (p, more) => Max._photo({ who: A1, box: c.lock(Max._lockKey(Anna.keysOf(M)[0], A1, 'photo'), { p, i: c.hex(c.random(12)), ...more }) }, back); push(G.url(HEAD())); push(good + '"'); push(good, { o: 1 }); push('data:image/svg+xml;base64,AAAA'); assert.strictEqual(Max.S.chats[A1].m.length, n); push(G.url(G.full)); assert.strictEqual(Max.photoData(Max.S.chats[A1].m.at(-1).p), good); ok('a changed app can not get anything else in, and what it did not take out is taken out here')
  const big = Buffer.alloc(Gif.FILE, 1).toString('base64'); const box = c.lock(Max._lockKey(Anna.keysOf(M)[0], A1, 'photo'), { p: 'data:image/gif;base64,' + big, i: 'aa'.repeat(12), c: 'é'.repeat(5000) }); assert(box.length < Gif.FILE * 1.8 && JSON.stringify({ a: 'photo', who: A1, box }).length < 4 * 1024 * 1024); ok('the largest one fits in one message')
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); console.log('gif: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
