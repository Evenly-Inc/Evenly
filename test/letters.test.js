// Likes and first messages in a busy area: what someone sent stays until it arrives, and nobody can push it out.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert')
const Room = require('../core/room'); const c = require('../core/crypto'); const R = require('../core/records')
const ok = (m) => console.log('  ok ', m); let now = Date.now(); const dirs = []; const DAY = 864e5
const rest = (ms) => new Promise(resolve => setTimeout(resolve, ms)); const from = { did: new Map(), want: new Map() } // as if another phone sent it
const make = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'letters-')); dirs.push(d); const r = new Room({ dir: d, now: () => now, fast: 50, swarm: { bootstrap: [] } }); r.open = async () => { r.rm = 'x1' }; r.shown = r.linked = r.sure = () => true; r.sync.scope = () => {}; return r }
const prof = (n) => ({ n, age: 30, g: 'w', sk: 'a', want: 0, tags: [], job: '', q: 'Tea?', bio: '', photos: [] })
const join = async (n) => { const r = make(); await r.signup(prof(n), 'x1', null); r.rm = 'x1'; r.publishCard(); await r.publishProfile(); r.publishSheet(); return r }
const know = (a, b) => { for (const k of ['f:', 'p:', 's:']) { const r = b.get(k + b.me.id); if (r) a.put(r, from) } }
const junkH = (to) => ({ k: 'h', rm: 'x1', t: now, to, box: c.random(600).toString('hex').padEnd(1500, 'x'), w: 0 })
const junkG = () => ({ k: 'g', rm: 'x1', t: now, tag: c.hex(c.random(32)), hint: '00', box: 'x'.repeat(1500), w: 0 })

async function main () {
  for (const k in R.BITS) R.BITS[k] = 0
  const Anna = await join('Anna'); const Ben = await join('Ben'); const Cor = await join('Cor'); const Dan = await join('Dan')
  for (const x of [Anna, Ben, Cor, Dan]) for (const y of [Anna, Ben, Cor, Dan]) if (x !== y) know(x, y)
  const A = Anna.me.id; const B = Ben.me.id

  // Ben likes Anna and writes to Cor. After that thousands of letters by others come in.
  await Ben.glance(A); await Ben.hello(Cor.me.id, 'Hello Cor'); const like = Ben.S.glances[A].id; const first = Ben.S.sent[Cor.me.id].id
  const others = Array.from({ length: 40 }, () => c.hex(c.random(32))); now += 1000
  for (let i = 0; i < 900; i++) Ben.put(junkG(), from); for (let i = 0; i < 3500; i++) Ben.put(junkH(others[i % 40]), from); Ben.sync.tidy()
  assert.strictEqual(Ben.of('g').size, 700); assert.strictEqual(Ben.of('h').size, 3000); assert(Ben.ids.has(like) && Ben.ids.has(first)); ok('your own like and first message stay, however many come after them')

  const line = (r) => r.k + c.idOf(r).slice(0, 12) + (r.to || r.tag).slice(0, 12); for (const o of others) Ben.sync.pk.set(o.slice(0, 12), o)
  const some = Array.from({ length: 400 }, () => junkH(others[0])).filter(r => Ben.sync.missO(line(r))).length; assert(some > 280 && some < 400, String(some)); assert(Ben.sync.missO(line(junkH(B)))); ok('a full phone still takes first messages: a random part of them, and always those for you')

  const g = Array.from({ length: 50 }, junkG).reduce((a, b) => Ben.sync.lot(c.idOf(b)) > Ben.sync.lot(c.idOf(a)) ? b : a); Ben.put(g, from); for (let i = 0; i < 3000 && Ben.ids.has(c.idOf(g)); i++) { Ben.put(junkG(), from); if (i % 300 === 299) Ben.sync.tidy() } assert(!Ben.ids.has(c.idOf(g)) && !Ben.sync.missO(line(g))); assert(Ben.sync.missO(line(junkG()))); ok('a letter that had to go is not downloaded again')

  // A thousand fakes for Anna, and more. The real one is in the crowd.
  const crowd = Array.from({ length: 4000 }, () => junkH(A)); for (const r of crowd.slice(0, 2500)) { Ben.put(r, from); Dan.put(r, from) }
  const held = (x) => new Set(x.byTo.get(A)); const [b, d] = [held(Ben), held(Dan)]; assert.strictEqual(b.size, 1000); assert.strictEqual(d.size, 1000); const both = [...b].filter(x => d.has(x)).length; assert(both > 330 && both < 480, String(both)); ok('of a flood for one person, every phone keeps a different thousand')
  await Dan.hello(A, 'Hello Anna'); const real = Dan.S.sent[A].id; for (const r of crowd.slice(2500)) Dan.put(r, from); assert(Dan.ids.has(real)); for (const r of crowd) Anna.put(r, from); assert.strictEqual(Anna.put(Dan.get('h:' + real), from), 'new'); Anna._readInbox(); assert.strictEqual(Anna.S.inbox[real].m, 'Hello Anna'); ok('the sender always keeps the real one, and it reaches the person it is for')

  // The like got lost. It is made again, until the receipt is there.
  Ben._drop('g:' + Ben.get([...Ben.of('g')].find(k => Ben.store.get(k).id === like)).tag + [...Ben.of('g')].find(k => Ben.store.get(k).id === like).slice(66)); assert(!Ben.ids.has(like)); now += 1000; Ben._unsent(); await rest(50)
  const again = Ben.S.glances[A]; assert(again.id !== like && Ben.ids.has(again.id)); const rec = [...Ben.of('g')].map(k => Ben.store.get(k)).find(e => e.id === again.id).r
  assert.strictEqual(Anna.put(rec, from), 'new'); assert(Anna.S.liked[B]); await rest(30); const receipt = Anna.get('d:' + rec.tag); assert(receipt); Ben.put(receipt, from); assert.strictEqual(Ben.S.glances[A].done, 1); assert(!Ben.ids.has(again.id)); now += 1000; Ben._unsent(); await rest(50); assert.strictEqual(Ben.S.glances[A].id, again.id); ok('a like that got lost goes again, and stops when it arrived')

  // The first message too. The answer may be to the earlier copy.
  Dan._drop('h:' + real); Dan._unsent(); await rest(50); const s = Dan.S.sent[A]; assert(s.id !== real && Dan.ids.has(s.id)); Anna.answer(real, 'Hello Dan'); await rest(30); Anna.publishSheet(); Dan.put(Anna.get('s:' + A), from); assert(Dan.S.chats[A] && !Dan.S.sent[A]); ok('a first message too, and an answer to the earlier copy counts')

  // Two quick taps on Like, and one key.
  const Eva = await join('Eva'); know(Eva, Cor); await Promise.all([Eva.glance(Cor.me.id), Eva.glance(Cor.me.id)]); const { ck, id } = Eva.S.glances[Cor.me.id]; await Eva.glance(Cor.me.id); await rest(30); assert.deepStrictEqual([Eva.S.glances[Cor.me.id].ck, Eva.S.glances[Cor.me.id].id, Eva.of('g').size], [ck, id, 1]); ok('tapping Like twice sends one like')

  for (const x of dirs) fs.rmSync(x, { recursive: true, force: true }); console.log('letters: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
