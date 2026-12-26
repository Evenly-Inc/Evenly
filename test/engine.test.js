// Runs the core in the engine the phones use (Bare): bare test/engine.test.js. Also works with node.
const createTestnet = require('hyperdht/testnet'); const fs = require('fs'); const Room = require('../core/room'); const c = require('../core/crypto')
const until = async (w, f, ms = 60000) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw Error('timed out: ' + w); await new Promise(resolve => setTimeout(resolve, 50)) } }
async function main () {
  console.log('engine', typeof Bare !== 'undefined' ? 'Bare ' + Bare.version : 'node')
  let t = Date.now(); const id = c.identity(c.random(), ''); const s = c.sign({ k: 'x', a: 1 }, id); console.log('identity and signature', Date.now() - t, 'ms'); t = Date.now(); for (let i = 0; i < 50; i++) if (!c.verify(s, id.keys)) throw Error('bad'); console.log('full check', (Date.now() - t) / 50, 'ms')
  const net = await createTestnet(10); const base = '/tmp/barecheck' + Date.now(); const mk = (n) => { const r = new Room({ dir: base + '/' + n, fast: 6, swarm: { bootstrap: net.bootstrap }, onevent: (e, d) => { if (e === 'note' && d.kind === 'knock') r.accept(d.who) } }); return r }
  const p = (n, g, sk) => ({ n, age: 30, g, sk, want: 0, tags: [1], job: '', q: 'What then?', bio: '', photos: [] })
  const a = mk('a'); await a.signup(p('Ann', 'w', 'x'), 'x1'); const b = mk('b'); await b.signup(p('Bob', 'm', 'w'), 'x1', a.invite()); const e = mk('e'); await e.signup(p('Eve', 'w', 'm'), 'x1', a.invite())
  await until('friends', () => b.S.chats[a.me.id]?.fr && e.S.chats[a.me.id]?.fr); console.log('invited, approved and friends'); await until('sees', () => b.state().people[0]?.n === 'Eve' && b.state().people[0].steps === 2); console.log('sees a friend of a friend')
  await b.say(a.me.id, 'hello'); await until('chat', () => a.S.chats[b.me.id].m.at(-1).m === 'hello'); console.log('chat arrives'); if (a.digits(b.me.id) !== b.digits(a.me.id)) throw Error('digits'); console.log('same digits', a.digits(b.me.id))
  await b.close(); const b2 = mk('b'); await b2.open(); await until('back', () => b2.state().people[0]?.n === 'Eve'); console.log('back after a restart, with', b2.store.size, 'records')
  if ('e\u0301'.normalize('NFKC') !== '\u00e9') throw Error('this engine does not bring letters with accents to one form, so a backup password would not open on another phone'); console.log('accents in a password are read the same everywhere'); console.log('ALL OK')
  for (const r of [a, e, b2]) await r.close(); await net.destroy(); if (typeof Bare !== 'undefined') Bare.exit(0); else process.exit(0)
}
main().catch(e => { console.error(e); if (typeof Bare !== 'undefined') Bare.exit(1); else process.exit(1) })
