// Someone who wants to wear out my phone: asks for the same again and again, or sends one tiny message after another.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert')
const createTestnet = require('hyperdht/testnet'); const Room = require('../core/room'); const c = require('../core/crypto'); const R = require('../core/records')
const ok = (m) => console.log('  ok ', m); const dirs = []; const now = Date.now(); const DAY = R.DAY; const rest = (ms) => new Promise(resolve => setTimeout(resolve, ms))
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'load-')); dirs.push(d); return d }
const make = (o = {}) => { const r = new Room({ dir: tmp(), now: () => now, swarm: { bootstrap: [] }, ...o }); r.rm = 'x1'; r.open = async () => {}; return r }
const until = async (what, f, ms = 40000) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw Error('timed out: ' + what); await rest(50) } }
const con = (o = {}) => ({ alive: true, hi: true, budget: 12000, chats: new Set(), pk: c.hex(c.random(32)), stream: { destroy () {} }, ...o })
const ms = (f) => { const t = process.hrtime.bigint(); f(); return Number(process.hrtime.bigint() - t) / 1e6 }
const prof = (n, sk = 'x') => ({ n, age: 30, g: 'w', sk, want: 0, tags: [], job: '', q: 'Tea?', bio: '', photos: [] })

async function main () {
  R.BITS.p = R.BITS.h = 0; const a = make(); const ids = []
  for (let i = 0; i < 300; i++) { const m = c.identity(c.random(), ''); ids.push(m.id); a.put(c.sign({ k: 'f', rm: '*', t: now, pk: m.id, keys: m.keys, by: '', n: 'P' + i, fr: [] }, m), null, true, R.TRUST) }
  let out = 0; a._send = (k, m) => { if (m.a === 'r') out += m.r.length }
  // A new phone gets all of it. Several behind one address too.
  for (let n = 0; n < 5; n++) { const k = con({ host: '10.0.0.1' }); out = 0; for (let i = 0; i < 300; i += 30) a._message(k, { a: 'ask', p: ids.slice(i, i + 30).map(x => x.slice(0, 12) + '1'), o: [] }); assert.strictEqual(out, 300); assert(k.budget > 11000) }
  ok('phones that need everything get everything')
  for (let n = 0; n < 15; n++) { const k = con({ host: '10.0.0.3' }); out = 0; for (let i = 0; i < 300; i += 30) a._message(k, { a: 'ask', p: ids.slice(i, i + 30).map(x => x.slice(0, 12) + '1'), o: [] }); assert.strictEqual(out, 300) }
  ok('also fifteen on one day, all customers of one mobile provider')
  const again = (k) => { let n = 0; while (k.budget > 0 && n++ < 5000) a._message(k, { a: 'ask', p: ids.slice(0, 30).map(x => x.slice(0, 12) + '1'), o: [] }) }
  out = 0; again(con({ host: '10.0.0.2' })); assert(out <= 5 * 300 + 2000, String(out)); for (let n = 0; n < 60; n++) again(con({ host: '10.0.0.2' })); const most = out; assert(most <= 20 * (5 * 300 + 2000) + 30, String(most))
  again(con({ host: '10.0.0.2' })); assert.strictEqual(out, most); ok('who asks for the same again and again gets nothing more, and new lines do not help for ever')
  out = 0; const friend = con({ host: '10.0.0.2', chats: new Set([ids[0]]) }); again(friend); assert(out > 5 * 300 + 2000); ok('a friend is never counted')
  a.me = { id: ids[5] }; a.S = { chain: [] }; const late = con({ host: '10.0.0.2' }); out = 0; a._message(late, { a: 'ask', p: ids.slice(0, 30).map(x => x.slice(0, 12) + '1'), o: [] }); assert.strictEqual(out, 1); a.me = a.S = null; ok('and whoever is on the way in always gets who let them in')

  const line = () => c.hex(c.random(6)) + '1111222233334444'; k = con(); a.conns.add(k); a._message(k, { a: 'sum', p: Array.from({ length: 50000 }, line).join(''), o: '' })
  const t = ms(() => { for (let i = 0; i < 1000; i++) a._message(k, { a: 'sum', p: line(), o: '' }) }); const e = ms(() => { for (let i = 0; i < 1000; i++) a._message(k, { a: 'r', r: [], e: 1 }) }); await rest(20)
  assert(t < 400, t + ' ms'); assert(e < 400, e + ' ms'); assert(k.budget < 12000 - 2000); a.conns.clear(); ok('a tiny message costs next to nothing (' + (t / 1000).toFixed(3) + ' ms each)')

  // Keys have one size. Anything else is refused before it is kept, and a phone that goes on with it loses the line.
  let cut = 0; k = con({ hi: false, stream: { destroy () { cut++ } } }); const good = c.identity(c.random(), '').keys
  const data = (m) => { const body = Buffer.from(JSON.stringify(m)); const head = Buffer.alloc(4); head.writeUInt32BE(body.length); a._data(k, Buffer.concat([head, body])) }
  k.buf = []; k.len = 0; k.bad = 0; data({ a: 'r', r: [{ k: 'f', rm: 'else', keys: good }] }); assert.strictEqual(k.keys.size, 1); assert.strictEqual(k.bad, 0)
  for (const keys of [good + 'A', good.slice(1), '']) data({ a: 'r', r: [{ k: 'f', rm: 'else', keys }] }); assert.strictEqual(k.keys.size, 1); assert.strictEqual(k.bad, 3); assert(!cut)
  for (let i = 0; i < 18; i++) data({ a: 'r', r: [{ k: 'f', rm: 'else', keys: good + 'A' }] }); assert.strictEqual(k.keys.size, 1); assert(cut); ok('keys of the wrong size are not kept')

  // An answer came in, so waiting for it is over.
  const waits = a.timers.size; for (let i = 0; i < 100; i++) { k = con(); k.busy = a.later(15000, () => {}); a.sync.got(k) } await rest(50); assert(a.timers.size <= waits + 5, String(a.timers.size - waits)); ok('a wait that is over leaves nothing behind')

  // A long chat: what is far behind is let go. What is not so far behind still gets a receipt when it comes again.
  const L = make(); await L.signup(prof('Lou'), 'x1', null); const who2 = c.hex(c.random(32)); const gots = []; L._send = (x, m) => { if (m.a === 'got') gots.push(m.pre) }
  const ch = L.S.chats[who2] = { fr: 1, ks: [c.hex(c.random(32))], m: [], out: 0, in: 0, un: 0, t: now, end: 0, box: {}, p: {} }; const key2 = L.keysOf(who2)[0]; L._expect(who2)
  const mail = (i) => { const pre = L._pre(key2, who2, i); L._mail({ k: 'm', tag: R.tagOf(c.hex(pre)), box: c.lock(L._lockKey(key2, who2, i), { b: { m: 'Hi ' + i }, t: now }) }, k); return gots.at(-1) === c.hex(pre) }
  const write = L._write; L._write = () => {}; for (let i = 0; i < 3000; i++) assert(mail(i)); L._write = write
  assert.strictEqual(ch.in, 3000); assert.strictEqual(ch.m.length, 3000); assert.strictEqual(L.tagWanted.size, 1064); assert.strictEqual(L.tagShort.size, 1064); ok('a long chat does not take more and more memory')
  assert(mail(2000)); assert(mail(2999)); assert(mail(3001)); assert.strictEqual(ch.m.length, 3000); assert(mail(3000)); assert.strictEqual(ch.m.length, 3002); ok('a message that comes again still gets a receipt, and one out of turn waits for the one before it')
  L._newCount(who2); assert.strictEqual(L.tagWanted.size + L.tagShort.size, 0); ok('and a chat that counts anew starts empty')
  const had = L.timers.size; for (let i = 0; i < 100; i++) { L.changed(true); L.changed(); L._soonHard = false; L.save(); L.save(true) } assert(L.timers.size <= had + 2, String(L.timers.size - had)); ok('nor do the screen and saving leave waits behind'); await L.close()

  // Many first messages from people whose card has not arrived yet.
  const b = make(); await b.signup(prof('Bo', 'm'), 'x1', null); b.rm = 'x1'; b.publishCard(); let opened = 0; const unseal = c.unseal; const who = Array.from({ length: 60 }, () => c.identity(c.random(), ''))
  for (const w of who) b.put({ k: 'h', rm: 'x1', t: now, w: 0, to: b.me.id, box: c.seal(c.sign({ k: 'hello', pk: w.id, to: b.me.id, m: 'Hi', ck: c.hex(c.random(32)), t: now }, w), b.me.keys) })
  c.unseal = (...x) => { opened++; return unseal(...x) }; for (let i = 0; i < 20; i++) b._readInbox(); c.unseal = unseal
  assert.strictEqual(b.waiting, 60); assert(opened <= 60, String(opened)); ok('a first message that has to wait is opened once')

  // A keeper passes a photo on, and has none on its disk: not from people it knows of, not from one it was asked for.
  const kp = make({ keeper: true }); const photo = 'data:image/jpeg;base64,' + Buffer.from('k'.repeat(900)).toString('base64'); const h = c.hex(c.hash('photo', photo)); let sent = 0
  kp.get = () => ({ ph: [h] }); kp.of = (x) => x === 'p' ? new Set(['p:1']) : new Set(); kp._send = (x, m) => { if (m.a === 'want') sent++ }; kp.conns.add({ hi: 1 })
  await kp._carryPhotos(); assert.strictEqual(sent, 0)
  const pass = kp.img(h); assert.strictEqual(sent, 1); assert(kp._keepPic(h, photo)); assert.strictEqual(await pass, photo); assert(!fs.existsSync(path.join(kp.dir, 'pics'))); assert.strictEqual(kp._pic(h), null); kp.conns.clear(); ok('a keeper passes photos on and stores none')

  // For real, over a line: the address is known, and an ordinary first day passes.
  const net = await createTestnet(6); const real = (n) => { const r = new Room({ dir: tmp(), fast: 6, swarm: { bootstrap: net.bootstrap } }); return r }
  const M = real(); await M.signup(prof('Max'), 'x1', null); for (const id of ids) M.put(a.get('f:' + id), null, true, R.TRUST); const N = real(); await N.signup(prof('Nel'), 'x1', null)
  await until('all', () => ids.every(i => N.store.has('f:' + i))); assert([...M.conns].every(x => typeof x.host === 'string' && x.host)); assert([...M.conns].every(x => x.budget > 6000)); ok('a new phone still gets everyone over a real line')

  // Two phones that refuse each other, so that there is no direct line, and a keeper that both reach.
  const wired = (o) => new Room({ dir: tmp(), fast: 6, ...o, swarm: { bootstrap: net.bootstrap, ...o.swarm } }); const key = (r) => c.hex(r.swarm.keyPair.publicKey); const no = new Set(); const firewall = (pk) => no.has(c.hex(pk))
  const [P, Q] = [wired({ swarm: { firewall } }), wired({ swarm: { firewall } })]; const Kp = wired({ keeper: true }); await Kp.open('x2')
  await P.signup({ ...prof('Pia'), photos: [photo] }, 'x2', null); no.add(key(P)); await Q.signup(prof('Quin'), 'x2', null); no.add(key(Q))
  await until('the keeper knows both', () => Kp.store.has('p:' + P.me.id) && Kp.store.has('p:' + Q.me.id)); await until('and tells', () => Q.store.has('p:' + P.me.id))
  assert(![...Q.conns].some(x => x.pk === key(P)) && ![...P.conns].some(x => x.pk === key(Q))); assert.strictEqual(await Q.img(h), photo); assert(!fs.existsSync(path.join(Kp.dir, 'pics'))); ok('a photo gets from one phone to another through a keeper, which keeps nothing')
  for (const r of [P, Q, Kp]) await r.close()
  await M.close(); await N.close(); await net.destroy(); for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); console.log('load: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
