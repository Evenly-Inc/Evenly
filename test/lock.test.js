// The lock on profiles on its own (step 3a of docs/profile-access-design.md): keys, their numbers, and what they lock.
const assert = require('assert'); const c = require('../core/crypto'); const L = require('../core/lock')
const ok = (s) => console.log('  ok  ' + s)
const circle = 'aa'.repeat(32); const other = 'bb'.repeat(32)
const profile = { n: 'Anna', age: 31, g: 'w', sk: 'm', want: 0, tags: [1, 5], job: 'Nurse', q: 'Tea or coffee?', bio: 'Hello', rd: 6 }
const keys = Array.from({ length: 12 }, () => L.fresh()).sort((a, b) => L.number(a) < L.number(b) ? -1 : 1) // lowest number first

{
  const k = L.fresh(); assert(L.isKey(k) && c.isHex(L.number(k), 8)); assert.strictEqual(L.number(k), L.number(k)); assert.notStrictEqual(L.number(k), L.number(L.fresh()))
  ok('a key has a number that is made from the key itself')
  const ring = {}; assert.strictEqual(L.locker(ring, circle), null); assert.strictEqual(L.open(ring, L.lock(k, profile)), null); ok('a phone without a key opens nothing')
  assert(L.add(ring, circle, k)); assert(!L.add(ring, circle, k)); assert(!L.add(ring, 'x', k)); assert(!L.add(ring, circle, 'abc')); assert.strictEqual(L.locker(ring, circle), k)
  const r = L.lock(k, profile); assert.deepStrictEqual(L.open(ring, r), profile); assert.strictEqual(r.kn, L.number(k)); assert(!r.box.includes('Anna')); ok('with the key a profile comes back as it went in')
  assert.strictEqual(L.open({ [circle]: [L.fresh()] }, r), null); ok('another key does not open it')
  const i = 40; const bent = { ...r, box: r.box.slice(0, i) + (r.box[i] === 'A' ? 'B' : 'A') + r.box.slice(i + 1) }; assert.strictEqual(L.open(ring, bent), null)
  assert.strictEqual(L.open(ring, { ...r, kn: L.number(L.fresh()) }), null); assert.strictEqual(L.open(ring, { kn: r.kn }), null); assert.strictEqual(L.open(ring, null), null); ok('a locked part that was changed does not open')
  assert.strictEqual(L.open(ring, { kn: r.kn, box: c.lock(c.unhex(k), [1, 2]) }), null); assert.strictEqual(L.open(ring, { kn: r.kn, box: c.lock(c.unhex(k), 'text') }), null); ok('only a record with fields counts as content')
}
{
  const k = L.fresh(); const short = L.lock(k, { ...profile, bio: '' }); const long = L.lock(k, { ...profile, bio: 'x'.repeat(600) }); const longer = L.lock(k, { ...profile, bio: 'é'.repeat(900) })
  assert.strictEqual(short.box.length, long.box.length); assert(longer.box.length > long.box.length); ok('a short and a longer text look the same size from outside')
  const ring = { [circle]: [k] }; assert.deepStrictEqual(L.open(ring, longer).bio, 'é'.repeat(900)); assert.strictEqual(L.open(ring, short).z, undefined)
  const huge = { ...profile, bio: 'x'.repeat(9000) }; assert.deepStrictEqual(L.open(ring, L.lock(k, huge)), huge); ok('and what is larger than the largest size still locks and opens')
}
{
  // Two phones each made a key for one circle. Whatever order the keys arrive in, both lock with the same one.
  const [low, high] = keys; const a = {}; const b = {}
  L.add(a, circle, high); const early = L.lock(L.locker(a, circle), profile); L.add(a, circle, low); L.add(b, circle, low); L.add(b, circle, high)
  assert.strictEqual(L.locker(a, circle), low); assert.strictEqual(L.locker(b, circle), low); assert.deepStrictEqual(a, b); ok('with two keys in a circle every phone locks with the lowest number')
  assert.deepStrictEqual(L.open(b, early), profile); assert.deepStrictEqual(L.open(a, L.lock(L.locker(b, circle), profile)), profile); ok('and still reads what was locked with the other one')
  assert.strictEqual(L.locker(a, other), null); L.add(a, other, keys[2]); assert.strictEqual(L.locker(a, circle), low); assert.deepStrictEqual(L.open(a, L.lock(keys[2], profile)), profile); ok('a key of a linked circle opens that circle, and is never used to lock my own')
}
{
  const ring = {}; for (const k of keys.slice(1, 8).reverse()) L.add(ring, circle, k)
  assert.deepStrictEqual(ring[circle], keys.slice(1, 1 + L.MOST)); ok('of many keys a phone keeps a few, the lowest numbers')
  assert(L.add(ring, circle, keys[0])); assert.strictEqual(L.locker(ring, circle), keys[0]); assert.strictEqual(ring[circle].length, L.MOST); assert(!L.add(ring, circle, keys[9])); ok('a lower number still comes in, a higher one does not')
  const used = new Set([L.number(keys[10])]); const busy = { [circle]: [keys[10]] }; for (const k of keys.slice(0, 8)) L.add(busy, circle, k, n => used.has(n))
  assert(busy[circle].includes(keys[10]) && busy[circle][0] === keys[0] && busy[circle].length === L.MOST); ok('a key that opened something is not pushed out by keys that were only made up')
}
{
  const jpeg = 'data:image/jpeg;base64,' + Buffer.from(Array.from({ length: 5000 }, (_, i) => (i * 37) % 256)).toString('base64'); const k = keys[3]; const ring = { [circle]: [k] }
  const locked = L.lockPhoto(k, jpeg); assert.strictEqual(L.openPhoto(ring, locked), jpeg); assert(locked.startsWith(L.number(k)) && !locked.includes(jpeg.slice(30, 60))); ok('a photo is locked as it leaves the phone and comes back the same')
  assert.strictEqual(L.openPhoto({ [circle]: [keys[4]] }, locked), null); assert.strictEqual(L.openPhoto(ring, locked.slice(0, -8) + 'AAAAAAA='), null); assert.strictEqual(L.openPhoto(ring, 'zz'), null); assert.strictEqual(L.openPhoto(ring, 5), null)
  assert.strictEqual(L.lockPhoto(k, 'data:image/png;base64,AAAA'), null); ok('without the key, or changed, a photo does not open')
  assert.notStrictEqual(c.hex(c.hash('photo', locked)), c.hex(c.hash('photo', L.lockPhoto(k, jpeg)))); ok('locking the same photo twice gives two different numbers, so the number says nothing about the picture')
  assert(locked.length < jpeg.length + 100); ok('a locked photo is hardly larger than the photo')
}
console.log('lock: all passed')
