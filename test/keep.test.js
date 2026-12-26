// How many people a phone keeps, and whether everything comes back after a restart.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert')
const Room = require('../core/room'); const c = require('../core/crypto'); const R = require('../core/records')
const { PEOPLE } = require('../core/sync'); const ok = (m) => console.log('  ok ', m)
const DAY = 864e5; let now = Date.now(); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'keep-'))
const make = (d = dir) => { const r = new Room({ dir: d, now: () => now, swarm: { bootstrap: [] } }); r.rm = '5'; return r }
const person = (n, fr = []) => { const m = c.identity(c.random(), ''); return { m, f: c.sign({ k: 'f', rm: '*', t: now, pk: m.id, keys: m.keys, by: '', n, fr }, m) } }

const a = make(); a.S = { friends: {}, chats: {} }; a.save = () => {}
assert.strictEqual(a.sync.max, PEOPLE.first); now += 3 * DAY; assert.strictEqual(a.sync.max, PEOPLE.first + 3 * PEOPLE.daily); now += 90 * DAY; assert.strictEqual(a.sync.max, PEOPLE.most); now -= 93 * DAY
ok('a phone starts with ' + PEOPLE.first + ' people and grows to ' + PEOPLE.most)

for (let i = 0; i < 20; i++) { const p = person('F' + i, Array.from({ length: 140 }, () => c.hex(c.random(32)))); assert.strictEqual(a.put(p.f, null, true, R.TRUST), 'new'); a.S.friends[p.m.id] = { t: 1 } }
a.sync.close = a.sync.circle(); assert.strictEqual(a.sync.close, 20 * 141); assert(a.sync.max >= 20 * 141)
ok('friends and their friends never have to wait, also on the first day')

const b = make(); const l = []; for (let i = 0; i < 230; i++) { const p = person('Zoë 💛 ' + i); l.push(p.m.id); b.put(p.f, null, true) } b.saveRoom()
assert(fs.statSync(path.join(dir, 'room.log')).size > 1.3e6) // more than one piece
const d = make(); d._loadRoom(); for (let i = 0; i < l.length; i++) assert.strictEqual(d.get('f:' + l[i]).n, 'Zoë 💛 ' + i)
for (const [k, e] of b.store) { assert.strictEqual(d.store.get(k).id, e.id); assert.strictEqual(d.store.get(k).id, c.idOf(d.get(k))); assert.strictEqual(d.store.get(k).deep, 1); assert(c.verify(d.get(k), d.get(k).keys)) }
ok('everything comes back after a restart, also what lies across two pieces of the file')

const p = path.join(dir, 'room.log'); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).map(x => { const o = JSON.parse(x); delete o.i; return JSON.stringify(o) }).join('\n') + '\n{"r":{"k":"f"')
const e = make(); e._loadRoom(); assert.strictEqual(e.sync.count, 230); for (const [k, x] of b.store) assert.strictEqual(e.store.get(k).id, x.id)
ok('storage of the previous version still works, and half a line at the end does no harm')
R.BITS.m = 0; const mail = (n) => Array.from({ length: n }, () => ({ k: 'm', rm: '5', t: now, tag: c.hex(c.random(32)), box: 'x'.repeat(60), w: 0 })); const post = mail(1000)
const fill = (r, l) => { for (const m of l) assert.strictEqual(r.put(m, null, true), 'new'); r.sync.tidy(); return new Set([...r.of('m')].map(k => r.store.get(k).id)) }
const p1 = make(); const p2 = make(); p1.S = { chats: { you: { box: { 0: { r: post[0] } } } }, friends: {} }; p1.tagShort.add(post[1].tag.slice(0, 12)); p1.sync.scope = p2.sync.scope = () => {}
const s1 = fill(p1, post); const s2 = fill(p2, post); assert.strictEqual(s1.size, 700); assert.strictEqual(s2.size, 700)
assert(s1.has(c.idOf(post[0])) && s1.has(c.idOf(post[1]))); const both = [...s1].filter(x => s2.has(x)).length; assert(both > 400 && both < 580, String(both)) // 490 if they choose independently
ok('two full phones keep different waiting messages, and always their own')
const line = (m) => 'm' + c.idOf(m).slice(0, 12) + m.tag.slice(0, 12); const more = mail(1000).filter(m => p1.sync.missO(line(m))).length; assert(more > 550 && more < 850, String(more)) // it refuses what it would throw away again
ok('a full phone still takes new ones, but not what it would throw away again')
const k = new Room({ dir, keeper: true, now: () => now, swarm: { bootstrap: [] } }); k.rm = '5'; assert.strictEqual(fill(k, mail(3600)).size, 3500); ok('a full keeper only throws away what is too much')
fs.rmSync(dir, { recursive: true, force: true }); console.log('keep: all passed'); process.exit(0)
