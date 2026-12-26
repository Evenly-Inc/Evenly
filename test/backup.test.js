// A backup: everything that matters comes back on another phone, and without the password nothing does.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert')
const Room = require('../core/room'); const B = require('../core/backup'); const ok = (m) => console.log('  ok ', m)
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'backup-')); const now = Date.now()
const make = (dir) => new Room({ dir, now: () => now, swarm: { bootstrap: [] } })
const PIC = 'data:image/jpeg;base64,' + Buffer.from('a photo of Nora').toString('base64')

async function main () {
  const d1 = tmp(); const a = make(d1); a.open = async () => {} // no network needed here
  await a.signup({ n: 'Nora', age: 31, g: 'w', sk: 'm', want: 0, tags: [], job: '', q: 'Tea?', bio: '', photos: [PIC] }, 'test-city', null)
  const friend = 'ab'.repeat(32); const chat = 'cd'.repeat(32)
  a.S.friends[friend] = { t: now, ck: '11'.repeat(32), ok: 1 }; a.S.blocked.push('ef'.repeat(32)); a.S.skipped = { ['12'.repeat(32)]: now }
  a.S.chats[chat] = { fr: 0, ks: ['22'.repeat(32)], m: [{ s: 'me', m: 'Hello there', t: now }], out: 1, in: 0, un: 0, t: now, end: 0, box: {} }
  a.S.invites.push({ s: '33'.repeat(16), t: now }, { s: '44'.repeat(16), t: now, who: friend, at: now })
  const file = B.make(a, 'correct horse battery'); const pic = a.S.profile.ph[0]

  assert(!file.includes('Nora') && !file.includes(a.S.seed) && !file.includes('Hello there') && !file.includes(friend)); ok('nothing in the file can be read without the password')
  assert.strictEqual(B.read(file, 'correct horse batterx'), null); assert.strictEqual(B.read(file.replace(/.{8}"}$/, 'AAAAAAAA"}'), 'correct horse battery'), null); assert.strictEqual(B.read('not a backup', 'x'), null)
  assert.strictEqual(B.read(JSON.stringify({ ...JSON.parse(file), mem: 2 ** 40 }), 'correct horse battery'), null); ok('a wrong password, a damaged file and a made-up file are refused')
  assert.throws(() => B.make(a, 'short'), /at least 8/); assert.throws(() => B.restore(d1, file, 'correct horse battery'), /already an account/); ok('a short password is refused, and a backup never goes over an account')
  assert.notStrictEqual(JSON.parse(B.make(a, 'correct horse battery')).salt, JSON.parse(file).salt); ok('every backup is locked in its own way')

  const d2 = tmp(); assert.throws(() => B.restore(d2, file, 'wrong password'), /did not work/); assert(!fs.existsSync(path.join(d2, 'me.json')))
  B.restore(d2, file, ' correct horse battery ', now + 5); const b = make(d2)
  assert.strictEqual(b.me.id, a.me.id); assert.deepStrictEqual(b.S.profile, a.S.profile); assert.deepStrictEqual(b.S.friends, a.S.friends); assert.deepStrictEqual(b.S.blocked, a.S.blocked); assert.deepStrictEqual(b.S.skipped, a.S.skipped)
  assert.deepStrictEqual(b.S.chats[chat], a.S.chats[chat]); assert.strictEqual(fs.readFileSync(path.join(d2, 'pics', pic), 'utf8'), fs.readFileSync(path.join(d1, 'pics', pic), 'utf8'))
  ok('on another phone the same person comes back, with profile, photo, friends, chats and blocks')
  assert.deepStrictEqual(b.S.invites, [{ s: '44'.repeat(16), t: now, who: friend, at: now }]); assert.strictEqual(b.S.restored, now + 5); ok('codes that were still open are gone, and the phone remembers that it came from a backup')
  for (const d of [d1, d2]) fs.rmSync(d, { recursive: true, force: true }); console.log('backup: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
