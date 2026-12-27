// Whatever other phones send, also someone with a changed app: this phone keeps working, and starts again afterwards.
// One letter whose contents had another shape than expected once stopped the network for good: it was stored first and read
// after that, so every start stumbled over it again.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert'); const createTestnet = require('hyperdht/testnet')
const Room = require('../core/room'); const c = require('../core/crypto'); const R = require('../core/records')
const ok = (m) => console.log('  ok ', m); const from = () => ({ did: new Map(), want: new Map(), known: new Set() }); const rest = (ms) => new Promise(resolve => setTimeout(resolve, ms))
let seed = 7; const rnd = (n) => { seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((seed >>> 0) % n) }
const ODD = [null, 0, 5, -1, 1e300, '', 'x', 'ab'.repeat(32), true, [], [1], [[]], [null], [['x']], {}, { a: 1 }, { length: 3 }, 'Zoë', '__proto__', ['a', 'b', 0.5]]
const odd = () => ODD[rnd(ODD.length)]

async function main () {
  for (const k in R.BITS) R.BITS[k] = 0
  const net = await createTestnet(3); const root = fs.mkdtempSync(path.join(os.tmpdir(), 'odd-')); const make = (n) => new Room({ dir: path.join(root, n), fast: 20, swarm: { bootstrap: net.bootstrap } })
  const prof = (n) => ({ n, age: 30, g: 'w', sk: 'a', want: 0, tags: [1], job: '', q: 'Tea?', bio: '', photos: [] }); const join = async (n) => { const r = make(n); await r.signup(prof(n), 'x1', null); return r }
  let Anna = await join('Anna'); const Mal = await join('Mal'); const A = Anna.me.id; const M = Mal.me.id
  const know = () => { for (const [a, b] of [[Anna, Mal], [Mal, Anna]]) for (const k of ['f:', 'p:', 's:']) { const r = b.get(k + b.me.id); if (r) a.put(r, from()) } Anna.linked = Anna.shown = Anna.sure = Mal.linked = Mal.shown = Mal.sure = () => true }
  know(); const ck = 'cd'.repeat(32); Anna._startChat(M, [{ s: 'n', m: 'x' }], [ck], 1); Anna.S.friends[M] = { t: Date.now(), ck, ok: 1, n: 'Mal' }
  const now = () => Date.now(); const night = R.nightOf(now())
  const letter = (k, m) => { const box = c.seal(m, Anna.me.keys); return k === 'h' ? { k, rm: 'x1', t: now(), to: A, box, w: 0 } : { k, rm: k === 'g' ? '*' : 'x1', t: now(), tag: m && c.isHex(m.pre, 32) ? R.tagOf(m.pre) : c.hex(c.random(32)), hint: c.hint(A, night), box, w: 0 } }
  const thrown = new Map(); const said = {}; const give = (r) => { try { const x = Anna.put(r, from()); said[r.k + ' ' + x] = (said[r.k + ' ' + x] || 0) + 1; return x } catch (e) { const w = r.k + ': ' + e.stack.split('\n').slice(0, 2).join(' ').slice(0, 150); thrown.set(w, (thrown.get(w) || 0) + 1); return 'thrown' } }

  give(letter('l', { pre: 5 })); give(letter('l', { pre: { a: 1 } }))
  for (let i = 0; i < 1500; i++) { // letters by nobody, and signed ones by someone Anna knows
    const pre = rnd(3) ? c.hex(c.random(32)) : odd(); const base = { pk: M, to: A, ck: rnd(3) ? c.hex(c.random(32)) : odd(), pre, t: rnd(3) ? now() : odd() }
    const m = rnd(8) === 0 ? odd() : rnd(4) === 0 ? { pre } : { ...base, k: ['like', 'friend', 'again', 'hello', odd()][rnd(5)], nk: odd(), m: rnd(2) ? 'Hi' : odd() }
    let s = m; if (m && m.pk && rnd(4)) try { s = c.sign(m, Mal.me) } catch {}
    try { give(letter(['l', 'g', 'h'][rnd(3)], s)) } catch {} // what cannot be sealed cannot be sent either
  }
  assert(said['l new'] > 100 && said['g new'] > 100 && said['h new'] > 100, JSON.stringify(said)); ok('1,500 odd letters')

  const say = (body, t) => { const ch = Anna.S.chats[M]; if (!ch) return; const i = ch.in; const key = Anna.keysOf(M)[0]; const pre = c.hex(Anna._pre(key, M, i)); give({ k: 'm', rm: 'x1', t: now(), tag: R.tagOf(pre), box: c.lock(Anna._lockKey(key, M, i), { t, b: body }), w: 0 }) }
  for (let i = 0; i < 600; i++) { const k = ['warn', 'intro', 'end', undefined, odd()][rnd(5)]; if (k === 'end' && i < 590) continue; say(rnd(6) === 0 ? odd() : { k, it: rnd(2) ? [[M, 'ab'.repeat(8), 0.5], odd(), odd()] : odd(), id: rnd(2) ? c.hex(c.random(32)) : odd(), n: odd(), ok: odd(), m: odd() }, rnd(2) ? now() : odd()) }
  assert(said['m new'] > 100, JSON.stringify(said)); ok('600 odd messages in a chat')

  const con = { ...from(), stream: { write () {}, destroy () {} }, budget: 1e9, bad: 0, pics: 0, photos: new Set(), chats: new Set([M]), pk: 'aa'.repeat(32), hi: true, alive: true }; Anna.conns.add(con)
  for (let i = 0; i < 1500; i++) { const m = { a: ['hi', 'sum', 'ask', 'r', 'want', 'pic', 'here', 'mail', 'got', 'photo', 'pgot'][rnd(11)], r: rnd(2) ? [odd(), odd()] : odd(), p: odd(), o: odd(), h: rnd(2) ? 'ab'.repeat(32) : odd(), d: odd(), t: odd(), who: rnd(2) ? M : odd(), box: odd(), pre: odd(), rm: odd(), e: odd() }; try { Anna._message(con, rnd(20) ? m : odd()) } catch {} } // the line catches these, and gives up on a phone that does it often
  Anna.conns.delete(con); ok('1,500 odd requests over a line')

  await rest(200); const say1 = JSON.stringify(Anna.state()); assert(say1.length > 100); Anna._tick(); Anna._readInbox(); ok('the screen still gets its state')
  await Anna.close(); Anna = make('Anna'); await Anna.open(); assert(Anna.beat); know(); Anna._tick(); Anna._readInbox(); JSON.stringify(Anna.state()); ok('and after all of that the app starts again')
  assert.deepStrictEqual([...thrown], [], 'putting a record away never throws'); ok('nothing was thrown on the way')
  await Anna.close(); await Mal.close(); await net.destroy(); fs.rmSync(root, { recursive: true, force: true }); console.log('odd: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
