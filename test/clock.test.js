// With the wrong time nearly everything fails, because phones refuse what is dated in the future. The phone has to say so,
// and everything has to come right once the time is right.
const createTestnet = require('hyperdht/testnet'); const assert = require('assert'); const os = require('os'); const fs = require('fs'); const path = require('path')
const Room = require('../core/room'); const R = require('../core/records'); const DAY = 864e5
const until = async (what, f, ms = 40000) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw Error('timed out: ' + what); await new Promise(resolve => setTimeout(resolve, 50)) } }
const ok = (s) => console.log('  ok  ' + s); const prof = (n, g = 'w', sk = 'a') => ({ n, age: 30, g, sk, want: 0, tags: [1], job: '', q: 'What do you cook?', bio: '', photos: [] })

async function main () {
  const net = await createTestnet(10); const root = fs.mkdtempSync(path.join(os.tmpdir(), 'clock-')); const all = []; const off = {}
  const make = (n) => { off[n] = off[n] || 0; const r = new Room({ dir: path.join(root, n), now: () => Date.now() + off[n], fast: 6, swarm: { bootstrap: net.bootstrap }, onevent: (e, d) => { if (e === 'note' && d.kind === 'knock') r.accept(d.who) } }); all.push(r); return r }
  const Max = make('Max'); await Max.signup(prof('Max'), 'x1'); const M = Max.me.id; const join = async (n) => { const r = make(n); await r.signup(prof(n), 'x1', Max.invite()); return r }; const inside = (r) => until('inside', () => r.inside() && r.S.friends[M]?.ok && Max.S.friends[r.me.id]?.ok)
  const Anna = await join('Anna'); await inside(Anna); const Cas = await join('Cas'); await inside(Cas); assert.strictEqual(Max.offTime(), 0); assert.strictEqual(Max.state().net.off, undefined); ok('with the right time nothing is said')

  off.Ben = -2 * DAY; const Ben = await join('Ben'); await until('Ben hears', () => Ben.offTime()); assert(Math.abs(Ben.state().net.off - 2 * DAY) < 12e4); await until('Max lets him in', () => Max.S.invites.some(i => i.v && i.who === Ben.me.id)); await new Promise(resolve => setTimeout(resolve, 3000)); assert(!Ben.inside()); assert.strictEqual(Max.offTime(), 0); ok('a phone that is two days behind says so, and one wrong phone does not worry the others')
  off.Ben = 0; await inside(Ben); await until('no word any more', () => Ben.offTime() === 0); ok('once the time is right, Ben gets in by himself')

  // Now the one who lets people in is ahead.
  off.Max = 2 * DAY; const lines = [...Max.conns]; for (const con of lines) con.stream.destroy(); await until('Max hears', () => Max.offTime() < 0); const Eve = await join('Eve'); const v = await until('let in', () => Max.S.invites.find(i => i.v && i.who === Eve.me.id)); const was = v.v; assert(was.t > Date.now() + DAY); await new Promise(resolve => setTimeout(resolve, 3000)); assert(!Eve.inside())
  off.Max = 0; await inside(Eve); assert.strictEqual(v.v.n, was.n); assert(v.v.t < Date.now() + 1000); for (const r of all) assert(!r.store.has('x:' + M)); ok('an invitation dated in the future is made again for the same person, and that is no cheating')

  // A like and a message that were made ahead of time.
  const lines2 = Anna.conns.size; off.Anna = 2 * DAY; await until('Anna hears', () => Anna.offTime() < 0); await until('Cas on the cards', () => Anna.get('p:' + Cas.me.id)); await Anna.glance(Cas.me.id); const g = Anna.S.glances[Cas.me.id]; const id = g.id; assert(id); await Anna.say(M, 'From the future')
  off.Anna = 0; await until('the like arrives', () => Cas.S.liked[Anna.me.id]); assert.notStrictEqual(g.id, id); await until('the message arrives', () => Max.S.chats[Anna.me.id].m.some(x => x.m === 'From the future')); assert(Max.S.chats[Anna.me.id].m.filter(x => x.s === 't').every(x => x.t <= Date.now())); ok('a like and a message that were made with the wrong time arrive after all')

  // A backup that was put back while the time was ahead: the letter that starts the chat again has to come through afterwards.
  assert(lines2 > 0); off.Anna = 2 * DAY; await until('Anna hears again', () => Anna.offTime() < 0); const ch = Anna.S.chats[M]; const key = '77'.repeat(32); Object.assign(ch, { old: ch.ks, ks: [key], in: 0, out: 0, box: {}, re: Anna.now(), rs: 1, again: {} }); delete ch.got; Anna._upto = null; Anna._expect(M); Anna._againLetters(); await until('the letter is made', () => ch.again.g); const early = ch.again.g
  off.Anna = 0; await until('Max goes on with the new key', () => Max.S.chats[Anna.me.id].ks.includes(key)); assert(ch.re <= Date.now() && ch.again.g !== early); await Max.say(Anna.me.id, 'Welcome back'); await until('and they talk', () => ch.m.some(x => x.m === 'Welcome back')); ok('and so does the letter that starts a chat again after a backup')

  // An older version does not say its time.
  const quiet = {}; Max._message({ stream: {}, budget: 100, chats: new Set(), pk: 'old', known: new Set(), conns: quiet }, { a: 'hi', rm: 'x1' }); assert(!Max.clocks.has('old')); assert.strictEqual(R.SKEW, 6e5); ok('an older version that says no time is fine')
  for (const r of all) await r.close(); await net.destroy(); fs.rmSync(root, { recursive: true, force: true }); console.log('clock: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
