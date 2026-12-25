// Several computers that know nothing but a word meet over the real internet, through the public address book, like phones do.
//   node test/internet.js mia some-word      on one computer
//   node test/internet.js anna some-word     on a second one, and ben on a third
// Runs on GitHub's machines for every pull request, see .github/workflows/internet.yml. It uses an area of its own.
const fs = require('fs'); const os = require('os'); const path = require('path'); const b4a = require('b4a')
const Room = require('../core/room'); const c = require('../core/crypto')
const [who, word] = process.argv.slice(2); const area = 'test-' + c.hex(c.hash('area', word)).slice(0, 10); const t0 = Date.now()
const say = (s) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6) + ' s  ' + s)
const until = async (what, f, s = 150) => { const t = Date.now(); for (;;) { const v = f(); if (v) { say(what); return v } if (Date.now() - t > s * 1000) throw Error('this did not happen within ' + s + ' seconds: ' + what); await new Promise(resolve => setTimeout(resolve, 200)) } }
// Everybody can work out Mia's identity and her codes from the word. Only for this test: real ones are random.
const fixed = (label) => { let i = 0; return (n = 32) => { const b = b4a.alloc(n); c.hash('test', word, label, String(i++)).copy(b, 0, 0, n); return b } }
const seed = fixed('mia')(32); const mia = c.identity(seed, ''); const secret = (n) => c.hex(c.hash('test code', word, n).subarray(0, 16))
const code = (n) => 'EVENLY-' + b4a.toString(b4a.from(JSON.stringify([2, mia.id, secret(n), area, 'Mia'])), 'base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const pic = (n) => 'data:image/jpeg;base64,' + Buffer.from(n.repeat(9000)).toString('base64')
const prof = { mia: ['Mia', 'w', 'x'], anna: ['Anna', 'w', 'm'], ben: ['Ben', 'm', 'w'] }[who]
if (!prof || !word) { console.log('Usage: node test/internet.js mia|anna|ben some-word'); process.exit(1) }

async function main () {
  const boot = process.env.EVENLY_BOOTSTRAP ? { bootstrap: JSON.parse(process.env.EVENLY_BOOTSTRAP) } : {}
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evenly-')); let room
  const open = () => { room = new Room({ dir, swarm: boot, onevent: (e, d) => { if (e === 'note') { say('note: ' + d.kind + ' ' + d.name); if (d.kind === 'knock') room.accept(d.who) } } }); return room }
  open(); const real = c.random; if (who === 'mia') { let first = true; c.random = (n) => { if (first) { first = false; return seed } return real(n) } }
  await room.signup({ n: prof[0], age: 30, g: prof[1], sk: prof[2], want: 0, tags: [1, 2], job: 'Tester', q: 'Who is there?', bio: '', photos: [pic(prof[0])] }, area, who === 'mia' ? null : code(who)); c.random = real
  if (who === 'mia') { if (room.me.id !== mia.id) throw Error('the test identity is wrong'); for (const n of ['anna', 'ben']) room.S.invites.push({ s: secret(n), t: Date.now() }); room.save(true); room._doors() }
  say(prof[0] + ' is ready on ' + os.platform() + ' in ' + area); const watch = setInterval(() => say('… connected to ' + [...room.conns].filter(x => x.hi).length), 20000)
  const has = (id, m) => room.S.chats[id]?.m.some(x => x.s === 't' && x.m === m); const chat = (n) => Object.keys(room.S.chats).find(i => room.name(i) === n)

  await until('connected to another computer', () => [...room.conns].some(x => x.hi), 240)
  if (who === 'mia') {
    const [a, b] = await until('Anna and Ben are friends', () => chat('Anna') && chat('Ben') && [chat('Anna'), chat('Ben')], 240)
    for (const x of [a, b]) await room.say(x, 'Welcome!'); await until('both answered', () => has(a, 'Thank you, Anna here') && has(b, 'Thank you, Ben here'))
    room.introduce(a, b); await until('Anna and Ben know each other', () => room.linkedFriends(a, b)); await until('Ben came back and wrote again', () => has(b, 'Back again')); for (const x of [a, b]) await room.say(x, 'That was all')
    await until('everything arrived', () => ![a, b].some(x => Object.keys(room.S.chats[x].box).length))
  } else {
    const other = who === 'anna' ? 'Ben' : 'Anna'
    await until('let in by Mia', () => room.inside(), 240); await until('friends with Mia', () => room.S.friends[mia.id]?.ok); await until('Mia says welcome', () => has(mia.id, 'Welcome!')); await room.say(mia.id, 'Thank you, ' + prof[0] + ' here')
    const p = await until('sees ' + other + ', a friend of a friend', () => room.state().people.find(p => p.n === other && p.steps === 2)); const d = await room.img(p.ph[0]); if (d !== pic(other)) throw Error('the photo is wrong or did not arrive'); say('the photo arrived and is genuine')
    await room.glance(p.id); await until('a match', () => room.S.chats[p.id]); await room.say(p.id, 'Hi from ' + prof[0]); await until('a message from the match', () => has(p.id, 'Hi from ' + other))
    await until('Mia brings us together', () => room.S.intros?.[p.id]); room.meet(p.id); await until('friends', () => room.S.friends[p.id]?.ok && room.linkedFriends(room.me.id, p.id))
    if (who === 'ben') { await room.close(); say('switched off'); await new Promise(resolve => setTimeout(resolve, 5000)); open(); await room.open(); await room.say(mia.id, 'Back again'); say('switched on again') } // Mia waits for this, so it has to reconnect
    await until('Mia is done', () => has(mia.id, 'That was all')); await until('everything arrived', () => ![p.id, mia.id].some(x => Object.keys(room.S.chats[x].box).length))
  }
  clearInterval(watch); say('done, staying a moment for the others'); await new Promise(resolve => setTimeout(resolve, 25000)); await room.close(); say('ALL OK'); process.exit(0)
}
main().catch(e => { say('FAILED: ' + e.message); process.exit(1) })
