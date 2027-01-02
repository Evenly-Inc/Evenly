// Real Hyperswarm nodes over a real (local) DHT. Nothing is mocked.
const createTestnet = require('hyperdht/testnet')
const assert = require('assert'); const os = require('os'); const fs = require('fs'); const path = require('path')
const G = require('./gif-made'); const Room = require('../core/room'); const c = require('../core/crypto'); const R = require('../core/records'); const start = require('../core/api')
Object.assign(require('../core/trust').RULE, { first: 3, monthly: 1, wait: 3 * R.DAY }) // tighter than in the app, so the test meets the edges quickly
const rest = (ms) => new Promise(resolve => setTimeout(resolve, ms))
const until = async (what, f, ms = 30000) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw Error('timed out: ' + what); await rest(50) } }
const ok = (s) => console.log('  ok  ' + s)
const pic = (n) => 'data:image/jpeg;base64,' + Buffer.from(n.repeat(300)).toString('base64')
const prof = (n, g, sk, tags = [1, 2, 3]) => ({ n, age: 30, g, sk, want: 0, tags, job: 'Baker', q: 'What do you cook?', bio: '', photos: [pic(n)] })

async function main () {
  const net = await createTestnet(10); const root = fs.mkdtempSync(path.join(os.tmpdir(), 'evenly-')); const all = []; let clock = 0
  const opts = { swarm: { bootstrap: net.bootstrap }, fast: 6, now: () => Date.now() + clock }
  const make = (name, extra) => { const r = new Room({ dir: path.join(root, name), ...opts, onevent: (e, d) => { if (e === 'note') { r.notes.push(d.kind); if (d.kind === 'knock' && !r.strict) r.accept(d.who) } }, ...extra }); r.notes = []; all.push(r); return r }
  const see = (r, id) => r.state().people.find(p => p.id === id)
  const join = async (name, g, sk, by, city = 'test-city') => { const r = make(name); await r.signup(prof(name, g, sk), city, by && by.invite()); if (by) await until(name + ' let in', () => r.inside() && by.linked(r.me.id)); return r }

  const last = (r, id) => r.S.chats[id]?.m.at(-1).m; const chatOf = (r, id) => r.state().chats.find(x => x.id === id)

  /* joining */
  const Max = await join('Max', 'm', 'x'); const code = Max.invite()
  const Anna = make('Anna'); const A0 = Anna; await Anna.signup(prof('Anna', 'w', 'm'), 'test-city', 'Hey! Install Evenly and paste this: ' + code + ' See you there'); const A = Anna.me.id
  await until('let in', () => Anna.inside() && Max.linked(A)); ok('an invitation lets a friend in')
  await until('friends', () => Max.S.chats[A]?.fr && Anna.S.chats[Max.me.id]?.fr); await Max.say(A, 'Welcome!'); await until('friend chat', () => last(Anna, Max.me.id) === 'Welcome!'); assert.strictEqual(Anna.openChats(), 0); ok('you and the friend who invited you can chat, and it takes no dating place')
  const again = make('Copy'); await again.signup(prof('Copy', 'm', 'w'), 'test-city', code); await rest(2500); assert(!again.inside()); ok('a code works once')
  const Ben = await join('Ben', 'm', 'w', Max); const Carl = await join('Carl', 'm', 'w', Max); await until('see', () => see(Ben, A) && see(Anna, Ben.me.id)); ok('two people invited by the same friend can meet')
  const Zoe = make('Zoe'); await Zoe.signup(prof('Zoe', 'w', 'm'), 'test-city'); await until('stranger near', () => Ben.store.has('p:' + Zoe.me.id)); assert(!see(Ben, Zoe.me.id) && !see(Zoe, Ben.me.id)); ok('someone without an invitation stays invisible')
  const Four = make('Four'); await Four.signup(prof('Four', 'm', 'w'), 'test-city', Max.invite()); await until('no room', () => Max.notes.includes('noroom')); assert(!Four.inside()); const Soon = make('Soon'); await Soon.signup(prof('Soon', 'm', 'w'), 'test-city', Ben.invite()); await until('too soon', () => Ben.notes.includes('noroom')); assert(!Soon.inside()); ok('three invitations each, and newcomers wait three days')
  clock = 4 * R.DAY; for (const r of all) r._tick()
  await until('refreshed', () => all.every(r => r.get('p:' + r.me.id)?.t > Date.now() + 3 * R.DAY)); await until('soon in', () => Soon.inside()); ok('a waiting friend gets in by itself once it is allowed')
  const Eli = await join('Eli', 'm', 'w', Ben); const Finn = await join('Finn', 'm', 'w', Ben); const Gus = await join('Gus', 'm', 'w', Carl); const Dov = await join('Dov', 'm', 'w', Carl)
  const group = [Max, Anna, Ben, Carl, Dov, Eli, Finn, Gus]
  for (const r of group) await until('all linked', () => group.every(q => q === r || (r.linked(q.me.id) && r.store.has('s:' + q.me.id) && r.store.has('f:' + q.me.id))))
  assert.strictEqual(Ben.state().people.length, 1); assert.strictEqual(Max.state().people.length, 0); ok('people see those they could meet, and someone who is not dating is not shown')

  /* handshakes */
  const B0 = Ben.me.id
  assert.strictEqual(Gus.steps(A), 3); assert.strictEqual(Eli.steps(Gus.me.id), 4); assert.deepStrictEqual(Gus.state().within, [0, 0, 1, 1, 1, 1, 1])
  await Gus.setPrefs({ min: 18, max: 120, steps: 2 }); assert(!see(Gus, A)); await until('both ways', () => !see(Anna, Gus.me.id)); ok('looking within two handshakes hides someone three away, for both of them')
  await Gus.addFriend(Max.invite()); await until('new friends', () => Gus.S.friends[Max.me.id]?.ok && Max.S.friends[Gus.me.id]?.ok); await until('closer', () => Gus.steps(A) === 2 && see(Gus, A) && see(Anna, Gus.me.id)); await until('told', () => Gus.notes.includes('reach')); assert.strictEqual(Max.state().circle.left, 0); ok('adding a friend with a code brings their world closer, and costs no invitation')
  await Gus.setPrefs({ min: 18, max: 120, steps: 6 }); await until('wide again', () => see(Dov, A) && Anna.get('p:' + Gus.me.id).rd === 6)
  const lie = c.sign({ k: 'f', rm: '*', t: Dov.now() + 5, pk: Dov.me.id, keys: Dov.me.keys, by: Dov.me.by, n: 'Dov', fr: [A, Carl.me.id].sort() }, Dov.me); Dov.put(lie); await rest(800); assert.strictEqual(Finn.steps(Dov.me.id), 4); assert.strictEqual(Dov.steps(A), 3); ok('claiming a friendship alone does not count')

  /* who is it really */
  Gus.strict = 1; const gc = Gus.invite();
  await Dov.addFriend(gc); await until('Dov asks', () => Gus.state().circle.knocks.length === 1); const at = Finn.notes.length; await Finn.addFriend(gc); await until('Finn hears', () => Finn.notes.slice(at).includes('code')); const twice = Finn.notes.length; await Finn.addFriend(gc); await until('Finn tries it again and hears it again', () => Finn.notes.slice(twice).includes('code')); const k1 = Gus.state().circle.knocks
  assert.deepStrictEqual(k1.map(x => x.n + x.more + x.nw), ['Dov10']); assert(!Gus.S.friends[Dov.me.id] && !Finn.S.adds.length); ok('a code only asks, and only the first one who uses it. The second hears that it was used, and you hear that someone else tried')
  Gus.refuse(Finn.me.id); Gus.accept(Dov.me.id); await until('only Dov', () => Dov.S.friends[Gus.me.id]?.ok && Gus.S.friends[Dov.me.id]?.ok); await rest(500); assert(!Finn.S.friends[Gus.me.id]); Gus.strict = 0; Gus.S.blocked = []; Gus.save(); ok('you choose who it was, and the other one stays out')
  assert.strictEqual(Dov.digits(Gus.me.id), Gus.digits(Dov.me.id)); assert(/^\d{24}$/.test(Gus.digits(Dov.me.id))); assert.notStrictEqual(Gus.digits(Dov.me.id), Gus.digits(Max.me.id)); Dov.checked(Gus.me.id, true); assert.strictEqual(chatOf(Dov, Gus.me.id).sure, 1); ok('two friends see the same digits to compare, and can mark each other as checked')
  Gus.unfriend(Dov.me.id); await until('ended', () => !Dov.S.friends[Gus.me.id])

  /* friends who get to know each other */
  assert.strictEqual(chatOf(Max, B0).mut, 0); assert.strictEqual(Eli.steps(A), 3); Max.introduce(A, B0); const it = await until('introduced', () => Anna.state().circle.intros[0] && Ben.state().circle.intros[0]); assert.strictEqual(it.n + it.by, 'AnnaMax'); assert(!Anna.S.friends[B0])
  Ben.meet(A); await rest(1500); assert(!Anna.S.friends[B0] && !Ben.S.friends[A].ok); Anna.meet(B0); await until('they know each other', () => Ben.S.friends[A]?.ok && Anna.S.friends[B0]?.ok); await until('closer together', () => chatOf(Max, B0).mut === 1 && chatOf(Max, A).mut === 1 && Eli.steps(A) === 2); ok('you can introduce two friends: both have to agree, and the group grows closer')
  // Max introduces them once more. The answer may not tell him that they know each other already, and nobody notices anything (#216).
  { const said = (r, who) => r.S.chats[who].m.filter(x => x.s === 'n').at(-1).m; const before = said(Max, A); assert.doesNotThrow(() => Max.introduce(A, B0)); assert.strictEqual(said(Max, A), before); assert.strictEqual(Max.S.chats[A].m.filter(x => x.m === before).length, 2); await until('it arrived', () => !Object.keys(Max.S.chats[A].box).length && !Object.keys(Max.S.chats[B0].box).length); assert(!Anna.S.intros?.[B0] && !Ben.S.intros?.[A] && Anna.S.friends[B0].ok && Ben.S.friends[A].ok); ok('introducing two friends gives the same answer when they already know each other') }
  Ben.unfriend(A); await until('apart', () => !Anna.S.friends[B0] && Eli.steps(A) === 3); delete Ben.S.chats[A]; delete Anna.S.chats[B0]; Ben.changed(); Anna.changed()

  /* photos, looks, first messages */
  const B = Ben.me.id
  assert.strictEqual(await Ben.img(see(Ben, A).ph[0]), pic('Anna')); await Carl.img(see(Carl, A).ph[0]); assert.strictEqual(Ben._keepPic(see(Ben, A).ph[0], pic('Fake')), false); ok('photos come from other phones, and a swapped photo is refused')
  await Ben.look(A); await until('look', () => Anna.state().looks === 1); ok('a look is counted, privately')
  await Ben.hello(A, 'Risotto, always.'); await until('crowd', () => see(Carl, A).w === 1); ok('a third phone sees one person waiting')
  const env = [...Carl.store.values()].find(e => e.r.k === 'h').r; assert(!JSON.stringify(env).includes(B)); ok('a first message does not say who sent it')
  const inb = await until('inbox', () => Anna.state().inbox[0]); assert.strictEqual(inb.m, 'Risotto, always.'); assert.strictEqual(inb.a, B)
  await until('card first', () => { const p = Anna.state().people[0]; return p && p.id === B && p.ans === 'Risotto, always.' && p.aid === inb.id }); ok('the answer is on the card of who wrote it, and that card comes first')
  Anna.answer(inb.id, 'Prove it.'); await until('chat', () => last(Ben, A) === 'Prove it.'); for (const [r, who, o] of [[Anna, B, Ben], [Ben, A, Anna]]) assert.deepStrictEqual(r.S.chats[who].m.filter(x => x.ask).map(x => [x.s, x.ask]).sort(), [['m', o.S.profile.q], ['t', r.S.profile.q]]); ok('first message, answer and chat arrive')
  await until('crowd gone', () => see(Carl, A).w === 0 && see(Carl, A).a === 100 && see(Carl, A).o === 1); ok('the crowd, open chats and answer rate update on every phone')
  await until('direct', () => Ben.direct(A)); await Ben.say(A, 'Friday at seven?'); await until('msg', () => last(Anna, B) === 'Friday at seven?'); await until('acked', () => !chatOf(Ben, A).m.at(-1).wait)
  await until('no trace', () => ![...Carl.store.keys()].some(k => k[0] === 'm')); ok('chat goes phone to phone and leaves no trace on others')
  Ben.photo(A, 'data:image/jpeg;base64,' + 'A'.repeat(60000)); await until('photo', () => Anna.S.chats[B].m.at(-1).p); ok('a photo goes directly to one phone')
  const gif = G.url(G.big()); Ben.photo(A, gif); await until('gif', () => Anna.S.chats[B].m.at(-1).g); assert.strictEqual(Anna.photoData(Anna.S.chats[B].m.at(-1).p), gif); await until('arrived', () => !Ben.S.chats[A].m.at(-1).w); ok(`and so does a GIF of ${(gif.length * 3 / 4 / 2 ** 20).toFixed(1)} MB`)
  await until('confirmed', () => !Ben.S.chats[A].m.at(-1).w); ok('and the sender hears that it is there')

  /* both write at the same moment */
  const Ivy = await join('Ivy', 'w', 'm', Eli.now() && Carl); const D = Dov.me.id; const I = Ivy.me.id; await until('ivy', () => see(Dov, I) && see(Ivy, D))
  await Promise.all([Ivy.hello(D, 'Me first'), Dov.hello(I, 'No, me')])
  await until('both', () => Ivy.S.chats[D] && Dov.S.chats[I]); await Ivy.say(D, 'one'); await Dov.say(I, 'two'); await until('cross', () => Ivy.S.chats[D].m.some(x => x.m === 'two') && Dov.S.chats[I].m.some(x => x.m === 'one')); ok('two people writing at the same moment end up in one chat')

  /* offline */
  const dir = Anna.dir; await Anna.close(); await until('gone', () => !Ben.direct(A)); await Ben.say(A, 'Still on?')
  const mail = () => Object.values(Ben.S.chats[A].box).map(o => o.r && c.idOf(o.r)).filter(Boolean) // this message, and not one that somebody else happens to send now
  await until('carried', () => mail().length && mail().every(id => Carl.ids.has(id))); const sent = mail(); const tags = sent.map(id => 'd:' + Carl.store.get(Carl.sync.id.get(id.slice(0, 12))).r.tag)
  assert(!JSON.stringify([...Carl.store.values()]).includes('Still on')); await Ben.close(); ok('for someone offline, others carry the message encrypted')
  const Hal = make('Hal'); await Hal.signup(prof('Hal', 'm', 'w'), 'test-city', Carl.invite()); await rest(1500); assert(!Hal.inside()); await Hal.close() // Carl has used his three
  await until('Soon sees', () => see(Soon, A)); fs.rmSync(path.join(Soon.dir, 'pics', A0.S.profile.ph[0]), { force: true }); assert.strictEqual(await Soon.img(see(Soon, A).ph[0]), pic('Anna')); ok('her profile and photo stay visible while she is offline')
  const Anna2 = make('Anna'); assert.strictEqual(Anna2.dir, dir); await Anna2.open()
  await until('late mail', () => last(Anna2, B) === 'Still on?').catch(e => { // say where it got stuck
    const has = (r) => sent.filter(id => r.ids.has(id)).length + '/' + sent.length; const on = all.filter(r => !r.closed && r.swarm)
    console.error('late mail: Anna is connected to', [...Anna2.conns].filter(x => x.hi).length, 'phones, waits for number', Anna2.S.chats[B].in, 'and holds', Object.keys(Anna2.S.chats[B].got || {}).length, 'later ones'); for (const r of on) console.error(' ', r.S?.profile.n, 'carries', has(r), 'with', [...r.conns].filter(x => x.hi).length, 'connections, receipt:', tags.some(t => r.store.has(t))); throw e
  }); ok('it arrives later, even though the sender is now offline')
  await until('deleted', () => ![...Carl.store.keys()].some(k => k[0] === 'm')); ok('and then every phone deletes it')

  /* long conversations */
  const Kim = await join('Kim', 'w', 'x', Anna2); await until('kim', () => chatOf(Anna2, Kim.me.id)?.fr); const kd = Kim.dir; await Kim.close(); await until('away', () => !Anna2.direct(Kim.me.id)); for (let i = 0; i < 90; i++) await Anna2.say(Kim.me.id, 'number ' + i)
  const Kim2 = make('Kim'); assert.strictEqual(Kim2.dir, kd); await Kim2.open(); await until('ninety messages', () => last(Kim2, A) === 'number 89', 60000); assert.deepStrictEqual(Kim2.S.chats[A].m.slice(-90).map(x => x.m), Array.from({ length: 90 }, (_, i) => 'number ' + i)); ok('ninety messages to a friend who was away all arrive, in order')
  for (let i = 0; i < 1300; i++) Kim2.S.chats[A].m.push({ s: 'm', m: 'old ' + i, t: 1 }); Kim2.save(true); await Kim2.close(); const Kim3 = make('Kim'); assert(Kim3.S.chats[A].m.length > 1390 && Kim3.state().chats[0].m.length === 200 && Kim3.state().chats[0].more > 1190); await Kim3.open(); Kim3.more(A); assert.strictEqual(Kim3.state().chats[0].m.length, 400); await Kim3.close(); ok('nothing is dropped from a long chat, older messages load when you ask')

  /* likes */
  await Carl.glance(A); await until('delivered', () => Anna2.S.liked[Carl.me.id]); assert(!JSON.stringify(Anna2.state()).includes('"liked":true')); assert(!Anna2.notes.includes('glance')); ok('a one-sided like is never shown')
  await Anna2.glance(Carl.me.id); await until('mutual', () => Anna2.S.chats[Carl.me.id] && Carl.S.chats[A]); await Carl.say(A, 'Hi match'); await until('match chat', () => last(Anna2, Carl.me.id) === 'Hi match'); ok('a like returned is a match on both phones')
  const letter = async (k, by, as, to) => { const m = c.sign({ k, pk: as, to: to.id, ck: c.hex(c.random()), pre: c.hex(c.random()), t: by.now() }, by.me); by.put(await c.work(by.rec({ k: 'g', tag: R.tagOf(m.pre), hint: c.hint(to.id, R.nightOf(by.now())), box: c.seal(m, to.keys) }), R.BITS.g)) }
  await letter('like', Gus, D, Anna2.me); await letter('friend', Gus, Max.me.id, Anna2.me); await letter('friend', Gus, Gus.me.id, Anna2.me); await rest(1200); assert(!Anna2.S.liked[D] && !Anna2.S.friends[Gus.me.id]); ok('likes in someone else’s name and uninvited friends are thrown out')

  /* writing as much as you like, and cheats */
  Anna2.skip(Soon.me.id) // she passed his card before he answered
  const crowd = [Dov, Finn, Gus, Eli, Soon]; for (const r of crowd) await r.hello(A, 'Hi from ' + r.S.profile.n); await until('all arrive', () => Anna2.state().inbox.length === 5 && see(Carl, Ivy.me.id) === undefined); ok('everyone who wants to can write to the same person')
  for (let i = 0; i < 6; i++) { Dov.S.sent = {}; await Dov.hello(A, 'again ' + i) } await until('extra ones refused', () => Finn.hellosTo(A).filter(id => !Finn.closeOf(A, id)).length === 5); assert.strictEqual(Anna2.state().inbox.filter(h => h.a === D).length, 1); ok('writing again and again does not make someone look busier, and shows up once')
  const no = Anna2.state().inbox.find(h => h.a === D); Anna2.pass(no.id); await until('told', () => Dov.notes.includes('passed')); Dov.S.sent = {}; await Dov.hello(A, 'But why?'); await rest(1200); assert(!Anna2.state().inbox.some(h => h.a === D)); ok('after a no, new first messages from the same person stay away')
  await until('back', () => Anna2.state().people.some(p => p.id === Soon.me.id && p.ans === 'Hi from Soon') && Anna2.state().inbox.every(h => h.card)); ok('an answer brings a card you passed back, so no answer stays unseen')
  const branch = Anna2.branch; Anna2.branch = (id) => [Gus.me.id, Finn.me.id].includes(id) ? 'one branch' : id; const first = Anna2.state().people.filter(p => p.ans).map(p => p.id); Anna2.branch = branch
  assert.strictEqual(first.length, 4); assert([Gus.me.id, Finn.me.id].includes(first[3]) && [Gus.me.id, Finn.me.id].some(id => first.indexOf(id) < 3)); ok('people who answered take turns per branch, so many under one person do not come before everyone else')
  Anna2.notes.length = 0; await Anna2.glance(Finn.me.id); assert(Anna2.notes.includes('glance'), 'the match is shown'); await until('like', () => Anna2.S.chats[Finn.me.id] && Finn.S.chats[A]); assert.deepStrictEqual(Anna2.S.chats[Finn.me.id].m.slice(0, 1).map(x => [x.ask, x.m]), [[Anna2.S.profile.q, 'Hi from Finn']]); ok('liking someone who answered your question is a match, and the chat starts with the question and the answer')
  Anna2.S.glances[Soon.me.id] = { t: Anna2.now() - 61 * 86400000, ck: c.hex(c.random(32)) }; Anna2._readInbox(); await rest(600); assert(!Anna2.S.chats[Soon.me.id] && Anna2.state().inbox.some(h => h.a === Soon.me.id)); ok('a like that is older than 60 days does not turn a waiting letter into a match')
  Anna2.S.glances[Soon.me.id] = { t: Anna2.now() - 56 * 86400000, ck: c.hex(c.random(32)) }; Anna2._readInbox(); await until('old letter', () => Anna2.S.chats[Soon.me.id] && Soon.S.chats[A]); assert(!Anna2.state().inbox.some(h => h.a === Soon.me.id)); ok('a letter that waited from before an update, from someone you already liked, becomes the match')
  Anna2.skip(Gus.me.id); await until('passed', () => Gus.notes.includes('passed')); assert(!Anna2.state().inbox.some(h => h.a === Gus.me.id)); ok('passing their card closes it, and they hear it as before')
  const lm = { k: 'hello', pk: Eli.me.id, to: A, m: 'I am Eli', ck: c.hex(c.random()), t: Gus.now() }; const fake = await c.work(Gus.rec({ k: 'h', to: A, box: c.seal(c.sign(lm, Gus.me), Anna2.me.keys) }), R.BITS.h); const fid = c.idOf(fake); Gus.put(fake)
  await until('voided', () => Finn.closeOf(A, fid) === 'v'); ok('a first message in someone else’s name is thrown out')
  assert.strictEqual(Finn.put({ ...Gus.get('p:' + Gus.me.id), n: 'Forged', t: Gus.now() }), 'bad'); assert.strictEqual(Finn.put(c.sign({ ...Gus.get('f:' + Gus.me.id), by: A, t: Gus.now() }, Gus.me)), 'bad'); ok('an altered profile, or one that hides its inviter, is refused')

  /* a flood of fake accounts */
  const farm = []; for (let i = 0; i < 40; i++) farm.push(c.identity(c.random(), i < 20 ? '' : Finn.me.id)) // half pretend that Finn invited them
  const bot = async (id, i) => c.sign(await c.work({ k: 'p', rm: 'test-city', t: Finn.now(), pk: id.id, n: 'Bot' + i, age: 25, g: 'w', sk: 'a', want: 0, tags: [1, 2, 3], job: '', q: 'Hey you?', bio: '', ph: [], rd: 7 }, R.BITS.p), id)
  const card = (id, fr) => c.sign({ k: 'f', rm: '*', t: Finn.now(), pk: id.id, keys: id.keys, by: id.by, n: 'Bot', fr }, id); const isBot = p => String(p.n).startsWith('Bot')
  for (let i = 0; i < 40; i++) { Gus.put(card(farm[i], [Gus.me.id, Finn.me.id].sort())); Gus.put(await bot(farm[i], i)) } await until('flood arrives', () => [...Dov.store.values()].filter(e => e.r.k === 'p' && isBot(e.r)).length > 30)
  await rest(1500); assert(!Dov.state().people.some(isBot) && !Eli.state().people.some(isBot)); ok('forty fake accounts stay invisible, also when they say they are friends of a member')
  // A member who says yes to them does link their circles. They then share one part of the attention, and are gone when that ends.
  const befriend = (fr, t) => Gus.put(c.sign({ k: 'f', rm: '*', t: Gus.now() + t, pk: Gus.me.id, keys: Gus.me.keys, by: Gus.me.by, n: 'Gus', fr: [...(Gus.get('f:' + Gus.me.id)?.fr || []).filter(x => !farm.some(y => y.id === x)), ...fr].sort() }, Gus.me))
  const own = farm.slice(0, 20).map(x => x.id); const says = farm.slice(20).map(x => x.id); befriend(farm.slice(0, 35).map(x => x.id), 9); await until('linked', () => own.every(x => Dov.linked(x)))
  assert(!says.some(x => Dov.linked(x) || Eli.linked(x))); assert.strictEqual(new Set(own.map(x => Dov.branch(x))).size, 1); const parts = Dov.shares().s; assert(own.reduce((n, x) => n + parts.get(x), 0) <= parts.get(Gus.me.id)); ok('befriended by a member, those with a circle of their own are one branch with one part, and whoever lies about an invitation stays out')
  befriend([], 20); await until('gone', () => [Dov, Eli].every(r => !farm.some(x => r.linked(x.id)))); assert(!Dov.state().people.some(isBot) && !Eli.state().people.some(isBot)); ok('they are gone when that friendship ends')
  for (let n = 0; n < 6; n++) { const id = c.identity(c.random(), Finn.me.id); if (n > 2) Finn.put(c.sign({ k: 'v', rm: '*', t: Finn.now(), pk: Finn.me.id, keys: Finn.me.keys, by: Finn.me.by, who: id.id, kh: id.kh, n }, Finn.me)); Finn.put(card(id, [Finn.me.id])); Finn.put(await bot(id, 'x' + n)) }
  await rest(1500); assert(!Dov.state().people.some(isBot)); ok('a member with a modified app cannot hand out extra invitations')

  /* bad experiences */
  const Ben2 = make('Ben'); await Ben2.open(); await until('ben back', () => Ben2.inside() && Ben2.store.has('p:' + A)); const E = Eli.me.id
  Anna2.warn(E); assert(!Anna2.shown(E)); assert.strictEqual(Anna2.shade().reach.get(B), 0.25); assert(Anna2.shown(B) && Anna2.shown(Finn.me.id)); ok('warning about someone hides them, and only shades the person who invited them')
  await until('told', () => (Max.S.heard[A]?.it || []).some(x => x[0] === E), 60000); assert.strictEqual(Max.shade().base.get(E), 0.5); ok('her friend hears about it')
  await until('friend of friend', () => Carl.S.heard[Max.me.id]?.it.some(x => x[0] === E), 60000); assert.strictEqual(Carl.shade().base.get(E), 0.25); ok('a friend of that friend hears it more faintly')
  for (const r of [Eli, Finn]) assert(!r.S.heard[A]); assert(![Dov, Max, Gus].some(r => JSON.stringify([...r.store.values()].filter(e => e.r.k === 'm')).includes(E))); assert(!Max.S.chats[A].m.some(x => /warn/.test(x.m))); ok('nobody else can tell who warned about whom')
  Dov.block(E); assert(!Dov.shown(E) && !Dov.shade().reach.get(B)); ok('a plain block touches nobody else')
  Ben2.unfriend(Finn.me.id); await until('unfriended', () => !Finn.S.friends[B] && Finn.S.chats[B].end); assert(Finn.inside()); ok('ending a friendship does not throw anybody out')

  /* invitation used twice */
  const [o, p2] = [c.identity(c.random(), D), c.identity(c.random(), D)]; const cert = (id) => c.sign({ k: 'v', rm: '*', t: Dov.now(), pk: D, keys: Dov.me.keys, by: Dov.me.by, who: id.id, kh: id.kh, n: 1 }, Dov.me)
  Dov.put(cert(o)); await until('first', () => Finn.store.has('v:' + D + ':1')); { const two = cert(p2); for (const con of Dov.conns) Dov._send(con, { a: 'r', r: [{ ...two }] }) } await rest(1500)
  assert.strictEqual(Finn.get('v:' + D + ':1').who, o.id); assert(Finn.store.has('p:' + D) && Finn.shown(D) && Dov.inside()); ok('using one invitation for two people lets in only the first, and nobody is expelled for it')

  /* the friend in the middle is offline */
  const Mid = await join('Mid', 'w', 'x', Anna2); clock += 4 * R.DAY; for (const r of all) if (!r.closed) r._tick()
  const Lea = await join('Lea', 'w', 'm', Mid); const Tom = await join('Tom', 'm', 'w', Mid); await until('through Mid', () => see(Lea, Tom.me.id) && Lea.steps(Tom.me.id) === 2); await Mid.close()
  await rest(1500); assert.strictEqual(Lea.steps(Tom.me.id), 2); assert(see(Tom, Lea.me.id)); await Tom.edit({ job: 'Sailor' }); await until('news passes', () => see(Lea, Tom.me.id)?.job === 'Sailor'); ok('when the friend in between is offline, the connection stays and news still passes')

  /* a phone with little room */
  const small = make('small', { people: 6 }); await small.signup(prof('Small', 'm', 'w'), 'test-city', Anna2.invite()); await until('small in', () => small.inside() && small.steps(Max.me.id) === 2); await until('settled', () => small.sync.count === 6 && [...small.of('f')].every(k => small.steps(k.slice(2)) <= 3) && small.store.has('f:' + Max.me.id)); small.sync.scope()
  if (process.env.DEBUG) console.log([...small.of('f')].map(k => small.get(k).n + ' ' + small.steps(k.slice(2)) + ' ' + small.sync.special(k.slice(2))), 'edge', small.sync.edge, 'ring', [...small.sync.ring].map(([s, n]) => (Finn.name(Finn.sync.pk.get(s)) || s) + n), [...small.conns].map(x => [x.hi, x.theirs?.size, x.want?.size, !!x.busy, !!x.again]))
  const kept = [...small.sync.held()]; assert(small.sync.count === 6 && small.sync.edge < 99); for (const id of [...small.of('f')].map(k => k.slice(2))) assert(small.steps(id) <= 3 || small.S.chain.some(v => v.who === id || v.pk === id), 'keeps someone far away'); assert(kept.includes(A) && kept.includes(Max.me.id)); ok('a full phone keeps the nearest people, and always the chain above it')

  /* sleeping, moving, leaving */
  const Yan = make('yan'); await Yan.signup(prof('Yan', 'w', 'm'), 'sleepy'); const Una = await join('una', 'w', 'x', Yan, 'sleepy'); const Zed = await join('zed', 'm', 'w', Yan, 'sleepy'); clock += 4 * R.DAY; for (const r of all) if (!r.closed) r._tick(); const Pat = await join('pat', 'w', 'm', Una, 'sleepy')
  Zed.suspend(); await Zed.resume(); Zed.suspend(); Zed.resume(); Zed.suspend(); await Zed.resume(); await until('awake again', () => see(Pat, Zed.me.id) && see(Zed, Pat.me.id) && Zed.state().net.peers); ok('switching apps quickly does not cut a phone off')
  const far = make('far'); await far.signup(prof('Far', 'm', 'w'), 'third-city', Yan.invite()); await until('far in', () => far.inside() && far.S.chain.length === 1); await until('far friend', () => far.S.friends[Yan.me.id]?.ok && Yan.S.friends[far.me.id]?.ok); await far.say(Yan.me.id, 'Hi from afar'); await until('far chat', () => last(Yan, far.me.id) === 'Hi from afar'); ok('inviting and chatting with a friend also works between areas')
  await Carl.close(); const api = start({ dir: Carl.dir, ...opts }, () => {}); await until('back', () => api.room.get('p:' + A)); 
  await api.handle({ id: 1, cmd: 'move', args: ['other-city'] }); const M = api.room; all.push(M); assert.strictEqual(M.rm, 'other-city'); assert(!M.store.has('p:' + A)); assert(M.inside())
  await until('old friend', () => M.direct(A) && Anna2.direct(M.me.id)); await M.say(A, 'I moved!'); await until('across', () => last(Anna2, M.me.id) === 'I moved!'); await Anna2.say(M.me.id, 'Good for you'); await until('back again', () => last(M, A) === 'Good for you'); ok('after moving to another area, chats, friends and the chain come along')
  const Solo = start({ dir: path.join(root, 'solo'), ...opts }, () => {}); await Solo.handle({ id: 1, cmd: 'signup', args: [prof('Solo', 'm', 'w'), 'sleepy'] }); const oldId = Solo.room.me.id
  await Solo.handle({ id: 2, cmd: 'rejoin', args: [Una.invite()] }); all.push(Solo.room); assert(Solo.room.me.id !== oldId); await until('rejoined', () => Solo.room.inside() && Solo.room.S.profile.n === 'Solo' && Solo.room.linked(Yan.me.id)); assert(Solo.room._pic(Solo.room.S.profile.ph[0])); ok('someone who started alone can still join a circle and keeps their profile')
  fs.mkdirSync(path.join(root, 'v1')); fs.writeFileSync(path.join(root, 'v1', 'me.json'), JSON.stringify({ seed: 'x', city: '5', profile: { n: 'Old' }, chats: {} })); const O = make('v1'); assert(!O.S && O.state().old.profile.n === 'Old'); ok('a profile from version 0.1 is offered as a starting point')
  const old = path.join(root, 'keeper', 'pics'); fs.mkdirSync(old, { recursive: true }); const was = Yan.S.profile.ph[0]; fs.writeFileSync(path.join(old, was), Yan._pic(was)) // left by an earlier version
  const K = make('keeper', { keeper: true }); assert.strictEqual(K._pic(was), null); await K.open('sleepy'); assert(!fs.existsSync(old)); await until('keeper', () => K.store.has('p:' + Yan.me.id)); assert(!K.me); ok('a keeper can carry an area without an identity')
  assert.strictEqual(await K.img(was), Yan._pic(was)); K._tick(); await rest(300); assert(!fs.existsSync(old)); ok('a keeper hands on a photo without storing it, and erases those an earlier version stored')
  clock += 15 * R.DAY; Finn._tick(); assert(!Finn.store.has('p:' + A)); ok('profiles that are not refreshed vanish after 14 days')
  clock += 50 * R.DAY; for (const r of all) if (!r.closed) { r._tick(); r.here() } await until('still', () => Lea.steps(Tom.me.id) === 2 && see(Lea, Tom.me.id)); assert(!Lea.store.has('p:' + Mid.me.id)); assert(Lea.store.has('f:' + Mid.me.id)); ok('also after fifty days, when their own profile has long disappeared')
  // also: a phone that finds us while we leave is let go
  await Anna2.erase(); assert(!fs.existsSync(path.join(Anna2.dir, 'me.json'))); let shut = 0; Anna2._connection({ on () {}, destroy () { shut++ } }); assert.strictEqual(shut, 1); ok('erasing removes the identity from the phone')
  for (const r of all) await r.close(); await net.destroy(); console.log('network: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
