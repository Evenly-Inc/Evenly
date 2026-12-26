// A friend for the real Android and iPhone apps, over the real internet. Used by test/android.sh and test/ios.sh.
//   node test/apps.js mia some-word           Mia waits for Anna's app, welcomes her, and writes again once the file "again" exists
//   node test/apps.js signup|say|code some-word    the line that makes the app join, or write to Mia
const [what, word] = process.argv.slice(2); const { fs, os, path, Room, area, mia, secret, code, say, until, asMia } = require('./word')(word)
if (what === 'signup') { console.log(JSON.stringify({ id: 1, cmd: 'signup', args: [{ n: 'Anna', age: 31, g: 'w', sk: 'm', want: 0, tags: [0, 1], job: 'Baker', q: 'What would you cook first?', bio: '', photos: [] }, area, code('anna')] })); process.exit() }
if (what === 'code') { console.log(code('anna')); process.exit() }
if (what === 'say') { console.log(JSON.stringify({ id: 2, cmd: 'say', args: [mia.id, 'Hello from the app'] })); process.exit() }
async function main () {
  const room = new Room({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'evenly-')), swarm: process.env.EVENLY_BOOTSTRAP ? { bootstrap: JSON.parse(process.env.EVENLY_BOOTSTRAP) } : {}, onevent: (e, d) => { if (e === 'note') { say('note: ' + d.kind + ' ' + d.name); if (d.kind === 'knock') room.accept(d.who) } } })
  const back = asMia(); await room.signup({ n: 'Mia', age: 33, g: 'w', sk: 'x', want: 0, tags: [1], job: 'Teacher', q: 'Who is there?', bio: '', photos: [] }, area); back()
  room.S.invites.push({ s: secret('anna'), t: Date.now() }); room.save(true); room._doors(); say('Mia is ready')
  const a = await until('friends with the app', () => Object.keys(room.S.friends).find(f => room.S.friends[f].ok && room.S.chats[f]), 400); await room.say(a, 'Welcome!'); const sent = () => !Object.keys(room.S.chats[a].box).length
  await until('the app received the welcome', sent, 200); await until('the app wrote back', () => room.S.chats[a].m.some(x => x.s === 't' && x.m === 'Hello from the app'), 400)
  if (process.argv[4] === 'again') { await until('writing again', () => fs.existsSync('again'), 600); await room.say(a, 'Are you still there?'); await until('the app received it', sent, 300) }
  await room.close(); say('ALL OK'); process.exit(0)
}
main().catch(e => { say('FAILED: ' + e.message); process.exit(1) })
