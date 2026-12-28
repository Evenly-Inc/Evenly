// A chat that began after the backup was made. Whoever put the backup back does not know it, and the other one goes on in it.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert')
const Room = require('../core/room'); const B = require('../core/backup'); const R = require('../core/records')
const ok = (m) => console.log('  ok ', m); let now = Date.now(); const dirs = []; const PW = 'correct horse battery'
const rest = (ms) => new Promise(resolve => setTimeout(resolve, ms)); const from = { did: new Map(), want: new Map() } // as if another phone sent it
const make = (d = fs.mkdtempSync(path.join(os.tmpdir(), 'forgot-'))) => { dirs.push(d); const r = new Room({ dir: d, now: () => now, fast: 50, swarm: { bootstrap: [] } }); r.notes = []; r.emit = (e, x) => { if (e === 'note') r.notes.push(x.kind) }; r.open = async () => { r.rm = 'x1' }; r.shown = r.linked = r.sure = () => true; return r }
const prof = (n, q) => ({ n, age: 30, g: 'w', sk: 'a', want: 0, tags: [], job: '', q, bio: '', photos: [] })
const begin = async (r) => { r.rm = 'x1'; r.publishCard(); await r.publishProfile(); r.publishSheet() }
const texts = (r, who) => (r.S.chats[who]?.m || []).filter(x => x.s !== 'n').map(x => x.s + ':' + x.m)
// Everything each one stored goes to the other, until nothing changes any more.
async function meet (a, b) { for (let n = 0; n < 12; n++) { now += 1000; for (const [x, y] of [[a, b], [b, a]]) { for (const k of [...x.store.keys()]) { const r = x.get(k); if (r) y.put(r, from) } } for (const x of [a, b]) x._resend(); await rest(15) } }

// Anna makes a backup, gets a chat with Ben, loses her phone, and puts the backup back.
async function world (how) {
  const Anna = make(); const Ben = make(); await Anna.signup(prof('Anna', 'Sea or hills?'), 'x1', null); await Ben.signup(prof('Ben', 'Tea or coffee?'), 'x1', null); await begin(Anna); await begin(Ben); await meet(Anna, Ben)
  const A = Anna.me.id; const Bn = Ben.me.id; let file = B.make(Anna, PW); now += 60e3
  if (how === 'likes') { await Anna.glance(Bn); await Ben.glance(A); await meet(Anna, Ben) } else if (how === 'anna') { await Anna.hello(Bn, 'Tea'); await meet(Anna, Ben); Ben.answer(Object.keys(Ben.S.inbox)[0]); await meet(Anna, Ben) } else {
    await Ben.hello(A, 'Sea'); await meet(Anna, Ben); if (how === 'open') file = B.make(Anna, PW); else { Anna.answer(Object.keys(Anna.S.inbox)[0]); await meet(Anna, Ben) } }
  if (how !== 'open') { assert(Anna.S.chats[Bn] && Ben.S.chats[A], how); for (let i = 1; i < 4; i++) { Anna.say(Bn, 'old A' + i); Ben.say(A, 'old B' + i) } await meet(Anna, Ben); assert(texts(Ben, A).includes('t:old A3') && texts(Anna, Bn).includes('t:old B3')) }
  Anna.closed = true; now += 3600e3; const d = fs.mkdtempSync(path.join(os.tmpdir(), 'forgot-')); B.restore(d, file, PW, now); const New = make(d); await begin(New); now += 60e3; await meet(New, Ben)
  return { New, Ben, A, Bn }
}
const talk = async ({ New, Ben, A, Bn }) => {
  for (let i = 1; i < 6; i++) { New.say(Bn, 'new A' + i); Ben.say(A, 'new B' + i) } await meet(New, Ben)
  for (let i = 1; i < 6; i++) { assert.strictEqual(texts(Ben, A).filter(x => x === 't:new A' + i).length, 1, 'new A' + i + ' in ' + texts(Ben, A)); assert.strictEqual(texts(New, Bn).filter(x => x === 't:new B' + i).length, 1, 'new B' + i + ' in ' + texts(New, Bn)) }
  assert.deepStrictEqual([New.S.chats[Bn].box, Ben.S.chats[A].box], [{}, {}])
}

async function main () {
  for (const k in R.BITS) R.BITS[k] = 0
  for (const how of ['anna', 'likes', 'ben']) {
    const w = await world(how); const { New, Ben, A, Bn } = w; assert(!New.S.chats[Bn]); await New.hello(Bn, 'Hi again'); await meet(New, Ben); assert(texts(Ben, A).includes('t:Hi again')); assert(texts(Ben, A).includes('t:old A3')); await talk(w)
    ok('a first message to someone you had a chat with (' + how + ') opens it again, and every message after it arrives')
  }
  { const w = await world('anna'); const { New, Ben, A, Bn } = w; await New.glance(Bn); await meet(New, Ben); assert(New.S.chats[Bn], 'no chat after a like'); await talk(w); assert(texts(Ben, A).includes('t:old A3')); ok('a like to someone you had a chat with opens it again too') }
  { const w = await world('likes'); const { New, Ben, Bn } = w; await New.glance(Bn); await meet(New, Ben); assert(New.S.chats[Bn]); await talk(w); ok('also when it began with likes') }
  for (const text of [undefined, 'Yes, again']) {
    const w = await world('ben'); const { New, Ben, A, Bn } = w; const id = Object.keys(New.S.inbox)[0]; assert(id); assert.strictEqual(New.answer(id, text), 'wait'); await meet(New, Ben); assert(New.S.chats[Bn]); assert.deepStrictEqual(Object.keys(New.S.inbox), []); assert(!texts(Ben, A).includes('t:')); if (text) assert(texts(Ben, A).includes('t:' + text)); assert.deepStrictEqual(texts(New, Bn).filter(x => !/:old /.test(x)), ['t:Sea', ...(text ? ['m:' + text] : [])]); await talk(w)
  }
  ok('a letter that was answered on the lost phone can be answered again')
  for (const text of [undefined, 'Hills']) {
    const w = await world('open'); const { New, Ben, A, Bn } = w; const id = Object.keys(New.S.inbox)[0]; assert(id); New.answer(id, text); await meet(New, Ben); assert(New.S.chats[Bn] && Ben.S.chats[A]); assert(!Ben.S.chats[A].m.some(x => /backup/.test(x.m) || x.m === '')); assert.deepStrictEqual(texts(New, Bn), ['t:Sea', ...(text ? ['m:' + text] : [])]); await talk(w)
  }
  ok('and one that was not answered yet as well, without a word about a backup')
  { const Ann = make(); const Bo = make(); await Ann.signup(prof('Ann', 'Sea?'), 'x1', null); const d = fs.mkdtempSync(path.join(os.tmpdir(), 'forgot-')); const f = B.make(Ann, PW); Ann.closed = true; now += 1000; B.restore(d, f, PW, now); const New = make(d); await begin(New); for (const x of ['1', '2', '3']) New._answered(x); await Bo.signup(prof('Bo', 'Tea?'), 'x1', null); await begin(Bo); now += 60e3; await meet(New, Bo); const w = { New, Ben: Bo, A: New.me.id, Bn: Bo.me.id }
    await New.glance(w.Bn); await New.hello(w.Bn, 'Hello'); await Bo.glance(w.A); await meet(New, Bo); assert(New.S.chats[w.Bn] && Bo.S.chats[w.A]); await talk(w); assert(!Bo.S.chats[w.A].m.some(x => /backup/.test(x.m))); ok('someone new hears nothing about a backup, also when a like and a first message cross') }
  for (const x of dirs) fs.rmSync(x, { recursive: true, force: true }); console.log('forgot: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
