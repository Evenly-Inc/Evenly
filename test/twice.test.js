// One invitation counts for one person: the earliest, on every phone. The other one hears it, and nobody is expelled.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert')
const Room = require('../core/room'); const c = require('../core/crypto'); const R = require('../core/records'); const B = require('../core/backup'); const T = require('../core/trust')
const ok = (m) => console.log('  ok ', m); const DAY = 864e5; let now = Date.now(); const dirs = []; const from = { did: new Map(), want: new Map() }; const rest = ms => new Promise(resolve => setTimeout(resolve, ms))
const dir = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'twice-')); dirs.push(d); return d }
const make = (d = dir()) => { const r = new Room({ dir: d, now: () => now, fast: 50, swarm: { bootstrap: [] } }); r.open = async () => { r.rm = 'x1' }; return r }
const prof = (n) => ({ n, age: 30, g: 'w', sk: 'x', want: 0, tags: [], job: '', q: 'Tea?', bio: '', photos: [] })
const cert = (by, who, n, t) => c.sign({ k: 'v', rm: '*', t, pk: by.id, keys: by.keys, by: by.by, who: who.id, kh: who.kh, n }, by)
const card = (m, n, fr = []) => c.sign({ k: 'f', rm: '*', t: now, pk: m.id, keys: m.keys, by: m.by, n, fr }, m)
const one = (by) => c.identity(c.random(32), by ? by.id : '')
const start = async (n, by) => { const r = make(); await r.signup(prof(n), 'x1', by ? by.invite() : null); r.rm = 'x1'; return r }

async function main () {
  R.BITS.p = 0; R.BITS.q = 0; const Anna = await start('Anna'); Anna.publishCard(); const A = Anna.me; const old = now - 100 * DAY
  const Mal = one(A); assert.strictEqual(Anna.put(cert(A, Mal, 0, old - 5 * DAY), from), 'new'); Anna.put(card(Mal, 'Mal'), from)
  const [p, q] = [one(Mal), one(Mal)]; const first = cert(Mal, p, 3, old); const second = cert(Mal, q, 3, old + 1000); const key = R.keyOf(first)

  assert.strictEqual(Anna.put({ ...first }, from), 'new'); assert.strictEqual(Anna.put({ ...second }, from), 'old'); assert.strictEqual(Anna.get(key).who, p.id); ok('the second person on one invitation does not get in')
  const Ben = await start('Ben'); assert.strictEqual(Ben.put({ ...second }, from), 'new'); assert.strictEqual(Ben.put({ ...first }, from), 'new'); assert.strictEqual(Ben.get(key).who, p.id); assert.strictEqual(Ben.put({ ...second }, from), 'old'); assert(!Ben.who.has(q.id)); ok('every phone ends up with the same one, in whatever order they came')
  const [u, v] = [cert(Mal, p, 4, old), cert(Mal, q, 4, old)]; for (const [r, l] of [[Anna, [u, v]], [Ben, [v, u]]]) for (const x of l) r.put({ ...x }, from); assert.strictEqual(Anna.get(R.keyOf(u)).who, Ben.get(R.keyOf(u)).who); ok('also when both have the same date')
  assert(Anna.shown(Mal.id) && Anna.store.has('f:' + Mal.id) && Anna.circle().g.cert(Mal.id)); ok('the one who invited them stays')

  // Somebody else can not push a person out with an earlier date.
  const forged = { ...cert(Mal, q, 3, old - 1000), sig: second.sig }; assert.strictEqual(Anna.put(forged, from), 'bad'); assert.strictEqual(Anna.get(key).who, p.id); ok('a forged earlier one changes nothing')
  assert.strictEqual(R.valid({ k: 'x', rm: '*', t: now }, 'x1', now), false); ok('a proof of cheating from an older version is not taken any more')

  // Cas was in, and then hears that Dee was earlier with the same number.
  const Cas = await start('Cas', Anna); const mine = cert(A, Cas.me, 7, now - 2 * DAY); Cas.put(card(A, 'Anna'), from); Cas.put({ ...mine }, from); assert(Cas.inside()); assert.strictEqual(Cas.state().circle.late, '')
  Cas.put(cert(A, one(A), 7, now - 3 * DAY), from); await rest(50); assert(!Cas.inside()); assert.strictEqual(Cas.state().circle.late, 'used'); assert.strictEqual(Cas.state().circle.by, 'Anna'); await assert.doesNotReject(Cas.rejoin(Anna.invite())); ok('whoever was later reads it, and can come in with a new code')
  const Eve = await start('Eve', Anna); Eve.put(card(A, 'Anna'), from); Eve.put(cert(A, one(A), 8, now - 3 * DAY), from); Eve.put(cert(A, Eve.me, 8, now - 2 * DAY), from); await rest(50); assert(!Eve.inside() && Eve.state().circle.late); ok('also when their own invitation comes in second')

  // A backup is put back on a new phone, and the old phone is still used. They can not hear each other.
  const text = B.make(Anna, 'correct horse battery'); const d2 = dir(); fs.rmSync(d2, { recursive: true }); B.restore(d2, text, 'correct horse battery', now); const New = make(d2); New.rm = 'x1'; New.unsure = () => false; New.put({ ...first }, null)
  const letIn = (r) => { const w = one(r.me); r.S.invites.push({ s: c.hex(c.random(16)), t: now, asks: [{ who: w.id, kh: w.kh, nw: 1 }] }); r.accept(w.id); return r.S.invites.at(-1).v?.n }
  Anna.allowance = New.allowance = () => ({ total: 10, from: 0 }); const a = []; const b = []; for (let i = 0; i < 4; i++) { a.push(letIn(Anna)); b.push(letIn(New)) }
  assert.deepStrictEqual([a, b], [[1, 2, 3, 4], [9, 8, 7, 6]]); ok('two phones with one account do not give out the same number')
  for (let i = 0; i < 5; i++) b.push(letIn(New)); assert.deepStrictEqual(b.slice(4), [5, 4, 3, 2, 1]); assert.strictEqual(letIn(New), undefined); ok('and nobody gets more than they may give out')
  // Anna started this circle, longer ago than a month. Whoever only knows her newest invitation still has to accept it.
  New.S.invites = New.S.invites.filter(i => !i.v); New.allowance = () => ({ total: 20, from: 0 }); const all = []; for (let i = 0; i < 20; i++) all.push(letIn(New)); assert.deepStrictEqual(all, [9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10])
  assert.strictEqual(new T.Circle([New.S.invites.find(i => i.v?.n === 9).v]).cert(New.S.invites.find(i => i.v?.n === 9).who)?.n, 9); ok('who started the circle first gives out the numbers that every phone accepts')

  for (const x of dirs) fs.rmSync(x, { recursive: true, force: true }); console.log('twice: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
