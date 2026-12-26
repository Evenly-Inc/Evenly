// Using one invitation for two people is proof of cheating. The proof has to last, stay small, and not be pushed out by made-up ones.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert')
const Room = require('../core/room'); const c = require('../core/crypto'); const R = require('../core/records')
const ok = (m) => console.log('  ok ', m); const DAY = 864e5; let now = Date.now(); const dirs = []; const from = { did: new Map(), want: new Map() }
const make = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'proof-')); dirs.push(d); const r = new Room({ dir: d, now: () => now, fast: 50, swarm: { bootstrap: [] } }); r.open = async () => { r.rm = 'x1' }; return r }
const cert = (by, who, n, t) => c.sign({ k: 'v', rm: '*', t, pk: by.id, keys: by.keys, by: by.by, who: who.id, kh: who.kh, n }, by)
const card = (m, n, fr = []) => c.sign({ k: 'f', rm: '*', t: now, pk: m.id, keys: m.keys, by: m.by, n, fr }, m)
const proof = (by, t) => { const p = make1(by); const q = make1(by); const [a, b] = [cert(by, p, 0, t), cert(by, q, 0, t)].sort((x, y) => x.who < y.who ? -1 : 1); return { k: 'x', rm: '*', t, pk: by.id, keys: by.keys, by: by.by, a, b } }
const make1 = (by) => c.identity(c.random(32), by ? by.id : '')

async function main () {
  R.BITS.p = 0; const Anna = make(); await Anna.signup({ n: 'Anna', age: 30, g: 'w', sk: 'x', want: 0, tags: [], job: '', q: 'Tea?', bio: '', photos: [] }, 'x1', null); Anna.rm = 'x1'; Anna.publishCard()
  const A = Anna.me; const old = now - 200 * DAY; const Mal = make1(A); assert.strictEqual(Anna.put(cert(A, Mal, 0, old - 5 * DAY), from), 'new'); Anna.put(card(Mal, 'Mal'), from)

  // Both invitations are dated long ago.
  const one = cert(Mal, make1(Mal), 3, old); const two = cert(Mal, make1(Mal), 3, old + 1000); assert.strictEqual(Anna.put(one, from), 'new'); Anna.put(two, from); const x = Anna.get('x:' + Mal.id); assert(x); ok('also when both invitations are more than 60 days old')
  now += 90 * DAY; Anna.sync.scope = () => {}; Anna._tick(); assert(Anna.store.has('x:' + Mal.id)); ok('and the proof does not end after 60 days')

  const Ben = make(); await Ben.signup({ n: 'Ben', age: 30, g: 'w', sk: 'x', want: 0, tags: [], job: '', q: 'Tea?', bio: '', photos: [] }, 'x1', null); Ben.rm = 'x1'; assert.strictEqual(Ben.put(two, from), 'new'); Ben.put(one, from)
  assert.strictEqual(c.idOf(Ben.get('x:' + Mal.id)), c.idOf(x)); ok('everyone who finds it makes the same proof, in whatever order the two came')

  assert.strictEqual(R.valid(x, 'x1', now), true); assert.strictEqual(R.valid({ ...x, a: { ...x.a, extra: 'x'.repeat(1e6) } }, 'x1', now), false); assert.strictEqual(R.valid({ ...x, a: { ...x.a, t: 'x'.repeat(1e6) } }, 'x1', now), false); ok('nothing else fits in it')
  assert.strictEqual(R.valid({ ...x, a: x.b, b: x.a, t: now }, 'x1', now), true); ok('a proof made by an older version still counts')

  assert.strictEqual(R.valid(c.sign({ k: 'v', rm: 'x1', t: old, pk: Mal.id, keys: Mal.keys, by: Mal.by, who: one.who, kh: one.kh, n: 4 }, Mal), 'x1', now), false); ok('an invitation counts everywhere or nowhere, so it always fits in a proof')

  // Hundreds of proofs about people who do not exist.
  for (let i = 0; i < 520; i++) { const m = make1(); Anna.put(card(m, 'N'), from, true, R.TRUST); const p = proof(m, now - 1000); const said = Anna.put(p, from); assert.strictEqual(said, i < 499 ? 'new' : 'old') }
  Anna.sync.tidy(); assert(Anna.store.has('x:' + Mal.id)); assert(Anna.of('x').size <= 500); const line = (p) => 'x' + c.idOf(p).slice(0, 12) + p.pk.slice(0, 12); const m = make1(); Anna.put(card(m, 'N'), from, true, R.TRUST); assert(!Anna.sync.missO(line(proof(m, now)))); assert(!Anna.sync.missO(line({ ...x, t: x.t + 1 })))
  const Eve = make1(A); Anna.put(cert(A, Eve, 1, now - 3 * DAY), from); Anna.put(card(Eve, 'Eve'), from); const e = proof(Eve, now - 1000); assert(Anna.sync.missO(line(e))); assert.strictEqual(Anna.put(e, from), 'new'); Anna.sync.tidy(); assert(Anna.store.has('x:' + Eve.id) && Anna.store.has('x:' + Mal.id)); ok('made-up proofs do not push out a real one, and a new real one still fits')

  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); console.log('proof: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
