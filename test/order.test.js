// Things do not always arrive in the order in which they were sent.
const createTestnet = require('hyperdht/testnet'); const assert = require('assert'); const os = require('os'); const fs = require('fs'); const path = require('path')
const Room = require('../core/room')
const until = async (what, f, ms = 20000) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw Error('timed out: ' + what); await new Promise(resolve => setTimeout(resolve, 50)) } }
const ok = (s) => console.log('  ok  ' + s); const prof = (n) => ({ n, age: 30, g: 'w', sk: 'x', want: 0, tags: [1], job: '', q: 'What do you cook?', bio: '', photos: [] })

async function main () {
  const net = await createTestnet(10); const root = fs.mkdtempSync(path.join(os.tmpdir(), 'evenly-')); const all = []
  const make = (n) => { const r = new Room({ dir: path.join(root, n), fast: 6, swarm: { bootstrap: net.bootstrap }, onevent: (e, d) => { if (e === 'note' && d.kind === 'knock') r.accept(d.who) } }); all.push(r); return r }
  const Mia = make('Mia'); await Mia.signup(prof('Mia'), 'x1'); const join = async (n) => { const r = make(n); await r.signup(prof(n), 'x1', Mia.invite()); await until(n, () => Mia.S.friends[r.me.id]?.ok && r.S.friends[Mia.me.id]?.ok); return r }
  const Anna = await join('Anna'); const Ben = await join('Ben'); const A = Anna.me.id; const B = Ben.me.id; await until('cards', () => Anna.keysFor(B) && Ben.keysFor(A))

  // Mia's introduction reaches Anna late. Ben has already said yes by then.
  let late; const out = Mia._mailOut; Mia._mailOut = function (who, body) { if (who === A && body.k === 'intro') { late = () => out.call(this, who, body); return Promise.resolve() } return out.call(this, who, body) }
  Mia.introduce(A, B); await until('Ben hears it', () => Ben.S.intros?.[A]); Ben.meet(A); await until('his letter is at Anna', () => Ben.S.friends[A].g && Anna.store.has(require('../core/records').keyOf(Ben.S.friends[A].g)))
  await new Promise(resolve => setTimeout(resolve, 500)); assert(!Anna.S.friends[B]); assert.strictEqual(Anna.state().chats.length, 1); ok('a friend letter that nobody asked for changes nothing')
  late(); await until('Anna hears it', () => Anna.S.intros?.[B]); assert(!Anna.S.friends[B]); Anna.meet(B); await until('friends', () => Anna.S.friends[B]?.ok && Ben.S.friends[A]?.ok); await Anna.say(B, 'Hello Ben'); await until('chat', () => Ben.S.chats[A]?.m.some(x => x.m === 'Hello Ben')); ok('but it counts once both have said yes, whoever was first')
  for (const r of all) await r.close(); await net.destroy(); console.log('order: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
