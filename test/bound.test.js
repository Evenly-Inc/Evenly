// A phone that passes messages on can not read them. It can also not swap, repeat or redate them without being noticed.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert')
const Room = require('../core/room'); const c = require('../core/crypto'); const R = require('../core/records')
const ok = (m) => console.log('  ok ', m); const DAY = 864e5; let now = Date.now(); const dirs = []
const make = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bound-')); dirs.push(d); const r = new Room({ dir: d, now: () => now, fast: 50, swarm: { bootstrap: [] } }); r.open = async () => {}; r.sent = []; r._send = (con, m) => r.sent.push(m); r.direct = () => con; r._meet = () => {}; return r }
const con = { chats: new Map() }; const prof = (n) => ({ n, age: 30, g: 'w', sk: 'x', want: 0, tags: [], job: '', q: 'Tea?', bio: '', photos: [] })
const texts = (r, who) => r.S.chats[who].m.filter(x => x.s === 't').map(x => x.m)
const JPG = 'data:image/jpeg;base64,' + Buffer.from('a photo').toString('base64')

async function main () {
  R.BITS.m = 0; const Anna = make(); const Max = make(); await Anna.signup(prof('Anna'), 'x1', null); await Max.signup(prof('Max'), 'x1', null)
  const A = Anna.me.id; const M = Max.me.id; const ck = c.hex(c.random(32)); const chat = () => ({ fr: 1, ks: [ck], m: [], out: 0, in: 0, un: 0, t: now, end: 0, box: {}, p: {} })
  Anna.S.chats[M] = chat(); Max.S.chats[A] = chat(); Anna._expect(M); Max._expect(A)
  const say = async (from, to, m) => { from.sent = []; await from.say(to, m); return from.sent.find(x => x.a === 'mail').r }
  const give = (to, r) => { to.sent = []; to._mail(r, con); return to.sent.some(x => x.a === 'got') }

  const one = await say(Max, A, 'Station at 8'); assert(give(Anna, one)); const two = await say(Max, A, 'NO, do not come')
  // Mal has no keys. He puts the locked text of the first message under the tag of the second.
  assert(!give(Anna, { ...two, box: one.box })); assert.deepStrictEqual(texts(Anna, M), ['Station at 8']); assert(give(Anna, two)); assert.deepStrictEqual(texts(Anna, M), ['Station at 8', 'NO, do not come']); ok('one message can not take the place of another, and the real one still arrives')

  const mine = await say(Anna, M, 'I love you'); const three = await say(Max, A, 'Bye'); assert(!give(Anna, { ...three, box: mine.box })); assert(give(Anna, three)); ok('my own text can not be sent back to me as theirs')

  const four = await say(Max, A, 'Written now'); now += 5 * DAY; assert(give(Anna, { ...four, t: now })); assert.strictEqual(Anna.S.chats[M].m.at(-1).t, now - 5 * DAY); ok('the time is the time it was written, also with another date on the outside')

  Max.sent = []; Max.photo(A, JPG); const pic = Max.sent.find(x => x.a === 'photo'); Max._photo({ ...pic, who: A }); assert(!Max.S.chats[A].m.some(x => x.s === 't' && x.p)); Anna._photo(pic); assert(Anna.S.chats[M].m.at(-1).p); ok('nor can my own photo')

  // Something still on its way was locked by an older version. It is locked again, and then arrives.
  Max.sent = []; await Max.say(A, 'From before the update'); const i = Max.S.chats[A].out - 1; const o = Max.S.chats[A].box[i]; o.r = { ...o.r, box: c.lock(Max.keysOf(A)[0], { m: 'From before the update' }) }; delete o.v
  assert(!give(Anna, o.r)); Max.sent = []; await Max._deliver(A, i); assert(give(Anna, Max.sent.find(x => x.a === 'mail').r)); assert.strictEqual(texts(Anna, M).at(-1), 'From before the update'); ok('what an older version had locked is locked again and arrives')

  // A warning looks like any other message.
  const size = async (body) => { Max.sent = []; await Max._mailOut(A, body); const r = Max.sent.find(x => x.a === 'mail').r; assert(give(Anna, r)); assert(R.valid(r, Max.rm, now)); return r.box.length }
  const it = (w) => Array.from({ length: 16 }, () => [c.hex(c.random(32)), c.hex(c.random(8)), w]); const usual = await size({ m: 'Hi' })
  for (const b of [{ m: 'x'.repeat(1000) }, { m: 'Zoë 💛'.repeat(40) }, { k: 'warn', it: it(0) }, { k: 'warn', it: it(0.25) }, { k: 'intro', id: M, n: 'Someone', ok: 1 }]) assert.strictEqual(await size(b), usual)
  const long = await size({ m: '💛'.repeat(2500) }); assert(long > usual && long < 30000); assert.strictEqual(texts(Anna, M).at(-1), '💛'.repeat(2500)); assert(!('z' in Anna.S.chats[M].m.at(-1))); ok('a warning, an introduction and a short message have the same size, and the longest one still fits')

  // Someone uses a code. Mal copies the request and changes who invited them, which makes it look like someone else.
  R.BITS.q = 0; const s = '33'.repeat(16); Anna.S.invites.push({ s, t: now }); const Ben = c.identity(c.random(32), A); const q = { k: 'q', rm: '*', t: now, to: A, kh: Ben.kh, by: A, tag: Max._claim(s, Ben.kh, A), w: 0 }
  for (let n = 0; n < 6; n++) Anna._knock({ ...q, by: c.hex(c.random(32)) }); Anna._knock(q); assert.deepStrictEqual(Anna.S.invites.at(-1).asks.map(a => a.who), [Ben.id]); ok('a copied request with another name in it is not a request')

  // A photo for someone who is away waits on the sender's phone and goes as soon as the two phones are connected.
  const direct = Max.direct; Max.direct = () => null; Max.sent = []; Max.photo(A, JPG); assert(!Max.sent.some(x => x.a === 'photo')); assert(Max.state().chats.find(x => x.id === A).m.at(-1).wait); ok('a photo for someone who is away waits here and goes nowhere else')
  const n = Max.S.chats[A].m.length; Max.photo(A, JPG); const second = Max.S.chats[A].m.at(-1).p; assert(Max.unphoto(A, second)); assert.strictEqual(Max.S.chats[A].m.length, n); assert(!fs.existsSync(path.join(Max.dir, 'photos', second))); ok('a waiting photo can be taken back, and is then gone from the phone')
  Max.save(true) // the waiting photo is on disk as waiting
  const before = Anna.S.chats[M].m.length; Max.direct = direct; Max._photosOut(A); const late = Max.sent.filter(x => x.a === 'photo'); assert.strictEqual(late.length, 1); Anna._photo(late[0]); assert.strictEqual(Anna.S.chats[M].m.length, before + 1); assert.strictEqual(Anna.photoData(Anna.S.chats[M].m.at(-1).p), JPG)
  assert(!Max.state().chats.find(x => x.id === A).m.at(-1).wait); Max.sent = []; Max._photosOut(A); assert(!Max.sent.length); assert(!Max.unphoto(A, Max.S.chats[A].m.at(-1).p)); ok('it goes once when they are back')
  Max.save(true); const Max2 = new Room({ dir: Max.dir, now: () => now, fast: 50, swarm: { bootstrap: [] } }); Max2.sent = []; Max2._send = (con, m) => Max2.sent.push(m); Max2.direct = () => con
  assert(!Max2.S.chats[A].m.some(x => x.w)); Max2._photosOut(A); assert(!Max2.sent.length); ok('and not again after the app was closed and opened')

  // The receiver confirms a photo. Until then the sender keeps it and sends it again on the next connection.
  con.rcpt = 1; const lastOf = (r, who) => r.S.chats[who].m.at(-1); const photos = (r) => r.sent.filter(x => x.a === 'photo')
  Max.sent = []; Max.photo(A, JPG); assert.strictEqual(photos(Max).length, 1); assert(lastOf(Max, A).w && lastOf(Max, A).out); Max._photosOut(A); assert.strictEqual(photos(Max).length, 1); ok('a photo that left stays waiting until the other phone says it has it')
  assert(!Max.unphoto(A, lastOf(Max, A).p)); delete con.pout; Max._photosOut(A); assert.strictEqual(photos(Max).length, 2); ok('lost on the way: it goes again on the next connection, and can no longer be taken back')
  const had = Anna.S.chats[M].m.length; Anna.sent = []; Anna._photo(photos(Max)[1]); Anna._photo(photos(Max)[0]); assert.strictEqual(Anna.S.chats[M].m.length, had + 1); const gots = Anna.sent.filter(x => x.a === 'pgot'); assert.strictEqual(gots.length, 2); ok('a second copy is not a second photo, and is confirmed again')
  Max._photoGot({ ...gots[0], who: A, box: photos(Max)[0].box }); assert(lastOf(Max, A).w); Max._photoGot({ ...gots[0], who: A }); assert(!lastOf(Max, A).w && !lastOf(Max, A).out); delete con.pout; Max.sent = []; Max._photosOut(A); assert(!photos(Max).length); ok('after the confirmation it is done, and something else can not pass for a confirmation')
  // The app stops right after a photo left. On disk it must already say that it left, so it can not be taken back.
  Max.direct = () => null; Max.photo(A, JPG); Max.save(true); Max.direct = direct; delete con.pout; Max.sent = []; Max._photosOut(A); assert.strictEqual(photos(Max).length, 1)
  const Max3 = new Room({ dir: Max.dir, now: () => now, fast: 50, swarm: { bootstrap: [] } }); assert(Max3.S.chats[A].m.at(-1).out); assert(!Max3.unphoto(A, Max3.S.chats[A].m.at(-1).p)); ok('that it left is on disk before it leaves, also when the app stops in that moment')
  const write = Max._write; Max.direct = () => null; Max.photo(A, JPG); Max.save(true); Max.direct = direct; delete con.pout; Max.sent = []; Max._write = () => { throw Error('disk full') }; Max._photosOut(A); Max._write = write; assert.strictEqual(photos(Max).length, Max.S.chats[A].m.filter(x => x.w && x.out).length); assert(lastOf(Max, A).w && !lastOf(Max, A).out); ok('if that can not be written, the photo does not leave')
  // The receiver can not save. Then nothing stays and nothing is confirmed, also not for the same photo again; when saving works it is confirmed.
  delete con.pout; Max.sent = []; Max._photosOut(A); const again = photos(Max).at(-1); const keep = Anna._write; const rows = Anna.S.chats[M].m.length; const unread = Anna.S.chats[M].un
  Anna.sent = []; Anna._write = () => { throw Error('disk full') }; Anna._photo(again); Anna._photo(again); assert(!Anna.sent.some(x => x.a === 'pgot')); assert.strictEqual(Anna.S.chats[M].m.length, rows); assert.strictEqual(Anna.S.chats[M].un, unread); ok('a photo that could not be saved is not confirmed, also not the second time')
  Anna._write = keep; Anna._photo(again); assert.strictEqual(Anna.sent.filter(x => x.a === 'pgot').length, 1); assert.strictEqual(Anna.S.chats[M].m.length, rows + 1); const gone = Anna.S.chats[M].m.at(-1).p; fs.unlinkSync(path.join(Anna.dir, 'photos', gone)); Anna.sent = []; Anna._write = () => { throw Error('disk full') }; Anna._photo(again); assert(!Anna.sent.length); Anna._write = keep; Anna._photo(again); assert.strictEqual(Anna.sent.filter(x => x.a === 'pgot').length, 1); assert.strictEqual(Anna.photoData(gone), JPG); assert.strictEqual(Anna.S.chats[M].m.length, rows + 1); ok('a row whose photo file is gone gets the photo back from the next copy, and is confirmed only then')
  // Half a save: the file of the chat is written, the rest fails. After the next try the phone must hold, also after a restart, one row with a photo that is there.
  Max.direct = () => null; Max.photo(A, JPG); Max.save(true); Max.direct = direct; delete con.pout; Max.sent = []; Max._photosOut(A); const half = photos(Max).at(-1); const n0 = Anna.S.chats[M].m.length; const un0 = Anna.S.chats[M].un
  Anna.sent = []; Anna._write = (f, v) => { if (f === 'me.json') throw Error('disk full'); keep.call(Anna, f, v) }; Anna._photo(half); assert(!Anna.sent.length); Anna._write = keep; Anna._photo(half); assert.strictEqual(Anna.sent.filter(x => x.a === 'pgot').length, 1)
  const Anna3 = new Room({ dir: Anna.dir, now: () => now, fast: 50, swarm: { bootstrap: [] } }); const row = Anna3.S.chats[M].m.at(-1); assert.strictEqual(Anna3.S.chats[M].m.length, n0 + 1); assert.strictEqual(Anna3.S.chats[M].un, un0 + 1); assert.strictEqual(Anna3.photoData(row.p), JPG); ok('after half a save and a second try, a restart finds one photo, and it is there')
  delete con.rcpt; delete con.pout

  // A photo that opens once. It only goes to a phone that says it knows such photos, is erased on both phones, and the sender hears when it was opened.
  const sentOne = () => Max.S.chats[A].m.at(-1); const file = (r, id) => fs.existsSync(path.join(r.dir, 'photos', id)); const fresh = () => { delete con.pout; Max.sent = []; Anna.sent = [] }
  for (const m of Max.S.chats[A].m) { delete m.w; delete m.out } // nothing from the parts above is still waiting
  fresh(); Max.photo(A, JPG, true); assert(!Max.sent.length && sentOne().w && sentOne().old); ok('a photo that opens once waits when the other phone has an older version')
  con.once = 1; con.rcpt = 1; Max._photosOut(A); const once = Max.sent.find(x => x.a === 'photo'); assert(once && sentOne().w && sentOne().out && !sentOne().old && file(Max, sentOne().p)); ok('it goes when their phone knows it, and the sender keeps it until it is there')
  Anna._photo(once); const hers = Anna.S.chats[M].m.at(-1); assert(hers.o === 1 && file(Anna, hers.p)); assert.strictEqual(Anna.state().chats.find(x => x.id === M).m.at(-1).o, 1)
  Max._photoGot({ ...Anna.sent.find(x => x.a === 'pgot'), who: A }); assert(!sentOne().w && sentOne().o === 1 && !file(Max, sentOne().p)); ok('when it is there, the sender keeps no copy')
  Anna.sent = []; assert.strictEqual(Anna.once(M, hers.p), JPG); assert(!file(Anna, hers.p) && hers.o === 2); assert.strictEqual(Anna.once(M, hers.p), null); ok('it opens one time and is then gone from the phone')
  const seen = Anna.sent.find(x => x.a === 'seen'); Max._onceIn({ ...seen, who: A }); assert.strictEqual(sentOne().o, 2); ok('the sender sees that it was opened')
  Max._onceIn({ ...seen, who: A, a: 'shot' }); assert(!sentOne().shot); Anna.sent = []; Anna.shot(M); const shot = Anna.sent.find(x => x.a === 'shot'); Max._onceIn({ ...shot, who: A }); assert(sentOne().shot && /screenshot/.test(sentOne().m)); Max._onceIn({ ...shot, who: A, box: seen.box }); ok('a screenshot is told to the sender, and one kind of notice can not pass for the other')
  fresh(); Max.photo(A, JPG, true); const lost = sentOne().p; Anna._photo(Max.sent.find(x => x.a === 'photo')); Anna.sent = []; Anna.once(M, Anna.S.chats[M].m.at(-1).p); Max._onceIn({ ...Anna.sent.find(x => x.a === 'seen'), who: A }); assert(sentOne().o === 2 && !sentOne().w && !file(Max, lost)); ok('if only the news that it was opened comes through, the sender knows it arrived too')
  fresh(); Max.photo(A, JPG, 3); Anna._photo(Max.sent.find(x => x.a === 'photo')); assert.strictEqual(Anna.state().chats.find(x => x.id === M).m.at(-1).sec, 3); fresh(); Max.photo(A, JPG, 9999); assert(!sentOne().sec); ok('the sender can say how many seconds it stays open')
  // Words with a photo. They belong to it, and go when it goes.
  const sentPic = () => Max.sent.find(x => x.a === 'photo'); const hersNow = () => Anna.S.chats[M].m.at(-1); const arrived = () => Max._photoGot({ ...Anna.sent.find(x => x.a === 'pgot'), who: A }); const onDisk = (r, who, t) => { r.save(true); return fs.readFileSync(path.join(r.dir, 'chats', who), 'utf8').includes(t) }
  for (const m of Max.S.chats[A].m) { delete m.w; delete m.out }
  fresh(); Max.photo(A, JPG, true, 'only you'); assert(!sentPic() && sentOne().old); ok('a photo that opens once with words waits when the other phone does not know words with a photo')
  const rows3 = Max.S.chats[A].m.length; const p3 = sentOne().p; assert(Max.unphoto(A, p3) && Max.S.chats[A].m.length === rows3 - 1 && !file(Max, p3) && !onDisk(Max, A, 'only you')); Max.photo(A, JPG, true, 'only you'); ok('while it waits it can be taken back, with its words')
  con.words = 1; Max._photosOut(A); Anna._photo(sentPic()); assert(hersNow().c === 'only you' && hersNow().o === 1 && sentOne().c === 'only you'); arrived(); assert(!sentOne().c && !onDisk(Max, A, 'only you')); ok('when it is there, the sender keeps no words either')
  const backup = require('../core/backup'); const inFile = JSON.stringify(backup.read(backup.make(Anna, 'long password'), 'long password').S.chats[M].m); assert(!inFile.includes('only you') && hersNow().c === 'only you'); ok('words with a photo that opens once are not in a backup')
  const put = Anna._write; Anna._write = (f, v) => { if (f.startsWith('chats/')) throw Error('disk full'); put.call(Anna, f, v) }; assert.throws(() => Anna.once(M, hersNow().p)); assert(hersNow().o === 1 && hersNow().c === 'only you'); Anna._write = put
  assert.strictEqual(Anna.once(M, hersNow().p), JPG); assert(!hersNow().c && !onDisk(Anna, M, 'only you')); ok('after it was opened the words are gone from the phone too, and not before that is saved')
  fresh(); Max.photo(A, JPG, null, '  my cat '); Anna._photo(sentPic()); arrived(); assert(sentOne().c === 'my cat' && hersNow().c === 'my cat' && !hersNow().o && onDisk(Anna, M, 'my cat')); ok('words with a normal photo stay with it on both phones')
  delete con.words; fresh(); Max.photo(A, JPG, null, 'my dog'); const two2 = Max.S.chats[A].m.slice(-2); assert(two2[0].p && !two2[0].c && two2[1].m === 'my dog'); Anna._photo(sentPic()); assert(!hersNow().c); await new Promise(resolve => setTimeout(resolve, 20)); assert(give(Anna, Max.sent.find(x => x.a === 'mail').r)); assert.strictEqual(hersNow().m, 'my dog'); ok('to an older phone the words go as a message after the photo')
  fresh(); Max.photo(A, JPG, null, { a: 1 }); assert(!sentOne().c); ok('words that are no text are left out')
  delete con.once; delete con.rcpt; delete con.pout

  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); console.log('bound: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
