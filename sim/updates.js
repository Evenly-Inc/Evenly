// How much a phone downloads a day to stay up to date, once it has everybody. Real choices by core/sync.js, made-up records.
// node sim/updates.js 5000 2     (people on the phone, times a day that the sheet of an average person changes)
const os = require('os'); const fs = require('fs'); const path = require('path'); const Room = require('../core/room'); const c = require('../core/crypto'); const R = require('../core/records')
const N = +process.argv[2] || 5000; const EACH = +(process.argv[3] ?? 2); const DAY = 864e5; let now = Date.now(); const hex = (n = 32) => c.hex(c.random(n))
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'updates-')); const r = new Room({ dir, people: N + 100, now: () => now, swarm: { bootstrap: [] } }); r.rm = '5'; const ids = Array.from({ length: N }, () => hex()); const me = hex()
r.me = { id: me }; r.S = { friends: {}, chats: {}, intros: {}, sent: {}, glances: {}, liked: {}, adds: [], invites: [], chain: [], by: '' }; r._react = r.changed = () => {}; r.sync.scan = () => {}
// 8 friends each, so about 70 people are friends or theirs; the rest is further away
const fr = new Map([[me, new Set(ids.slice(0, 8))]]); ids.forEach((id, i) => fr.set(id, new Set([i < 8 ? me : ids[Math.floor((i - 8) / 7)]]))); ids.forEach((id, i) => { if (i >= 8) fr.get(ids[Math.floor((i - 8) / 7)]).add(id) }); for (const x of ids.slice(0, 8)) r.S.friends[x] = { t: 1 }
const sig = 'A'.repeat(3312); let nr = 0; const card = (id) => r.put({ k: 'f', rm: '*', t: now, pk: id, keys: String(nr++).padStart(c.KEYLEN, 'A'), by: '', n: 'P', fr: [...fr.get(id)].slice(0, 150), sig }, null, true, R.TRUST)
const prof = (id) => ({ k: 'p', rm: '5', t: now, pk: id, n: 'P', age: 30, g: 'w', sk: 'm', want: 0, tags: [1, 2], job: 'Baker', q: 'What do you cook?', bio: 'x'.repeat(120), ph: [hex()], rd: 7, w: 0, sig }); const sheet = (id) => ({ k: 's', rm: '5', t: now, pk: id, o: Math.floor(Math.random() * 1e4), st: 0, cl: [], sig })
card(me); for (const id of ids) { card(id); now += 1; r.put(prof(id), null, true, R.TRUST); r.put(sheet(id), null, true, R.TRUST) } r.sync.scope()
r._today = new Set(ids.slice(200, 230)); const theirs = new Map(ids.map(id => [id, { p: r.get('p:' + id), s: r.get('s:' + id), next: now + Math.random() * 3 * DAY }])); const con = { theirs: new Map() }
let bytes = 0; let all = 0; const HOURS = 24 * 12; const from = 24 * 6 // the first days do not count
for (let h = 0; h < HOURS; h++) {
  now += DAY / 24; if (h % 24 === 0) r._today = new Set(Array.from({ length: 30 }, () => ids[Math.floor(Math.random() * N)]))
  for (const id of ids) {
    const o = theirs.get(id); if (now > o.next) { o.p = prof(id); o.s = sheet(id); o.next = now + 3 * DAY; if (h >= from) all += JSON.stringify(o.p).length + JSON.stringify(o.s).length } else if (Math.random() < EACH / 24) { o.s = sheet(id); if (h >= from) all += JSON.stringify(o.s).length }
    const line = id.slice(0, 12) + r.sync.line(id, true).slice(12, 20) + c.idOf(o.p).slice(0, 4) + c.idOf(o.s).slice(0, 4)
    for (const i of r.sync.miss(line, con)) { const x = i === '2' ? o.p : o.s; if (h >= from) bytes += JSON.stringify(x).length; r.put(x, null, true, R.TRUST) }
  }
}
let old = 0; for (const id of ids) old = Math.max(old, now - r.get('p:' + id).t)
const d = (HOURS - from) / 24; console.log(JSON.stringify({ people: N, sheetChangesADay: EACH, everythingMBaDay: +(all / d / 1e6).toFixed(1), downloadedMBaDay: +(bytes / d / 1e6).toFixed(1), oldestProfileDays: +(old / DAY).toFixed(1) })); process.exit(0)
