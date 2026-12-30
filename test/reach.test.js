// Who you see: from your friends to far away. Friends only come by when both want that. Real peers on a local network.
const createTestnet = require('hyperdht/testnet'); const assert = require('assert'); const os = require('os'); const fs = require('fs'); const path = require('path')
const Room = require('../core/room'); const B = require('../core/backup'); const R = require('../core/records'); Object.assign(require('../core/trust').RULE, { wait: 0 })
const rest = (ms) => new Promise(resolve => setTimeout(resolve, ms)); const ok = (s) => console.log('  ok  ' + s)
const until = async (what, f, ms = 30000) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw Error('timed out: ' + what); await rest(50) } }
const prof = (n, g) => ({ n, age: 30, g, sk: 'a', want: 0, tags: [1], job: '', q: 'Tea?', bio: '', photos: [] })

async function main () {
  R.BITS.m = 0; const net = await createTestnet(6); const root = fs.mkdtempSync(path.join(os.tmpdir(), 'reach-')); const all = []
  const make = (dir) => { const r = new Room({ dir: path.join(root, dir), swarm: { bootstrap: net.bootstrap }, fast: 6, onevent: (e, d) => { if (e === 'note') { r.notes.push(d.kind); if (d.kind === 'knock') r.accept(d.who) } } }); r.notes = []; all.push(r); return r }
  const join = async (n, g, by) => { const r = make(n); await r.signup(prof(n, g), 'x1', by && by.invite()); if (by) await until(n + ' in', () => by.S.friends[r.me.id]?.ok && r.S.friends[by.me.id]?.ok && r.S.chats[by.me.id]?.fr && by.S.chats[r.me.id]?.fr); return r }
  const see = (r, who) => r.state().people.find(p => p.id === who.me.id); const set = (r, near, steps = 6) => r.setPrefs({ min: 18, max: 99, near, steps }); const flag = (r, who) => r.S.friends[who.me.id].see || 0
  const texts = (r, who) => r.S.chats[who.me.id].m.map(x => x.m)

  const Max = await join('Max', 'm'); const Anna = await join('Anna', 'w', Max); const Gus = await join('Gus', 'm', Max)
  await until('friends of friends', () => see(Anna, Gus) && see(Gus, Anna)); assert(Anna.get('p:' + Max.me.id) && !see(Anna, Max) && !see(Max, Anna)); assert.strictEqual(Anna.state().within[0], 0); ok('friends do not come by on their own, their friends do')

  await set(Anna, 1); await until('Max heard', () => flag(Max, Anna)); assert(!see(Anna, Max) && !see(Max, Anna)); assert.strictEqual(Anna.state().within[0], 0); assert(!texts(Max, Anna).some(m => m === undefined)); ok('one of the two is not enough, and nobody is told')
  assert(!JSON.stringify([...Anna.store.values()].filter(e => e.r.pk === Anna.me.id).map(e => e.r)).includes('near')); ok('the choice is not on the card that everyone can read')
  await set(Max, 1); await until('both', () => see(Anna, Max) && see(Max, Anna)); assert.strictEqual(see(Anna, Max).steps, 1); assert.strictEqual(Anna.state().within[0], 1); ok('two friends who both want it get each other’s card')
  Anna.steps = () => 4; await set(Anna, 1, 2); assert.strictEqual(see(Anna, Max).steps, 1); delete Anna.steps; await set(Anna, 1); ok('a friend is close by, also when their own list of friends is not here yet')
  await set(Max, 2); assert(!see(Max, Anna)); await until('gone', () => !see(Anna, Max)); ok('it stops for both when one of them changes it')

  await set(Anna, 3); assert(!see(Anna, Gus)); assert.strictEqual(Anna.S.prefs.near, 3); await set(Anna, 2, 2); assert(see(Anna, Gus)); await set(Anna, 5, 3); assert.deepStrictEqual([Anna.S.prefs.near, Anna.S.prefs.steps], [3, 3]); await Anna.setPrefs({ min: 18, max: 99, steps: 6 }); assert.strictEqual(Anna.S.prefs.near, 3); ok('who is closer than you want stays away, and an older screen changes nothing about it')

  // Anna's old phone knew that Max included friends. He changed his mind, and then she puts back her backup.
  await set(Anna, 1); await set(Max, 1); await until('both again', () => see(Anna, Max) && see(Max, Anna)); const file = B.make(Anna, 'correct horse battery'); await set(Max, 2); await until('heard', () => !flag(Anna, Max))
  await Anna.close(); await rest(1100); B.restore(path.join(root, 'again'), file, 'correct horse battery', Date.now()); const New = make('again'); await New.open(); assert(!see(New, Max)); await until('says it again', () => Max.S.chats[New.me.id].rs && flag(Max, New)); assert(!see(New, Max) && !see(Max, New))
  await set(Max, 1); await until('both after a backup', () => see(New, Max) && see(Max, New)); ok('an old backup does not bring back what a friend chose before')

  const before = texts(Max, New).length; Max.say(New.me.id, 'Hi there'); await until('chat', () => texts(New, Max).includes('Hi there'))
  const early = B.make(Max, 'correct horse battery') // from before he liked her, so after it he does not know of it any more
  await Max.glance(New.me.id); await Max.glance(New.me.id); await until('kept', () => New.S.liked[Max.me.id]); New.notes.length = 0; assert(!JSON.stringify(New.state()).includes('liked":true')); assert(!texts(New, Max).includes('You like each other.')); assert(see(New, Max) && !see(Max, New)); ok('a like for a friend stays secret')
  await New.glance(Max.me.id); await until('match', () => texts(Max, New).includes('You like each other.')); assert(New.notes.includes('glance') && Max.notes.includes('glance')); assert(texts(New, Max).includes('Hi there') && texts(Max, New).length > before); assert(!see(New, Max) && !see(Max, New))
  assert.strictEqual(texts(New, Max).filter(m => m === 'You like each other.').length, 1); New.say(Max.me.id, 'Dinner?'); await until('goes on', () => texts(Max, New).includes('Dinner?')); assert(New.S.friends[Max.me.id].ok); ok('when both like each other it says so in the chat they had, and they stay friends')

  await Max.close(); await rest(1100); B.restore(path.join(root, 'max'), early, 'correct horse battery', Date.now()); const Max2 = make('max'); await Max2.open(); await until('restarted', () => New.S.chats[Max.me.id].rs && flag(Max2, New))
  const n = texts(New, Max).filter(m => m === 'You like each other.').length; assert(!Max2.S.glances[New.me.id]); await until('her card is back', () => see(Max2, New)); await Max2.glance(New.me.id); await until('match again', () => Max2.S.chats[New.me.id].dt); await rest(1500); assert(!Max2.S.glances[New.me.id] && !see(Max2, New) && !see(New, Max)); assert.strictEqual(texts(New, Max).filter(m => m === 'You like each other.').length, n); assert.strictEqual(Object.keys(New.S.chats[Max.me.id].box).length, 0); ok('a match is found again after a backup from before it')

  for (const r of all) await r.close(); await net.destroy(); fs.rmSync(root, { recursive: true, force: true }); console.log('reach: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
