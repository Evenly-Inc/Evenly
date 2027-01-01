// A profile is renewed while a person opens the app now and then, and not for ever by a phone that stays connected (#297).
const assert = require('assert'); const os = require('os'); const fs = require('fs'); const path = require('path')
const start = require('../core/api'); const R = require('../core/records'); const DAY = R.DAY; R.BITS.p = 0
const until = async (what, f, ms = 15000) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw Error('timed out: ' + what); await new Promise(resolve => setTimeout(resolve, 20)) } }
const ok = (s) => console.log('  ok  ' + s); const rest = () => new Promise(resolve => setTimeout(resolve, 60))

async function main () {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'unused-')); let clock = Date.now(); const errors = []; const open = () => start({ dir, now: () => clock, swarm: { bootstrap: [] } }, m => { if (m.err || m.ev === 'error') errors.push(m.err || m.data) })
  const born = clock; let app = open(); await app.handle({ id: 1, cmd: 'signup', args: [{ n: 'Ann', age: 30, g: 'w', sk: 'm', want: 0, tags: [1], job: '', q: 'Tea?', bio: '', photos: [] }, 'x1', null] }); const id = app.room.me.id; const friend = 'ab'.repeat(32)
  const mine = () => app.room.get('p:' + id)?.t; const day = async (n) => { clock = born + n * DAY; app.room._tick(); await rest() }; const days = () => Math.round((mine() - born) / DAY); const here = async () => { await app.handle({ id: 2, cmd: 'here' }); await rest() }
  app.room.S.friends[friend] = { t: born, ck: 'cd'.repeat(32), ok: 1 }; app.room._startChat(friend, [{ s: 'n', m: 'x' }], ['cd'.repeat(32)], 1)
  for (let d = 1; d <= 13; d++) await day(d); assert(days() >= 10, 'renewed on day ' + days()); const last = mine(); ok('a phone that stays connected renews the profile for two weeks')
  for (let d = 14; d <= 20; d++) await day(d); assert.strictEqual(mine(), last); ok('after that it stops, with nobody looking at the app')
  await app.room.close(); app = open(); await until('open', () => app.room.swarm); await day(21); assert.strictEqual(mine(), last); ok('also when the phone starts the app again by itself')
  await day(30); assert.strictEqual(mine(), undefined); assert(app.room.S.friends[friend] && app.room.S.chats[friend] && app.room.get('f:' + id)); ok('then the profile expires as any other. Friends, chats and the card with friends stay')
  await here(); assert.strictEqual(days(), 30); ok('whoever opens the app is back at once'); clock += 36e5; const t = mine(); await here(); assert.strictEqual(mine(), t); ok('and opening it often does not renew it each time')
  for (let d = 31; d <= 60; d += 2) { await day(d); await here() } assert(days() >= 56); ok('who opens it now and then keeps the profile')
  clock = born + 300 * DAY; await here(); clock = born + 62 * DAY; await day(62); await day(66); assert(days() >= 62 && days() <= 66); await day(77); const u = mine(); assert(days() < 77); await day(79); assert.strictEqual(mine(), u); ok('a clock that was far ahead counts from the moment it is right again')
  delete app.room.S.here; await day(90); assert.strictEqual(days(), 90); ok('a phone that comes from an older version gets its two weeks from now')
  assert.deepStrictEqual(errors, []); await app.room.close(); fs.rmSync(dir, { recursive: true, force: true }); console.log('unused: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
