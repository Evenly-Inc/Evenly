// A phone that passes things on uses the same tag for something of its own, and that arrives first. The real one still has to get there.
const createTestnet = require('hyperdht/testnet'); const assert = require('assert'); const os = require('os'); const fs = require('fs'); const path = require('path')
const Room = require('../core/room'); const c = require('../core/crypto'); const R = require('../core/records')
const until = async (what, f, ms = 30000) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw Error('timed out: ' + what); await new Promise(resolve => setTimeout(resolve, 50)) } }
const ok = (s) => console.log('  ok  ' + s); const prof = (n, g, sk) => ({ n, age: 30, g, sk, want: 0, tags: [1], job: '', q: 'What do you cook?', bio: '', photos: [] })

async function main () {
  const net = await createTestnet(10); const root = fs.mkdtempSync(path.join(os.tmpdir(), 'evenly-')); const all = []
  const make = (n) => { const r = new Room({ dir: path.join(root, n), fast: 6, swarm: { bootstrap: net.bootstrap }, onevent: (e, d) => { if (e === 'note' && d.kind === 'knock') r.accept(d.who) } }); all.push(r); return r }
  const Max = make('Max'); await Max.signup(prof('Max', 'm', 'x'), 'x1'); const join = async (n, g, sk) => { const r = make(n); await r.signup(prof(n, g, sk), 'x1', Max.invite()); await until(n, () => r.inside()); return r }
  const Anna = await join('Anna', 'w', 'm'); const Ben = await join('Ben', 'm', 'w'); const Mal = await join('Mal', 'm', 'w'); const A = Anna.me.id; const B = Ben.me.id
  await until('see', () => Ben.state().people.some(p => p.id === A) && Anna.store.has('p:' + B) && Max.S.friends[A]?.ok && Anna.S.friends[Max.me.id]?.ok)

  // Hold back the first record of a kind that this phone makes itself (what others send comes with its line), let Mal spread his version under the same tag, then release the real one.
  const race = async (from, kind, change, go, at) => {
    let real; const put = from.put; from.put = function (r, ...x) { if (r.k === kind && !real && !x.length) { real = r; return 'new' } return put.call(this, r, ...x) }
    const going = go(); await until('made', () => real); from.put = put; const { w, ...rest } = real; const junk = await c.work({ ...rest, ...change(rest) }, R.BITS[kind]); assert.strictEqual(Mal.put(junk), 'new')
    await until('spread', () => at.every(r => [...r.store.values()].some(e => e.r.tag === real.tag))); assert(['new', 'have'].includes(from.put(real))); await going // have: the sender tried again by itself in the meantime
  }
  const rubbish = (r) => ({ box: r.box.slice(0, -40) + 'A'.repeat(40) })
  await race(Ben, 'g', rubbish, () => Ben.glance(A), [Anna, Ben]); await until('like', () => Anna.S.liked[B]); ok('a like cannot be blocked')

  await Anna.close(); await until('away', () => !Max.direct(A)); await race(Max, 'm', rubbish, () => Max.say(A, 'Are you there?'), [Max, Ben]); await until('carried', () => [...Ben.of('m')].length === 2); await Max.close()
  const Anna2 = make('Anna'); await Anna2.open(); await until('message', () => Anna2.S.chats[Max.me.id].m.some(x => x.m === 'Are you there?')); ok('a message to someone who is away cannot be blocked')
  await until('gone', () => ![...Ben.store.values()].some(e => e.r.k === 'm')); ok('and once it has arrived, every phone deletes both')

  // The real letter, passed on with an old date, so that it expires soon after it took the place.
  const say = c.sign({ k: 'like', pk: B, to: A, ck: c.hex(c.random()), pre: c.hex(c.random()), t: Ben.now() }, Ben.me); const like = await c.work(Ben.rec({ k: 'g', tag: R.tagOf(say.pre), hint: '00', box: c.seal(say, Mal.me.keys) }), R.BITS.g)
  const { w: _, ...old } = like; assert.strictEqual(Ben.put(await c.work({ ...old, t: like.t - R.TTL.g + 3000 }, R.BITS.g)), 'new'); assert.strictEqual(Ben.put(like), 'new'); await new Promise(resolve => setTimeout(resolve, 3200)); Ben._tick(); assert.strictEqual([...Ben.tagged.get(like.tag)].length, 1); assert(Ben.ids.has(c.idOf(like))); ok('a copy with an old date does not take the real one along when it expires')

  const Max2 = make('Max'); await Max2.open(); await until('back', () => Max2.store.has('p:' + B)); const Dan = make('Dan'); const code = Max2.invite(); let real; const put = Dan.put; Dan.put = function (r, ...x) { if (r.k === 'q' && !real && !x.length) { real = r; return 'new' } return put.call(this, r, ...x) }
  const signup = Dan.signup(prof('Dan', 'm', 'w'), 'x1', code); await until('asked', () => real); Dan.put = put; const { w, ...rest } = real; Mal.put(await c.work({ ...rest, kh: Mal.me.kh }, R.BITS.q)); await until('spread', () => [...Max2.of('q')].some(k => k.includes(real.tag))); Dan.put(real); await signup
  await until('let in', () => Dan.inside()); ok('someone with an invitation cannot be kept out')
  for (const r of all) await r.close(); await net.destroy(); console.log('blocked: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
