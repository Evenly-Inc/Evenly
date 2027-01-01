// The cards follow the routes from you. Someone lets in 1,500 fakes, whose own network looks just like that of real people.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert')
const Room = require('../core/room'); const c = require('../core/crypto'); const R = require('../core/records'); const T = require('../core/trust')
const ok = (s) => console.log('  ok  ' + s); const now = Date.now(); const t0 = now - 60 * R.DAY; const sig = 'A'.repeat(3312)
let a = 7; const rnd = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32 } // the same network every time
const I = (n) => Math.floor(rnd() * n); let made = 0

// Grown by invitation, with friendships mostly in groups of 150, as in sim/phone.js.
function grow (n, start) {
  const l = []; const kids = Array(n).fill(0)
  for (let i = 0; i < n; i++) {
    let by = -1; if (i) { const g = i - i % 150; do by = i > g ? g + I(i - g) : I(i); while (kids[by] >= 11); kids[by]++ }
    const up = i ? l[by] : start; const raw = Buffer.alloc(c.KEYLEN * 3 / 4); raw.writeUInt32LE(++made); const keys = raw.toString('base64'); const kh = c.keyHash(keys); const p = { keys, kh, up, by: up ? up.id : '', fr: new Set(), n: kids[by] || 0 }
    p.id = c.idFrom(kh, p.by); if (up) { p.fr.add(up); up.fr.add(p) } l.push(p)
  }
  for (let k = 0; k < n * 3; k++) { const i = I(n); const g = i - i % 150; const j = rnd() < 0.7 ? g + I(150) : I(n); if (j < n && j !== i && l[i].fr.size < 40 && l[j].fr.size < 40) { l[i].fr.add(l[j]); l[j].fr.add(l[i]) } }
  return l
}

async function phone (me, all) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cards-')); const r = new Room({ dir, fast: 50, swarm: { bootstrap: [] } }); r.open = async () => {}
  await r.signup({ n: 'Me', age: 30, g: 'm', sk: 'w', want: 0, tags: [1], job: '', q: 'Tea?', bio: '', photos: [] }, 'x1', null); clearInterval(r.beat); r.changed = r._friendLetters = () => {}
  r.me = { ...r.me, id: me.id, by: me.by }; r.S.by = me.by; for (const f of me.fr) r.S.friends[f.id] = { t: 1 }; r.S.prefs.steps = 7
  const put = (x) => r.put({ ...x, sig }, null, true, R.TRUST)
  all.forEach((p, i) => {
    if (p.up) put({ k: 'v', rm: '*', t: t0 + i, pk: p.up.id, keys: p.up.keys, by: p.up.by, who: p.id, kh: p.kh, n: p.n })
    put({ k: 'f', rm: '*', t: now - 1e6, pk: p.id, keys: p.keys, by: p.by, n: 'P', fr: [...p.fr].map(x => x.id).sort() })
    if (p !== me) put({ k: 'p', rm: r.rm, t: now - 1e6, pk: p.id, n: 'P', age: 30, g: 'w', sk: 'm', want: 0, tags: [1], job: '', q: 'Tea?', bio: '', ph: [], rd: 7 })
  })
  r._circle = r._shade = null; r.stop = () => fs.rmSync(dir, { recursive: true, force: true }); return r
}

async function main () {
  // By itself: who shares a part with a thousand others gets little, who is a bit below what is usual loses nothing.
  const f = T.chance([1, 1, 1, 1, 0.2, ...Array(1000).fill(0.001)]); assert.strictEqual(f(1), 1); assert.strictEqual(f(0.2), 1); assert(Math.abs(f(0.001) - 0.008) < 1e-9); assert(f(0) > 0); assert.strictEqual(T.chance([])(0), 1); assert.strictEqual(T.chance([0, 0])(0), 1); ok('a part that is far below what is usual gives less chance, and never none')

  const { verify } = c; const { allowed } = T.Circle.prototype; c.verify = () => true; T.Circle.prototype.allowed = () => true; const bits = { ...R.BITS }; for (const k in R.BITS) R.BITS[k] = 0
  const real = grow(600); const near = (p, n) => { const d = new Map([[p, 0]]); for (const x of d.keys()) for (const y of x.fr) if (!d.has(y)) d.set(y, d.get(x) + 1); return [...d].filter(x => x[1] === n).map(x => x[0]) }
  const me = real[300]; const cheat = near(me, 3)[0]; const fakes = grow(1500, cheat); const bad = new Set(fakes.map(p => p.id))
  const r = await phone(me, [...real, ...fakes]); const days = 6; let clock = now; r.now = () => clock; let seen = 0; let was = 0; let friendly = 0
  const old = T.chance; for (let i = 0; i < days; i++) {
    clock = now + i * R.DAY; const P = r.people(); assert.strictEqual(P.tonight.length, 30); assert.strictEqual(P.eligible, 2099 - me.fr.size); seen += P.tonight.filter(p => bad.has(p.id)).length; friendly += P.tonight.filter(p => p.steps === 2).length
    T.chance = () => () => 1; was += r.people().tonight.filter(p => bad.has(p.id)).length; T.chance = old
  }
  assert(was / days > 6, 'the network is too easy: ' + was / days); assert(seen / days < 2, 'fakes on 30 cards: ' + seen / days); ok(`1,500 fakes behind one person: ${(seen / days).toFixed(1)} on 30 cards, where it was ${(was / days).toFixed(1)}`)
  ok(`everyone can still come by, and ${(friendly / days).toFixed(1)} of 30 are friends of friends`)

  // Who swipes everyone else away gets to see all of them, also the ones behind a crowd.
  const left = new Set([...real, ...fakes].filter(p => p !== me && !me.fr.has(p)).map(p => p.id)); r.now = () => now; for (let n = 0; left.size && n < 200; n++) for (const p of r.people().tonight) { left.delete(p.id); r.S.skipped = r.S.skipped || {}; r.S.skipped[p.id] = now }
  assert.strictEqual(left.size, 0); ok('nobody is hidden: who keeps swiping sees them all')

  // Profiles nobody renews any more. They come last, and someone who answered my question never does.
  const few = grow(12); const q = await phone(few[0], few); q.now = () => now; const ids = q.people().tonight.map(p => p.id); assert(ids.length > 4, 'too few cards: ' + ids.length); const order = () => q.people().tonight.map(p => p.id)
  const age = (id, days) => { const key = 'p:' + id; const e = q.store.get(key); q.store.set(key, { ...e, r: { ...e.r, t: now - days * R.DAY } }) }
  age(ids[0], 8.1); age(ids[1], 13.9); age(ids[2], 7.9); const then = order(); assert.deepStrictEqual(then.slice(-2).sort(), [ids[0], ids[1]].sort()); assert.strictEqual(then[0], ids[2]); assert.strictEqual(then.length, ids.length); ok('a profile that was not renewed for over 8 days comes after all others, and is not hidden')
  q._waits = () => [{ a: ids[1], id: 'x', m: 'Tea', t: now }]; assert.strictEqual(order()[0], ids[1]); q._waits = () => []; ok('unless they answered your question: then they come first, as before')
  for (const id of ids) age(id, 9); assert.deepStrictEqual(order(), ids); ok('and when everyone is quiet, or my clock is ahead, the order is what it was'); q.stop()

  r.stop(); c.verify = verify; T.Circle.prototype.allowed = allowed; Object.assign(R.BITS, bits); console.log('cards: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
