// In the background a phone keeps only a few lines, first those with friends and matches, and everything still works (#39).
const createTestnet = require('hyperdht/testnet'); const assert = require('assert'); const os = require('os'); const fs = require('fs'); const path = require('path')
const Room = require('../core/room'); const start = require('../core/api'); Object.assign(require('../core/trust').RULE, { first: 60, monthly: 60, wait: 0 })
const rest = (ms) => new Promise(resolve => setTimeout(resolve, ms))
const until = async (what, f, ms = 30000) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw Error('timed out: ' + what); await rest(50) } }
const ok = (s) => console.log('  ok  ' + s)
const prof = (n) => ({ n, age: 30, g: 'w', sk: 'm', want: 0, tags: [1, 2], job: '', q: 'What do you cook?', bio: '', photos: ['data:image/jpeg;base64,' + Buffer.from(n.repeat(300)).toString('base64')] })

async function main () {
  const net = await createTestnet(10); const root = fs.mkdtempSync(path.join(os.tmpdir(), 'evenly-calm-')); const all = []
  const make = (name) => { const r = new Room({ dir: path.join(root, name), swarm: { bootstrap: net.bootstrap }, fast: 6, onevent: (e, d) => { if (e === 'note' && d.kind === 'knock') r.accept(d.who) } }); all.push(r); return r }
  const join = async (name, by) => { const r = make(name); await r.signup(prof(name), 'calm-city', by && by.invite()); if (by) await until(name + ' in', () => r.inside()); return r }
  const last = (r, id) => r.S.chats[id]?.m.at(-1)?.m; const live = (r) => [...r.conns].filter(x => !x.stream.destroying)
  const Max = await join('Max'); const Me = await join('Me', Max); const id = Me.me.id
  for (let i = 0; i < 8; i++) await join('P' + i, Max) // they come later, so they call me
  await until('everyone is connected', () => live(Me).length >= 9); await until('friends', () => Me.direct(Max.me.id))

  Me.calm(true); assert(live(Me).length <= 6); assert(Me.direct(Max.me.id)); ok('in the background only a few lines stay, and the one with a friend is among them')
  let most = 0; const watch = setInterval(() => { most = Math.max(most, live(Me).length) }, 20)
  const late = await join('Late', Max); await rest(4000); assert(most <= 6, 'there were ' + most); ok('others who call, also someone new, do not bring it above that')
  await Max.say(id, 'Are you there?'); await until('a message in the background', () => last(Me, Max.me.id) === 'Are you there?'); ok('a friend still reaches me')
  await until('news of someone new', () => Me.store.has('p:' + late.me.id)); ok('and so does news of people I have no line with')
  Me.direct(Max.me.id).stream.destroy(); for (const con of Me.conns) assert(con.stream.destroying || !con.chats.has(Max.me.id)); await Max.say(id, 'And now?'); await until('the friend is back', () => last(Me, Max.me.id) === 'And now?' && Me.direct(Max.me.id)); clearInterval(watch); assert(most <= 6, 'there were ' + most); ok('a friend whose line broke gets a place again')
  Me.calm(false); await until('back to normal', () => live(Me).length >= 9); ok('opening the app brings the others back')

  const api = start({ dir: path.join(root, 'api'), swarm: { bootstrap: net.bootstrap } }, () => {}); const was = api.room; api.calm(true); await api.handle({ id: 1, cmd: 'signup', args: [prof('Api'), 'calm-city'] }); await api.handle({ id: 2, cmd: 'erase' }); assert(api.room !== was && api.room.calmed); all.push(api.room); ok('what the phone said also counts after starting over')
  const keeper = new Room({ dir: path.join(root, 'keeper'), keeper: true }); keeper.calm(true); assert.strictEqual(keeper._wires(), 64); ok('a keeper is never calm')
  for (const r of all) await r.close(); await net.destroy(); console.log('ALL OK'); process.exit(0)
}
main().catch(e => { console.error('FAILED', e); process.exit(1) })
