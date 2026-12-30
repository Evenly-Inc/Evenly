// Someone who passes on a first message wraps it again, and their copy arrives before the real one.
const createTestnet = require('hyperdht/testnet'); const assert = require('assert'); const os = require('os'); const fs = require('fs'); const path = require('path')
const Room = require('../core/room'); const c = require('../core/crypto'); const R = require('../core/records')
const until = async (what, f, ms = 30000) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw Error('timed out: ' + what); await new Promise(resolve => setTimeout(resolve, 50)) } }
const ok = (s) => console.log('  ok  ' + s)
const prof = (n, g, sk) => ({ n, age: 30, g, sk, want: 0, tags: [1], job: '', q: 'What do you cook?', bio: '', photos: [] })

async function main () {
  const net = await createTestnet(10); const root = fs.mkdtempSync(path.join(os.tmpdir(), 'evenly-')); const all = []
  const make = (n) => { const r = new Room({ dir: path.join(root, n), fast: 6, swarm: { bootstrap: net.bootstrap }, onevent: (e, d) => { if (e === 'note') { r.notes.push(d.kind); if (d.kind === 'knock' && !r.strict) r.accept(d.who) } } }); r.notes = []; all.push(r); return r }
  const Max = make('Max'); await Max.signup(prof('Max', 'm', 'x'), 'x1'); const join = async (n, g, sk) => { const r = make(n); await r.signup(prof(n, g, sk), 'x1', Max.invite()); await until(n, () => r.inside()); return r }
  const Anna = await join('Anna', 'w', 'm'); const Ben = await join('Ben', 'm', 'w'); const Carl = await join('Carl', 'm', 'w'); const Mal = await join('Mal', 'm', 'w'); const A = Anna.me.id
  for (const r of [Ben, Carl]) await until('see', () => r.state().people.some(p => p.id === A) && Anna.store.has('p:' + r.me.id) && Mal.store.has('p:' + A))

  const copyFirst = async (from) => { // the real one stays behind until the copy is in
    let real; const put = from.put; from.put = function (r, ...x) { if (r.k === 'h') { real = r; return 'new' } return put.call(this, r, ...x) }
    await from.hello(A, 'Hi'); from.put = put; const { w, ...rest } = real; const copy = await c.work({ ...rest, t: rest.t + 1 }, R.BITS.h)
    Mal.put(copy); await until('copy', () => Anna.S.inbox[c.idOf(copy)]); from.put(real); await until('real one', () => from.closeOf(A, c.idOf(real)) === 'v')
    assert.strictEqual(Anna.state().inbox.length, 1); assert(!from.notes.includes('passed') && from.S.sent[A]); return c.idOf(copy)
  }
  Anna.answer(await copyFirst(Ben), 'Hello Ben'); await until('answer', () => Ben.S.chats[A]?.m.some(x => x.m === 'Hello Ben')); assert(!Ben.notes.includes('passed')); ok('a copy that arrives first does not void a first message')
  Anna.pass(await copyFirst(Carl)); await until('told', () => Carl.notes.includes('passed')); assert(!Carl.S.sent[A]); ok('and a no still reaches the sender')
  const Dan = await join('Dan', 'm', 'w'); await until('see', () => Dan.state().people.some(p => p.id === A) && Anna.store.has('p:' + Dan.me.id))
  await Dan.hello(A, 'First'); const one = await until('first', () => Object.values(Anna.S.inbox)[0]); Dan.S.sent = {}; await Dan.hello(A, 'Second'); await until('newer', () => Anna.S.inbox[one.id].m === 'Second')
  Anna.answer(one.id, 'Hello Dan'); await until('answer', () => Dan.S.chats[A]?.m.some(x => x.m === 'Hello Dan')); ok('someone who wrote twice also gets the answer')

  /* blocking can be undone */
  const Fay = make('Fay'); Max.strict = 1; await Fay.signup(prof('Fay', 'w', 'm'), 'x1', Max.invite()); const F = Fay.me.id; const asks = () => Max.state().circle.knocks.some(k => k.id === F)
  await until('Fay asks', asks); Max.refuse(F); assert(!asks()); assert.strictEqual(Max.state().blocked[0].id, F); Max._knocks(); assert(!asks())
  Max.unblock(F); await until('asks again', asks); assert.strictEqual(Max.state().blocked.length, 0); Max.accept(F); await until('Fay in', () => Fay.inside()); ok('a no to someone who used your code can be undone')
  const C = Carl.me.id; Max.warn(C); await until('Dan hears', () => Dan.S.heard[Max.me.id]?.it.some(x => x[0] === C)); assert(!Max.shown(C) && !Max.S.friends[C])
  Max.unblock(C); assert(Max.shown(C)); await until('taken back', () => !Dan.S.heard[Max.me.id].it.some(x => x[0] === C)); ok('unblocking takes a warning back, also at your friends')
  await Carl.addFriend(Max.invite()); await until('asks to be friends', () => Max.state().circle.knocks.some(k => k.id === C)); const left = Max.state().circle.left; assert.strictEqual(Max.state().circle.knocks.find(k => k.id === C).nw, 0); Max.accept(C); assert.strictEqual(Max.state().circle.left, left); await until('friends again', () => Max.S.friends[C]?.ok && Carl.S.friends[Max.me.id]?.ok); await Carl.say(Max.me.id, 'Hi again'); await until('chat again', () => Max.S.chats[C].m.at(-1).m === 'Hi again'); ok('and you can become friends again with a code')

  /* closing the app at the moment you become friends */
  Max.strict = 0; const Gus = make('Gus'); const G = await new Promise((resolve, reject) => { const make = Gus._friendLetters; Gus._friendLetters = function () { make.call(this); if (!this.S.friends[Max.me.id] || this.closed) return; this.close().then(() => resolve(this.me.id), reject) }; Gus.signup(prof('Gus', 'm', 'x'), 'x1', Max.invite()).catch(reject) })
  const file = path.join(root, 'Gus', 'me.json'); const saved = JSON.parse(fs.readFileSync(file)); assert(saved.friends[Max.me.id] && !saved.friends[Max.me.id].g); assert(!('busy' in saved.friends[Max.me.id]))
  saved.friends[Max.me.id].busy = 1; fs.writeFileSync(file, JSON.stringify(saved)) // an earlier version left this behind
  const Gus2 = make('Gus'); await Gus2.open(); await until('friends after all', () => Max.S.friends[G]?.ok && Gus2.S.friends[Max.me.id]?.ok); ok('closing the app while you become friends does not leave it one-sided')

  /* closing the app at the moment you write or like someone */
  const Hal = await join('Hal', 'm', 'w'); const Ian = await join('Ian', 'm', 'w'); for (const r of [Hal, Ian]) await until('see', () => r.state().people.some(p => p.id === A) && Anna.store.has('p:' + r.me.id))
  Hal.hello(A, 'Hi, I am Hal'); await Hal.close(); Ian.glance(A); await Ian.close(); assert(!Hal.S.sent[A].id && Ian.S.glances[A].todo)
  const Hal2 = make('Hal'); await Hal2.open(); await until('the message', () => Object.values(Anna.S.inbox).some(h => h.a === Hal.me.id && h.m === 'Hi, I am Hal')); const Ian2 = make('Ian'); await Ian2.open(); await until('the like', () => Anna.S.liked[Ian.me.id])
  await until('settled', () => Hal2.S.sent[A].id && !Ian2.S.glances[A].todo); const made = [...Hal2.of('h')].length; Hal2._tick(); Ian2._tick(); await new Promise(resolve => setTimeout(resolve, 1000)); assert.strictEqual([...Hal2.of('h')].length, made); ok('closing the app while you send does not lose a first message or a like')

  /* my own no stays until I take it back */
  const Jan = await join('Jan', 'm', 'w'); const J = Jan.me.id; const sees = (id) => Anna.state().people.some(p => p.id === id); await until('Anna sees Jan', () => sees(J)); Anna.skip(J); assert(!sees(J)); const list = () => Anna.state().passed.map(p => p.id); assert(list().includes(J))
  Anna.S.skipped[J] -= 40 * 864e5; assert(!Anna.people().tonight.some(p => p.id === J), 'came back by itself')
  assert(Jan.state().people.some(p => p.id === A)); Anna.unskip(J); assert(sees(J)); assert(!list().includes(J)); ok('someone you passed stays away until you choose to see them again, and never hears of it')

  /* not today: away until the next day's cards, and back at once with an answer */
  const day = (h) => { const t = (R.nightOf(Date.now()) + 1.5) * R.DAY + h * 36e5; Anna.now = () => t }; const real = Anna.now; const waits = () => Object.values(Jan.S.inbox).length
  day(5); Anna.hide(J); assert(!sees(J) && !list().includes(J)); day(23); assert(!sees(J)); day(24.1); assert(sees(J)); day(23.9); Anna.hide(J); day(24.1); assert(!sees(J)); day(35.8); assert(!sees(J)); day(36); assert(sees(J)); ok('“Not today” brings a card back with the cards of the next day, and never within 12 hours')
  day(30); Anna.hide(J); day(1); assert(sees(J)); day(5); Anna.hide(J); Anna.unhide(J); assert(sees(J)); ok('it can be undone, and a clock that was wrong keeps nobody away')
  Anna.now = real; assert.strictEqual(waits(), 0); assert(Jan.state().people.some(p => p.id === A)); Anna.hide(J); Jan.hello(A, 'Tea it is'); await until('the answer', () => sees(J)?.valueOf() && Anna.state().people.find(p => p.id === J).ans === 'Tea it is'); ok('an answer to my question brings the card back')
  Anna.hide(J); assert(!sees(J)); const letter = Object.values(Anna.S.inbox).find(h => h.a === J); assert(!letter.no && Jan.S.sent[A]); ok('put away again, their answer keeps waiting, and they hear nothing of it')
  for (const r of all) await r.close(); await net.destroy(); console.log('copy: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
