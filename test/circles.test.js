// A friendship links two circles: everyone around one friend can meet everyone around the other. When it ends, they are apart
// again. Real peers on a local network.
const createTestnet = require('hyperdht/testnet'); const assert = require('assert'); const os = require('os'); const fs = require('fs'); const path = require('path')
const Room = require('../core/room'); const R = require('../core/records'); Object.assign(require('../core/trust').RULE, { wait: 0 })
const rest = (ms) => new Promise(resolve => setTimeout(resolve, ms)); const ok = (s) => console.log('  ok  ' + s)
const until = async (what, f, ms = 30000) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw Error('timed out: ' + what); await rest(50) } }
const prof = (n) => ({ n, age: 30, g: 'w', sk: 'a', want: 0, tags: [1], job: '', q: 'Tea?', bio: '', photos: [] })

async function main () {
  R.BITS.m = R.BITS.h = 0; const net = await createTestnet(6); const root = fs.mkdtempSync(path.join(os.tmpdir(), 'circles-')); const all = []
  const make = (dir, more) => { const r = new Room({ dir: path.join(root, dir), swarm: { bootstrap: net.bootstrap }, fast: 6, onevent: (e, d) => { if (e === 'note' && d.kind === 'knock') r.accept(d.who) }, ...more }); all.push(r); return r }
  const friends = (a, b) => a.S.friends[b.me.id]?.ok && b.S.friends[a.me.id]?.ok
  const join = async (n, by, more) => { const r = make(n, more); await r.signup(prof(n), 'x1', by && by.invite()); if (by) await until(n + ' in', () => r.inside() && friends(by, r)); return r }
  const link = async (a, b) => { await b.addFriend(a.invite()); await until('friends', () => friends(a, b)) }
  const sees = (r, who) => r.state().people.find(p => p.id === who.me.id); const id = (r) => r.me.id

  // Max started one circle, Kim another. Everyone is in the same area, and still they do not meet.
  const Max = await join('Max'); const Anna = await join('Anna', Max); const Kim = await join('Kim'); const Lea = await join('Lea', Kim); const Mia = await join('Mia', Lea)
  await until('each other’s profile is here', () => Anna.get('p:' + id(Lea)) && Lea.get('p:' + id(Anna))); await rest(500)
  assert(!sees(Anna, Lea) && !sees(Lea, Anna) && !Anna.linked(id(Lea)) && Anna.steps(id(Lea)) === Infinity); ok('two circles in the same area do not meet by themselves')

  await link(Max, Kim); await until('they meet', () => sees(Anna, Lea) && sees(Lea, Anna) && sees(Anna, Mia) && sees(Mia, Anna))
  assert.strictEqual(sees(Anna, Lea).steps, 3); assert.strictEqual(sees(Anna, Mia).steps, 4); ok('a friendship between two people links their circles')
  assert.deepStrictEqual([Anna.chainOf(id(Anna)).at(-1), Anna.chainOf(id(Lea)).at(-1)], [id(Max), id(Kim)]); ok('who was let in by whom stays as it was')
  assert.strictEqual(Anna.branch(id(Lea)), Anna.branch(id(Mia))); assert.strictEqual(Max.branch(id(Lea)), id(Kim)); assert.strictEqual(Max.branch(id(Mia)), id(Kim)); assert(Anna.sure(id(Mia))); ok('everyone behind one link is one branch')

  await Anna.hello(id(Mia), 'Coffee?'); await until('letter', () => Object.values(Mia.S.inbox).some(m => (m.a || m.pk) === id(Anna)) || Mia._waits().some(h => h.a === id(Anna))); ok('a first message arrives across the link')
  const Zed = make('Zed'); await Zed.signup(prof('Zed'), 'x1', null); await rest(1500); assert(!sees(Anna, Zed) && !sees(Zed, Anna)); ok('a circle without a friendship stays apart')

  // A small phone has to keep the people who make the link, or everyone behind it would go.
  const Tim = await join('Tim', Max, { people: 6 }); await until('Tim sees behind the link', () => Tim.linked(id(Lea)) && Tim.steps(id(Lea)) === 3); ok('a phone that keeps few people keeps the link')

  // Two links. When one ends, the other still holds.
  await link(Anna, Lea); await until('closer', () => Anna.steps(id(Mia)) === 2); Max.unfriend(id(Kim)); await until('Kim heard', () => !Kim.S.friends[id(Max)])
  await until('the long way round', () => Max.steps(id(Kim)) === 3 && Kim.steps(id(Max)) === 3); assert(Max.linked(id(Mia)) && Mia.linked(id(Max))); ok('a second friendship keeps the circles linked')

  Lea.block(id(Anna)); await until('apart', () => [[Max, Lea], [Max, Mia], [Anna, Mia], [Mia, Max], [Kim, Max], [Mia, Anna], [Tim, Lea]].every(([a, b]) => !a.linked(id(b)) && !sees(a, b)))
  assert([Max, Anna, Kim, Lea, Mia, Tim].every(r => r.inside())); assert(sees(Mia, Kim) && Max.linked(id(Anna))); ok('when the last friendship ends the circles are apart again, and nobody is put out')

  // The app starts again: what it kept still says the same.
  await link(Max, Kim); await until('linked again', () => Mia.linked(id(Anna)) && sees(Anna, Kim)); await Anna.close(); await rest(1100); const Anna2 = make('Anna'); await Anna2.open(); assert(Anna2.linked(id(Mia)) && sees(Anna2, Kim)); ok('linked again after a new friendship, also after a restart')

  for (const r of all) await r.close(); await net.destroy(); fs.rmSync(root, { recursive: true, force: true }); console.log('circles: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
