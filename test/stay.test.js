// From date to friend, while the chat goes on or after it ended: only when both choose it.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert')
const Room = require('../core/room'); const c = require('../core/crypto'); const R = require('../core/records'); const Backup = require('../core/backup')
const ok = (m) => console.log('  ok ', m); let now = Date.now(); const dirs = []; const con = { chats: new Map(), budget: 1e9 }
const make = (dir) => { if (!dir) { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stay-')); dirs.push(dir) } const r = new Room({ dir, now: () => now, fast: 50, swarm: { bootstrap: [] } }); r.open = async () => {}; r.sent = []; r.notes = []; r._send = (_, m) => r.sent.push(m); r.direct = () => con; r.note = (kind) => r.notes.push(kind); return r }
const prof = (n) => ({ n, age: 30, g: 'w', sk: 'a', want: 0, tags: [], job: '', q: 'Tea?', bio: '', photos: [] })
const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms))

async function main () {
  R.BITS.m = 0; R.BITS.g = 0
  const pair = async () => {
    const x = make(); const y = make(); await x.signup(prof('Anna'), 'x1', null); await y.signup(prof('Ben'), 'x1', null); const ck = c.hex(c.random(32))
    for (const [r, o] of [[x, y], [y, x]]) { r.rm = 'x1'; r.put(o.get('f:' + o.me.id)); r.put(o.get('p:' + o.me.id)); r.S.chats[o.me.id] = { ks: [ck], m: [{ s: 'n', m: 'Tea?' }], out: 0, in: 0, un: 0, t: now, end: 0, box: {}, p: {} }; r._expect(o.me.id) }
    return [x, y]
  }
  const pass = async (from, to, what) => { from.sent = []; now += 1000; await what(); for (const x of from.sent.filter(x => x.a === 'mail')) { to.sent = []; to._mail(x.r, con); for (const g of to.sent.filter(x => x.a === 'got')) from._acked(g.pre) } }
  const letters = async (x, y) => { for (let i = 0; i < 40; i++) { await wait(25); for (const [a, b] of [[x, y], [y, x]]) { for (const k of [...a.of('g')]) b.put(a.get(k), con); if (a.get('f:' + a.me.id)) b.put(a.get('f:' + a.me.id), con) } } }
  const row = (r, o) => r.state().chats.find(x => x.id === o.me.id); const card = (r) => r.get('f:' + r.me.id).fr

  const [Anna, Ben] = await pair(); const A = Anna.me.id; const B = Ben.me.id
  await pass(Anna, Ben, () => Anna.wrap(B)); assert.strictEqual(row(Anna, Ben).stay, 1); assert.strictEqual(row(Ben, Anna).stay, 1); ok('after the end both can choose it, whoever ended it')

  const before = JSON.stringify(row(Ben, Anna)); const notes = Ben.notes.length; await pass(Anna, Ben, () => Anna.stay(B)); assert.strictEqual(row(Anna, Ben).stay, 2); assert.strictEqual(Ben.S.chats[A].stayed, 1)
  assert.strictEqual(JSON.stringify(row(Ben, Anna)), before); assert.strictEqual(Ben.notes.length, notes); assert(!JSON.stringify(Ben.state()).includes('stayed')); assert(!Anna.S.friends[B] && !Ben.S.friends[A]); ok('one choice alone shows nothing to the other, and makes no friends')
  Ben.save(true); assert.strictEqual(make(Ben.dir).S.chats[A].stayed, 1)
  await pass(Anna, Ben, () => Anna.stay(B, false)); assert(!Ben.S.chats[A].stayed); await pass(Ben, Anna, () => Ben.stay(A)); assert(!Ben.S.friends[A] && !Anna.S.friends[B]); ok('who takes it back is not in it any more')

  await pass(Anna, Ben, () => Anna.stay(B)); await letters(Anna, Ben)
  for (const [r, o] of [[Anna, Ben], [Ben, Anna]]) { assert(r.S.friends[o.me.id].ok); const w = row(r, o); assert(w.fr && !w.end && w.stay === 0); assert.strictEqual(w.m[0].m, 'Tea?'); assert(/Compare your numbers/.test(w.m.at(-1).m)); assert.strictEqual(r.notes.filter(k => k === 'friend').length, 1) }
  ok('both chose it: friends on both phones, and the old messages stay')
  await pass(Ben, Anna, () => Ben.say(A, 'Hello friend')); assert.strictEqual(Anna.S.chats[B].m.at(-1).m, 'Hello friend'); await pass(Anna, Ben, () => Anna.say(B, 'Hi!')); assert.strictEqual(Ben.S.chats[A].m.at(-1).m, 'Hi!'); ok('they can write again, both ways')

  assert(!card(Anna).includes(B) && !card(Ben).includes(A)); Anna.digits(B); Anna.checked(B, true); assert(card(Anna).includes(B)); assert(!Anna.linkedFriends(A, B))
  Ben.digits(A); Ben.checked(A, true); Anna.put(Ben.get('f:' + B), con); assert(Anna.linkedFriends(A, B)); ok('it counts for others only after both compared numbers')
  Anna.save(true); assert(!make(Anna.dir).S.friends[B].stay)
  await pass(Anna, Ben, () => Anna.wrap(B)); assert.strictEqual(row(Anna, Ben).stay, 0); assert.strictEqual(row(Ben, Anna).stay, 0); assert(!Ben.S.friends[A]); ok('a friendship that ends does not ask it again')

  const [Cas, Dee] = await pair(); const C = Cas.me.id; const D = Dee.me.id; Cas.digits(D); Cas.checked(D, true)
  await pass(Cas, Dee, async () => { const end = Cas.wrap(D); await Cas.stay(D); await end }); await pass(Dee, Cas, () => Dee.stay(C)); await letters(Cas, Dee); assert(Cas.S.friends[D].ok && Cas.S.friends[D].sure && !Cas.S.friends[D].stay && card(Cas).includes(D)); assert(Dee.S.friends[C].stay && !card(Dee).includes(C)); ok('whoever compared numbers as a date does not have to do it again')

  const [Eva, Fay] = await pair(); const E = Eva.me.id; const F = Fay.me.id
  await pass(Eva, Fay, () => Eva.wrap(F)); await pass(Eva, Fay, () => Eva.stay(F)); await pass(Eva, Fay, async () => { Eva.block(F); await wait(50) }); assert(!Fay.S.chats[E].stayed); await pass(Fay, Eva, () => Fay.stay(E)); await letters(Eva, Fay); assert(!Eva.S.friends[F] && !Fay.S.friends[E]); assert.strictEqual(row(Eva, Fay).stay, 0); ok('blocking takes it back, and nobody becomes a friend of someone they blocked')
  Fay.S.restored = now; assert.strictEqual(row(Fay, Eva).stay, 0); ok('not in a chat that ended before a backup was put back')

  // In a chat that goes on.
  const [Gus, Hal] = await pair(); const G = Gus.me.id; const H = Hal.me.id; const say = (r, who) => r.S.chats[who].m.at(-1).m
  await pass(Gus, Hal, () => Gus.stay(H)); assert.strictEqual(row(Gus, Hal).stay, 2); assert.strictEqual(row(Hal, Gus).stay, 1); assert(!Hal.notes.length)
  await pass(Hal, Gus, () => Hal.stay(G)); await letters(Gus, Hal)
  for (const [r, o] of [[Gus, Hal], [Hal, Gus]]) { const w = row(r, o); assert(r.S.friends[o.me.id].ok && w.fr && !w.end && !w.stay); assert.strictEqual(w.m.filter(x => /friends now/.test(x.m)).length, 1); assert.deepStrictEqual(r.notes, ['friend']) }
  await pass(Gus, Hal, () => Gus.say(H, 'Still here')); assert.strictEqual(say(Hal, G), 'Still here'); await pass(Hal, Gus, () => Hal.say(G, 'Me too')); assert.strictEqual(say(Gus, H), 'Me too'); ok('two who still chat become friends too, and go on in the same chat')
  for (const [r, id] of [[Gus, H], [Hal, G]]) { r.S.prefs.near = 1; r.S.friends[id].see = 1; assert(!r._friendCard(id)); delete r.S.chats[id].dt; assert(r._friendCard(id)) } ok('their card does not come by again, also not when both include friends')
  Gus.S.heard[H] = { t: now, it: [] }; assert(!Gus._heardNow()[H]); Gus.digits(H); Gus.checked(H, true); assert(Gus._heardNow()[H]); ok('their warnings count once the numbers were compared')

  // Both send at the same moment: nothing arrives before the other has chosen.
  const send = async (r, what) => { r.sent = []; now += 1000; await what(); return r.sent.filter(x => x.a === 'mail') }
  const get = (from, to, l) => { for (const x of l) { to.sent = []; to._mail(x.r, con); for (const g of to.sent.filter(x => x.a === 'got')) from._acked(g.pre) } }
  for (const ended of [1, 0]) {
    const [x, y] = await pair(); const X = x.me.id; const Y = y.me.id; if (ended) await pass(x, y, () => x.wrap(Y))
    await pass(x, y, () => x.stay(Y)); const back = await send(x, () => x.stay(Y, false)); const yes = await send(y, () => y.stay(X)); assert(y.S.friends[X]); get(x, y, back); get(y, x, yes); await letters(x, y)
    assert(!x.S.friends[Y] && !y.S.friends[X]); assert.strictEqual(row(y, x).stay, 2); assert.strictEqual(row(x, y).stay, 1)
    await pass(y, x, () => y.stay(X, false)); assert(!x.S.chats[Y].stayed); await pass(y, x, () => y.stay(X)); await pass(x, y, () => x.stay(Y)); await letters(x, y); assert(x.S.friends[Y].ok && y.S.friends[X].ok)
    await pass(x, y, () => x.say(Y, 'One')); assert.strictEqual(say(y, X), 'One'); await pass(y, x, () => y.say(X, 'Two')); assert.strictEqual(say(x, Y), 'Two')
  }
  ok('taking it back while the other says yes leaves no half friendship, and both can still choose')
  {
    const [x, y] = await pair(); const X = x.me.id; const Y = y.me.id; const a = await send(x, () => x.stay(Y)); const b = await send(y, () => y.stay(X)); get(x, y, a); get(y, x, b); await letters(x, y); assert(x.S.friends[Y].ok && y.S.friends[X].ok); ok('both choosing it at the same moment works')
  }
  {
    const [x, y] = await pair(); const X = x.me.id; const Y = y.me.id; await pass(x, y, () => x.stay(Y)); await pass(x, y, () => x.wrap(Y)); assert(!y.S.chats[X].stayed && y.S.chats[X].end); assert.strictEqual(row(x, y).stay, 1); ok('just ending the chat takes an earlier choice back')
  }
  {
    const [x, y] = await pair(); const X = x.me.id; const Y = y.me.id; await pass(x, y, () => x.stay(Y)); await pass(y, x, async () => {}); await send(y, () => y.stay(X)); assert(y.S.friends[X])
    y._restarted({ pk: X, ck: c.hex(c.random(32)), t: now + 1 }); assert(!y.S.friends[X] && !y.S.chats[X].stay && !y.S.chats[X].stayed); assert(!Object.values(y.S.chats[X].box).some(o => o.body.k === 'stay')); assert.strictEqual(row(y, x).stay, 1)
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'stay-')); dirs.push(d); await send(x, () => x.stay(Y, false)); await send(x, () => x.stay(Y)); x.save(true); Backup.restore(d, Backup.make(x, 'a long password'), 'a long password', now + 1000); const z = make(d).S.chats[Y]; assert(!z.stay && !Object.values(z.box).some(o => o.body.k === 'stay')); ok('after a backup was put back, both choose again')
  }

  // Ending a chat can be undone for a minute. The other phone hears of it after that.
  {
    const [x, y] = await pair(); const X = x.me.id; const Y = y.me.id; const quiet = (r) => assert.strictEqual(r.sent.filter(m => m.a === 'mail').length, 0); x.fast = 1; const same = JSON.stringify(row(y, x))
    x.sent = []; x.endSoon(Y); quiet(x); let w = row(x, y); assert(w.end && w.undo && w.m.at(-1).m === 'You ended this chat.'); assert.strictEqual(JSON.stringify(row(y, x)), same)
    delete x.note; x.emit = (e, d) => { if (e === 'note') x.notes.push(d.kind) }; const n = x.notes.length; await pass(y, x, () => y.say(X, 'One more thing')); assert.strictEqual(x.notes.length, n); assert.strictEqual(row(x, y).un, 1)
    now += 50e3; x._ends(); x.goOn(Y); w = row(x, y); assert(!w.end && !w.undo); assert.deepStrictEqual(w.m.map(m => m.m), ['Tea?', 'One more thing']); now += 60e3; x.sent = []; x._ends(); quiet(x); assert(!x.S.chats[Y].end); ok('ending a chat can be undone for a minute: they never knew, and what they wrote meanwhile is there')
    await pass(x, y, () => x.say(Y, 'Here I am')); assert.strictEqual(row(y, x).m.at(-1).m, 'Here I am')
    x.endSoon(Y); now += 50e3; x._ends(); assert(!x.S.chats[Y].end); await pass(x, y, async () => { now += 11e3; await Promise.all(x._ends()) }); assert(x.S.chats[Y].end && y.S.chats[X].end && !row(x, y).undo); assert.strictEqual(row(x, y).m.filter(m => m.m === 'You ended this chat.').length, 1); assert.match(row(y, x).m.at(-1).m, / ended this chat/); x.goOn(Y); assert(x.S.chats[Y].end); ok('after a minute it has ended for both')
  }
  {
    const [x, y] = await pair(); const X = x.me.id; const Y = y.me.id; x.endSoon(Y); x.save(true); const z = make(x.dir); assert(z.S.chats[Y].ends); await pass(x, y, () => x.suspend()); assert(x.S.chats[Y].end && y.S.chats[X].end); ok('it ends at once when the app goes to sleep, so nobody waits for that')
  }
  {
    const [x, y] = await pair(); const X = x.me.id; const Y = y.me.id; x.endSoon(Y); await pass(x, y, () => x.stay(Y)); assert(x.S.chats[Y].end && y.S.chats[X].end && y.S.chats[X].stayed); await pass(y, x, () => y.stay(X)); await letters(x, y); assert(row(x, y).fr && !row(x, y).end); ok('choosing to stay friends in that minute ends it first')
    const [u, v] = await pair(); const U = u.me.id; const V = v.me.id; u.endSoon(V); await pass(u, v, () => u.block(V)); assert(v.S.chats[U].end); u.endSoon(V); u.goOn(V); assert(u.S.chats[V].end); ok('and so does blocking')
    const [p, q] = await pair(); p.endSoon(q.me.id); p.S.chats[q.me.id].fr = 1; now += 61e3; p._ends(); assert(!p.S.chats[q.me.id].end && !row(p, q).end); ok('someone who became a friend in that minute stays one')
  }
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); console.log('stay: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
