// What one phone goes through when a large network is offered to it. Real app code, real signatures.
// node sim/phone.js 12000 5000   (people on offer, people this phone may keep, and if you want how many fakes a friend lets in; the first run makes the people. Add --jitless --no-expose-wasm before it for an engine without fast compilation, like on iOS)
const fs = require('fs'); const os = require('os'); const path = require('path')
const Room = require('../core/room'); const c = require('../core/crypto'); const R = require('../core/records'); const T = require('../core/trust')
const M = +process.argv[2] || 12000; const KEEP = +process.argv[3] || 5000; const FAKES = +process.argv[4] || 0; const file = path.join(os.tmpdir(), 'evenly-people-2-' + M + '.jsonl')
const t0 = Date.now() - 60 * R.DAY
async function make () { // a network that grew by invitation, with friendships in groups
  const out = fs.createWriteStream(file); const ids = []; const kids = []; const fr = []
  for (let i = 0; i < M; i++) {
    let by = -1; if (i) { const g = i - i % 150; for (;;) { by = i > g ? g + Math.floor(Math.random() * (i - g)) : Math.floor(Math.random() * i); if (kids[by] < 11) break } }
    const id = c.identity(c.random(), i ? ids[by].id : ''); id.t = i ? ids[by].t + 3.01 * R.DAY / 2 ** 0 : t0; ids.push(id); kids.push(0); fr.push(new Set())
    if (i) { fr[i].add(by); fr[by].add(i); id.n = kids[by]++; id.up = by }
  }
  for (let k = 0; k < M * 3; k++) { const i = Math.floor(Math.random() * M); const g = i - i % 150; const j = Math.random() < 0.7 ? g + Math.floor(Math.random() * 150) : Math.floor(Math.random() * M); if (j < M && j !== i && fr[i].size < 40 && fr[j].size < 40) { fr[i].add(j); fr[j].add(i) } }
  const now = Date.now()
  for (let i = 0; i < M; i++) {
    const m = ids[i]; const l = []
    // invitation dates are squeezed into the past; the slot and waiting rules are switched off for this measurement
    if (i) { const u = ids[m.up]; l.push(c.sign({ k: 'v', rm: '*', t: t0 + i, pk: u.id, keys: u.keys, by: u.by, who: m.id, kh: m.kh, n: m.n }, u)) }
    l.push(c.sign({ k: 'f', rm: '*', t: now - 1e6, pk: m.id, keys: m.keys, by: m.by, n: 'P' + i, fr: [...fr[i]].map(j => ids[j].id).sort() }, m))
    l.push(c.sign({ k: 'p', rm: '5', t: now - 1e6, pk: m.id, n: 'P' + i, age: 20 + i % 40, g: i % 2 ? 'w' : 'm', sk: i % 2 ? 'm' : 'w', want: i % 3, tags: [i % 60, (i + 7) % 60], job: 'Baker', q: 'What do you cook on Sundays?', bio: 'x'.repeat(120), ph: [c.hex(c.random())], rd: 7, w: 0 }, m))
    l.push(c.sign({ k: 's', rm: '5', t: now - 1e6, pk: m.id, o: i % 4, st: i % 5, cl: [] }, m))
    if (!out.write(l.map(x => JSON.stringify(x)).join('\n') + '\n')) await new Promise(resolve => out.once('drain', resolve))
  }
  await new Promise(resolve => out.end(resolve))
}
async function main () {
  if (!fs.existsSync(file)) { await make(); console.log('made', M, 'people'); return }
  R.BITS.p = 0; T.Circle.prototype.allowed = () => true
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phone-')); const room = new Room({ dir, people: KEEP, swarm: { bootstrap: [] } })
  // stand in for other phones that hold everything
  await room.signup({ n: 'Me', age: 30, g: 'm', sk: 'w', want: 0, tags: [1, 2], q: 'Hello you?', bio: '', ph: [] }, '5'); clearInterval(room.beat)
  const people = new Map(); for await (const l of require('readline').createInterface({ input: fs.createReadStream(file) })) { const r = JSON.parse(l); const w = r.k === 'v' ? r.who : r.pk; const p = people.get(w) || {}; p[r.k] = { r, id: c.idOf(r) }; people.set(w, p) }
  const ids = [...people.keys()]; const start = ids[0]; const me = ids[500]
  if (FAKES) { // one friend turns out to be a cheat. Their signatures are not real, so checking is off in this run
    c.verify = () => true; const bad = people.get(me).f.r.fr[0]; const b = people.get(bad); const made = []; const now = Date.now(); const sig = 'A'.repeat(c.SIGLEN || 3312)
    for (let i = 0; i < FAKES; i++) { const keys = Buffer.concat([c.random(32), Buffer.alloc(c.KEYLEN * 3 / 4 - 32)]).toString('base64'); const up = i < 130 ? null : made[(i - 130) % 130 + 130 * Math.floor((i - 130) / 1300)] || made[i % 130]; const by = up ? up.id : bad; const kh = c.keyHash(keys); made.push({ id: c.idFrom(kh, by), keys, kh, by, up, fr: new Set([by]) }) }
    for (const m of made) for (let k = 0; k < 40; k++) { const o = made[Math.floor(Math.random() * FAKES)]; if (o !== m && o.fr.size < 140 && m.fr.size < 140) { o.fr.add(m.id); m.fr.add(o.id) } }
    b.f.r.fr = [...new Set([me, ...b.f.r.fr.slice(0, 19), ...made.slice(0, 130).map(m => m.id)])].slice(0, 150).sort(); b.f.id = c.idOf(b.f.r); const chain = b.f.r
    made.forEach((m, i) => { const from = m.up || { id: bad, keys: chain.keys, by: chain.by }; const v = { k: 'v', rm: '*', t: now - 1e6, pk: from.id, keys: from.keys, by: from.by, who: m.id, kh: m.kh, n: 1000 + i, sig }; const f = { k: 'f', rm: '*', t: now - 1e6, pk: m.id, keys: m.keys, by: m.by, n: 'Fake', fr: [...m.fr].sort(), sig }; people.set(m.id, { v: { r: v, id: c.idOf(v) }, f: { r: f, id: c.idOf(f) } }); ids.push(m.id) })
  }
  const all = new Map([[me, 0]]); for (let l = [me]; l.length;) { const n = []; for (const i of l) { const p = people.get(i); for (const x of [...p.f.r.fr, p.v?.r.pk]) if (x && !all.has(x)) { all.set(x, all.get(i) + 1); n.push(x) } } l = n }
  // take the place of person 500: same friends, same chain
  room.me = { ...room.me, id: me, by: people.get(me).v.r.pk }; room.S.by = room.me.by; for (const f of people.get(me).f.r.fr) room.S.friends[f] = { t: 1, busy: 1 }; room.put(people.get(me).f.r, null, true, R.TRUST)
  // the friend who let me in hands over the whole chain, as in the app
  for (let x = me; people.get(x).v; x = people.get(x).v.r.pk) { room.S.chain.push(people.get(x).v.r); room.put(people.get(x).v.r, null, true, R.TRUST) }
  const short = new Map(ids.map(i => [i.slice(0, 12), i])); const z = '0000'; const line = (i) => { const p = people.get(i); return i.slice(0, 12) + ['v', 'f', 'p', 's'].map(k => p[k]?.id.slice(0, 4) || z).join('') }
  const peer = {}; let sent = 0; let busy = 0; let worst = 0; const con = { alive: true, hi: true, budget: 1e9, chats: new Set(), stream: {} }; const queue = []
  room._send = (_, m) => queue.push(m)
  const time = (f) => { const t = process.hrtime.bigint(); const v = f(); const ms = Number(process.hrtime.bigint() - t) / 1e6; busy += ms; worst = Math.max(worst, ms); return v }
  room.conns.add(con)
  const sum = { a: 'sum', p: ids.map(line).join(''), o: '' }; const t1 = process.hrtime.bigint(); let states = 0; let last = 0; let stateMs = 0
  for (let pass = 0; pass < 3; pass++) {
    if (!pass) { sent += sum.p.length; time(() => room._message(con, sum)) } let idle = 0
    while (idle < 4) {
      const m = queue.shift(); if (!m) { idle++; await new Promise(resolve => setTimeout(resolve, 1200)); continue } idle = 0
      if (m.a !== 'ask') continue
      const r = []; for (const x of m.p) { const p = people.get(short.get(x.slice(0, 12))); for (const i of x.slice(12)) { const e = p[['v', 'f', 'p', 's'][i]]; if (e) r.push(e.r) } }
      const text = JSON.stringify({ a: 'r', r: room.sync.pack(peer, r), e: 1 }); sent += text.length; time(() => room._message(con, JSON.parse(text)))
      if (busy - last > 1500) { last = busy; states++; const b = busy; time(() => room.state()); stateMs += busy - b }
      await new Promise(resolve => setTimeout(resolve, 0))
    }
    time(() => room.sync.tidy())
  }
  // Everyone on offer has a profile and a sheet, except the fakes. A kind of record that is refused would make the phone look lighter than it is.
  if (!FAKES) for (const k of ['f', 'p', 's']) { const n = [...room.of(k)].length; if (n < room.sync.count * 0.95) throw Error('only ' + n + ' records "' + k + '" for ' + room.sync.count + ' people') }
  time(() => room.saveRoom()); const mem = () => { global.gc?.(); return process.memoryUsage().heapUsed / 1e6 }
  global.gc?.(); const total = busy; let s; for (let i = 0; i < 40; i++) { s = time(() => room.state()) } const p1 = process.hrtime.bigint(); for (let i = 0; i < 10; i++) room.state(); const st = Number(process.hrtime.bigint() - p1) / 1e7
  const d = room.dist(); const inside = [...room.sync.held()].filter(i => d.has(i))
  people.clear(); short.clear(); ids.length = 0; const p2 = process.hrtime.bigint(); for (let i = 0; i < 5; i++) { room._circle = null; room.dist() } const dist = Number(process.hrtime.bigint() - p2) / 5e6
  const near = [1, 2, 3, 4, 5].map(n => { let a = 0; let b = 0; for (const [i, x] of all) if (x === n) { a++; if (room.store.has('f:' + i)) b++ } return b + '/' + a }).join(' '); const heap = Math.round(mem()); const again = new Room({ dir, people: KEEP, swarm: { bootstrap: [] } }); again.rm = '5'; const p3 = process.hrtime.bigint(); again._loadRoom(); if (again.sync.count !== room.sync.count) throw Error('not everyone came back'); const start_ = Number(process.hrtime.bigint() - p3) / 1e6
  console.log(JSON.stringify({ offered: M, kept: room.sync.count, placed: inside.length, certs: room.who.size, furthest: room.sync.edge, canMeet: s.eligible, shown: s.people.length, downloadMB: +(sent / 1e6).toFixed(1), diskMB: +(fs.statSync(path.join(dir, 'room.log')).size / 1e6).toFixed(1), cpuSeconds: +(total / 1000).toFixed(1), worstPauseMs: Math.round(worst), screenUpdateMs: +st.toFixed(1), recalcDistancesMs: +dist.toFixed(1), startMs: Math.round(start_), memoryMB: heap, perDistance: near, fakes: FAKES ? [...room.of('f')].filter(k => room.get(k).n === 'Fake').length : undefined }))
  process.exit(0)
}
main()
