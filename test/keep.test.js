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
fs.rmSync(dir, { recursive: true, force: true }); console.log('keep: all passed'); process.exit(0)
