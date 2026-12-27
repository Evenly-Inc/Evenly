// Comparing numbers with a date. Mal sits in between: a false Ben for Anna, and a false Anna for Ben.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert')
const Room = require('../core/room'); const c = require('../core/crypto'); const ok = (s) => console.log('  ok  ' + s); const dirs = []
const make = async (n) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'numbers-')); dirs.push(d); const r = new Room({ dir: d, fast: 50, swarm: { bootstrap: [] } }); r.open = async () => {}; await r.signup({ n, age: 30, g: 'w', sk: 'a', want: 0, tags: [], job: '', q: 'Tea?', bio: '', photos: [] }, 'x1', null); return r }
const date = (a, b) => { const ck = c.hex(c.random(32)); for (const [x, y] of [[a, b], [b, a]]) { x.S.chats[y.me.id] = { ks: [ck], m: [], out: 0, in: 0, un: 0, t: Date.now(), box: {}, p: {} }; x._expect(y.me.id) } }
const row = (r, who) => r.state().chats.find(x => x.id === who.me.id)

async function main () {
  const Anna = await make('Anna'); const Ben = await make('Ben'); const A = Anna.me.id; const B = Ben.me.id
  assert.throws(() => Anna.digits(B), /someone you chat with/); assert.throws(() => Anna.checked(B, true), /once more/); assert(!Anna.S.chats[B]); ok('there are no numbers for someone you do not chat with')
  date(Anna, Ben); assert(!Anna.S.friends[B]); assert(/^\d{24}$/.test(Anna.digits(B))); assert.strictEqual(Anna.digits(B), Ben.digits(A)); ok('two people who date see the same numbers')
  assert.strictEqual(row(Anna, Ben).sure, 0); Anna.checked(B, true); assert.strictEqual(row(Anna, Ben).sure, 1); assert.strictEqual(row(Ben, Anna).sure, 0); ok('each of them says for themselves that they match')
  Anna.save(true); const Again = new Room({ dir: Anna.dir, fast: 50, swarm: { bootstrap: [] } }); assert(Again.S.chats[B].sure); ok('that stays after the app was closed')

  // What they write goes to Mal and on to the other, so in the chat nobody notices.
  const Cas = await make('Cas'); const Dee = await make('Dee'); const cas = await make('Cas'); const dee = await make('Dee'); date(Cas, dee); date(Dee, cas)
  assert.notStrictEqual(Cas.digits(dee.me.id), Dee.digits(cas.me.id)); ok('with someone in between, the numbers differ')
  Cas.checked(dee.me.id, true); assert.strictEqual(row(Cas, dee).sure, 1); Cas.checked(dee.me.id, false); assert.strictEqual(row(Cas, dee).sure, 0); assert(Cas.S.blocked.includes(dee.me.id) && Cas.S.chats[dee.me.id].end); assert.throws(() => Cas.digits(dee.me.id)); ok('saying that they differ blocks them and ends the chat')

  Anna._restarted({ pk: B, ck: c.hex(c.random(32)), t: Date.now() + 1 }); assert.strictEqual(row(Anna, Ben).sure, 0); assert(/Compare your numbers again/.test(Anna.S.chats[B].m.at(-1).m)); ok('after a backup was put back, it has to be done again')
  // The numbers were still on the screen when that backup was put back. That comparison does not count any more.
  assert.throws(() => Anna.checked(B, true), /once more/); assert.strictEqual(row(Anna, Ben).sure, 0); ok('numbers that were on the screen before that do not count')
  Anna.digits(B); Anna.checked(B, true); assert.strictEqual(row(Anna, Ben).sure, 1); ok('comparing them once more does')
  Anna._befriend(B); assert(Anna.S.friends[B].sure && !Anna.S.chats[B].sure); assert.strictEqual(row(Anna, Ben).sure, 1); ok('a date who becomes a friend stays checked')
  Anna.digits(B); Anna._restarted({ pk: B, ck: c.hex(c.random(32)), t: Date.now() + 2 }); assert.throws(() => Anna.checked(B, true), /once more/); assert(!Anna.S.friends[B].sure); ok('the same goes for a friend')
  date(Ben, Dee); Ben.digits(Dee.me.id); Ben.wrap(Dee.me.id); assert.throws(() => Ben.checked(Dee.me.id, true), /once more/); assert.strictEqual(row(Ben, Dee).sure, 0); ok('and a chat that ended can not be marked')
  date(Ben, cas); const K = cas.me.id; Ben.digits(K); Ben.checked(K, true); Ben.wrap(K); assert.strictEqual(row(Ben, cas).sure, 1); Ben.checked(K, false); assert.strictEqual(row(Ben, cas).sure, 0); assert(Ben.S.blocked.includes(K)); ok('they do not match, said after the chat ended: the mark goes and they are blocked')
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); console.log('numbers: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
