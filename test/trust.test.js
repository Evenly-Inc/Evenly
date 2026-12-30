// The trust model on its own: how far does a bad experience reach?
const assert = require('assert'); const T = require('../core/trust'); const { DAY } = require('../core/records')
const ok = (s) => console.log('  ok  ' + s)
const v = (pk, who, by, n, t) => ({ pk, who, by, n, t: t * DAY })
// root -> a,b,c   a -> a1,a2   a1 -> a11
const C = new T.Circle([v('root', 'a', '', 0, 1), v('root', 'b', '', 1, 1), v('root', 'c', '', 2, 1), v('a', 'a1', 'root', 0, 5), v('a', 'a2', 'root', 1, 5), v('a1', 'a11', 'a', 0, 9)])
assert.deepStrictEqual(C.chain('a11', 'a1'), ['a11', 'a1', 'a', 'root']); ok('a chain leads back to the start of the circle')
assert.strictEqual(C.chain('z', 'a'), null); ok('someone without an invitation has no chain')
const r = C.reach(new Map([['a', 1]])); assert.deepStrictEqual([r.get('a'), r.get('a1'), r.get('a11'), r.get('root'), r.get('b')], [1, 0.5, 0.25, 0.25, undefined]); ok('one bad experience: gone, 1/2 for people they invited, 1/4 one step on and for their inviter, others untouched')
const r2 = C.reach(new Map([['a', 1], ['a2', 1]])); assert(r2.get('a1') < T.GONE && r2.get('root') < T.GONE); ok('two bad experiences do not take out the rest of the chain')
const E = new T.Circle([v('root', 'a', '', 0, 1), v('a', 'early', 'root', 0, 1.5), v('a', 'eleventh', 'root', 10, 6), v('a', 'later', 'root', 10, 40)])
assert(!E.up.has('early') && !E.up.has('eleventh') && E.up.has('later')); ok('newcomers wait a day, can let in 10 new people, and 10 more every month')
const heard = { x: { it: [['bad', 't1', 1]] }, y: { it: [['bad', 't1', 1]] } }
assert.strictEqual(T.combine({}, heard).get('bad'), 0.5); ok('hearing the same warning twice counts once')
assert.strictEqual(T.combine({}, { x: { it: Array.from({ length: 16 }, (_, i) => ['bad', 't' + i, 1]) } }).get('bad'), 0.5); ok('one neighbour alone can never make someone disappear')
assert.strictEqual(T.combine({}, { x: { it: [['bad', 't1', 1]] }, y: { it: [['bad', 't2', 1]] } }).get('bad'), 1); ok('two separate warnings can')
{
  // x let in x1 to x5, and y let in x. One friend warns about all of them. Someone I know nothing else about stays.
  const l = [['y', 'x'], ['x', 'x1'], ['x', 'x2'], ['x', 'x3'], ['x', 'x4'], ['x', 'x5']]; const D = new T.Circle([])
  D.up = new Map(l.map(([a, b]) => [b, a])); D.down = new Map(); for (const [a, b] of l) D.down.set(a, [...(D.down.get(a) || []), b])
  const say = (from, ...who) => ({ [from]: { it: who.map(w => [w, from + w, 1]) } }); const all = ['y', 'x', 'x1', 'x2', 'x3', 'x4', 'x5']
  const one = D.reachAll(T.parts({}, say('n', ...all))); for (const w of all) assert(one.get(w) <= 0.5, w + ' ' + one.get(w)); ok('one friend alone can not make someone disappear, also not by warning about the people around them')
  const two = D.reachAll(T.parts({}, { ...say('n', 'x'), ...say('m', 'x') })); assert.strictEqual(two.get('x'), 1); assert.strictEqual(two.get('x1'), 0.5)
  const four = D.reachAll(T.parts({}, { ...say('n', 'x'), ...say('m', 'x'), ...say('o', 'x'), ...say('p', 'x') })); assert.strictEqual(four.get('x1'), 0.5); assert.strictEqual(D.reachAll(T.parts({ x: { tag: 't' } }, say('n', 'x'))).get('x1'), 0.5); const many = D.reachAll(T.parts({}, Object.assign({}, ...Array.from({ length: 40 }, (_, i) => say('f' + i, 'x'))))); const same = D.reach(new Map([['x', 1]])); assert.strictEqual(many.size, same.size); for (const [w, n] of same) assert(Math.abs(many.get(w) - n) < 1e-9, w)
  ok('two friends can, and the people someone let in still count for half, however many friends say it')
}
let h = { it: T.pass({ bad: { tag: 't' } }, {}, 'n') }; const w = [h.it[0][2]]; for (let i = 0; i < 4; i++) { h = { it: T.pass({}, { p: h }, 'n') }; w.push(h.it[0]?.[2] || 0) } assert.deepStrictEqual(w, [1, 0.5, 0.25, 0, 0]); ok('a warning fades and stops after a few people')
assert.strictEqual(T.pass({ me: { tag: 't' } }, {}, 'me').length, 0); ok('nobody is told that a warning is about them')
const many = {}; for (let i = 0; i < 20; i++) many['p' + i] = { tag: 't' + i, t: 1000 + i }; const told = T.pass(many, { f: { it: [['echo', 'e', 1]] } }, 'n').map(x => x[0])
assert.deepStrictEqual(told.slice(0, 2), ['p19', 'p18']); assert.strictEqual(told.length, 21); assert.strictEqual(told[20], 'echo'); ok('the newest warnings go first, before what others told')
const D = C.distances('a11', new Map([['a11', new Set(['c'])], ['c', new Set(['a11'])], ['b', new Set(['a11'])]]))
assert.deepStrictEqual([D.get('a1'), D.get('c'), D.get('root'), D.get('b')], [1, 1, 2, 3]); ok('a friendship shortens the way, but only when both agree')
assert(!C.distances('a', new Map([['a', new Set(['fake'])], ['fake', new Set(['a'])]])).has('nobody')); ok('distances never reach people without any link')
// b becomes friends with the start of a circle of 1,000 fakes.
{
  const names = [...Array(1000)].map((_, i) => 'x' + i); const G = new T.Circle([v('root', 'a', '', 0, 1), v('root', 'b', '', 1, 1), v('a', 'a1', 'root', 0, 5), ...names.map((x, i) => v('bad', x, '', i, 1 + 90 * i))])
  const cards = new Map([['b', new Set(['bad'])], ['bad', new Set(['b'])]]); const d = G.distances('a', cards); const got = names.filter(x => d.has(x)); assert(got.length > 900); assert.strictEqual(d.get('x0'), 4)
  assert.deepStrictEqual(G.way('x0', cards, d), ['x0', 'bad', 'b', 'root', 'a']); const { s } = G.shares('a', cards, d); const chance = T.chance([...s.values()])
  assert(got.reduce((n, x) => n + s.get(x), 0) <= s.get('b')); assert(chance(s.get('x0')) < 0.1 && chance(s.get('a1')) === 1); ok('a whole circle of fakes behind one friendship shares one small part of the attention')
  assert(!G.distances('a', new Map()).has('x0')); ok('and is out of reach when that friendship ends')
}
console.log('trust: all passed')
