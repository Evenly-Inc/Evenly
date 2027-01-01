// Someone I passed does not get my card any more: their phone hears it in a sealed letter, some days later.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert')
const Room = require('../core/room'); const c = require('../core/crypto'); const R = require('../core/records')
const ok = (m) => console.log('  ok ', m); let now = Date.now(); const dirs = []; const DAY = 864e5
const rest = (ms) => new Promise(resolve => setTimeout(resolve, ms)); const from = { did: new Map(), want: new Map() } // as if another phone sent it
const make = (d) => { if (!d) { d = fs.mkdtempSync(path.join(os.tmpdir(), 'pass-')); dirs.push(d) } const r = new Room({ dir: d, now: () => now, fast: 50, swarm: { bootstrap: [] } }); r.linked = r.sure = () => true; r.steps = () => 2; r.sync.scope = () => {}; r.notes = []; r.note = (k) => r.notes.push(k); return r }
const prof = (n) => ({ n, age: 30, g: 'w', sk: 'a', want: 0, tags: [], job: '', q: 'Tea?', bio: '', photos: [] })
const join = async (n) => { const r = make(); const open = r.open; r.open = async () => { r.rm = 'x1' }; await r.signup(prof(n), 'x1', null); r.open = open; r.rm = 'x1'; r.publishCard(); await r.publishProfile(); r.publishSheet(); return r }
const know = (a, b) => { for (const k of ['f:', 'p:', 's:']) { const r = b.get(k + b.me.id); if (r) a.put(r, from) } }
const letters = (r) => [...r.of('g')].map(k => r.get(k))
const post = (a, b) => { const l = letters(a); for (const r of l) b.put(r, from); return l } // everything a holds for others reaches b
const back = async (a, b) => { await rest(30); for (const k of b.of('d')) a.put(b.get(k), from) } // and the receipts come back
const sees = (a, b) => a.people().tonight.some(p => p.id === b.me.id)

async function main () {
  for (const k in R.BITS) R.BITS[k] = 0
  const pair = async () => { const x = await join('Anna'); const y = await join('Ben'); know(x, y); know(y, x); assert(sees(x, y) && sees(y, x)); return [x, y] }
  const tell = async (x) => { x._tellOff(); await rest(30) }
  const renew = (x) => { for (const k of ['publishCard', 'publishSheet']) x[k](); return x.publishProfile() }

  {
    const [x, y] = await pair(); const X = x.me.id; const Y = y.me.id; const t0 = now
    x.skip(Y); await tell(x); assert(!sees(x, y)); assert.strictEqual(letters(x).length, 0); now += 23 * 36e5; await tell(x); assert.strictEqual(letters(x).length, 0); assert(x.S.off[Y].at >= t0 + DAY && x.S.off[Y].at <= t0 + 4 * DAY); ok('a pass is not told for at least a day')
    now = t0 + 4 * DAY + 1; await tell(x); assert.strictEqual(letters(x).length, 1); const [l] = letters(x); assert(!JSON.stringify(l).includes(X) && !JSON.stringify(l).includes(Y)); const in_ = c.unseal(l.box, y.me); assert(in_.t === now && !('at' in in_)); ok('then it goes in a sealed letter, that does not say when I passed')
    await y.glance(X); const size = (k) => letters(k)[0].box.length; assert(Math.abs(size(x) - size(y)) < 8); ok('from the outside it looks like a like'); delete y.S.glances[X]
    const n = y.notes.length; post(x, y); assert(!sees(y, x)); assert.strictEqual(y.notes.length, n); assert(!JSON.stringify(y.state()).includes('"gone"') && !y.state().passed.length); ok('their phone stops showing my card, and says nothing')
    await back(x, y); assert(x.S.off[Y].done); await tell(x); assert.strictEqual(letters(x).length, 0); now += 30 * DAY; await renew(x); await renew(y); know(x, y); know(y, x); await tell(x); assert.strictEqual(letters(x).length, 0); assert(!sees(y, x)); ok('it is told once, and stays')
    y.save(true); const z = make(y.dir); z.S.gone = JSON.parse(fs.readFileSync(path.join(y.dir, 'me.json'))).gone; assert(z.S.gone[X].off); ok('also after a restart')
    x.unskip(Y); await rest(30); const [b] = letters(x); assert(b); post(x, y); assert(sees(y, x) && sees(x, y)); y.put(l, from); y._letter(l, 'old'); assert(sees(y, x)); await back(x, y); assert(x.S.off[Y].done); ok('“Show again” brings my card back, and an old letter that comes by again changes nothing')
    x.skip(Y); now += 5 * DAY; await tell(x); post(x, y); assert(!sees(y, x)); ok('and I can pass again')
  }
  {
    const [x, y] = await pair(); const Y = y.me.id; x.skip(Y); x.unskip(Y); assert(!x.S.off[Y]); now += 5 * DAY; await tell(x); assert.strictEqual(letters(x).length, 0); x.hide(Y); now += 5 * DAY; await tell(x); assert.strictEqual(letters(x).length, 0); ok('an undone pass and “Not today” are never told')
    x.skip(Y); now += 5 * DAY; await tell(x); const first = x.S.off[Y].id; const key = [...x.of('g')][0]; x._drop(key); await tell(x); assert(x.S.off[Y].id && x.ids.has(x.S.off[Y].id)); assert(first); ok('a letter that got lost goes again')
    x.unskip(Y); await rest(30); const all = letters(x).sort((a, b) => b.t - a.t); for (const l of all) y.put(l, from); assert(sees(y, x)); ok('taking it back counts, also when it comes before the pass')
  }
  {
    const [x] = await pair(); x.get = ((get) => (k) => get.call(x, k) || (k.startsWith('p:aa') ? { pk: k.slice(2) } : undefined))(x.get); const keys = x.keysFor(x.me.id); x.keysFor = () => keys
    const many = Array.from({ length: 50 }, (_, i) => 'aa' + String(i).padStart(62, '0')); for (const w of many) x.skip(w); now += 5 * DAY; for (let i = 0; i < 8; i++) await tell(x); assert.strictEqual(letters(x).length, 30)
    for (const w of many.slice(0, 50)) if (x.S.off[w].id) { x._acked(x.S.off[w].pre) } for (let i = 0; i < 5; i++) await tell(x); assert(many.every(w => x.S.off[w].id)); ok('many passes go a few at a time, so there stays room for likes')
  }
  {
    // They answered my question, and I passed. They already hear a no to that; after it my card stays away as well.
    const [x, y] = await pair(); const X = x.me.id; await y.hello(X, 'Green tea'); for (const k of y.of('h')) x.put(y.get(k), from); x._readInbox(); x.skip(y.me.id); now += 5 * DAY; x._passOn(); await rest(30); x.publishSheet(); y.put(x.get('s:' + X), from); assert(!y.S.sent[X]); await tell(x); post(x, y); now += 15 * DAY; await renew(x); know(y, x); assert(!sees(y, x)); ok('after a no to an answer the card does not return after two weeks')
    // I change my mind and answer after all: my letter brings my card back, whatever arrives first.
    x.unskip(y.me.id); await rest(30); await x.hello(y.me.id, 'Hi'); for (const k of x.of('h')) y.put(x.get(k), from); y._readInbox(); assert(sees(y, x)); ok('if I write to them later, they see my card with it')
  }
  {
    // My clock was four days ahead when I took a pass back. Nobody takes that letter. When the clock is right, a new one goes.
    const [x, y] = await pair(); const X = x.me.id; const Y = y.me.id; x.skip(Y); now += 5 * DAY; await tell(x); post(x, y); await back(x, y); assert(!sees(y, x)); const right = x.now
    x.now = () => now + 4 * DAY; x.unskip(Y); await rest(30); assert(x.S.off[Y].t > now + 3 * DAY); y._heardOff(c.unseal(letters(x).sort((a, b) => b.t - a.t)[0].box, y.me)); assert(!sees(y, x))
    x.now = right; x.offTime = () => 0; now += 1000; x._redo(); await tell(x); assert(x.S.off[Y].t <= now); post(x, y); assert(sees(y, x)); ok('a clock that was ahead keeps no card away')
  }
  {
    const [x, y] = await pair(); const X = x.me.id; const Y = y.me.id; x.skip(Y); now += 5 * DAY; await tell(x); const [l] = letters(x); now += 1000
    for (const [a, b] of [[x, Y], [y, X]]) a._startChat(b, [], ['11'.repeat(32)], 1); y.put(l, from); assert(!y.S.gone?.[X]?.off); assert(x.S.off[Y].back); ok('a pass from before we became friends says nothing any more')
    const [u, v] = await pair(); u.skip(v.me.id); now += 5 * DAY; await tell(u); const r = letters(u)[0]; const m = c.unseal(r.box, v.me); const lie = c.sign({ ...m, sig: undefined, t: now + DAY }, u.me); v._heardOff(lie); assert(sees(v, u)); ok('a letter with a date that still has to come does not count')
    const w = await join('Mal'); know(v, w); const fake = c.sign({ k: 'pass', pk: u.me.id, to: v.me.id, ck: m.ck, pre: m.pre, t: now }, w.me); v.put(await c.work(w.rec({ k: 'g', tag: R.tagOf(m.pre), hint: c.hint(v.me.id, R.nightOf(now)), box: c.seal(fake, v.keysFor(v.me.id)) }), 0), from); assert(sees(v, u)); ok('nobody can pass in the name of someone else')
  }
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); console.log('pass: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
