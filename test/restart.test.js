// What was confirmed is never lost when a chat starts counting anew, and every backup that is put back asks around again.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert')
const Room = require('../core/room'); const B = require('../core/backup'); const c = require('../core/crypto'); const R = require('../core/records')
const ok = (m) => console.log('  ok ', m); const DAY = 864e5; let now = Date.now(); const dirs = []; const rooms = []; const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'restart-')); dirs.push(d); return d }
const make = (dir = tmp()) => { const r = new Room({ dir, now: () => now, fast: 50, swarm: { bootstrap: [] } }); rooms.push(r); r.open = async () => {}; r.sent = []; r._send = (con, m) => r.sent.push(m); r.direct = () => con; return r }
const con = { chats: new Map(), budget: 1e9 }; const prof = (n) => ({ n, age: 30, g: 'w', sk: 'x', want: 0, tags: [], job: '', q: 'Tea?', bio: '', photos: [] })
const texts = (r, who) => r.S.chats[who].m.filter(x => x.s === 't' && x.m).map(x => x.m); const PW = 'correct horse battery'; const JPG = 'data:image/jpeg;base64,' + Buffer.from('a photo').toString('base64')

async function pair () {
  const Anna = make(); const Max = make(); await Anna.signup(prof('Anna'), 'x1', null); await Max.signup(prof('Max'), 'x1', null); const A = Anna.me.id; const M = Max.me.id; const ck = c.hex(c.random(32))
  const chat = () => ({ fr: 1, ks: [ck], m: [], out: 0, in: 0, un: 0, t: now, end: 0, box: {}, p: {} }); Anna.S.chats[M] = chat(); Max.S.chats[A] = chat(); for (const r of [Anna, Max]) r.rm = 'x1'; Anna._expect(M); Max._expect(A)
  const say = async (m) => { Max.sent = []; await Max.say(A, m); return Max.sent.find(x => x.a === 'mail').r }
  const give = (to, r) => { to.sent = []; to._mail(r, con); const g = to.sent.find(x => x.a === 'got'); if (g) Max._acked(g.pre); return !!g }
  // Two messages, and only the second one arrives. It is confirmed, so Max does not send it again.
  const first = await say('The first'); assert(give(Anna, await say('The second'))); assert.deepStrictEqual(texts(Anna, M), []); assert.deepStrictEqual(Object.keys(Max.S.chats[A].box), ['0'])
  return { Anna, Max, A, M, first, give }
}

async function main () {
  R.BITS.m = 0
  { const { Anna, Max, A, M, give } = await pair(); const file = B.make(Anna, PW); Anna.closed = true
    now += 5000; const d = tmp(); B.restore(d, file, PW, now); const New = make(d); New.rm = 'x1'; New._fromBackup(); New._expect(M); assert.deepStrictEqual(texts(New, M), ['The second'])
    Max.sent = []; Max._restarted({ pk: A, ck: New.S.chats[M].ks[0], t: New.S.chats[M].re }); await new Promise(resolve => setTimeout(resolve, 50)); assert(give(New, Max.sent.filter(x => x.a === 'mail').at(-1).r))
    assert.deepStrictEqual(texts(New, M).sort(), ['The first', 'The second']); New.save(true); New.closed = true; const Last = make(d); Last._fromBackup(); assert.deepStrictEqual(texts(Last, M).sort(), ['The first', 'The second']); assert(!('held' in Last.S.chats[M]))
    ok('a message that came before its turn is still there after a backup, once') }

  { const { Anna, M } = await pair(); now += 5000; Anna._restarted({ pk: M, ck: c.hex(c.random(32)), t: now }); const l = Anna.S.chats[M].m; assert.deepStrictEqual(texts(Anna, M), ['The second']); assert(/put back a backup/.test(l.at(-1).m)); assert(!Anna.S.chats[M].got)
    ok('and also when the other one put back a backup') }

  { const { Anna, M } = await pair(); Anna.S.chats[M].got[2] = { t: now, b: { m: 7, k: {} } }; Anna.S.chats[M].got[3] = { t: now, b: { k: 'warn', it: 5 } }; now += 5000; Anna._restarted({ pk: M, ck: 'ab'.repeat(32), t: now }); assert.deepStrictEqual(texts(Anna, M), ['The second']); assert.deepStrictEqual(Anna.S.chats[M].ks, ['ab'.repeat(32)])
    ok('odd contents do not stop that') }

  { const a = make(); await a.signup(prof('Nora'), 'x1', null); const friend = 'ab'.repeat(32); a.S.friends[friend] = { t: now, ck: '11'.repeat(32), ok: 1 }; let file = B.make(a, PW)
    for (const how of ['nobody answered for three days', 'three phones answered', 'one phone answered, and the hour is not over']) {
      now += 1000; const d = tmp(); B.restore(d, file, PW, now); const r = make(d); assert(r._holding() && r.unsure(), how)
      if (how[0] === 'n') { now += 3 * DAY; r._settle(); assert(!r._holding()) } else if (how[0] === 't') { for (const x of ['1', '2', '3']) r._answered(x); assert(!r._holding()) } else r._answered('1')
      file = B.make(r, PW); r.closed = true; now += 1000; const d2 = tmp(); B.restore(d2, file, PW, now); const r2 = make(d2); assert(r2._holding(), how); assert(r2.unsure(), how); r2._answered('1'); r2._answered('2'); assert(r2._holding(), how); r2.closed = true
    }
    ok('putting back a backup of a phone that came from a backup asks around from the beginning') }

  { const { Max, A } = await pair(); Max.direct = () => null; Max.photo(A, JPG); Max.save(true); const id = Max.S.chats[A].m.at(-1).p; assert(Max.unphoto(A, id)); await Max.say(A, 'No photo after all'); Max.save(true); Max.closed = true
    const l = make(Max.dir).S.chats[A].m; assert.strictEqual(l.at(-1).m, 'No photo after all'); assert(!l.some(x => x.p === id)); ok('a message right after a photo that was taken back is still there after a restart') }

  for (const r of rooms) { r.closed = true; for (const t of r.timers || []) clearTimeout(t) }
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true })
  console.log('restart: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
