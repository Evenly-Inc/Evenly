// Small faults that a review found. Each of these went wrong before.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert')
const Room = require('../core/room'); const Code = require('../core/code'); const c = require('../core/crypto'); const R = require('../core/records'); const { nightOf } = R
const ok = (m) => console.log('  ok ', m); const DAY = 864e5; let now = Date.now(); const dirs = []
const rest = (ms) => new Promise(resolve => setTimeout(resolve, ms))
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'faults-')); dirs.push(d); return d }
const make = (dir, notes = []) => { const r = new Room({ dir, now: () => now, fast: 50, swarm: { bootstrap: [] }, onevent: (e, x) => notes.push([e, x]) }); r.open = async () => {}; return r }
const prof = (n) => ({ n, age: 30, g: 'w', sk: 'm', want: 0, tags: [], job: '', q: 'Tea?', bio: '', photos: [] })
const id = (x) => x.repeat(32); const chat = (over) => ({ fr: 1, ks: [id('aa')], m: [], out: 0, in: 0, un: 0, t: now, end: 0, box: {}, p: {}, ...over })

async function main () {
  const dir = tmp(); const a = make(dir); await a.signup(prof('Nora'), 'x1', null); const me = a.me.id; a.rm = 'x1'; a.publishCard(); await a.publishProfile(); a.publishSheet()

  await assert.rejects(a.rejoin(Code.write(me, '11'.repeat(16), 'Nora')), /your own code/); ok('your own code never starts the account again')

  // Someone is let in, and the app is closed at that very moment.
  const w = c.identity(c.random(32), me); a.S.invites.push({ s: '22'.repeat(16), t: now, asks: [{ who: w.id, kh: w.kh, nw: 1 }] }); a.allowance = () => ({ total: 10, from: 0 }); const put = a.put; let saved
  a.put = (r, ...x) => { if (r.k === 'v') saved = JSON.parse(fs.readFileSync(path.join(dir, 'me.json'), 'utf8')).invites.some(i => i.v?.n === r.n && i.who === w.id); return put.call(a, r, ...x) }
  a.accept(w.id); a.put = put; assert.strictEqual(saved, true); ok('an invitation is on disk before anyone else gets it')

  // The clock was an hour ahead, and is right again.
  a.S.profile.job = 'baker'; now += 36e5; await a.publishProfile(); assert.strictEqual(a.get('p:' + me).job, 'baker')
  now -= 36e5; a.S.profile.job = 'cook'; await a.publishProfile(); assert.strictEqual(a.get('p:' + me).job, 'cook'); ok('an edited profile goes out, also after the clock was set back')
  now += 36e5; a.S.profile.n = 'Nora B'; a.publishCard(); assert.strictEqual(a.get('f:' + me).n, 'Nora B'); now -= 36e5; a.S.profile.n = 'Nora C'; a.publishCard(); const f = a.get('f:' + me); assert.strictEqual(f.n, 'Nora C'); assert(f.t <= now + R.SKEW); ok('so does the card with my friends')
  now += 3e5; a.S.profile.job = 'smith'; await a.publishProfile(); now -= 3e5; a.S.profile.job = 'pilot'; const t = a.get('p:' + me).t; await a.publishProfile(); assert.strictEqual(a.get('p:' + me).job, 'pilot'); assert(a.get('p:' + me).t > t); ok('and a few minutes back is no problem, others may have the last one')

  a.S.looks = [[now - 30 * DAY, id('01')], [now - 8 * DAY, id('02')], [now - DAY, id('03')]]; assert.strictEqual(a.state().looks, 1); ok('looks from before this week do not count for this week')

  const night = nightOf(now); a.S.looked = { [night - 30 + id('12')]: 1, [night - 30 + ':' + id('12')]: 1, [night - 1 + ':' + id('34')]: 1 }
  const you = c.identity(c.random(32), ''); a.put(c.sign({ k: 'f', rm: '*', t: now, pk: you.id, keys: you.keys, by: '', n: 'You', fr: [] }, you), null, true)
  a.put(c.sign(await c.work(a.rec({ k: 'p', pk: you.id, n: 'You', age: 30, g: 'm', sk: 'w', want: 0, tags: [], job: '', q: 'Tea?', bio: '', ph: [], rd: 6 }), R.BITS.p), you)); assert(a.get('p:' + you.id))
  await a.look(you.id); assert.deepStrictEqual(Object.keys(a.S.looked).sort(), [night - 1 + ':' + id('34'), night + ':' + you.id].sort()); ok('whom you looked at is forgotten after three days')

  const half = (x) => x.repeat(16); a.S.closes = [[half('0a'), 'a', now], [half('0b'), 'n', now], ...Array.from({ length: 600 }, () => [c.hex(c.random(16)), 'v', now])]; a.publishSheet()
  const cl = new Map(a.get('s:' + me).cl); assert.strictEqual(cl.size, 500); assert.strictEqual(cl.get(half('0a')), 'a'); assert.strictEqual(cl.get(half('0b')), 'n'); ok('junk letters do not push out an answer someone waits for')

  // Ann warned me, and is not my friend any more. Bo is.
  const ann = id('a1'); const bo = id('b0'); const bad = id('ba'); a.inside = () => true
  a.S.friends = { [ann]: { t: now, ok: 1 }, [bo]: { t: now, ok: 1 } }; a.S.chats = { [bo]: chat() }; a.S.heard = { [ann]: { t: now, it: [[bad, '01'.repeat(8), 1]] } }
  const sent = []; a._mailOut = (to, b) => sent.push([to, b.it.some(x => x[0] === bad)]); a.publishWarnings(); assert.deepStrictEqual(sent, [[bo, true]])
  a.S.blocked = [ann]; a.publishWarnings(); assert.deepStrictEqual(sent, [[bo, true], [bo, false]]); ok('a warning is taken back when the one who gave it is blocked')

  // A message arrived, its receipt got lost, and the app was opened again. The message comes once more.
  const dir2 = tmp(); const b = make(dir2); await b.signup(prof('Bo'), 'x1', null); const who = id('c1'); b.S.chats[who] = chat(); b._expect(who); R.BITS.m = 0
  const key = b.keysOf(who)[0]; const mail = (i, m) => ({ k: 'm', rm: 'x1', t: now, w: 0, tag: R.tagOf(c.hex(b._pre(key, who, i))), box: c.lock(b._lockKey(key, who, i), { t: now, b: { m } }) })
  const got = (r) => { const l = []; r._send = (con, m) => l.push(m.a); return l }; const con = {}
  let l = got(b); const first = mail(0, 'Hello'); b._mail(first, con); assert.deepStrictEqual(l, ['got']); for (let i = 1; i < 70; i++) b._mail(mail(i, 'Nr ' + i), con); b.save(true)
  const b2 = make(dir2); l = got(b2); for (const w in b2.S.chats) b2._expect(w); assert.strictEqual(b2.S.chats[who].in, 70)
  b2._mail(mail(40, 'Nr 40'), con); assert.deepStrictEqual(l, ['got']); assert.strictEqual(b2.S.chats[who].m.length, 70); ok('a message that comes again after a restart gets its receipt, and is not shown twice')

  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); await rest(50); console.log('faults: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
