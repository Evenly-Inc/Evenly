// Bounded private canary. Four real local Room instances plus the Android account.
const assert = require('assert')
const [what, word] = process.argv.slice(2)
if (what !== 'mia') { require('./apps'); return }
if (!process.env.EVENLY_BOOTSTRAP) throw Error('Refuse public bootstrap')
const { fs, os, path, Room, area, secret, say, until, asMia } = require('./word')(word)
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'evenly-five-'))
const all = []
function make (name) {
  let room
  room = new Room({ dir: path.join(root, name), swarm: { bootstrap: JSON.parse(process.env.EVENLY_BOOTSTRAP) }, fast: 6,
    onevent: (event, d) => { if (event === 'note' && d.kind === 'knock') { say(name + ' explicitly accepts ' + d.name); room.accept(d.who) } } })
  all.push(room); return room
}
const profile = (n, g, sk) => ({ n, age: 30, g, sk, want: 0, tags: [1], job: 'Tester', q: 'What do you cook?', bio: '', photos: [] })
async function main () {
  const mia = make('Mia'); const reset = asMia()
  await mia.signup({ ...profile('Mia', 'w', 'x'), age: 33 }, area); reset()
  mia.S.invites.push({ s: secret('anna'), t: Date.now() }); mia.save(true); mia._doors(); say('Mia is ready')
  const anna = await until('private friendship with the app', () => Object.keys(mia.S.friends).find(id => mia.S.friends[id].ok && mia.S.chats[id]), 300)
  await until('private direct session with the app', () => mia.direct(anna), 180)
  await mia.say(anna, 'Welcome!')
  const sent = () => !Object.keys(mia.S.chats[anna].box).length
  await until('the app received the welcome', sent, 180)
  await until('native UI message received', () => mia.S.chats[anna].m.some(x => x.s === 't' && x.m === 'UI_NATIVE_001'), 180)
  await mia.say(anna, 'PEER_NATIVE_001')
  await until('native received tagged reply', sent, 180)
  await until('native UI displayed tagged reply', () => fs.existsSync('canary-five-start'), 180)
  async function join (name, gender, seeks) {
    const code = mia.invite(); const r = make(name)
    await r.signup(profile(name, gender, seeks), area, code)
    await until(name + ' explicitly joined Mia', () => r.inside() && mia.S.friends[r.me.id]?.ok, 120)
    return r
  }
  const bob = await join('Bob', 'm', 'w')
  const cy = await join('Cy', 'm', 'w')
  const dee = await join('Dee', 'w', 'm')
  assert.strictEqual(new Set([mia.me.id, anna, bob.me.id, cy.me.id, dee.me.id]).size, 5)
  say('five distinct synthetic adult accounts joined')
  await until('Bob and Dee can date', () => bob.state().people.some(p => p.id === dee.me.id) && dee.state().people.some(p => p.id === bob.me.id), 120)
  await Promise.all([bob.glance(dee.me.id), dee.glance(bob.me.id)])
  await until('mutual dating match', () => bob.S.chats[dee.me.id] && dee.S.chats[bob.me.id], 120)
  const sendSeries = async (sender, target, label) => { for (let i = 0; i < 10; i++) await sender.say(target.me.id, label + String(i).padStart(2, '0')) }
  await Promise.all([sendSeries(bob, dee, 'B_'), sendSeries(dee, bob, 'D_')])
  const messages = (r, id, prefix) => r.S.chats[id].m.filter(x => x.s === 't' && typeof x.m === 'string' && x.m.startsWith(prefix)).map(x => x.m)
  await until('20 tagged match messages arrived', () => messages(bob, dee.me.id, 'D_').length >= 10 && messages(dee, bob.me.id, 'B_').length >= 10, 120)
  assert.deepStrictEqual(messages(bob, dee.me.id, 'D_'), Array.from({ length: 10 }, (_, i) => 'D_' + String(i).padStart(2, '0')))
  assert.deepStrictEqual(messages(dee, bob.me.id, 'B_'), Array.from({ length: 10 }, (_, i) => 'B_' + String(i).padStart(2, '0')))
  say('20 tagged match messages: counts, duplicates and order verified')
  for (const r of all.reverse()) await r.close()
  say('FIVE ACCOUNT CANARY OK'); process.exit(0)
}
main().catch(e => { say('FAILED: ' + (e.stack || e.message)); process.exit(1) })
