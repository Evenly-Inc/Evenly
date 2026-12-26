// When a friendship ends, the other can no longer find my phone through the key that friends share. My other friends can.
const createTestnet = require('hyperdht/testnet'); const assert = require('assert'); const os = require('os'); const fs = require('fs'); const path = require('path')
const Room = require('../core/room'); const c = require('../core/crypto')
const until = async (what, f, ms = 40000) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw Error('timed out: ' + what); await new Promise(resolve => setTimeout(resolve, 50)) } }
const ok = (s) => console.log('  ok  ' + s); const prof = (n) => ({ n, age: 30, g: 'w', sk: 'x', want: 0, tags: [1], job: '', q: 'What do you cook?', bio: '', photos: [] })

async function main () {
  const net = await createTestnet(10); const root = fs.mkdtempSync(path.join(os.tmpdir(), 'apart-')); const all = []
  let back = 0; const make = (n) => { const r = new Room({ dir: path.join(root, n), now: () => Date.now() - (n === 'Max' ? back : 0), fast: 6, swarm: { bootstrap: net.bootstrap }, onevent: (e, d) => { if (e === 'note' && d.kind === 'knock') r.accept(d.who) } }); all.push(r); return r }
  const Max = make('Max'); await Max.signup(prof('Max'), 'x1'); const M = Max.me.id; const join = async (n) => { const r = make(n); await r.signup(prof(n), 'x1', Max.invite()); await until(n, () => r.inside() && r.S.friends[M]?.nk && Max.S.friends[r.me.id]?.nk); return r }
  const Anna = await join('Anna'); const Ben = await join('Ben'); const Cas = await join('Cas'); const Dee = await join('Dee'); const A = Anna.me.id; const B = Ben.me.id; const C = Cas.me.id
  const first = Max.S.nk; for (const r of [Anna, Ben, Cas, Dee]) assert.strictEqual(r.S.friends[M].nk, first); const early = Max.S.friends[B].g; const bens = Ben.S.nk
  await Cas.close(); await until('Cas away', () => !Max.direct(C))

  Max.block(A); const now = Max.S.nk; assert.notStrictEqual(now, first); assert(!Max.meets.has(first) && Max.meets.has(now)); await until('Ben and Dee hear', () => Ben.S.friends[M].nk === now && Dee.S.friends[M].nk === now)
  await until('Ben looks there', () => Ben.meets.has(now) && !Ben.meets.has(first)); ok('after a block my other friends get a new key, and nobody looks at the old place any more')
  assert(![...Max.store.values()].some(e => e.r.k === 'g' && c.unseal(e.r.box, Anna.me)?.nk === now)); await until('Anna hears', () => !Anna.S.friends[M]); assert.notStrictEqual(Anna.S.nk, now); assert(![now].includes(Anna.S.friends[M]?.nk)); ok('the one who was blocked does not get it')

  Ben._letter(early, c.idOf(early)); assert.strictEqual(Ben.S.friends[M].nk, now); ok('an older letter that comes once more does not bring the old key back')
  await Max.say(B, 'Still here'); await until('chat', () => Ben.S.chats[M].m.some(x => x.m === 'Still here')); assert.strictEqual(Ben.S.chats[M].m.filter(x => x.m === 'You’re friends now.').length, 1); ok('the chats with others just go on')
  const Cas2 = make('Cas'); await Cas2.open(); await until('Cas is back', () => Cas2.S.friends[M].nk === now); ok('a friend who was away gets it when they are back')

  back = 5 * 60e3; Max.block(C); const later = Max.S.nk; await until('Ben and Dee hear again', () => Ben.S.friends[M].nk === later && Dee.S.friends[M].nk === later); ok('they also take it when the clock of my phone was set back')
  Ben.unfriend(M); await until('Max hears', () => !Max.S.friends[B]); assert.notStrictEqual(Max.S.nk, later); assert.notStrictEqual(Ben.S.nk, bens); ok('it also changes when the other one ends it')
  for (const r of all) await r.close(); await net.destroy(); fs.rmSync(root, { recursive: true, force: true }); console.log('apart: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
