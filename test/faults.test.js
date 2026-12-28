// Small faults that a review found. Each of these went wrong before.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert')
const Room = require('../core/room'); const Code = require('../core/code'); const c = require('../core/crypto'); const R = require('../core/records'); const { nightOf } = R
const ok = (m) => console.log('  ok ', m); const DAY = 864e5; let now = Date.now(); const dirs = []; const all = []
const rest = (ms) => new Promise(resolve => setTimeout(resolve, ms))
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'faults-')); dirs.push(d); return d }
const make = (dir, notes = []) => { const r = new Room({ dir, now: () => now, fast: 50, swarm: { bootstrap: [] }, onevent: (e, x) => notes.push([e, x]) }); r.open = async () => {}; all.push(r); return r }
const prof = (n) => ({ n, age: 30, g: 'w', sk: 'm', want: 0, tags: [], job: '', q: 'Tea?', bio: '', photos: [] })
const id = (x) => x.repeat(32); const chat = (over) => ({ fr: 1, ks: [id('aa')], m: [], out: 0, in: 0, un: 0, t: now, end: 0, box: {}, p: {}, ...over })

// What a full disk, a phone that stops halfway and a damaged file do. Nothing readable may be written over.
async function diskFaults () {
  const who = id('b1'); const other = id('b2'); const line = (m) => ({ s: 't', m, t: now })
  const begin = async () => { const r = make(tmp()); await r.signup(prof('Disk'), 'x1', null); r.rm = 'x1'; r.S.chats[who] = chat({ m: [line('one'), line('two')] }); r.S.chats[other] = chat({ m: [line('safe')] }); r.save(true); r.closed = true; return r }
  const said = (r, w) => r.S.chats[w].m.map(x => x.m)
  { const a = await begin(); const f = path.join(a.dir, 'chats', who); const whole = fs.readFileSync(f, 'utf8'); fs.writeFileSync(f, whole.slice(0, -5)); const b = make(a.dir); assert.deepStrictEqual(said(b, other), ['safe']); assert.strictEqual(said(b, who).length, 1); assert(/could not be read/.test(said(b, who)[0])); b.S.chats[who].m.push(line('new')); b.save(true); b.closed = true
    assert.strictEqual(fs.readFileSync(f + '.bad1', 'utf8'), whole.slice(0, -5)); assert.strictEqual(said(make(a.dir), who).at(-1), 'new'); ok('a damaged chat is put aside, said so, and the other chats go on')
    fs.writeFileSync(f + '.bad1', whole); const d = make(a.dir); assert.deepStrictEqual(said(d, who), ['one', 'two', 'new']); assert(!fs.existsSync(f + '.bad1')); ok('and when it can be read after all, the messages are back in their place') }
  { // Twice in a row, and the disk is full just when the messages can be read again.
    const a = await begin(); const f = path.join(a.dir, 'chats', who); const read = fs.readFileSync; const write = fs.writeFileSync; const blind = (what) => { fs.readFileSync = (p, ...x) => { if (what(String(p))) throw Object.assign(Error('EIO'), { code: 'EIO' }); return read(p, ...x) }; try { return make(a.dir) } finally { fs.readFileSync = read } }
    const b = blind(p => p.startsWith(f)); b.S.chats[who].m.push(line('three')); b.save(true); b.closed = true; const d = blind(p => p.startsWith(f)); d.S.chats[who].m.push(line('four')); d.save(true); d.closed = true; assert.strictEqual(said(d, who).filter(x => /could not/.test(x)).length, 2)
    const g = blind(p => p === f + '.bad2'); assert.deepStrictEqual(said(g, who).filter(x => !/could not/.test(x)), ['one', 'two', 'four']); g.save(true); g.closed = true
    fs.writeFileSync = () => { throw Object.assign(Error('ENOSPC'), { code: 'ENOSPC' }) }; let e; try { e = make(a.dir) } finally { fs.writeFileSync = write } const all = ['one', 'two', 'three', 'four']; assert.deepStrictEqual(said(e, who), all); assert(fs.existsSync(f + '.bad2')); e.save(true); e.closed = true
    const h = make(a.dir); assert.deepStrictEqual(said(h, who), all); h.closed = true; assert.deepStrictEqual(fs.readdirSync(path.dirname(f)).filter(x => /bad/.test(x)), []); assert.deepStrictEqual(said(make(a.dir), who), all); ok('also when it goes wrong twice, or on a full disk: every message is back once, in its place') }
  { const a = await begin(); const f = path.join(a.dir, 'chats', who); const read = fs.readFileSync; fs.readFileSync = (p, ...x) => { if (String(p).startsWith(f)) throw Object.assign(Error('EIO'), { code: 'EIO' }); return read(p, ...x) }; let b; try { b = make(a.dir) } finally { fs.readFileSync = read } b.save(true); b.closed = true; assert.deepStrictEqual(said(make(a.dir), who), ['one', 'two']); ok('a chat that can not be read for a moment is not emptied') }
  { const a = await begin(); const f = path.join(a.dir, 'me.json'); const whole = fs.readFileSync(f, 'utf8'); const read = fs.readFileSync; fs.readFileSync = (p, ...x) => { if (p === f) throw Object.assign(Error('EIO'), { code: 'EIO' }); return read(p, ...x) }; try { assert.throws(() => make(a.dir), /EIO/) } finally { fs.readFileSync = read } assert.strictEqual(make(a.dir).S.seed, a.S.seed)
    fs.writeFileSync(f, whole.slice(0, -9)); assert.strictEqual(make(a.dir).S, null); assert.strictEqual(fs.readFileSync(f + '.bad1', 'utf8'), whole.slice(0, -9)); ok('an account that can not be read is not replaced by an empty one, and a damaged one is put aside') }

  // The shared storage: a full disk in the middle of adding to it.
  { const notes = []; const r = make(tmp(), notes); await r.signup(prof('Full'), 'x1', null); r.rm = 'x1'; r.publishCard(); r.saveRoom(); r.publishSheet(); await r.publishProfile(); const n = r.store.size; const add = fs.appendFileSync; fs.appendFileSync = (p, d) => { add(p, String(d).slice(0, 40)); throw Object.assign(Error('ENOSPC'), { code: 'ENOSPC' }) }; try { r.saveRoom() } finally { fs.appendFileSync = add } assert(r.dirty); assert(notes.some(x => x[0] === 'error' && /ENOSPC/.test(x[1])))
    r.saveRoom(); assert(!r.dirty); r.closed = true; const b = make(r.dir); b.rm = 'x1'; b._loadRoom(); assert.strictEqual(b.store.size, n); ok('what did not fit in the shared storage is written later') }
  { const r = make(tmp()); await r.signup(prof('Later'), 'x1', null); r.S.chats[who] = chat({ m: [line('one')] }); const write = fs.writeFileSync; fs.writeFileSync = () => { throw Object.assign(Error('ENOSPC'), { code: 'ENOSPC' }) }; try { r.save(); await rest(40); await r.suspend() } finally { fs.writeFileSync = write } await rest(400); assert.strictEqual(JSON.parse(fs.readFileSync(path.join(r.dir, 'chats', who))).length, 1); ok('a full disk stops neither saving later nor going to sleep') }

  // One job that goes wrong.
  { const r = make(tmp()); await r.signup(prof('Jobs'), 'x1', null); r.rm = 'x1'; let ran = 0; r.publishSheet = () => { throw Error('odd') }; r._expireSent = () => { ran++ }; r._search = r._doors = r._meets = () => {}; r._tick(); assert.strictEqual(ran, 1); ok('one job that goes wrong does not keep the others from their turn') }

  // Erasing, while the phone goes to sleep.
  { const r = make(tmp()); await r.signup(prof('Gone'), 'x1', null); r.rm = 'x1'; r.publishCard(); let leave; r.swarm = { destroy: () => new Promise(resolve => { leave = resolve }) }; const done = r.erase(); const asleep = r.suspend(); for (let i = 0; i < 100 && !leave; i++) await rest(5); r.dirty = true; r.suspend(); r.saveRoom(); r.save(true); leave(); await done; await asleep; assert.deepStrictEqual(fs.readdirSync(r.dir).filter(x => /me\.json|room\.log/.test(x)), []); ok('after erasing nothing comes back, also when the phone goes to sleep at that moment') }

  // An invitation is given, and the app stops before the shared storage was written.
  { const r = make(tmp()); await r.signup(prof('Ann'), 'x1', null); r.rm = 'x1'; const g = c.identity(c.random(32), r.me.id); r.S.invites.push({ s: c.hex(c.random(16)), t: now, asks: [{ who: g.id, kh: g.kh, nw: 1 }] }); r.accept(g.id); assert(r.S.invites[0].v); r.closed = true
    const b = new Room({ dir: r.dir, now: () => now, fast: 50, swarm: { bootstrap: [] } }); b._power = () => {}; await b.open(); assert.strictEqual(b.get(R.keyOf(r.S.invites[0].v))?.who, g.id); await b.close(); ok('an invitation that was given is still there when the app stopped right after it') }
}

// Cheap ways to keep a phone busy, and a clock that is far ahead for a moment.
async function busyAndClock () {
  const b4a = require('b4a'); const line = () => ({ stream: { destroy () { this.gone = 1 } }, buf: [], len: 0, bad: 0, budget: 12000, pics: 0, photos: new Set(), chats: new Set(), pk: id('cc'), known: new Set() })
  const frame = (m) => { const body = b4a.from(JSON.stringify(m)); const head = b4a.alloc(4); new DataView(head.buffer, head.byteOffset, 4).setUint32(0, body.byteLength); return b4a.concat([head, body]) }
  { const r = make(tmp()); await r.signup(prof('Slow'), 'x1', null); const heard = []; r._message = (con, m) => heard.push(m); const con = line(); const all = b4a.concat([frame({ a: 'x', big: 'y'.repeat(3e4) }), frame({ a: 'z' }), frame({ a: 'end' })]); const concat = b4a.concat; let copied = 0; b4a.concat = (l) => { const out = concat(l); copied += out.byteLength; return out }
    try { for (let i = 0; i < all.byteLength; i++) r._data(con, all.subarray(i, i + 1)) } finally { b4a.concat = concat } assert.deepStrictEqual(heard.map(m => m.a), ['x', 'z', 'end']); assert.strictEqual(con.len, 0); assert(copied < 40 * all.byteLength, String(copied / all.byteLength)); ok('a message in tiny pieces is put together once')
    heard.length = 0; r._data(con, all); assert.strictEqual(heard.length, 3); ok('and several at once are read one by one') }

  { const r = make(tmp()); await r.signup(prof('Many'), 'x1', null); r.rm = 'x1'; const names = []; for (let i = 0; i < 300; i++) { const w = c.hex(c.hash('who', String(i))); names.push(w); r.S.chats[w] = chat({ ks: [c.hex(c.hash('ck', String(i)))] }) } const sent = []; r._send = (con, m) => sent.push(m); r.swarm = { keyPair: { publicKey: c.unhex(id('dd')) } }; r._announceChats(line()); assert.strictEqual(sent[0].t.length, 300); ok('every chat gets its direct line, also with more than 200')
    r._resend = r._photosOut = () => {}; const con = line(); const mine = r.keysOf(names[7])[0]; r._message(con, { a: 'here', t: [r._here(mine, con.pk)] }); assert.deepStrictEqual([...con.chats], [names[7]]); const left = con.budget; r._message(con, { a: 'here', t: Array(160000).fill('00'.repeat(12)) }); assert(left - con.budget > 3000); r.swarm = null; ok('a list without end costs whoever sends it') }

  { const r = make(tmp()); await r.signup(prof('Code'), 'x1', null); r.rm = 'x1'; const g = c.identity(c.random(32)); const i = { s: c.hex(c.random(16)), t: now - DAY, who: id('ee') }; r.S.invites.push(i); const q = { k: 'q', rm: '*', t: now, to: r.me.id, kh: g.kh, by: '', tag: r._claim(i.s, g.kh, '') }; const sent = []; r._send = (con, m) => sent.push(m)
    const sign = c.sign; let signed = 0; c.sign = (...x) => { signed++; return sign(...x) }; const [a, b] = [line(), line()]; try { for (let n = 0; n < 50; n++) r._tellCode(q, a); r._tellCode(q, b); assert.strictEqual(sent.length, 2); for (let n = 0; n < 9; n++) r._tellCode({ ...q, t: now + 5000 }, a) } finally { c.sign = sign } assert.deepStrictEqual([signed, sent.length, sent[2].m.s], [1, 3, 'used']); ok('the same question about a code is answered once on a line, and signed once. Whoever tries again hears it again') }

  { const r = make(tmp()); await r.signup(prof('Clock'), 'x1', null); r.rm = 'x1'; r._doors = r._meets = r._search = r._ask = r._unsent = () => {}; r.clocks = new Map([['a', 0]]); r._tick(); const w = id('b1'); r.S.sent[w] = { id: null, t: now, text: 'Hi', p: {}, ck: id('aa') }; r.S.glances[w] = { t: now, ck: id('ab') }; r.S.liked[w] = { t: now, ck: id('ac') }; r.S.inbox.x = { id: 'x', a: id('b2'), m: 'Hello', t: now, ck: id('ad'), s: now }; r.S.adds.push({ to: id('b3'), s: 'aa', t: now });
    const there = () => [r.S.sent[w], r.S.glances[w], r.S.liked[w], r.S.inbox.x, r.S.adds[0]].filter(Boolean).length; now += 365 * DAY; r._tick(); assert.strictEqual(there(), 5); r.clocks = new Map([['a', -365 * DAY]]); r._tick(); assert.strictEqual(there(), 5); now -= 365 * DAY; r._tick(); r.clocks.set('a', 0); r._tick(); assert.strictEqual(there(), 5); ok('a clock that is far ahead for a moment ends nothing')
    now += 365 * DAY; r.save(true); r.clocks.clear(); const back = make(r.dir); back.rm = 'x1'; back._doors = back._meets = back._search = back._ask = back._unsent = () => {}; back._doubt = now - back.S.last > DAY; back._tick(); assert(back.S.sent[w] && back.S.inbox.x && back.S.liked[w]); back.closed = true; now -= 365 * DAY; r._tick(); r.clocks.set('a', 0); r._tick(); ok('also when the app starts again while the clock is still ahead')
    now += 15 * DAY; r._tick(); assert.strictEqual(there(), 5); r.clocks.set('a', 0); r._tick(); assert(!r.S.sent[w] && !r.S.inbox.x && r.S.glances[w]); ok('after two weeks of sleep a first message ends, but only once other phones say what day it is'); now -= 15 * DAY }
}

async function viewOnceFaults () {
  const start = require('../core/api')
  const who = id('dd'); const oi = 'ef'.repeat(12)
  const data = 'data:image/jpeg;base64,cGhvdG8='
  const diskFull = Object.assign(Error('no space left'), { code: 'ENOSPC' })
  const fixture = async () => {
    const dir = tmp()
    const session = () => {
      const open = Room.prototype.open
      Room.prototype.open = async () => {} // no sockets or DHT, including on reopen
      let api; let reply
      try { api = start({ dir }, x => { if (x.re === 1) reply = x }) } finally { Room.prototype.open = open }
      const room = api.room; room.open = async () => {}; all.push(room)
      const once = async (p) => { await api.handle({ id: 1, cmd: 'once', args: [who, p] }); return reply }
      return { room, once }
    }
    const { room, once } = session()
    await room.signup(prof('Ada'), 'x1', null)
    const p = room._keepPhoto(data); const regular = room._keepPhoto(data)
    room._startChat(who, [{ s: 't', p, oi, o: 1, t: now }, { s: 't', p: regular, t: now }], [id('de')], true)
    room.save(true)
    const chatFile = 'chats/' + who
    const saved = () => JSON.parse(fs.readFileSync(path.join(dir, chatFile), 'utf8'))[0]
    const wire = []
    const stream = { write: b => wire.push(JSON.parse(b.subarray(4))) }
    room.conns.add({ chats: new Set([who]), stream })
    return { room, once: () => once(p), session, p, regular: path.join(dir, 'photos', regular), file: path.join(dir, 'photos', p), chatFile, saved, wire, stream }
  }

  for (const fail of ['chat file', 'me.json']) {
    const f = await fixture(); const { room, chatFile, saved, file, wire } = f
    const write = room._write
    if (fail === 'me.json') { room.S.chats[who].m.push({ s: 't', m: 'Another message', t: now }); room.save() }
    room._write = function (name, value) {
      if (fail === 'me.json' ? name === fail : name === chatFile && value[0].o === 2) throw diskFull
      write.call(this, name, value)
    }
    assert.deepStrictEqual(await f.once(), { re: 1, err: diskFull.message })
    assert.deepStrictEqual(wire, [], 'nobody should hear seen after a failed ' + fail + ' write')
    assert.strictEqual(fs.readFileSync(file, 'utf8'), data)
    assert.strictEqual(saved().o, 1)
    assert.strictEqual(f.session().room.S.chats[who].m[0].o, 1)
    if (fail === 'me.json') assert.strictEqual(room._owed, true)
    room._write = write
    f.stream.write = b => { assert.strictEqual(saved().o, 2); wire.push(JSON.parse(b.subarray(4))) }
    assert.deepStrictEqual(await f.once(), { re: 1, ok: data })
    assert.deepStrictEqual(wire.map(m => m.a), ['seen'])
    assert.strictEqual(fs.existsSync(file), false)
    assert.deepStrictEqual(await f.once(), { re: 1, ok: null })
    const reopened = f.session()
    assert.strictEqual(reopened.room.S.chats[who].m[0].o, 2)
    assert.deepStrictEqual(await reopened.once(f.p), { re: 1, ok: null })
    if (fail === 'me.json') assert.strictEqual(reopened.room.S.chats[who].m.at(-1).m, 'Another message')
    ok('view-once survives a failed ' + fail + ' write, then opens and reports seen once')
  }

  const f = await fixture()
  const unlink = fs.unlinkSync
  fs.unlinkSync = function (file) {
    if (file === f.file) throw Object.assign(Error('cannot unlink'), { code: 'EACCES' })
    return unlink.call(this, file)
  }
  try {
    assert.deepStrictEqual(await f.once(), { re: 1, ok: data })
    assert.deepStrictEqual(f.wire.map(m => m.a), ['seen'])
    assert.strictEqual(f.saved().o, 2)
    assert.strictEqual(fs.existsSync(f.file), true)
    assert.deepStrictEqual(await f.session().once(f.p), { re: 1, ok: null })
  } finally { fs.unlinkSync = unlink }
  assert.deepStrictEqual(await f.session().once(f.p), { re: 1, ok: null })
  assert.strictEqual(fs.existsSync(f.file), false)
  assert.strictEqual(fs.existsSync(f.regular), true)
  ok('a consumed photo cannot reopen while unlink fails, and reopening retries cleanup')

  const g = await fixture()
  g.stream.write = () => { throw Error('connection closed') }
  assert.deepStrictEqual(await g.once(), { re: 1, ok: data })
  const reopened = g.session()
  assert.strictEqual(reopened.room.S.chats[who].m[0].tell, 1)
  assert.deepStrictEqual(await reopened.once(g.p), { re: 1, ok: null })
  reopened.room.conns.add({ chats: new Set([who]), stream: { write: b => g.wire.push(JSON.parse(b.subarray(4))) } })
  reopened.room._onceOut(who)
  reopened.room._onceOut(who)
  assert.deepStrictEqual(g.wire.map(m => m.a), ['seen'])
  ok('a synchronous send failure keeps the committed seen notice for the next connection')

  const h = await fixture(); const write = h.room._write
  h.room._write = function (name, value) {
    if (name === h.chatFile && value[0].o === 2 && !value[0].tell) throw diskFull
    write.call(this, name, value)
  }
  assert.deepStrictEqual(await h.once(), { re: 1, ok: data })
  assert.strictEqual(h.room._owed, true)
  assert.deepStrictEqual(h.wire.map(m => m.a), ['seen'])
  assert.strictEqual(h.saved().tell, 1)
  assert.strictEqual(fs.existsSync(h.file), false)
  assert.deepStrictEqual(await h.session().once(h.p), { re: 1, ok: null })
  ok('failure to clear a sent notice cannot undo or fail the committed open')

  for (const code of ['EACCES', 'EIO']) {
    const f = await fixture()
    const read = fs.readFileSync
    const write = f.room._write
    const fault = Object.assign(Error('photo read failed: ' + code), { code })
    const writes = []
    f.room._write = function (name, value) { writes.push(name); return write.call(this, name, value) }
    fs.readFileSync = function (file, ...args) {
      if (file === f.file) throw fault
      return read.call(this, file, ...args)
    }
    let reply
    try { reply = await f.once() } finally { fs.readFileSync = read }
    assert.deepStrictEqual(reply, { re: 1, err: fault.message })
    assert.deepStrictEqual(writes, [])
    assert.deepStrictEqual(f.wire, [])
    assert.strictEqual(fs.readFileSync(f.file, 'utf8'), data)
    assert.strictEqual(f.room.S.chats[who].m[0].o, 1)
    assert.strictEqual(f.session().room.S.chats[who].m[0].o, 1)
    assert.deepStrictEqual(await f.once(), { re: 1, ok: data })
    assert.deepStrictEqual(f.wire.map(m => m.a), ['seen'])
    assert.strictEqual(f.saved().o, 2)
    assert.strictEqual(fs.existsSync(f.file), false)
    assert.deepStrictEqual(await f.once(), { re: 1, ok: null })
    ok('a photo read that fails with ' + code + ' leaves the photo unopened and available for retry')
  }

  const gone = await fixture(); fs.unlinkSync(gone.file)
  assert.deepStrictEqual(await gone.once(), { re: 1, ok: null })
  assert.strictEqual(gone.saved().o, 2)
  assert.deepStrictEqual(gone.wire, [])
  ok('a missing photo is retired without reporting it as seen')
}

async function main () {
  const dir = tmp(); const a = make(dir); await a.signup(prof('Nora'), 'x1', null); const me = a.me.id; a.rm = 'x1'; a.publishCard(); await a.publishProfile(); a.publishSheet()

  await assert.rejects(a.rejoin(Code.write(me, '11'.repeat(16), 'Nora')), /your own code/); ok('your own code never starts the account again')

  // Someone is let in, and the app is closed at that very moment.
  const w = c.identity(c.random(32), me); a.S.invites.push({ s: '22'.repeat(16), t: now, asks: [{ who: w.id, kh: w.kh, nw: 1 }] }); a.allowance = () => ({ total: 10, from: 0 }); const put = a.put; let saved
  a.put = (r, ...x) => { if (r.k === 'v') saved = JSON.parse(fs.readFileSync(path.join(dir, 'me.json'), 'utf8')).invites.some(i => i.v?.n === r.n && i.who === w.id); return put.call(a, r, ...x) }
  a.accept(w.id); a.put = put; assert.strictEqual(saved, true); ok('an invitation is on disk before anyone else gets it')

  // The clock was an hour ahead, and is right again.
  a.S.profile.job = 'baker'; now += 36e5; await a.publishProfile(); assert.strictEqual(a.get('p:' + me).job, 'baker')
  now -= 36e5; a.S.profile.job = 'cook'; await a.publishProfile(); assert.strictEqual(a.get('p:' + me).job, 'cook'); ok('an edited profile goes out, also after the clock was set back')
  now += 36e5; a.S.profile.n = 'Nora B'; a.publishCard(); assert.strictEqual(a.get('f:' + me).n, 'Nora B'); now -= 36e5; a.S.profile.n = 'Nora C'; a.publishCard(); const f = a.get('f:' + me); assert.strictEqual(f.n, 'Nora C'); assert(f.t <= now + R.SKEW); ok('so does the card with my friends')
  now += 3e5; a.S.profile.job = 'smith'; await a.publishProfile(); now -= 3e5; a.S.profile.job = 'pilot'; const t = a.get('p:' + me).t; await a.publishProfile(); assert.strictEqual(a.get('p:' + me).job, 'pilot'); assert(a.get('p:' + me).t > t); ok('and a few minutes back is no problem, others may have the last one')

  a.S.looks = [[now - 30 * DAY, id('01')], [now - 8 * DAY, id('02')], [now - DAY, id('03')]]; assert.strictEqual(a.state().looks, 1); ok('looks from before this week do not count for this week')

  const night = nightOf(now); a.S.looked = { [night - 30 + id('12')]: 1, [night - 30 + ':' + id('12')]: 1, [night - 1 + ':' + id('34')]: 1 }
  const you = c.identity(c.random(32), ''); a.put(c.sign({ k: 'f', rm: '*', t: now, pk: you.id, keys: you.keys, by: '', n: 'You', fr: [] }, you), null, true)
  a.put(c.sign(await c.work(a.rec({ k: 'p', pk: you.id, n: 'You', age: 30, g: 'm', sk: 'w', want: 0, tags: [], job: '', q: 'Tea?', bio: '', ph: [], rd: 6 }), R.BITS.p), you)); assert(a.get('p:' + you.id))
  await a.look(you.id); assert.deepStrictEqual(Object.keys(a.S.looked).sort(), [night - 1 + ':' + id('34'), night + ':' + you.id].sort()); ok('whom you looked at is forgotten after three days')

  const half = (x) => x.repeat(16); a.S.closes = [[half('0a'), 'a', now], [half('0b'), 'n', now], ...Array.from({ length: 600 }, () => [c.hex(c.random(16)), 'v', now])]; a.publishSheet()
  const cl = new Map(a.get('s:' + me).cl); assert.strictEqual(cl.size, 500); assert.strictEqual(cl.get(half('0a')), 'a'); assert.strictEqual(cl.get(half('0b')), 'n'); ok('junk letters do not push out an answer someone waits for')

  // Ann warned me, and is not my friend any more. Bo is.
  const ann = id('a1'); const bo = id('b0'); const bad = id('ba'); a.inside = () => true
  a.S.friends = { [ann]: { t: now, ok: 1 }, [bo]: { t: now, ok: 1 } }; a.S.chats = { [bo]: chat() }; a.S.heard = { [ann]: { t: now, it: [[bad, '01'.repeat(8), 1]] } }
  const sent = []; a._mailOut = (to, b) => sent.push([to, b.it.some(x => x[0] === bad)]); a.publishWarnings(); assert.deepStrictEqual(sent, [[bo, true]])
  a.S.blocked = [ann]; a.publishWarnings(); assert.deepStrictEqual(sent, [[bo, true], [bo, false]]); ok('a warning is taken back when the one who gave it is blocked')

  // A message arrived, its receipt got lost, and the app was opened again. The message comes once more.
  const dir2 = tmp(); const b = make(dir2); await b.signup(prof('Bo'), 'x1', null); const who = id('c1'); b.S.chats[who] = chat(); b._expect(who); R.BITS.m = 0
  const key = b.keysOf(who)[0]; const mail = (i, m) => ({ k: 'm', rm: 'x1', t: now, w: 0, tag: R.tagOf(c.hex(b._pre(key, who, i))), box: c.lock(b._lockKey(key, who, i), { t: now, b: { m } }) })
  const got = (r) => { const l = []; r._send = (con, m) => l.push(m.a); return l }; const con = {}
  let l = got(b); const first = mail(0, 'Hello'); b._mail(first, con); assert.deepStrictEqual(l, ['got']); for (let i = 1; i < 70; i++) b._mail(mail(i, 'Nr ' + i), con); b.save(true)
  const b2 = make(dir2); l = got(b2); for (const w in b2.S.chats) b2._expect(w); assert.strictEqual(b2.S.chats[who].in, 70)
  b2._mail(mail(40, 'Nr 40'), con); assert.deepStrictEqual(l, ['got']); assert.strictEqual(b2.S.chats[who].m.length, 70); ok('a message that comes again after a restart gets its receipt, and is not shown twice')

  // The disk is full just when a message comes in. Nobody may hear that it arrived before it is kept.
  const d5 = tmp(); const b5 = make(d5); await b5.signup(prof('Bas'), 'x1', null); b5.S.chats[who] = chat(); b5._expect(who); b5.rm = 'x1'; b5.save(true); const k5 = b5.keysOf(who)[0]
  const text = { k: 'm', rm: 'x1', t: now, w: 0, tag: R.tagOf(c.hex(b5._pre(k5, who, 0))), box: c.lock(b5._lockKey(k5, who, 0), { t: now, b: { m: 'Only once' } }) }; const said = got(b5); const done = []; b5._delivered = (pre) => done.push(pre)
  const later = b5.later; let again; b5.later = function (ms, f) { if (ms === 10e3) { again = f; return 1 } return later.call(this, ms, f) }; const write = b5._write; let full = 'chats/'; b5._write = function (f, v) { if (f.startsWith(full)) throw Object.assign(Error('no space left'), { code: 'ENOSPC' }); return write.call(this, f, v) }
  const onDisk = () => { const f = path.join(d5, 'chats', who); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).filter(m => m.m === 'Only once').length : 0 }
  assert.strictEqual(b5.put(text), 'new'); assert.strictEqual(onDisk(), 0); b5._mail(text, con); b5._mail(text, null); assert.deepStrictEqual([said, done], [[], []]); assert(b5.store.has(R.keyOf(text)))
  full = 'me.json'; again(); assert.deepStrictEqual(done, []); full = '-'; again(); assert.strictEqual(done.length, 1); assert.strictEqual(onDisk(), 1); b5._mail(text, con); assert.deepStrictEqual(said, ['got'])
  b5.closed = true; const b6 = make(d5); assert.strictEqual(b6.S.chats[who].in, 1); assert.deepStrictEqual(b6.state().chats.find(x => x.id === who).m.map(m => m.m), ['Only once']); ok('with a full disk nobody hears that a message arrived, until it is kept. Then it is there once')

  // A phone that passes messages on keeps one back.
  now += DAY; b2._mail(mail(71, 'Nr 71'), con); const chatOf = (r) => r.state().chats.find(x => x.id === who); assert(!chatOf(b2).gap); now += 4 * 60e3; assert.strictEqual(chatOf(b2).gap, 1); assert.strictEqual(chatOf(b2).m.at(-1).m, 'Nr 69'); b2.save(true)
  const b3 = make(dir2); got(b3); b3._expect(who); assert.strictEqual(chatOf(b3).gap, 1); b3._mail(mail(70, 'Nr 70'), con); assert.strictEqual(chatOf(b3).gap, 0); assert.strictEqual(chatOf(b3).m.at(-1).m, 'Nr 71'); ok('the reader hears that an earlier message is still on its way, until it is there')

  // Someone kept a first message, and sends it again after it expired.
  const cy = make(tmp()); await cy.signup(prof('Cy'), 'x1', null); cy.rm = 'x1'; cy.publishCard(); cy.linked = cy.sure = cy.shown = () => true; R.BITS.h = R.BITS.p = 0; const w1 = c.identity(c.random(32), '')
  cy.put(c.sign({ k: 'f', rm: '*', t: now, pk: w1.id, keys: w1.keys, by: '', n: 'Wim', fr: [] }, w1), null, true); cy.put(c.sign(cy.rec({ k: 'p', w: 0, pk: w1.id, n: 'Wim', age: 30, g: 'm', sk: 'w', want: 0, tags: [], job: '', q: 'Tea?', bio: '', ph: [], rd: 6 }), w1)); assert(cy.get('p:' + w1.id))
  const hi = (t, text) => cy.put({ k: 'h', rm: 'x1', t: now, w: 0, to: cy.me.id, box: c.seal(c.sign({ k: 'hello', pk: w1.id, to: cy.me.id, m: text, ck: c.hex(c.random(32)), t }, w1), cy.me.keys) })
  hi(now - 20 * DAY, 'Long ago'); cy._readInbox(); assert.strictEqual(Object.keys(cy.S.inbox).length, 0); hi(now - 10 * DAY, 'Last week'); cy._readInbox(); assert.deepStrictEqual(Object.values(cy.S.inbox).map(h => h.m), ['Last week']); ok('a first message that expired does not come back as a new one')

  // A photo waited, the app starts again, and the other phone is there before anything was saved.
  const d1 = tmp(); const p1 = make(d1); await p1.signup(prof('Pia'), 'x1', null); const w2 = 'ab'.repeat(32); p1._startChat(w2, [{ s: 'n', m: 'x' }], ['cd'.repeat(32)], 1); p1.photo(w2, 'data:image/jpeg;base64,' + Buffer.from('x').toString('base64')); p1.save(true); p1.closed = true
  const p2 = make(d1); const line = { stream: {}, budget: 100, chats: new Set(), pk: 'aa'.repeat(32) }; const went = []; p2._send = (_, m) => went.push(m.a); p2._resend = () => {}; p2.swarm = { keyPair: { publicKey: Buffer.alloc(32) } }; p2.conns.add(line)
  p2._message(line, { a: 'here', g: 1, t: p2.keysOf(w2).map(k => p2._here(k, line.pk)) }); assert(went.includes('photo')); p2.conns.delete(line); p2.swarm = null; ok('a photo that waited also goes when the other phone is there right after the app started')

  // One request to become friends ends and another one begins: as many names as before, but not the same ones.
  const s1 = '11'.repeat(32); const s2 = '22'.repeat(32); p2.S.adds = [{ to: s1, t: now }]; p2.save(); assert(p2.sync.names().has(s1.slice(0, 12))); p2.S.adds = [{ to: s2, t: now }]; p2.save(); assert(p2.sync.names().has(s2.slice(0, 12)) && !p2.sync.names().has(s1.slice(0, 12))); ok('whom I know is worked out again when somebody takes the place of another')

  // The phone is full, and a friend brings somebody along. A phone nearby has their profile, and that is asked for at once.
  const s3 = '33'.repeat(32); const s4 = '44'.repeat(32); p2.S.friends[s4] = { ok: 1, n: 'Fay', t: now }; p2.save(); p2.sync.names(); let seen; const scan = p2.sync.scan; p2.sync.scan = function () { const l = this.look; this.look = () => {}; const con = { theirs: 1 }; p2.conns.add(con); const pump = this.pump; this.pump = () => { seen = this.names().has(s3.slice(0, 12)) }; scan.call(this); p2.conns.delete(con); this.look = l; this.pump = pump }
  p2._intro(s4, { k: 'intro', id: s3, n: 'Someone', ok: 1 }); p2.sync.scan = scan; assert(seen); ok('somebody a friend brings along is known before I look for their profile')

  await diskFaults(); await busyAndClock(); await viewOnceFaults()

  for (const r of all) r.closed = true; await rest(50); for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); console.log('faults: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
