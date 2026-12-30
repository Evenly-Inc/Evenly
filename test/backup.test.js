// A backup: everything that matters comes back on another phone, and without the password nothing does.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert')
const createTestnet = require('hyperdht/testnet'); const Room = require('../core/room'); const B = require('../core/backup'); const c = require('../core/crypto'); const ok = (m) => console.log('  ok ', m)
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'backup-')); const now = Date.now()
const make = (dir) => new Room({ dir, now: () => now, swarm: { bootstrap: [] } })
const DAY = 864e5; const rest = (ms) => new Promise(resolve => setTimeout(resolve, ms))
const until = async (what, f, ms = 30000) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw Error('timed out: ' + what); await new Promise(resolve => setTimeout(resolve, 50)) } }
const PIC = 'data:image/jpeg;base64,' + Buffer.from('a photo of Nora').toString('base64')

async function main () {
  const d1 = tmp(); const a = make(d1); a.open = async () => {} // no network needed here
  await a.signup({ n: 'Nora', age: 31, g: 'w', sk: 'm', want: 0, tags: [], job: '', q: 'Tea?', bio: '', photos: [PIC] }, 'test-city', null)
  const friend = 'ab'.repeat(32); const chat = 'cd'.repeat(32)
  a.S.friends[friend] = { t: now, ck: '11'.repeat(32), ok: 1 }; a.S.blocked.push('ef'.repeat(32)); a.S.skipped = { ['12'.repeat(32)]: now }
  a.S.chats[chat] = { fr: 0, ks: ['22'.repeat(32)], m: [{ s: 'me', m: 'Hello there', t: now, i: 2 }, { s: 'me', m: 'On its way', t: now, i: 4 }], out: 5, in: 0, un: 0, t: now, end: 0, box: { 4: { t: now - 9, body: { m: 'On its way' }, pre: 'ab', r: { k: 'm' } } } }
  a.S.invites.push({ s: '33'.repeat(16), t: now }, { s: '44'.repeat(16), t: now, who: friend, at: now })
  const file = B.make(a, 'correct horse battery'); const pic = a.S.profile.ph[0]

  assert(!file.includes('Nora') && !file.includes(a.S.seed) && !file.includes('Hello there') && !file.includes(friend)); ok('nothing in the file can be read without the password')
  assert.strictEqual(B.read(file, 'correct horse batterx'), null); assert.strictEqual(B.read(file.replace(/.{8}"}$/, 'AAAAAAAA"}'), 'correct horse battery'), null); assert.strictEqual(B.read('not a backup', 'x'), null)
  assert.strictEqual(B.read(JSON.stringify({ ...JSON.parse(file), mem: 2 ** 40 }), 'correct horse battery'), null); ok('a wrong password, a damaged file and a made-up file are refused')
  assert.throws(() => B.make(a, 'short'), /at least 8/); assert.throws(() => B.restore(d1, file, 'correct horse battery'), /already an account/); ok('a short password is refused, and a backup never goes over an account')
  assert.notStrictEqual(JSON.parse(B.make(a, 'correct horse battery')).salt, JSON.parse(file).salt); ok('every backup is locked in its own way')

  { // a stop halfway, for example on a full phone, and a file that got damaged
    const d = tmp(); const me = path.join(d, 'me.json'); const write = fs.writeFileSync; let full = true
    fs.writeFileSync = (f, text, ...x) => { if (full && String(f).startsWith(me)) { write(f, String(text).slice(0, 100), ...x); throw Object.assign(Error('ENOSPC: no space left on device'), { code: 'ENOSPC' }) } return write(f, text, ...x) }
    try { assert.throws(() => B.restore(d, file, 'correct horse battery', now + 5), /ENOSPC/) } finally { fs.writeFileSync = write }
    assert.deepStrictEqual(fs.readdirSync(d).filter(f => f.startsWith('me.json')), []); B.restore(d, file, 'correct horse battery', now + 5); assert.strictEqual(make(d).me.id, a.me.id); ok('a backup that stopped halfway can be put back again')
    write(me, fs.readFileSync(me, 'utf8').slice(0, 300)); assert(!make(d).S); B.restore(d, file, 'correct horse battery', now + 5); assert.strictEqual(make(d).me.id, a.me.id); ok('a backup can be put back when the file with the account is damaged')
    const read = fs.readFileSync; const good = read(me, 'utf8'); fs.readFileSync = (f, ...x) => { if (f === me) throw Object.assign(Error('EIO'), { code: 'EIO' }); return read(f, ...x) }
    try { assert.throws(() => B.restore(d, file, 'correct horse battery', now + 5), /could not be read/) } finally { fs.readFileSync = read }
    assert.strictEqual(read(me, 'utf8'), good); ok('a file that can not be read for a moment is left alone'); fs.rmSync(d, { recursive: true, force: true })
  }

  const d2 = tmp(); assert.throws(() => B.restore(d2, file, 'wrong password'), /did not work/); assert(!fs.existsSync(path.join(d2, 'me.json')))
  assert.throws(() => B.restore(d2, file, 'correct horse battery', now - 864e5), /date or time/); assert(!fs.existsSync(path.join(d2, 'me.json')))
  B.restore(d2, file, ' correct horse battery ', now + 5); const b = make(d2)
  assert.strictEqual(b.me.id, a.me.id); assert.deepStrictEqual(b.S.profile, a.S.profile); assert.deepStrictEqual(b.S.friends, a.S.friends); assert.deepStrictEqual(b.S.blocked, a.S.blocked); assert.deepStrictEqual(b.S.skipped, a.S.skipped)
  const was = a.S.chats[chat]; const is = b.S.chats[chat]; assert.deepStrictEqual(is.m, [{ s: 'me', m: 'Hello there', t: now }, { s: 'me', m: 'On its way', t: now, i: 0 }]); assert.deepStrictEqual(is.old, was.ks); assert(is.ks.length === 1 && !was.ks.includes(is.ks[0])); assert.deepStrictEqual([is.in, is.out, is.re], [0, 1, now + 5]); assert.deepStrictEqual(is.box, { 0: { t: now + 5, body: { m: 'On its way' } } }); assert.strictEqual(fs.readFileSync(path.join(d2, 'pics', pic), 'utf8'), fs.readFileSync(path.join(d1, 'pics', pic), 'utf8'))
  ok('on another phone the same person comes back, with profile, photo, friends, chats and blocks')
  assert.deepStrictEqual(b.S.invites, [{ s: '44'.repeat(16), t: now, who: friend, at: now }]); assert.strictEqual(b.S.restored, now + 5); assert(!('since' in b.S)); assert.notStrictEqual(b.S.nk, a.S.nk); ok('codes that were still open are gone, the phone remembers that it came from a backup, and it collects people again from the start')
  ok('what I wrote and was still on its way is kept, and goes again from number 0')

  /* cards of the lost phone can come in any order, and an older one can be the first */
  const card = (t, fr) => c.sign({ k: 'f', rm: '*', t, pk: a.me.id, keys: a.me.keys, by: a.me.by, n: 'Nora', fr: [...fr].sort() }, a.me)
  const carl = '56'.repeat(32); const dan = '78'.repeat(32); const ed = '90'.repeat(32); const cards = [card(now + 1, [friend]), card(now + 2 * DAY, [friend, carl])]; const con = { budget: 1e9, chats: new Map() }
  for (const order of [[1, 0], [0, 1]]) {
    const d = tmp(); let at = now + 3 * DAY; B.restore(d, file, 'correct horse battery', at); const r = new Room({ dir: d, now: () => at, swarm: { bootstrap: [] } }); const mine = () => r.get('f:' + a.me.id)
    for (const i of order) r.put(cards[i], con)
    assert.deepStrictEqual(r.S.lost, [carl]); assert(r.unsure() && r._holding() && mine().t < r.S.restored) // nothing written yet
    r._answered('one'); r._answered('one'); assert(r._holding()); at += 36e5 - 1; r._settle(); assert(r._holding()); at += 1; r._settle(); assert(!r._holding() && r.unsure())
    assert(mine().fr.includes(carl))
    assert.strictEqual(r.put(card(now + 2 * DAY + 5, [friend, carl, dan]), con), 'new'); assert.deepStrictEqual(r.S.lost, [carl, dan])
    r.notfriend(dan); assert(mine().t >= r.S.restored && !mine().fr.includes(dan) && mine().fr.includes(carl)) // now there is a card of this phone
    assert.strictEqual(r.put(card(now + 2 * DAY + 9, [friend, carl, dan, ed]), con), 'old'); assert.deepStrictEqual(r.S.lost, [carl, ed]) // a card of the lost phone still counts after it, and a no stays a no
    const fake = { ...card(now + 2 * DAY + 12, [friend]), fr: [friend, '9a'.repeat(32)] }; r.put(fake, con); assert.deepStrictEqual(r.S.lost, [carl, ed])
    const d3 = tmp(); B.restore(d3, file, 'correct horse battery', at); const q = new Room({ dir: d3, now: () => at, swarm: { bootstrap: [] } }); q._answered('1'); q._answered('2'); assert(q._holding()); q._answered('3'); assert(!q._holding())
    for (const x of [d, d3]) fs.rmSync(x, { recursive: true, force: true })
  }
  ok('after a backup the phone waits for three phones, or one and an hour, before it writes a card; an older card first does not hide a friend')
  for (const d of [d1, d2]) fs.rmSync(d, { recursive: true, force: true })

  /* through the door the screens use */
  {
    const start = require('../core/api'); const got = []; const dirA = tmp(); const dirB = tmp(); let n = 0
    const call = async (api, cmd, ...args) => { const id = ++n; await api.handle({ id, cmd, args }); return got.find(x => x.re === id) }
    const one = start({ dir: dirA, swarm: { bootstrap: [] } }, x => got.push(x)); const two = start({ dir: dirB, swarm: { bootstrap: [] } }, x => got.push(x))
    await call(one, 'signup', { n: 'Olga', age: 40, g: 'w', sk: 'x', want: 0, tags: [], job: '', q: '', bio: '', photos: [] }, 'test-city', null)
    assert.match((await call(one, 'backup', 'short')).err, /at least 8/); const made = (await call(one, 'backup', 'correct horse battery')).ok; assert.strictEqual(JSON.parse(made).evenly, 'backup')
    assert.match((await call(one, 'restore', made, 'correct horse battery')).err, /already an account/)
    assert.match((await call(two, 'restore', made, 'wrong password')).err, /did not work/); assert(!two.room.S)
    const back = await call(two, 'restore', made, 'correct horse battery'); assert.strictEqual(back.err, undefined); assert.strictEqual(two.room.me.id, one.room.me.id)
    const st = two.room.state(); assert.strictEqual(st.me.n, 'Olga'); assert.deepStrictEqual(st.back, { lost: [], wait: 1 })
    await one.room.close(); await two.room.close(); for (const d of [dirA, dirB]) fs.rmSync(d, { recursive: true, force: true })
    ok('the screens can make a backup and put one back; a wrong password leaves the phone as it was')
  }

  /* with real phones: chats go on after a backup was put back */
  const net = await createTestnet(10); const root = tmp(); const all = []
  let skew = 0; const clock = () => Date.now() + skew
  const live = (n, d = n) => { const r = new Room({ dir: path.join(root, d), now: clock, fast: 6, swarm: { bootstrap: net.bootstrap }, onevent: (e, x) => { if (e === 'note' && x.kind === 'knock') r.accept(x.who) } }); all.push(r); return r }
  const prof = (n, g, sk) => ({ n, age: 30, g, sk, want: 0, tags: [1], job: '', q: 'What do you cook?', bio: '', photos: [] }); const has = (r, who, text) => r.S.chats[who]?.m.some(x => x.m === text)
  const Max = live('Max'); await Max.signup(prof('Max', 'm', 'x'), 'x1'); const join = async (n, g, sk) => { const r = live(n); await r.signup(prof(n, g, sk), 'x1', Max.invite()); await until(n, () => r.inside()); return r }
  const Anna = await join('Anna', 'w', 'm'); const Ben = await join('Ben', 'm', 'w'); const A = Anna.me.id; const Bn = Ben.me.id; const M = Max.me.id
  await until('see', () => Ben.state().people.some(p => p.id === A) && Anna.store.has('p:' + Bn)); await Ben.hello(A, 'Hi'); const first = await until('first', () => Object.values(Anna.S.inbox)[0]); Anna.answer(first.id, 'Hello Ben'); await until('answer', () => has(Ben, A, 'Hello Ben'))
  await until('friends', () => Max.S.chats[A] && Anna.S.chats[M]); await Max.say(A, 'Welcome'); await until('welcome', () => has(Anna, M, 'Welcome')); Max.digits(A); Max.checked(A, true); assert(Max.S.friends[A].sure)
  const way = Anna.say(Bn, 'Still on its way'); const text = B.make(Anna, 'correct horse battery'); await way // the backup holds it as not yet arrived
  await Ben.say(A, 'After one'); await Anna.say(Bn, 'After two'); await Ben.say(A, 'After three'); await until('after', () => has(Anna, Bn, 'After three') && has(Ben, A, 'After two') && !Object.keys(Ben.S.chats[A].box).length) // the backup is now behind
  skew += 2 * DAY; const Carl = live('Carl'); await Carl.signup(prof('Carl', 'm', 'w'), 'x1', Anna.invite()); const C = Carl.me.id; await until('Carl in', () => Carl.inside() && Anna.S.friends[C]?.ok && Carl.S.friends[A]?.ok, 60000) // a friend and an invitation the backup does not know
  await Anna.close(); await until('gone', () => !Ben.direct(A) && !Max.direct(A) && !Carl.direct(A)); await Ben.say(A, 'While you were away'); await Max.say(A, 'Lost your phone?')
  B.restore(path.join(root, 'new'), text, 'correct horse battery', clock()); const Anna2 = live('Anna', 'new'); await Anna2.open(); assert.strictEqual(Anna2.me.id, A); assert(Anna2.unsure() && !Anna2.S.friends[C] && !(Anna2.get('f:' + A)?.t >= Anna2.S.restored))
  await until('Ben hears', () => Ben.S.chats[A].m.some(x => /put back a backup/.test(x.m))); await until('waiting ones', () => has(Anna2, Bn, 'While you were away') && has(Anna2, M, 'Lost your phone?')); ok('after a backup is put back, what was still waiting arrives')
  await Anna2.say(Bn, 'I am back'); await Ben.say(A, 'Good to see you'); await until('both ways', () => has(Ben, A, 'I am back') && has(Anna2, Bn, 'Good to see you')); await until('again', () => Ben.S.chats[A].m.filter(x => x.m === 'Still on its way').length === 2 && !Object.keys(Anna2.S.chats[Bn].box).length); assert.strictEqual(Ben.S.chats[A].m.filter(x => x.m === 'While you were away').length, 1); ok('and the chat goes on in both directions; what the backup held as on its way is sent again')
  await until('Max hears', () => Max.S.chats[A].m.some(x => /Compare your numbers again/.test(x.m))); assert(!Max.S.friends[A].sure); assert(Max.S.friends[A]); ok('a friend hears it, and has to compare numbers again')
  await until('letters done', () => Object.values(Anna2.S.chats).every(x => !x.again || x.again.done)); const old = Ben.S.chats[A].re; Ben._restarted({ pk: A, ck: 'ee'.repeat(32), t: old - 1 }); assert.notStrictEqual(Ben.S.chats[A].ks[0], 'ee'.repeat(32)); ok('an old letter can not turn a chat back')
  Ben.wrap(A); Ben._startChat(A, [{ s: 'n', m: 'Again.' }], ['aa'.repeat(32)]); Ben._restarted({ pk: A, ck: 'ee'.repeat(32), t: old }); assert.deepStrictEqual(Ben.S.chats[A].ks, ['aa'.repeat(32)]); ok('also not a chat that began after that letter')
  Ben._restarted({ pk: A, ck: 'ee'.repeat(32), t: clock() + 864e5 }); assert.deepStrictEqual(Ben.S.chats[A].ks, ['aa'.repeat(32)]); Ben._restarted({ pk: A, ck: 'dd'.repeat(32), t: clock() + 1 }); /* the chat may have begun in this same millisecond */ assert.deepStrictEqual(Ben.S.chats[A].ks, ['dd'.repeat(32)]); ok('a letter with a date that still has to come is ignored, and a real one after it still counts')
  await until('lost friend', () => Anna2.state().back.lost.some(p => p.id === C && p.n === 'Carl')); await until('own invitation', () => Anna2.S.invites.some(i => i.v && i.who === C)); await until('sure', () => !Anna2.unsure())
  assert(Anna2.get('f:' + A).fr.includes(C) && Carl.get('f:' + A).fr.includes(C)); ok('a friend from after the backup is proposed again, and stays on the card until then')
  Anna2.refriend(C); await until('Carl hears', () => Carl.S.chats[A].m.some(x => /put back a backup/.test(x.m))); await Anna2.say(C, 'Hi again'); await Carl.say(A, 'There you are'); await until('again both ways', () => has(Carl, A, 'Hi again') && has(Anna2, C, 'There you are')); assert.deepStrictEqual(Anna2.state().back.lost, []); ok('and after a yes they chat again')
  const Dee = live('Dee'); await Dee.signup(prof('Dee', 'w', 'm'), 'x1', Anna2.invite()); await until('Dee in', () => Dee.inside(), 60000); const nrs = Anna2.S.invites.filter(i => i.v).map(i => i.v.n).sort(); assert.deepStrictEqual(nrs, [0, 9]); await rest(1500); assert(all.every(r => r.closed || r.shown(A) || r.me.id === A))
  ok('an invitation given after the backup is found, so the next one gets a new number')
  for (const r of all) await r.close(); await net.destroy(); fs.rmSync(root, { recursive: true, force: true }); console.log('backup: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
