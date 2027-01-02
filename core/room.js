// One room = one city. Every phone in it keeps a copy of the room's records,
// checks each one, and passes it on. There is no server and no owner.
const Hyperswarm = require('hyperswarm')
const b4a = require('b4a')
const fs = require('fs')
const path = require('path')
const Gif = require('./gif')
const c = require('./crypto')
const Code = require('./code')
const R = require('./records')
const T = require('./trust')
const { Sync } = require('./sync')
const { search } = require('./chat-search')

const { DAY, PHOTOS, FRIENDS, nightOf } = R
const WINDOW = 30  // cards handed to the screen at a time, more follow while you swipe
const UNDO = 30e3 // how long passing someone who answered can be undone
const END = 60e3 // and how long ending a chat can
const PAGE = 200   // chat messages handed to the screen at a time
const MEETS = 16 // friends and matches I actively look for, the most recent first
const NEAR = 8   // friends whose friends I also look for
const PROOF = 15 // milliseconds of checking at a time
const FRAME = 4 * 1024 * 1024
const PHOTO = 400 * 1024 // in a chat
const PIC = 170 * 1024 // on a profile
const PIECE = 1024 * 1024 // read and write the storage in parts of this size
// Whoever passes a message on can not read it, but could tell a warning or an introduction from an ordinary message by its size.
// So they are all filled up to one of a few sizes. Nearly everything fits in the first.
const SIZES = [2048, 4096, 8192, 16384, 22000]
const fill = (o) => { const n = b4a.byteLength(JSON.stringify({ ...o, z: '' })); const to = SIZES.find(x => x >= n); return to ? { ...o, z: ' '.repeat(to - n) } : o }
const AWAY = 14 * DAY // so long a profile is renewed without anyone opening the app
const QUIET = 8 * DAY // a profile that was not renewed for so long comes after all others
const KEEP = 15 * DAY // how long I remember a code that nobody used: a request lasts 14 days
const GAP = 3 * 60e3 // messages often arrive in another order for a moment. After this I say that one is missing
const PIC_SPACE = 80 * 1024 * 1024 // most that other people's photos may take up here
const LINES = 24 // phones to be connected with at once, and how many while the app is in the background (#39)
const CALM = 6
const KEPT = new Set(['p', 's', 'v', 'f']) // about people. The rest are letters
const JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/

class Room {
  constructor (opts) {
    this.dir = opts.dir
    this.now = opts.now || Date.now
    this.swarmOpts = opts.swarm || {}
    this.fast = opts.fast || 1 // tests shorten waits
    this.emit = opts.onevent || (() => {})
    this.keeper = !!opts.keeper
    this.store = new Map() // key -> { r, id, at, deep }
    this.kinds = new Map() // kind -> keys
    this.who = new Map() // person -> keys of their invitations
    this.keyring = new Map() // the same keys occur in many records and are kept once
    this.tagShort = new Set()
    this.tagged = new Map() // tag -> keys of the letters that carry it
    this.sync = new Sync(this, opts.people || (opts.keeper ? 20000 : 0))
    this.fresh = new Set() // not written to disk yet
    this.ids = new Set()
    this.byTo = new Map() // person -> hello ids
    this.tagWanted = new Map() // mail tag -> { who, ctr }
    this.conns = new Set()
    this.cl = new Map() // person -> (hello id -> what happened to it)
    this.orphans = new Map() // person -> records that arrived before their profile
    this.letters = new Map() // sealed records for me whose sender is not known yet
    this.asked = new Map() // photo hash -> waiting requests
    this.compared = new Set() // people whose numbers were shown since the last time something changed. Never saved
    this.writing = new WeakSet() // what a letter is being made for now: a friend, a first message or a like. Never saved: after a restart it has to be made again
    this.dirty = false
    this._saved = {} // chat -> how many of its messages are on disk
    this.closed = false
    this.timers = new Set()
    fs.mkdirSync(this.dir, { recursive: true })
    this.S = this._load('me.json') || null
    if (this.S && this.S.v !== 2) { this._write('old.json', { profile: this.S.profile, city: this.S.city }); this.S = null; for (const f of ['me.json', 'room.json']) try { fs.unlinkSync(path.join(this.dir, f)) } catch {} } // version 0.1 used other keys
    this.old = this._try(() => this._load('old.json')) || null
    if (this.S) {
      try { this._bad = fs.readdirSync(path.join(this.dir, 'chats')).some(x => x.includes('.bad')) } catch {} // seldom, so not looked up for every chat
      for (const id in this.S.chats) this.S.chats[id].m = this._loadChat(id)
      this._cleanOnce()
      this.me = c.identity(c.unhex(this.S.seed), this.S.by)
    }
  }

  // No file: null. A file that is there but can not be read at this moment stays as it is, and the app does not start: a new one
  // would go over it. A damaged one is put aside, so nothing is written over it either.
  _load (f) {
    const p = path.join(this.dir, f); let text
    try { text = fs.readFileSync(p, 'utf8') } catch (e) { if (e.code === 'ENOENT') return null; throw e }
    try { return JSON.parse(text) } catch { this._setAside(p); return null }
  }
  // Under a name of its own: what was put aside before stays too.
  _asides (p) { const b = path.basename(p) + '.bad'; try { return fs.readdirSync(path.dirname(p)).filter(x => x.startsWith(b)).map(x => +x.slice(b.length)).filter(n => n > 0).sort((a, b) => a - b) } catch { return [] } }
  _setAside (p) { this._bad = true; fs.renameSync(p, p + '.bad' + ((this._asides(p).at(-1) || 0) + 1)) }
  // One chat that can not be read does not keep the others away. A line stands where its messages were. When they can be read
  // after all they take the place of that line, so this happens once, also when the app stops halfway.
  _loadChat (id) {
    const f = 'chats/' + id; const p = path.join(this.dir, f); let m = null
    try { m = this._load(f) } catch { try { this._setAside(p) } catch {} }
    if (!Array.isArray(m)) m = null
    const aside = this._bad ? this._asides(p) : []; if (!aside.length) return m || []
    m = m || aside.map(n => ({ s: 'n', lost: n, m: 'The messages from before could not be read on this phone.', t: this.now() }))
    const done = []; let back = false
    for (const n of aside.reverse()) { // the last one put aside can hold the line of an earlier one
      const at = m.findIndex(x => x.lost === n); if (at < 0) { done.push(n); continue }
      let was; try { was = JSON.parse(fs.readFileSync(p + '.bad' + n, 'utf8')) } catch {}
      if (!Array.isArray(was)) continue
      const lines = new Set(m.map(x => x.lost)); m = [...m.slice(0, at), ...was.filter(x => !x.lost || (aside.includes(x.lost) && !lines.has(x.lost))), ...m.slice(at + 1)]; done.push(n); back = true
    }
    try { if (back) this._write(f, m); for (const n of done) fs.unlinkSync(p + '.bad' + n) } catch {} // a full disk: another time
    return m
  }
  // Written next to the old one first, all the way to the disk, and only then in its place. So a phone that stops halfway has one of the two.
  _write (f, v) { this._put(f, JSON.stringify(v), true) }
  _put (f, text, sure) {
    const p = path.join(this.dir, f)
    try {
      fs.writeFileSync(p + '.tmp', text)
      if (sure) { const fd = fs.openSync(p + '.tmp', 'r+'); try { fs.fsyncSync(fd) } finally { fs.closeSync(fd) } }
      fs.renameSync(p + '.tmp', p)
    } catch (e) { try { fs.unlinkSync(p + '.tmp') } catch {} throw e }
  }
  _saveChat (id, messages) {
    fs.mkdirSync(path.join(this.dir, 'chats'), { recursive: true })
    this._write('chats/' + id, messages)
    this._saved[id] = messages.length
  }
  // Small changes are gathered for a moment. What must not be lost is written at once.
  save (now) {
    this.sync._names = null // whom I know may have changed
    if (!now) { if (!this._saving && this.S) this._saving = this.later(400, () => { this._saving = null; this._try(() => this.save(true)) }); return }
    if (this._saving) { clearTimeout(this._saving); this._saving = null }
    if (!this.S) return
    if (this.now() - (this.S.last ?? this.now()) > DAY) this._doubt = true // see _due
    if (!this._doubt) this.S.last = this.now()
    this._owed = true // until all of it is written: a full disk stops halfway
    try {
      const chats = {} // messages have a file per chat, written when something was added
      for (const id in this.S.chats) { const { m, ...x } = this.S.chats[id]; chats[id] = x; if (this._saved[id] !== m.length) this._saveChat(id, m) }
      this._write('me.json', { ...this.S, chats }); this._owed = false; this._counted = false
    } catch (e) { if (!this._saving) this._saving = this.later(5e3, () => { this._saving = null; this._try(() => this.save(true)) }); throw e }
  }

  // The shared storage is a growing file: only what is new gets added. It is rewritten when half of it is outdated.
  // What is marked as written really is: when it stops halfway, the next time writes all of it again.
  saveRoom () {
    if (!this.dirty || this.erased) return
    try { this._saveRoom() } catch (e) { this._lines = 0; this._wrote = null; this.dirty = true; try { fs.unlinkSync(path.join(this.dir, 'room.log.tmp')) } catch {} this.emit('error', String(e?.stack || e)) }
  }
  _saveRoom () {
    const p = path.join(this.dir, 'room.log'); const all = !this._wrote || !this._lines || this._lines > 2 * this.store.size + 500
    if (all) { this._wrote = new Set(); this._lines = 0 }
    const to = all ? p + '.tmp' : p; if (all) fs.writeFileSync(to, '') // written in pieces, so it is never in memory as a whole
    let out = ''; const put = (x) => { out += JSON.stringify(x) + '\n'; this._lines++; if (out.length > PIECE) { fs.appendFileSync(to, out); out = '' } }
    for (const key of all ? this.store.keys() : this.fresh) {
      const e = this.store.get(key); if (!e) continue
      if (!e.r.keys) { put({ i: e.id, r: e.r, d: e.deep }); continue }
      const h = c.keyHash(e.r.keys); if (!this._wrote.has(h)) { this._wrote.add(h); put({ h, keys: e.r.keys }) }
      put({ i: e.id, r: { ...e.r, keys: h }, d: e.deep })
    }
    if (out) fs.appendFileSync(to, out)
    if (all) fs.renameSync(to, p)
    this.fresh.clear(); this.dirty = false
  }

  // The lines of a file, a piece at a time.
  * _read (f) {
    let fd; try { fd = fs.openSync(path.join(this.dir, f), 'r') } catch { return }
    try {
      const buf = b4a.alloc(PIECE); let rest = null
      for (;;) {
        const n = fs.readSync(fd, buf, 0, PIECE, -1); if (!n) break
        const now = rest ? b4a.concat([rest, buf.subarray(0, n)]) : buf.subarray(0, n); const end = b4a.lastIndexOf(now, 10) + 1 // whole lines only, so no letter is cut in half
        if (end) yield * b4a.toString(now.subarray(0, end), 'utf8').split('\n')
        rest = b4a.from(now.subarray(end))
      }
      if (rest?.byteLength) yield b4a.toString(rest, 'utf8')
    } finally { fs.closeSync(fd) }
  }

  _loadRoom () {
    const ring = new Map(); this._wrote = new Set(); this._lines = 0
    for (const l of this._read('room.log')) {
      let x; try { x = JSON.parse(l) } catch { continue }
      if (!x?.h && !x?.r) continue // damaged
      this._lines++
      if (x.h) { if (c.keyHash(x.keys) === x.h) { ring.set(x.h, x.keys); this._wrote.add(x.h) } continue }
      if (x.r.keys) x.r.keys = ring.get(x.r.keys)
      const id = x.i || c.idOf(x.r); if (this.put(x.r, null, true, R.TRUST, id) === 'new' && x.d) { const e = this.store.get(R.keyOf(x.r, id)); if (e) e.deep = 1 }
    }
    this.fresh.clear(); this.dirty = false
  }

  _try (fn) { try { return fn() } catch (e) { this.emit('error', String(e?.stack || e)) } }
  later (ms, fn) { const t = setTimeout(() => { this.timers.delete(t); if (!this.closed) fn() }, ms / this.fast); this.timers.add(t); return t }
  // soft: something arrived in the background, the screen can wait a little.
  changed (soft) {
    if (this._soon && (soft || this._soonHard)) return
    if (this._soon) clearTimeout(this._soon)
    this._soonHard = !soft
    this._soon = this.later(soft ? 1500 : 150, () => { this._soon = null; this._soonHard = false; const s = this.state(); const j = JSON.stringify(s); if (j === this._shownState) return; this._shownState = j; this.emit('state', s) })
  }

  note (kind, who, extra) { if (this.S?.chats?.[who]?.ends && ['message', 'photo', 'reacted'].includes(kind)) return // I just ended this chat, see endSoon
    this.emit('note', { kind, who, name: this.name(who), ...extra }) }
  name (id) { return (this.get('p:' + id) || this.get('f:' + id))?.n || this.S?.friends?.[id]?.n || this.S?.adds?.find(a => a.to === id)?.name || this.S?.chats[id]?.p?.n || 'Someone' }
  get (key) { return this.store.get(key)?.r }
  of (kind) { let s = this.kinds.get(kind); if (!s) this.kinds.set(kind, s = new Set()); return s }
  seen (id) { return this.store.get('f:' + id)?.at || 0 }

  /* ---------- identity ---------- */
  async signup (profile, city, code) {
    if (this.S) return this.edit(profile)
    const inv = code ? this._read1(code, 'That invitation is not complete. Copy the whole message.') : null
    profile = this._ownPhotos(profile)
    this.S = { v: 2, seed: c.hex(c.random(32)), by: inv ? inv.id : '', byName: inv?.name, claim: inv ? { s: inv.s, name: inv.name, t: this.now() } : null, city, profile, chats: {}, glances: {}, liked: {}, looked: {}, sent: {}, inbox: {}, closes: [], looks: [], blocked: [], warn: {}, heard: {}, friends: {}, nk: c.hex(c.random(16)), adds: [], hidden: {}, no: {}, started: [], passed: {}, invites: [], chain: [], prefs: { min: 18, max: 120, steps: 6 } }
    this.me = c.identity(c.unhex(this.S.seed), this.S.by)
    this.save(true); try { fs.unlinkSync(path.join(this.dir, 'old.json')) } catch {}; this.old = null
    await this.open()
  }

  // Someone who started alone and then gets an invitation starts again with the same profile. So does someone whose invitation went to another person first.
  async rejoin (code) {
    const i = this._read1(code, 'That invitation is not complete. Copy the whole message.')
    if (i.id === this.me?.id) throw Error('That is your own code.') // this account is erased next, so nobody would ever answer
    if (!this.alone() && !this._needsNew()) throw Error('You already belong to a circle.')
  }

  async edit (profile) { this.S.profile = { ...this.S.profile, ...this._ownPhotos(profile) }; this.save(); await this.publishProfile(); this.changed() }

  /* ---------- network ---------- */
  async open (city) {
    city = city || this.S.city
    this.rm = String(city)
    this._loadRoom()
    if (this.keeper) try { fs.rmSync(path.join(this.dir, 'pics'), { recursive: true, force: true }) } catch (e) { console.error('Old photos could not be erased. Please delete this folder yourself: ' + path.join(this.dir, 'pics') + ' (' + e.message + ')') } // earlier versions of a keeper stored photos
    if (this.me) for (const v of this.S.chain) this.put(v, null, true, R.TRUST)
    if (this.me) for (const i of this.S.invites) if (i.v) this.put(i.v, null, true, R.TRUST) // someone I let in may not have it yet, and the app may have stopped before it was in the shared storage
    if (this.me && this.now() - (this.S.last ?? this.now()) > DAY) this._doubt = true // see _due. A backup from long ago does this too
    if (this.me) this._fromBackup()
    if (this.me) for (const who in this.S.chats) this._expect(who)
    this.swarm = new Hyperswarm({ maxPeers: this._wires(), ...this.swarmOpts })
    this.swarm.on('error', () => {})
    this.swarm.on('connection', (s) => this._connection(s))
    this.topic = this.swarm.join(c.hash('room', this.rm), { client: true, server: true })
    this.beat = setInterval(() => this._tick(), 30e3 / this.fast)
    if (this.beat.unref) this.beat.unref()
    if (this.me) {
      this._meets()
      this.publishCard(); if (this._used()) await this.publishProfile()
      this.newDay(); this.publishSheet(); this._doors(); await this._ask()
      this._readInbox()
      this._friendLetters(); this._unsent()
      this._resend(true)
    }
    if (this.asleep) this._power(true)
    this.changed()
  }

  async close () {
    if (this.closed) return
    this.saveRoom(); this._try(() => this.save(true)); this.closed = true
    clearInterval(this.beat); for (const t of this.timers) clearTimeout(t)
    if (this.swarm) await this.swarm.destroy()
  }

  // Chats move along. Things that belong to the old area are closed first, so nobody there waits for an answer.
  async prepareMove (city) {
    city = String(city)
    if (!this.S || !/^[\w-]{1,20}$/.test(city) || city === this.S.city) return false
    for (const id in this.S.inbox) this._closeInbox(this.S.inbox[id], 'n') // no for now, and not for ever: they are not people I passed
    this.S.sent = {}; this.S.glances = {}; this.S.hidden = {}
    await new Promise(resolve => setTimeout(resolve, 600 / this.fast))
    this.S.liked = {}
    for (const who in this.S.chats) for (const i in this.S.chats[who].box) delete this.S.chats[who].box[i].r
    this.S.city = city; this.save(true)
    return true
  }

  // Going to sleep takes a while and the phone may freeze us halfway. Sleep and wake therefore
  // run strictly one after the other, and the last request always wins.
  suspend () {
    if (this._erasing) return this._erasing
    const nap = this._nap = {}; const ends = this.me ? this._ends(true) : [] // a chat I ended really ends now, or they would wait until I open the app again
    this.saveRoom(); this._try(() => this.save(true)); if (!ends.length) return this._power(true)
    return Promise.race([Promise.all(ends).then(() => new Promise(resolve => setTimeout(resolve, 300))), new Promise(resolve => setTimeout(resolve, 3000))]).then(() => this._nap === nap && !this.closed ? this._power(true) : undefined)
  }
  async resume () { this._nap = null; await this._power(false); if (!this.closed) this._tick() }
  _power (asleep) {
    this.asleep = asleep
    if (!this._switching) {
      this._switching = (async () => {
        while (!this.closed && this.swarm && !!this.swarm.suspended !== this.asleep) { try { await (this.asleep ? this.swarm.suspend() : this.swarm.resume()) } catch { break } }
      })().finally(() => { this._switching = null })
    }
    return this._switching
  }

  /* In the background every line costs battery: each has its own signs of life, and they keep the radio awake. So while nobody
     looks at the app, a few lines are enough, first those with friends and matches. What others have for me still comes, some of
     it later. Opening the app brings the rest back. A keeper is no phone, and is never calm. */
  _quiet () { return !!this.calmed && !this.keeper }
  _wires () { return this.keeper ? 64 : this._quiet() ? CALM : LINES }
  calm (on) {
    if (!!on === !!this.calmed || this.closed) return
    this.calmed = !!on; if (this.keeper || !this.swarm) return
    this.swarm.maxPeers = this._wires()
    if (on) for (const con of [...this.conns].sort((a, b) => this._pal(b) - this._pal(a)).slice(CALM)) con.stream.destroy()
    for (const con of this.conns) con.stream.setKeepAlive?.(on ? 25000 : 15000)
    if (!on && !this.asleep) this.topic?.refresh({ client: true, server: true }).catch(() => {})
  }
  // Someone I have a chat with. Before they say so on a new line, I know them by the key of their last one.
  _pal (con) { return con.chats.size || this.pals?.has(con.pk) ? 1 : 0 }
  // Is there a place for this new line? A friend or a match may take the place of someone else.
  _place (con) {
    const live = [...this.conns].filter(x => !x.stream.destroying); if (live.length < CALM || live.some(x => x.pk === con.pk)) return true
    const other = this._pal(con) && live.find(x => !this._pal(x)); if (other) other.stream.destroy()
    return !!other
  }

  // Nobody connected: look again now instead of waiting for the next routine search.
  _search () {
    if (!this.swarm || this.asleep || this._switching || this._searching || [...this.conns].some(x => x.hi)) return
    if (this.now() - (this._searched || 0) < 45e3 / this.fast) return
    this._searched = this.now(); this._searching = true
    this.topic.refresh({ client: true, server: true }).catch(() => {}).finally(() => { this._searching = false })
  }

  _connection (stream) {
    if (this.closed) { stream.on('error', () => {}); return stream.destroy() } // someone found us while we were leaving
    const con = { stream, host: stream.rawStream?.remoteHost, buf: [], len: 0, bad: 0, budget: 12000, pics: 0, photos: new Set(), chats: new Set(), pk: c.hex(stream.remotePublicKey), known: new Set() }
    if (this._quiet() && !this._place(con)) { stream.on('error', () => {}); return stream.destroy() }
    this.conns.add(con)
    stream.setKeepAlive?.(this._quiet() ? 25000 : 15000)
    stream.on('error', () => {})
    stream.on('close', () => { this.conns.delete(con); if (!this.closed) this.changed() })
    stream.on('data', (d) => { if (!this.closed) this._data(con, d) })
    this._send(con, this._hi())
    this._announceChats(con)
    if (this.me) { const g = this._hand(); if (g.length) this._send(con, { a: 'r', r: g }) }
    this.later(20000, () => { if (!con.alive) stream.destroy() }) // silent line
    if (this._holding()) this.later(60000, () => { if (this.conns.has(con)) this._answered(con.pk) }) // by then it has said what it knows of me
  }

  _hi () { return { a: 'hi', rm: this.rm, t: Math.round(this.now() / 6e4) * 6e4 } }

  _send (con, msg) {
    const body = b4a.from(JSON.stringify(msg)); this.sync.stats.out += body.byteLength; const head = b4a.alloc(4)
    new DataView(head.buffer, head.byteOffset, 4).setUint32(0, body.byteLength)
    try { con.stream.write(b4a.concat([head, body])) } catch { return false }
  }

  _data (con, d) {
    con.buf.push(d); con.len += d.byteLength; this.sync.stats.in += d.byteLength
    if (con.len < (con.need || 4)) { if (con.buf.length > 1000) con.buf = [b4a.concat(con.buf)]; return } // put together once it is whole, not at every piece
    while (con.len >= 4) {
      let all = con.buf.length === 1 ? con.buf[0] : b4a.concat(con.buf)
      con.buf = [all]
      const n = new DataView(all.buffer, all.byteOffset, 4).getUint32(0)
      if (n > FRAME) return con.stream.destroy()
      con.need = 4 + n; if (all.byteLength < 4 + n) return
      con.need = 0
      const body = all.subarray(4, 4 + n); all = all.subarray(4 + n)
      con.buf = all.byteLength ? [all] : []; con.len = all.byteLength
      let msg; try { msg = JSON.parse(b4a.toString(body)) } catch { return con.stream.destroy() }
      try { this._message(con, msg) } catch (e) { con.bad++ }
      if (con.bad > 20 || con.budget < 0) return con.stream.destroy()
    }
  }

  _message (con, m) {
    con.budget-- // every message costs a little, so nobody can keep my phone busy with empty ones
    if (m.a === 'hi') {
      if (Number.isInteger(m.t)) this._time(con, m.t)
      if (con.alive) { if (m.ask) this._send(con, this._hi()); return }
      con.alive = true; con.hi = m.rm === this.rm; this.sync.hello(con); if (con.hi) this.changed()
    } else if (m.a === 'sum') this.sync.heard(con, m)
    else if (m.a === 'ask') { con.budget -= 20; this.sync.give(con, m) } else if (m.a === 'r' && Array.isArray(m.r)) {
      for (const x of m.r.slice(0, 220)) {
        const r = this.sync.unpack(con, x)
        con.budget--; if (!con.hi && r?.rm !== '*') continue
        const p = r?.k === 'v' ? r.who : ['p', 's', 'f'].includes(r?.k) ? r.pk : null
        if (p && !this.sync.wants(String(p).slice(0, 12))) continue
        if (this.put(r, con) === 'bad') con.bad++
        else if (r?.k === 'q' && this.me && r.to === this.me.id) this._tellCode(r, con)
      }
      if (m.e && con.busy) this.sync.got(con) // only an answer to what I asked
    } else if (m.a === 'want' && c.isHex(m.h, 32)) { // a photo that some profile names
      if (con.pics > 200 || con.photos.has(m.h)) return
      const give = (d) => { con.photos.delete(m.h); if (d && this.conns.has(con) && con.pics <= 200) { con.pics++; this._send(con, { a: 'pic', h: m.h, d }) } }
      const d = this._pic(m.h); if (d) give(d)
      else if (!m.on && [...this.of('p')].some(k => this.get(k).ph.includes(m.h))) { con.budget -= 20; con.photos.add(m.h); this.img(m.h, con).then(give) } // those two may not reach each other. One step only, so a question never goes round
    } else if (m.a === 'code') { if (this.me) this._heardCode(m.m) } else if (m.a === 'pic' && c.isHex(m.h, 32)) { if (this.asked.has(m.h) && !this._keepPic(m.h, m.d)) con.bad++ } else if (m.a === 'here' && this.me && Array.isArray(m.t)) { // direct line for a chat
      if (m.g) con.rcpt = 1; if (m.o) con.once = 1; if (m.c) con.words = 1; if (m.v) con.gif = 1
      const named = new Set(m.t.slice(0, 5000)); con.budget -= m.t.length / 50
      for (const who in this.S.chats) {
        if (!con.chats.has(who) && this.keysOf(who).some(k => named.has(this._here(k, con.pk)))) { con.chats.add(who); this.pals = this.pals || new Set(); if (this.pals.size > 1000) this.pals.clear(); this.pals.add(con.pk); this._announceChats(con); this._resend(false, who); this._photosOut(who); this._onceOut(who); this.save(); this.changed() }
      }
    } else if (m.a === 'mail' && m.r && this.me) { if (c.isHex(m.r.tag, 32) && R.valid(m.r, String(m.r.rm).slice(0, 20), this.now())) this._mail(m.r, con) } else if (m.a === 'got' && c.isHex(m.pre, 32)) this._acked(m.pre)
    else if (m.a === 'photo' && con.chats.has(m.who) && this.me) this._photo(m, con)
    else if (m.a === 'pgot' && con.chats.has(m.who) && this.me) this._photoGot(m)
    else if ((m.a === 'seen' || m.a === 'shot') && con.chats.has(m.who) && this.me) this._onceIn(m)
  }

  /* ---------- the time ---------- */
  // Phones refuse what is dated in the future. With the wrong time nearly everything fails, without a reason on the screen.
  // So each says its time when they connect. One phone may be wrong itself: what most of them say counts.
  _time (con, t) {
    this._ticked = this._ticked ?? this.now() // from here on I notice when somebody changes it
    this.clocks = this.clocks || new Map(); this.clocks.delete(con.pk); this.clocks.set(con.pk, t - this.now())
    if (this.clocks.size > 25) this.clocks.delete(this.clocks.keys().next().value)
    if (this.offTime()) this.changed()
  }
  // How far most phones are ahead of mine: 0 when it is fine, null when nobody told me yet.
  offTime () { const l = [...(this.clocks || new Map()).values()].sort((a, b) => a - b); if (!l.length) return null; const [x, y] = [l[(l.length - 1) >> 1], l[l.length >> 1]]; const m = Math.abs(x) < Math.abs(y) ? x : y; return Math.abs(m) > R.SKEW ? m : 0 }
  // Somebody changed the time, or the phone was asleep. Ask everyone again what time it is. When it was wrong before, meet them
  // again: they then send what I refused.
  _timeSet () {
    const now = this.now(); const gone = now - (this._ticked ?? now); this._ticked = now
    if (gone > DAY) this._doubt = true
    if (!this.clocks || Math.abs(gone) < R.SKEW) return
    const wrong = this.offTime(); this.clocks.clear(); this._searched = 0
    for (const con of [...this.conns]) if (wrong) con.stream.destroy(); else this._send(con, { ...this._hi(), ask: 1 })
  }
  // My phone slept for days, or somebody set the time ahead. Which one it is, I hear from other phones. Until then nothing of
  // mine expires: the answer to a letter may be about to come in, and what was thrown away does not come back. The shared
  // storage does not wait: that comes back from others, and a letter that is missing is made again.
  _due () { if (this._doubt && this.offTime() === 0) this._doubt = false; return !this._doubt }
  // What I made while my time was ahead has a date that still has to come, and nobody took it. Make it again, but only when
  // others confirm that my time is right now: with a phone that runs behind, everything seems to come from the future.
  _early (r) { return !!r && r.t > this.now() + R.SKEW }
  _redo () {
    if (this.offTime() !== 0) return
    const S = this.S; const at = (id) => { const k = id && this.sync.id.get(id.slice(0, 12)); return k && this._early(this.get(k)) ? k : null }
    for (const x of [...Object.values(S.sent), ...Object.values(S.glances), ...Object.values(S.off || {})]) { const k = at(x.id); if (k) { this._drop(k); x.id = null } }
    for (const f of Object.values(S.friends)) if (this._early(f.g)) { this._drop(R.keyOf(f.g)); delete f.g }
    for (const ch of Object.values(S.chats)) { if (this._early({ t: ch.re })) { ch.re = this.now(); if (ch.again && !ch.again.done) delete ch.again.g } for (const o of Object.values(ch.box || {})) if (this._early(o.r)) { this._drop(R.keyOf(o.r)); delete o.r } }
    for (const a of [...S.adds, S.claim]) if (this._early(a?.q)) { this._drop(R.keyOf(a.q)); delete a.q }
    for (const l of [S.passed, S.no, S.skipped]) for (const w in l) if (this._early({ t: l[w] })) l[w] = this.now()
    // The same person under the same number, so this is no second use of an invitation.
    const a = this.allowance(); for (const i of S.invites) if (this._early(i.v) && this.now() >= a.from && i.v.n < a.total) {
      this._drop(R.keyOf(i.v)); const { sig, ...v } = i.v; i.v = c.sign({ ...v, t: this.now() }, this.me); i.at = this.now(); this.save(true); this.put(i.v)
    }
  }

  _tick () {
    const now = this.now(); this._timeSet()
    if (this.me) this._redo()
    if (this.me) { this._settle(); this._ends() }
    con: for (const con of this.conns) { con.budget = Math.min(12000, con.budget + 1500); con.pics = Math.max(0, con.pics - 20); if (con.budget < 0) continue con }
    for (const [key, { r }] of this.store) if (r.t < now - R.TTL[r.k]) this._drop(key)
    this.sync.tidy()
    if (this.me && this.sync.edge < Infinity && this.sync.ring.size && now - (this._more || 0) > 18e4 / this.fast) { this._more = now; this.sync.again() }
    if (this.me && !this.closed) {
      const p = this._last('p:')
      if (this._used() && (!p || p.t < now - 3 * DAY)) this.publishProfile()
      // One that goes wrong does not keep the others from their turn.
      for (const job of ['newDay', 'publishSheet', 'publishCard', '_ask', '_knocks', '_doors', '_letters', '_friendLetters', '_tellFriends', '_unsent', '_tellOff', '_meets', '_grown', 'publishWarnings', '_readInbox', '_resend', '_expireSent']) this._try(() => this[job]())
    }
    if (now - (this._savedAt || 0) > 3e5 / this.fast) { this._savedAt = now; this.saveRoom() }
    this.changed(true); this._carryPhotos(); this._search()
  }

  /* ---------- shared storage ---------- */
  put (r, from, quiet, how, id) { // id: only when it is already known, from my own disk
    try { id = id || c.idOf(r) } catch { return 'bad' }
    if (this.ids.has(id)) return 'have'
    const ok = R.valid(r, this.rm, this.now(), (pk) => this.keysFor(pk), how ?? (from ? R.QUICK : R.FULL))
    if (!ok) return r?.t < this.now() - (R.TTL[r.k] || 0) ? 'old' : r?.t > this.now() + R.SKEW ? 'early' : 'bad' // early: one of us has the wrong time, that is no cheating
    if (ok === 'wait') { // we do not know this person yet
      if (this.orphans.size > 500) this.orphans.clear()
      const o = this.orphans.get(r.pk) || {}; if (!o[r.k] || o[r.k].t < r.t) o[r.k] = r; this.orphans.set(r.pk, o); return 'wait'
    }
    const key = R.keyOf(r, id); const cur = this.get(key); let full = !from && how === undefined
    if (this.store.has('d:' + r.tag) && (r.k === 'm' || r.k === 'g' || r.k === 'l')) return 'old'
    if (cur && r.k === 'v' && cur.who !== r.who) { // one invitation for two people: the earliest counts on every phone, whichever came here first. Nobody is punished for it
      if (!this._deep(key)) return this.put(r, from, quiet, how) // what I had was forged
      if (r.t > cur.t || (r.t === cur.t && r.who > cur.who)) { this._late(r.who); return 'old' }
      if (!c.verify(r, r.keys)) return 'bad'
      full = true; this._drop(key); this._late(cur.who)
    } else if (cur) {
      if (r.k !== 'p' && r.k !== 's' && r.k !== 'f') return 'old' // first one stands
      if (cur.t > r.t || (cur.t === r.t && c.canon(cur) >= c.canon(r))) { if (from && r.k === 'f' && this.S?.restored && r.pk === this.me?.id) this._mine(r, from); return 'old' } // after a backup: a card of the phone I lost, that came in after my new one
      // Whoever is on my screen, and whoever I already know, is only replaced after the full check.
      if (from && (r.k !== 's' || this._today?.has(r.pk) || this.sync.special(r.pk))) { if (!c.verify(r, this.keysFor(r.pk))) return 'bad'; full = true }
      this._drop(key)
    }
    if (r.k === 'h' && from && r.to !== this.me?.id) { const out = this.sync.crowd(r.to, id); if (out === id) return 'old'; if (out) this._drop('h:' + out) } // one person cannot be buried in fakes
    if (r.keys) { const h = r.keys.slice(0, 40); const k = this.keyring.get(h); if (k === r.keys) r.keys = k; else this.keyring.set(h, r.keys) }
    const e = { r, id, at: this.now(), deep: full ? 1 : 0 }
    this.store.set(key, e); this.ids.add(id); this.of(r.k).add(key); this.sync.id.set(id.slice(0, 12), key); this.fresh.add(key); this.dirty = true
    if (r.k === 'f') { this.sync.pk.set(r.pk.slice(0, 12), r.pk); this.sync.count++ }
    if (r.k === 'v') { const w = this.who.get(r.who); if (w) w.add(key); else { this.who.set(r.who, new Set([key])); this.sync.pk.set(r.who.slice(0, 12), r.who) } }
    if (r.k === 'v' || r.k === 'f') { this.sync.grew(r, from); if (!quiet && this.sync.count > this.sync.top) this.sync.scope() }
    if (r.k === 'm' || r.k === 'g' || r.k === 'l') push(this.tagged, r.tag, key)
    if (r.k === 'h') push(this.byTo, r.to, id)
    if (r.k === 's') this.cl.set(r.pk, new Map(r.cl))
    if (r.k === 'v' || r.k === 'f') this._circle = null
    if (r.k === 'd') { const tag = R.tagOf(r.pre); for (const k of [...(this.tagged.get(tag) || [])]) this._drop(k); if (this.me) this._acked(r.pre) }
    if (!quiet) this.sync.announce(key, e, from)
    if (this.me && r.pk === this.me.id && (r.k === 'f' || r.k === 'v')) this._mine(r, from)
    // It is stored already. If reading it went wrong and that came out here, every start would stumble over it again, and this
    // phone would never get on the network any more. So a letter that can not be read goes.
    if (this.me) try { this._react(r, id, quiet) } catch (e) { this.emit('error', String(e?.stack || e)); if (!KEPT.has(r.k)) { this._drop(key); return 'bad' } }
    if (r.k === 'f' && this.orphans.has(r.pk)) { const o = this.orphans.get(r.pk); this.orphans.delete(r.pk); for (const k of ['p', 's']) if (o[k]) this.put(o[k], from, quiet, how) }
    if (!quiet) this.changed(!!from)
    return 'new'
  }

  // Why I need a new code to get in: 'used', 'old', or nothing.
  _needsNew () { return this.inside() ? '' : this.S.claim?.no || (this.S.late ? 'used' : '') }
  // My own invitation number went to someone else first, so I am not in by it. The screen says to ask for a new one.
  _late (who) { if (this.me && who === this.me.id) this.later(0, () => { if (this.S && !this.inside() && !this.S.late) { this.S.late = 1; this.save(); this.changed() } }) }

  _drop (key) {
    const e = this.store.get(key); if (!e) return
    this.store.delete(key); this.ids.delete(e.id); this.of(e.r.k).delete(key); this.sync.id.delete(e.id.slice(0, 12)); this.dirty = true
    if (e.r.k === 'v') { const w = this.who.get(e.r.who); w.delete(key); if (!w.size) this.who.delete(e.r.who) }
    if (e.r.k === 'f') { this.sync.count--; this.keyring.delete(e.r.keys.slice(0, 40)) }
    if (e.r.k === 'm' || e.r.k === 'g' || e.r.k === 'l') pull(this.tagged, e.r.tag, key)
    if (e.r.k === 'h') pull(this.byTo, e.r.to, e.id)
    if (e.r.k === 's') this.cl.delete(e.r.pk)
    if (e.r.k === 'v' || e.r.k === 'f') this._circle = null
  }

  // Both signatures of one record. What fails is thrown away.
  _deep (key) {
    const e = this.store.get(key); if (!e) return false
    if (!e.deep) { if (c.verify(e.r, e.r.keys || this.keysFor(e.r.pk))) e.deep = 1; else { this._drop(key); return false } }
    return true
  }

  // Everything about someone, and the chain of invitations that brought them in. ms limits the time it may take.
  sure (id, ms = 1e9) {
    const end = Date.now() + ms; const l = this.chainOf(id); if (!l) return false
    const keys = ['f:' + id, 'p:' + id]; if (this.store.has('s:' + id)) keys.push('s:' + id)
    const top = this.chainOf(this.me.id) || []; for (const x of l) { if (top.includes(x)) break; const v = this.circle().g.cert(x); if (v) keys.push(R.keyOf(v)) }
    if (this.me && !this._home(id) && this.dist().has(id)) for (const x of this._way(id)) keys.push('f:' + x) // the friendships that link our circles
    for (const k of keys) { if (this.store.get(k)?.deep) continue; if (Date.now() > end) return null; if (!this._deep(k)) return false }
    return true
  }

  closeOf (who, hello) { return this.cl.get(who)?.get(hello) }

  /* ---------- circles: who came in through whom ---------- */
  circle () {
    if (!this._circle) this._circle = { g: new T.Circle([...this.of('v')].map(k => this.get(k))), path: new Map() }
    return this._circle
  }

  // The chain from a person up to the start of their circle, or null while it is incomplete.
  chainOf (id) {
    const C = this.circle(); if (C.path.has(id)) return C.path.get(id)
    const by = id === this.me?.id ? this.me.by : this.get('f:' + id)?.by
    const l = by === undefined ? null : C.g.chain(id, by); C.path.set(id, l); return l
  }

  inside () { return !!this.chainOf(this.me.id) }
  // Can we reach each other? Everyone needs their own chain of invitations. Then we are in the same circle, or friendships link our
  // circles. When the last friendship between them ends, they are apart again.
  linked (id) { return !!this.chainOf(id) && (this._home(id) || (this.inside() && this.dist().has(id))) }
  _home (id) { const a = this.chainOf(this.me.id); const b = this.chainOf(id); return !!a && !!b && a[a.length - 1] === b[b.length - 1] }
  _way (id) { const C = this.circle(); return C.g.way(id, this._cards(C), this.dist()) }
  keysFor (id) { return this.get('f:' + id)?.keys }
  // Handshakes between me and everyone else. Worked out again whenever a friendship or an invitation is added or ends.
  dist () { const C = this.circle(); if (!C.dist) C.dist = C.g.distances(this.me.id, this._cards(C)); return C.dist }
  shares () { const C = this.circle(); if (!C.shares) C.shares = C.g.shares(this.me.id, this._cards(C), this.dist()); return C.shares }
  _cards (C) { if (!C.cards) { C.cards = new Map(); for (const k of this.of('f')) { const r = this.get(k); C.cards.set(r.pk, new Set(r.fr)) } } return C.cards }

  steps (id) { return this.dist().get(id) ?? Infinity }

  // The branch someone hangs under, seen from me. Used so that one branch cannot fill my day.
  // Everyone in another circle hangs under the friendship that links it to mine.
  branch (id) {
    if (!this._home(id)) { const w = this._way(id); const i = w.findIndex(x => this._home(x)); if (i < 0) return id; if (w[i] === this.me.id) return w[i - 1]; id = w[i] }
    const a = this.chainOf(this.me.id); const b = this.chainOf(id); const i = b.findIndex(x => a.includes(x)); return b[Math.max(0, i - 1)]
  }
  alone () { return !this.S.by && !this.S.invites.some(i => i.v) }
  neighbours () { return Object.keys(this.S.friends).filter(x => !this.S.blocked.includes(x)) }

  // How much bad experience reaches someone, seen from this phone: 0 is none, 1 makes them disappear.
  // What my friends warned about. Not what someone said who is no longer a friend, or whom I blocked.
  // Someone I know from dating counts once we compared numbers, see _befriend.
  _heardNow () { const near = {}; for (const n of this.neighbours()) if (this.S.heard[n] && !this.S.friends[n].stay) near[n] = this.S.heard[n]; return near }
  shade () {
    if (!this._shade || this._shade.g !== this.circle().g) { const g = this.circle().g; const parts = T.parts(this.S.warn, this._heardNow()); this._shade = { g, base: T.combine(this.S.warn, this._heardNow()), reach: g.reachAll(parts) } }
    return this._shade
  }

  shown (id) { return this.linked(id) && !this.S.blocked.includes(id) && (this.shade().reach.get(id) || 0) < T.GONE }

  // Rooms may differ between friends, so an open invitation has its own meeting point.
  _doors () {
    if (!this.swarm) return
    this.doors = this.doors || new Map(); const want = new Set()
    if (!this.inside() && this.S.claim) want.add(this.S.claim.s)
    for (const a of this.S.adds) want.add(a.s)
    for (const i of this.S.invites) if (i.asks?.length || this.now() < (i.who || i.no ? (i.at || i.t) + 3 * DAY : i.t + KEEP)) want.add(i.s) // someone may have used it in time while I was away. After that a while longer, to tell whoever comes too late
    for (const s of want) if (!this.doors.has(s)) this.doors.set(s, this.swarm.join(c.hash('door', s), { client: true, server: true }))
    for (const [s, d] of this.doors) if (!want.has(s)) { this.doors.delete(s); d.destroy().catch(() => {}) }
  }

  // Invitation slots I have, and when I may start using them.
  allowance () {
    const now = this.now(); const own = this.S.by ? this.circle().g.cert(this.me.id) : null
    if (this.S.by && !own) return { total: 0, from: 0 }
    const first = own ? own.t : Math.min(now, ...this.S.invites.filter(i => i.v).map(i => i.at))
    return { total: T.slots(now - first), from: own ? own.t + T.RULE.wait : 0 }
  }

  // One kind of code for both: someone new is let in with it, someone who is already here becomes a friend.
  invite () {
    if (!this.inside()) throw Error('You can invite people once you’re in.')
    this.S.invites = this.S.invites.filter(i => i.who || i.asks?.length || i.t > this.now() - KEEP) // someone may have used it in time while my phone was off
    const i = { s: c.hex(c.random(16)), t: this.now() }; this.S.invites.push(i); this.save(); this._doors(); this.changed()
    return this.code(i)
  }

  code (i) { return Code.write(this.me.id, i.s, this.S.profile.n, i.t + Code.LASTS) }
  _open (i) { return !i.who && !i.no && this.now() <= i.t + Code.LASTS }
  // A code works for one day, so one that was left somewhere is not open for ever. What counts is when it is used, not when the inviter says yes.
  _read1 (text, other) { const i = Code.read(text); if (!i) throw Error(Code.why(text, other)); if (this.now() > i.until) throw Error(`This code is too old. A code works for 24 hours. Ask ${i.name || 'your friend'} for a new one.`); return i }
  // Whose code is in this text? The screen asks this while someone pastes.
  whose (text) { const i = this._read1(text, 'There is no complete code in this text. Copy the whole message.'); if (i.id === this.me?.id) throw Error('That is your own code.'); return i.name || 'your friend' }
  inviteCode (k) { const i = this.S.invites.find(x => x.s.startsWith(k) && this._open(x)); if (!i) throw Error('That code does not work any more. Make a new one.'); return this.code(i) }
  uninvite (k) { this.S.invites = this.S.invites.filter(x => !x.s.startsWith(k) || x.who); this.save(); this._doors(); this.changed() }

  addFriend (code) {
    const i = this._read1(code, 'That code is not complete. Copy the whole message.')
    if (i.id === this.me.id) throw Error('That is your own code.')
    if (this.S.friends[i.id]?.ok) throw Error('You’re already friends.')
    if (this.S.blocked.includes(i.id)) throw Error('You blocked ' + (this.S.names?.[i.id] || i.name) + '. Unblock them first, under You.')
    this.S.adds = this.S.adds.filter(a => a.to !== i.id).concat({ to: i.id, s: i.s, name: i.name, t: this.now() }); this.save(); this._doors(); this.changed(); return this._ask()
  }

  // Whoever uses a code proves to know its secret, without showing it to anyone else.
  // Who invited me is part of it: that decides who I am. Otherwise someone could copy this with another name in that place.
  _claim (s, kh, by) { return c.hex(c.hash('claim', s, kh, by)) }
  async _ask () {
    if (this._asking) return
    this._asking = true
    try {
      if (this._due()) this.S.adds = this.S.adds.filter(a => a.t > this.now() - 14 * DAY)
      const all = this.S.adds.concat(this.S.claim && !this.S.claim.no && !this.inside() ? [this.S.claim] : [])
      for (const a of all) {
        const tag = this._claim(a.s, this.me.kh, this.me.by)
        if (a.q?.tag === tag && a.q.t > this.now() - 7 * DAY) { this.put(a.q); continue }
        const u = a.q?.tag === tag ? a.q.u || a.q.t : 0 // asked again after a week: what counts is when the code was used
        const q = await c.work({ k: 'q', rm: '*', t: this.now(), to: a.to || this.S.by, kh: this.me.kh, by: this.me.by, tag, ...(u && { u }) }, R.BITS.q)
        if (this.closed) return
        a.q = q; this.save(); this.put(q); for (const con of this.conns) this._send(con, { a: 'r', r: [q] })
      }
    } finally { this._asking = false }
  }

  _knocks () { for (const k of [...this.of('q')]) { const r = this.get(k); if (r?.to === this.me.id) this._knock(r) }
    for (const i of this.S.invites) if (!i.who) for (const a of i.asks || []) if (a.yes) this.accept(a.who) } // agreed earlier, but there was no room then
  // Someone uses one of my codes. That only asks. I decide, because a code can be forwarded or stolen.
  _knock (q) {
    const i = this.S.invites.find(x => this._claim(x.s, q.kh, q.by) === q.tag); if (!i) return
    const who = c.idFrom(q.kh, q.by); if (who === this.me.id || this.S.blocked.includes(who) || i.who === who || this.S.friends[who]?.ok) return
    // The first one to use it is the only one I am asked about. My phone decides who was first: the date in a request is written by whoever asks.
    if (i.who || (i.no && i.no !== who) || (q.u || q.t) > i.t + Code.LASTS + R.SKEW || (i.asks?.length && i.asks[0].who !== who)) { if (!i.who && !i.no && i.asks?.length && !i.more) { i.more = 1; this.save(); this.changed() } return this._tellCode(q) }
    if (i.asks?.length) return
    delete i.no // a no that was taken back
    i.asks = [{ who, kh: q.kh, nw: q.by === this.me.id && !this.S.invites.some(x => x.v?.who === who) ? 1 : 0, t: this.now() }]; this.save(); this.changed()
    this.later(1500, () => { if (i.asks?.some(a => a.who === who)) this.note('knock', who) }) // their name is still on its way
  }

  // What became of someone's request, for the phone that asked: used, old, or a yes that has to wait. Signed, so nobody else can say it.
  _codeState (q) {
    const i = this.S.invites.find(x => this._claim(x.s, q.kh, q.by) === q.tag); if (!i) return null
    const who = c.idFrom(q.kh, q.by); if (i.who === who) return null
    if (i.no === who) return null // a no is not told
    if (i.who || i.no) return { s: 'used' }
    const a = i.asks?.[0]; if (a?.who === who) { if (!a.yes) return null; const from = this.allowance().from; return { s: 'wait', d: from > this.now() ? from : 0 } }
    return { s: a ? 'used' : (q.u || q.t) > i.t + Code.LASTS + R.SKEW ? 'old' : 'used' }
  }
  _tellCode (q, con) {
    const x = this._codeState(q); if (!x) return
    // Signing takes work, so the same answer is signed once a day, and one request gets it once on a line.
    // Whoever tries the code again makes a new request, which takes work, and hears it again.
    const key = q.tag + x.s + (x.d || '') + ':'; this.codes = this.codes || new Map(); let m = this.codes.get(key)
    if (!m || Math.abs(this.now() - m.m.t) > DAY) { m = { a: 'code', m: c.sign({ k: 'code', t: this.now(), tag: q.tag, ...x, by: this.me.by, keys: this.me.keys }, this.me) }; if (this.codes.size > 500) this.codes.clear(); this.codes.set(key, m) }
    for (const to of con ? [con] : this.conns) { const told = to.told = to.told || new Set(); if (told.has(key + q.t)) continue; if (told.size > 1000) told.clear(); told.add(key + q.t); this._send(to, m) }
  }
  _tellWait (who) { for (const k of this.of('q')) { const r = this.get(k); if (r?.to === this.me.id && c.idFrom(r.kh, r.by) === who) this._tellCode(r) } }
  _heardCode (m) {
    if (!m || m.k !== 'code' || !c.isHex(m.tag, 32) || typeof m.by !== 'string' || !c.isB64(m.keys, c.KEYLEN)) return
    const a = [...this.S.adds, this.inside() ? null : this.S.claim].find(a => a?.q?.tag === m.tag); if (!a || c.idFrom(c.keyHash(m.keys), m.by) !== (a.to || this.S.by) || !c.verify(m, m.keys)) return
    if (m.s === 'wait') { const d = Number.isInteger(m.d) && m.d > 0 && m.d < 1e14 ? m.d : 0; if (a.yes === 1 && a.from === d) return; a.yes = 1; a.from = d; this.save(); this.changed(); return }
    if (m.s !== 'used' && m.s !== 'old') return
    this._drop(R.keyOf(a.q))
    if (a === this.S.claim) { if (a.no) return; a.no = m.s; delete a.q } else { this.S.adds = this.S.adds.filter(x => x !== a); this.note('code', a.to, { n: a.name || this.name(a.to), why: m.s }) }
    this.save(); this._doors(); this.changed()
  }

  // After a no the code is dead for everyone else.
  refuse (who) { for (const i of this.S.invites) if (!i.who && i.asks?.some(a => a.who === who)) { delete i.asks; i.no = who; i.at = this.now() } this._shut(who); this.save(); this.changed() }
  accept (who) {
    const i = this.S.invites.find(x => !x.who && x.asks?.some(a => a.who === who)); if (!i) return
    const q = i.asks.find(a => a.who === who)
    if (q.nw && !i.v) { // new here: costs an invitation
      if (this.unsure()) { q.yes = 1; if (!q.told) { q.told = 1; this.note('restoring', who) } this.save(); this.changed(); this._tellWait(who); return } // see _mine
      const a = this.allowance(); const used = new Set(this.S.invites.filter(x => x.v).map(x => x.v.n))
      // After a backup the phone I lost may still be in use, and give out the same numbers. So this one counts from the other end.
      // Whoever started the circle first counts down from the first ten: a phone that only knows a later invitation of theirs refuses a higher number.
      const low = this.S.by ? a.total : Math.min(a.total, T.RULE.first); const free = (from, to) => { for (let x = from; x >= to; x--) if (!used.has(x)) return x; return -1 }
      let n = 0; if (this.S.restored) { n = free(low - 1, 0); if (n < 0) n = free(a.total - 1, low); if (n < 0) n = a.total } else while (used.has(n)) n++
      if (this.now() < a.from || n >= a.total) { q.yes = 1; if (!q.told) { q.told = 1; this.note('noroom', who, { days: Math.ceil((a.from - this.now()) / DAY) }) } this.save(); this.changed(); this._tellWait(who); return }
      i.v = c.sign({ k: 'v', rm: '*', t: this.now(), pk: this.me.id, keys: this.me.keys, by: this.me.by, who, kh: q.kh, n }, this.me)
    }
    i.who = who; i.at = this.now(); delete i.asks; this.save(true) // on disk before anyone gets it: a number that is forgotten would be used twice, and then one of the two is not in
    if (i.v) this.put(i.v)
    this._befriend(who)
  }

  // I bring two of my friends together. Each hears it from me in our own encrypted chat, with the identity I know the
  // other by, so they reach the right person without a code. They are friends once both agree.
  introduce (a, b) {
    if (a === b || !this.S.friends[a]?.ok || !this.S.friends[b]?.ok || !this.S.chats[a] || !this.S.chats[b]) throw Error('Choose two of your friends.')
    // Not refused when they already know each other: that answer would tell me whether they do. Their phones leave it out, see _intro.
    for (const [to, who] of [[a, b], [b, a]]) { this.S.chats[to].m.push({ s: 'n', m: 'You introduced ' + this.name(who) + ', if they didn’t know each other yet.', t: this.now() }); this._mailOut(to, { k: 'intro', id: who, n: this.name(who), ok: this.S.friends[who].sure ? 1 : 0 }) }
    this.save(); this.changed()
  }

  _intro (from, b) {
    if (!this.S.friends[from] || !c.isHex(b.id, 32) || typeof b.n !== 'string' || b.id === this.me.id || this.S.friends[b.id] || this.S.blocked.includes(b.id)) return
    this.S.intros = this.S.intros || {}; if (Object.keys(this.S.intros).length >= 300) return
    this.S.intros[b.id] = { n: b.n.slice(0, 24), by: from, ok: b.ok ? 1 : 0, t: this.now() }; this.sync.scan(); this.save(); this.note('intro', from, { other: b.n.slice(0, 24) }); this.changed()
  }

  meet (id) { const i = this.S.intros?.[id]; if (!i) return; delete this.S.intros[id]; this.S.adds = this.S.adds.filter(a => a.to !== id); this._befriend(id); Object.assign(this.S.friends[id], { n: i.n, via: i.by }); this.save(); this._letters(); this.changed() }
  nomeet (id) { delete this.S.intros?.[id]; this.save(); this.changed() }
  linkedFriends (a, b) { return !!(this.get('f:' + a)?.fr.includes(b) && this.get('f:' + b)?.fr.includes(a)) }
  knownBy (id) { return this.neighbours().filter(f => f !== id && this.linkedFriends(f, id)).length }

  // Both phones show the same digits: twelve for each person. Read aloud, they prove that nobody sits in between.
  // Also with a date: whoever copies two people and passes on what they write has two numbers of their own, so then they differ.
  _talking (who) { const ch = this.S.chats[who]; return ch && !ch.end ? ch : null }
  digits (who) { if (!this.S.friends[who] && !this._talking(who)) throw Error('You can compare numbers with someone you chat with.'); this.compared.add(who); return [this.me.id, who].sort().map(c.digits).join('') }
  checked (who, same) {
    const f = this.S.friends[who] || this._talking(who)
    if (!same) { const ch = this.S.chats[who]; if (f) delete f.sure; if (ch) delete ch.sure; if (f || ch) this.block(who); return } // also when the chat ended in the meantime
    // The numbers can still be on the screen from before a backup was put back or the chat ended. That comparison says nothing about now.
    if (!f || !this.compared.has(who)) throw Error('Something changed in this chat. Compare the numbers once more.')
    f.sure = this.now(); if (this.S.friends[who]?.stay) { delete f.stay; this._shade = null; this.publishCard() } // from here on this friendship counts for others too, see _befriend
    this.save(); this.changed()
  }

  // Keep my own chain, so I can show it anywhere, also when the people above me are offline.
  _keepChain () {
    if (!this.S.by || this.S.chain.length) return
    const l = this.chainOf(this.me.id); if (!l) return
    const certs = l.slice(0, -1).map(id => this.circle().g.cert(id)); if (!certs.every(v => this._deep(R.keyOf(v)))) return
    this.S.chain = certs; this.S.claim = null; this.save(); this._doors(); this.note('in', this.S.by)
    this._befriend(this.S.by)
    this._letters()
  }

  /* ---------- friends ---------- */
  // stay: a date who became a friend. Nobody vouched for them and there was no code, so it is on my card only after I compared numbers.
  _befriend (id, stay) {
    if (!this.S.friends[id]) { this.S.friends[id] = { t: this.now(), ck: c.hex(c.random(32)), ...(stay ? { stay: 1 } : {}) }; const ch = this._talking(id); if (ch?.sure) { this.S.friends[id].sure = ch.sure; delete ch.sure } this.S.grow = { who: id, t: this.now(), was: this._within().at(this.S.prefs.steps - 1) }; this.save(); this.publishCard(); this.sync.again(true) }
    this._friendLetters()
  }

  // Friends only see each other on the cards when both want that. What I chose goes to my friends alone, in our chat, and not on
  // the card everyone can read. A like for a friend goes the same way, and their phone keeps it to itself until it is returned.
  _tellFriends () {
    const want = this.S.prefs.near === 1 && this.S.profile.sk !== 'x' ? 1 : 0
    for (const [id, f] of Object.entries(this.S.friends)) {
      const ch = this._talking(id); if (!f.ok || !ch?.fr) continue
      if (ch.again && f.re !== ch.re) { f.re = ch.re; f.said = -1 } // I put back a backup, and may have said something else since
      if ((f.said || 0) !== want) { f.said = want; this._mailOut(id, { k: 'cards', on: want }) }
      const g = this.S.glances[id]; if (g?.fr && !g.said) { g.said = 1; this._mailOut(id, { k: 'like' }) }
    }
  }
  _fromFriend (who, b) {
    const f = this.S.friends[who]; if (!f || !this.S.chats[who].fr) return
    if (b.k === 'cards') f.see = b.on === 1 ? 1 : 0; else {
      const ch = this.S.chats[who]; if (ch.dt && ch.re > ch.dt) { ch.dt = this.now(); this._mailOut(who, { k: 'like' }) } else if (!ch.dt) { this.S.liked[who] = { t: this.now() }; this._checkGlance(who) } // we liked each other already, but their backup is from before. Say it again, once
    }
    this.save(); this.changed()
  }
  // May this friend come by on the cards? Not any more once we like each other: then it is in our chat.
  _friendCard (who) { const f = this.S.friends[who]; const ch = this._talking(who); return !!(f?.ok && f.see && ch?.fr && !ch.dt && this.S.prefs.near === 1) }

  // A new friend brings other people closer. Tell how many came within reach, once it has settled.
  _within () { return this.inside() ? this.people().within : Array(7).fill(0) }
  _grown () {
    const g = this.S.grow; if (!g || this.now() - g.t < 6e4 / this.fast) return
    const n = this._within().at(this.S.prefs.steps - 1) - g.was; delete this.S.grow; this.save(); if (n > 0 && this.S.friends[g.who]) this.note('reach', g.who, { n })
  }

  // My name and friends, signed. Friendships shorten the distance between people.
  publishCard () {
    if (this._holding()) return // first read what my last card says, see _mine
    const fr = [...new Set([...Object.keys(this.S.friends), ...(this.S.lost || [])])].filter(f => !this.S.blocked.includes(f) && !this.S.friends[f]?.stay).slice(0, FRIENDS).sort(); const cur = this._last('f:') // friends from before a backup stay on it until I decide about them
    if (cur && cur.t > this.now() - 7 * DAY && cur.n === this.S.profile.n && cur.fr.join() === fr.join()) return
    const f = c.sign({ k: 'f', rm: '*', t: Math.max(this.now(), (cur?.t || 0) + 1), pk: this.me.id, keys: this.me.keys, by: this.me.by, n: this.S.profile.n, fr }, this.me); this.put(f)
  }

  // Two friends exchange a signed letter with a fresh key, so nobody who saw the code can read along.
  _friendLetters () {
    let n = 0
    for (const id in this.S.friends) {
      const f = this.S.friends[id]; const keys = this.keysFor(id); if (!keys || this.writing.has(f) || (f.g && f.g.t > this.now() - 7 * DAY)) continue
      if (++n > 5) { if (!this._more5) this._more5 = this.later(300, () => { this._more5 = null; this._friendLetters() }); break } // each takes some work, so a phone with many friends does not stand still
      const nk = this.S.nk; this.writing.add(f); const pre = c.hex(c.random(32)); const letter = c.sign({ k: 'friend', pk: this.me.id, to: id, ck: f.ck, nk, pre, t: this._keyTime() }, this.me)
      c.work({ k: 'g', rm: '*', t: this.now(), tag: R.tagOf(pre), hint: c.hint(id, nightOf(this.now())), box: c.seal(letter, keys) }, R.BITS.g).then(g => {
        this.writing.delete(f); if (this.closed || !this.S || this.S.friends[id] !== f) return
        if (nk !== this.S.nk) return this._friendLetters() // changed in the meantime
        f.g = g; f.pre = pre; delete f.done; this.save(); this.put(g); for (const con of this.conns) this._send(con, { a: 'r', r: [g] })
      })
    }
    this._againLetters()
  }

  // After a backup was put back, every chat starts again with a fresh key. The other side hears it in a signed letter.
  // The old key still fits, but the numbers of the messages do not: the backup counts from an earlier moment.
  _againLetters () {
    for (const who in this.S.chats) {
      const ch = this.S.chats[who]; const a = ch.again; const keys = this.keysFor(who); if (!a || a.done || ch.end || !keys || this.writing.has(ch) || (a.g && a.g.t > this.now() - 7 * DAY)) continue
      this.writing.add(ch); const pre = c.hex(c.random(32)); const letter = c.sign({ k: 'again', pk: this.me.id, to: who, ck: ch.ks[0], pre, t: ch.re }, this.me)
      c.work({ k: 'g', rm: '*', t: this.now(), tag: R.tagOf(pre), hint: c.hint(who, nightOf(this.now())), box: c.seal(letter, keys) }, R.BITS.g).then(g => {
        this.writing.delete(ch); if (this.closed || !this.S || ch.again !== a) return
        a.g = g; a.pre = pre; this.save(); this.put(g); for (const con of this.conns) this._send(con, { a: 'r', r: [g] })
      })
    }
  }

  // Someone I chat with put back a backup. Go on with their fresh key, count from the start, and send again what had not
  // arrived yet. Whoever has the file and the password is that person, so they have to be checked again.
  _restarted (m) {
    const who = m.pk; const ch = this.S.chats[who]; if (!ch || ch.end || !(m.t > (ch.re || 0)) || !(m.t <= this.now() + R.SKEW)) return // an old letter must not turn a chat back, also not one from before this chat began. And a date that still has to come would keep every later one out
    const held = ch.got; delete ch.got; this._held(who, held); if (ch.end) return this.save(true)
    this._unstay(who); delete ch.stay; delete ch.stayed // their phone does not know what we chose, so both choose again
    const wait = Object.keys(ch.box).map(Number).sort((a, b) => a - b).map(i => [i, ch.box[i].body]).filter(([, b]) => b.k !== 'stay')
    ch.old = [...(ch.old || []), ...ch.ks]; ch.ks = [m.ck]; ch.in = 0; ch.out = 0; ch.box = {}; ch.re = m.t; ch.rs = 1; delete ch.gap; delete ch.again
    this._newCount(who)
    const f = this.S.friends[who]; const sure = f?.sure || ch.sure; if (f) delete f.sure; delete ch.sure; this.compared.delete(who)
    ch.m.push({ s: 'n', m: this.name(who) + ' put back a backup.' + (sure ? ' Compare your numbers again, to be sure it is them.' : ''), t: this.now() })
    const nr = new Map(wait.map(([i], n) => [i, n])); for (const x of ch.m) if (x.i !== undefined) { if (nr.has(x.i)) x.i = nr.get(x.i); else delete x.i }
    this.save(true); this._expect(who); this._meet(who); for (const [, body] of wait) this._mailOut(who, body)
    this._mails(); this.changed()
  }

  // A chat that began after a backup was made is not in it. So whoever put it back writes to that person, or likes them, as if they
  // never met, while the other phone goes on counting in the old chat and would leave out what comes. First messages and likes
  // therefore say when the backup was put back. A chat from before that starts again with the key of the letter.
  _back () { return this.S.restored ? { back: this.S.restored } : {} }
  _forgot (m) {
    const ch = this.S.chats[m.pk]
    if (!ch || ch.end || !Number.isInteger(m.back) || m.back > m.t || !(ch.t < m.back) || ch.ks.includes(m.ck) || ch.old?.includes(m.ck)) return false
    this._restarted(m); return ch.ks[0] === m.ck
  }

  /* ---------- after a backup: what happened since it was made ---------- */
  // A backup is from an earlier moment. Friends made after it and invitations given after it are not in it, but other
  // phones still hold my last card and my invitations, both signed by me. Until those are read:
  // - my card is not published again, because the new one would wipe out the list of friends in the old one
  // - nobody new is let in, because of two people with the same invitation number only one is in
  // If my card does not come within three days, nobody near me has it, and the phone goes on with what it has.
  _holding () { return !!this.S?.restored && !this.S.read }
  // An older card of mine can arrive before the newest one, from a phone that was off for a while. So I do not write a card
  // after the first answer, but after three phones could say what they know, or one and an hour, or three days.
  _answered (pk) { const S = this.S; if (!this._holding() || (S.answered || []).includes(pk)) return; S.answered = [...(S.answered || []), pk]; S.answeredAt = S.answeredAt || this.now(); this.save(); this._settle() }
  _settle () {
    const S = this.S; if (!this._holding()) return; const n = (S.answered || []).length; const now = this.now()
    if (!(n >= 3 || (n && now - S.answeredAt >= 36e5) || now - S.restored >= 3 * DAY)) return
    S.read = now; this.save(true); this.publishCard(); this._found(); this.changed()
  }
  unsure () { const S = this.S; if (!S.restored || S.found) return false; this._found(); return !S.found }
  _mine (r, from) {
    const S = this.S; if (!S) return
    if (r.k === 'v') { if (!S.invites.some(i => i.v?.n === r.n)) { S.invites.push({ s: c.hex(c.random(16)), t: r.t, who: r.who, at: r.t, v: r }); this.save() } return } // an invitation I gave after the backup
    if (!from || !S.restored || r.t >= S.restored || r.t <= (S.mineT || 0) || !c.verify(r, this.me.keys)) return // only cards of the phone I lost, and the newest of those counts
    S.mine = S.mine || this.now(); S.mineT = r.t; S.lost = r.fr.filter(id => !S.friends[id] && !S.blocked.includes(id) && !(S.lostNo || []).includes(id)); this.save(true)
    this.later(0, () => { if (S.read) this.publishCard(); this._found(); this.changed() })
  }
  // Sure once I know of every friend on my last card who let them in, and hold my invitation for each one that I let in.
  _found () {
    const S = this.S; if (!S.restored || S.found || !S.read) return
    const all = [...new Set([...(S.lost || []), ...Object.keys(S.friends)])]
    const sure = S.mine ? all.every(id => { const f = this.get('f:' + id); return f && (f.by !== this.me.id || S.invites.some(i => i.v && i.who === id)) }) : this.now() - S.restored >= 3 * DAY
    if (sure) { S.found = this.now(); this.save(); this.later(0, () => this._knocks()); this.changed() }
  }
  // Friends again with someone from my last card. The chat starts anew, like every chat after a backup.
  refriend (id) {
    const S = this.S; if (!S.lost?.includes(id)) return
    S.lost = S.lost.filter(x => x !== id); const ck = c.hex(c.random(32)); S.friends[id] = { t: this.now(), ck, ok: 1, n: this.name(id) }
    // A chat that is in the backup starts again already, see _againLetters. Its messages stay, and what waits still goes.
    const ch = S.chats[id]; if (ch && !ch.end) { ch.fr = 1; ch.m.push({ s: 'n', m: 'You’re friends again.' }); ch.un = (ch.un || 0) + 1; this.publishSheet() } else { this._startChat(id, [{ s: 'n', m: 'You’re friends again.' }], [ck], 1); Object.assign(S.chats[id], { rs: 1, again: {} }) }
    this.sync.again(true); this.publishCard(); this._friendLetters(); this.save(); this.changed()
  }
  notfriend (id) { const S = this.S; if (!S.lost?.includes(id)) return; S.lost = S.lost.filter(x => x !== id); S.lostNo = [...(S.lostNo || []), id]; this.sync.old = true; this._shade = null; this.publishCard(); this.save(); this.changed() }

  // What I hand to every phone I meet, also in another area.
  _hand () { return [...this.S.adds.map(a => a.q), this.S.claim?.q, ...Object.values(this.S.friends).filter(f => f.g && !f.done).map(f => f.g), ...Object.values(this.S.chats).filter(x => x.again?.g && !x.again.done).map(x => x.again.g)].filter(Boolean) }

  unfriend (id) { const was = this.S.friends[id]; delete this.S.friends[id]; if (was) this._newKey(); this.sync.old = true; this._shade = null; this.publishCard(); if (this.S.chats[id] && !this.S.chats[id].end) this.wrap(id); this.save(); this.changed() }

  // Friends only take a newer key. So the time of a letter never goes back, also when the clock did. When it was so far ahead
  // that nobody took the letter, it starts from now again.
  _keyTime () { const now = this.now(); const last = this.S.nt || 0; return (this.S.nt = last > now + R.SKEW ? now : Math.max(now, last + 1)) }
  // Friends find my phone with a key they all know. Someone who is no friend any more would keep it, and could see when I am
  // online and where. So it changes, and everyone else gets the new one in a letter. Who is away gets it when they are back.
  _newKey () {
    this.S.nk = c.hex(c.random(16)); for (const f of Object.values(this.S.friends)) { delete f.g; delete f.pre; delete f.done }
    this.save(); this._meets(); this._friendLetters()
  }

  /* ---------- bad experiences ---------- */
  // 'warn' reaches further along the chain and tells my neighbours. 'block' stays between me and that person.
  warn (who) { this.S.warn[who] = { tag: c.hex(c.random(8)), t: this.now() }; this._shade = null; this.block(who) }

  // Warnings travel as ordinary-looking messages in the chats between friends, always the same size.
  publishWarnings () {
    if (!this.inside()) return
    this.S.told = this.S.told || {}; const heard = this._heardNow()
    for (const to of this.neighbours()) {
      const ch = this.S.chats[to]; if (!ch || ch.end || !ch.fr) continue
      const it = T.pass(this.S.warn, heard, to).slice(0, 16); const same = JSON.stringify(it); if ((this.S.told[to] || '[]') === same) continue
      this.S.told[to] = same
      this._mailOut(to, { k: 'warn', it: it.concat(Array.from({ length: 16 - it.length }, () => [c.hex(c.random(32)), c.hex(c.random(8)), 0])) })
    }
  }

  _heard (who, b) {
    if (!this.S.friends[who] || !Array.isArray(b.it)) return
    const it = b.it.slice(0, 16).filter(x => Array.isArray(x) && c.isHex(x[0], 32) && c.isHex(x[1], 8) && x[2] > 0 && x[2] <= 1 && x[0] !== this.me.id)
    this.S.heard[who] = { t: this.now(), it }; this._shade = null; this.save(); this.changed()
  }

  /* ---------- sealed letters for me: likes, looks and new friends ---------- */
  _letter (r, id) {
    if (r.hint !== c.hint(this.me.id, nightOf(r.t))) return
    const m = c.unseal(r.box, this.me); if (!m) return
    const fits = c.isHex(m.pre, 32) && R.tagOf(m.pre) === r.tag // whoever wrote this decides what is in it, so look before using it
    if (r.k === 'l') {
      if (!fits) return
      this.S.looks.push([r.t, id]); this.S.looks = this.S.looks.filter(x => x[0] > this.now() - 7 * DAY); this.save(); this._delivered(m.pre); return
    }
    if (m.to !== this.me.id || !c.isHex(m.pk, 32) || !['like', 'friend', 'again', 'pass', 'back'].includes(m.k)) return
    // A friend letter only counts after I said yes. Until then it waits: my chain, or the introduction, may still be on its
    // way. This comes before the slow check, so letters nobody asked for cost next to nothing.
    if (m.k === 'friend' && !this.S.friends[m.pk] && (this.S.intros?.[m.pk] || !this.S.adds.some(a => a.to === m.pk))) { this._aside(id, r); return }
    const keys = this.keysFor(m.pk)
    if (!keys) { this._aside(id, r); return }
    if (!c.verify(m, keys) || !c.isHex(m.ck, 32) || !fits || this.S.blocked.includes(m.pk)) return
    if (m.k === 'pass' || m.k === 'back') return this._heardOff(m)
    if (m.k === 'like') { this.S.liked[m.pk] = { t: r.t, ck: m.ck }; this.save(); this._delivered(m.pre); if (this._forgot(m)) this._likeBack(m.pk); else this._checkGlance(m.pk); return }
    if (m.k === 'again') { if (this._early(m)) return; this._delivered(m.pre); return this._restarted(m) } // from a phone whose time was wrong. It sends another one
    this.S.adds = this.S.adds.filter(a => a.to !== m.pk); this._befriend(m.pk); const f = this.S.friends[m.pk]; this._delivered(m.pre)
    f.n = this.name(m.pk); if (c.isHex(m.nk, 16) && m.t > (f.nt || 0) && m.t <= this.now() + R.SKEW) { const other = f.nk && f.nk !== m.nk; f.nk = m.nk; f.nt = m.t; if (other) this._meets() } // an older letter can come later
    this._deep('f:' + m.pk); const first = !f.ok; f.ok = 1; const ch = this.S.chats[m.pk]
    const now = 'You’re friends now.' + (f.stay ? ' Compare your numbers, under More. When you both did, your friends come closer to each other too.' : '')
    if (ch && !ch.end) { ch.fr = 1; this._addKey(m.pk, m.ck); this._addKey(m.pk, f.ck); if (first && f.date) { ch.m.push({ s: 'n', m: now, t: this.now() }); ch.un = (ch.un || 0) + 1; this._newer(m.pk) } this.publishSheet() } else if (first || !ch) { this._startChat(m.pk, [{ s: 'n', m: now }], [f.ck, m.ck], 1) }
    if (first && f.date) this.S.chats[m.pk].dt = this.now() // they dated and chose this, so their card does not come by again
    if (first) this.note('friend', m.pk)
    this._doors(); this.save(); this.changed()
  }

  // Looked at again when I make a friend. The oldest ones give way, so a pile of unasked letters cannot keep others out.
  _aside (id, r) { this.letters.delete(id); this.letters.set(id, r); while (this.letters.size > 500) this.letters.delete(this.letters.keys().next().value) }
  _letters () { const l = [...this.letters]; this.letters.clear(); for (const [id, r] of l) if (this.ids.has(id)) this._letter(r, id) }
  _delivered (pre) { const d = { k: 'd', rm: this.rm, t: this.now(), pre }; this.later(0, () => { if (!this.store.has('d:' + R.tagOf(pre))) this.put(d) }) }

  /* ---------- basics ---------- */
  // What I published last. When the clock was ahead and is right again, it has a date that still has to come: no other phone
  // took it, and it would keep every new one out. So it goes.
  _last (kind) { const key = kind + this.me.id; const cur = this.get(key); if (cur && cur.t > this.now() + R.SKEW) { this._drop(key); return } return cur }
  rec (o) { return { rm: this.rm, t: this.now(), ...o } }

  /* ---------- what I publish ---------- */
  // Only a person keeps a profile alive. A phone that stays connected with the app closed stops renewing it after 14 days, and
  // then it expires as any other (#297). Friends, chats and messages go on. The screen calls here() when someone has it open.
  _used () { if (!(this.S.here <= this.now())) this.S.here = this.now(); return this.now() - this.S.here < AWAY } // the first time, and after a clock that was ahead: from now
  here () {
    if (!this.me) return
    const now = this.now(); if (!(now - this.S.here < 36e5 && now >= this.S.here)) { this.S.here = now; this.save() }
    const p = this._last('p:'); if (!p || p.t < now - 3 * DAY) this.publishProfile().catch(e => this.emit('error', String(e?.stack || e)))
  }

  async publishProfile () {
    const p = this.S.profile
    const cur = this._last('p:'); const base = this.rec({ k: 'p', t: Math.max(this.now(), (cur?.t || 0) + 1), pk: this.me.id, n: p.n, age: p.age, g: p.g, sk: p.sk, want: p.want, tags: p.tags, job: p.job || '', q: p.q, bio: p.bio || '', ph: p.ph || [], rd: this.S.prefs.steps || 6 })
    if (this._minting) { this._again = true; return }
    this._minting = true
    const r = c.sign(await c.work(base, R.BITS.p), this.me)
    this._minting = false
    if (this.closed) return
    this._last('p:'); this.put(r)
    if (this._again) { this._again = false; return this.publishProfile() }
  }

  newDay () { // whoever I hid for today comes back
    const night = nightOf(this.now()); if (this.S.day === night) return
    this.S.day = night; for (const w in this.S.hidden) if (!this._away(w)) delete this.S.hidden[w]
    this.save()
  }

  startedWeek () { const w = this.now() - 7 * DAY; this.S.started = this.S.started.filter(t => t > w); return Math.min(this.S.started.length, 1e4) }
  openChats () { return Object.values(this.S.chats).filter(x => !x.end && !x.fr).length }
  // At most 500 fit. An answer someone waits for goes before letters that were refused as junk.
  _outcomes () {
    const real = this.S.closes.filter(x => x[1] !== 'v').slice(-500); const junk = this.S.closes.filter(x => x[1] === 'v'); const keep = new Set([...real, ...junk.slice(Math.max(0, junk.length - 500 + real.length))])
    return this.S.closes.filter(x => keep.has(x)).map(x => [x[0], x[1]])
  }

  publishSheet () {
    const now = this.now(); const cur = this._last('s:')
    if (this._due()) this.S.closes = this.S.closes.filter(x => x[2] > now - 15 * DAY)
    const body = { o: this.openChats(), st: this.startedWeek(), cl: this._outcomes() }
    if (cur && cur.t > now - 3 * DAY && c.canon({ o: cur.o, st: cur.st, cl: cur.cl }) === c.canon(body)) return
    if (!this.get('p:' + this.me.id)) return
    this.put(c.sign({ k: 's', rm: this.rm, t: Math.max(now, (cur?.t || 0) + 1), pk: this.me.id, ...body }, this.me))
  }

  async hello (to, text) {
    text = String(text).trim().slice(0, 1000)
    if (!text) throw Error('Write a few words first.')
    const p = this.get('p:' + to); if (!p || !this.shown(to) || !this.sure(to)) throw Error('They have left.')
    const waiting = Object.values(this.S.inbox).find(h => h.a === to)
    if (waiting) return this.answer(waiting.id, text)
    if (this.S.chats[to]) throw Error('You already have a chat.')
    if (this.S.sent[to]) throw Error('You already wrote to them.')
    this.S.started.push(this.now()); await this._writeTo(to, text, p); this.publishSheet()
  }

  _writeTo (to, text, p, had) { // had: the letter this answers, for my own chat
    delete this.S.no[to]; this.S.sent[to] = { id: null, t: this.now(), text, p: slim(p), ck: c.hex(c.random(32)), ...(had ? { had } : {}) }
    this.save(true); this.changed(); return this._hello(to)
  }
  _older (t) { return !!this.S.restored && !(t > this.S.restored) }

  // Without an id the letter was not made yet. The app may close in between, so this can also happen after a restart.
  async _hello (to) {
    const s = this.S.sent[to]; if (this.writing.has(s)) return
    this.writing.add(s); const letter = c.sign({ k: 'hello', pk: this.me.id, to, m: s.text, ck: s.ck, t: this.now(), ...this._back() }, this.me)
    const r = await c.work(this.rec({ k: 'h', to, box: c.seal(letter, this.keysFor(to)) }), R.BITS.h)
    this.writing.delete(s); if (this.closed) return
    if (s.id) s.was = [...(s.was || []), s.id].slice(-20) // the answer can also be to an earlier one
    s.id = c.idOf(r); this.put(r); this.saveRoom(); this.save(); this._readInbox()
  }

  // What was not made yet, and what got lost before it arrived: another phone may hold it no longer, and a backup has none of it.
  _unsent () {
    const there = (id) => this.get('p:' + id) && this.shown(id) && this.sure(id); let n = 0
    for (const to in this.S.sent) { const s = this.S.sent[to]; if ((!s.id || !this.ids.has(s.id)) && there(to)) this._hello(to) }
    for (const who in this.S.glances) {
      const g = this.S.glances[who]; if (g.done || !(g.todo || !g.id || !this.ids.has(g.id)) || !there(who)) continue
      if (++n > 10) break // each takes some work. The rest follows in half a minute
      this._glance(who)
    }
    for (const g of this._hand()) if (g.k === 'g') this.put(g)
  }

  async look (who) {
    const k = nightOf(this.now()) + ':' + who // without the sign in between, a digit at the start of the id became part of the day
    if (this.S.looked[k] || !this.get('p:' + who)) return
    this.S.looked[k] = 1; for (const x in this.S.looked) if (!x.includes(':') || parseInt(x) < nightOf(this.now()) - 2) delete this.S.looked[x]
    const pre = c.hex(c.random(32))
    this.put(await c.work(this.rec({ k: 'l', tag: R.tagOf(pre), hint: c.hint(who, nightOf(this.now())), box: c.seal({ pre }, this.keysFor(who)) }), R.BITS.l))
  }

  // A like is a signed letter that only the other phone can open. That phone keeps it to itself until it is returned.
  async glance (who) {
    const p = this.get('p:' + who); const friend = this._friendCard(who); if ((this.S.chats[who] && !friend) || !p || !this.sure(who)) return
    if (friend) { if (!this.S.glances[who]) { this.S.glances[who] = { t: this.now(), fr: 1, done: 1 }; this.save(); this._tellFriends(); this._checkGlance(who); this.changed() } return }
    const waiting = Object.values(this.S.inbox).find(h => h.a === who); if (waiting) { if (this.answer(waiting.id) !== 'wait') this.note('glance', who); return } // they answered your question and you like them: that is a match, and you see it like every other one
    if (this.S.glances[who]) return // tapped twice: a second key would leave each phone sending with another one
    delete this.S.no[who]; this.S.glances[who] = { t: this.now(), ck: c.hex(c.random(32)), todo: 1 }; this.save(); this.changed()
    return this._glance(who)
  }

  async _glance (who) {
    const g = this.S.glances[who]; if (this.writing.has(g)) return
    this.writing.add(g); const pre = g.pre || c.hex(c.random(32)); const letter = c.sign({ k: 'like', pk: this.me.id, to: who, ck: g.ck, pre, t: this.now(), ...this._back() }, this.me)
    const r = await c.work(this.rec({ k: 'g', tag: R.tagOf(pre), hint: c.hint(who, nightOf(this.now())), box: c.seal(letter, this.keysFor(who)) }), R.BITS.g)
    this.writing.delete(g); if (this.closed) return
    delete g.todo; g.pre = pre; g.id = c.idOf(r); this.put(r); this.saveRoom(); this.save(); this._checkGlance(who)
  }

  /* Someone I passed does not get my card any more. Their phone hears it in a sealed letter that looks like a like from the
     outside, after 1 to 4 days, so it does not say when I looked. Nobody sees a word about it, the card just stops coming.
     Show again takes it back. A changed app could read it: see README, Limits. */
  _off (who) { const o = (this.S.off = this.S.off || {}); if (!o[who] || o[who].back) o[who] = { ...(o[who]?.t ? { t: o[who].t } : {}), at: this.now() + DAY * (1 + 3 * Math.random()) } }
  _onAgain (who) { const o = this.S.off?.[who]; if (!o || o.back) return; if (!o.t) delete this.S.off[who]; else this.S.off[who] = { t: o.t, at: this.now(), back: 1 } }
  _tellOff () {
    // Other phones have room for some hundreds of letters, and likes need it too. So at most 30 of these are on their way at once.
    const now = this.now(); const all = Object.entries(this.S.off || {}); let n = 0; let room = 30 - all.filter(([, o]) => o.id && !o.done && o.t > now - 3 * DAY && this.ids.has(o.id)).length
    for (const [who, o] of all.sort(([, a], [, b]) => (b.back || 0) - (a.back || 0) || a.at - b.at)) {
      if (o.at > now + 5 * DAY) o.at = now + DAY // the clock was wrong
      if (o.done || (o.at > now && !o.back) || (o.id && this.ids.has(o.id)) || this.writing.has(o) || !this.get('p:' + who) || !this.shown(who) || !this.sure(who)) continue
      if (++n > 10 || (--room < 0 && !o.back)) break // each takes some work. The rest follows in half a minute
      this.writing.add(o); o.pre = o.pre || c.hex(c.random(32)); o.t = o.t > now + R.SKEW ? now : Math.max(now, (o.t || 0) + 1); this.save() // a time that still has to come was never taken, see _keyTime
      const letter = c.sign({ k: o.back ? 'back' : 'pass', pk: this.me.id, to: who, ck: c.hex(c.random(32)), pre: o.pre, t: o.t }, this.me)
      c.work(this.rec({ k: 'g', tag: R.tagOf(o.pre), hint: c.hint(who, nightOf(now)), box: c.seal(letter, this.keysFor(who)) }), R.BITS.g).then(r => {
        this.writing.delete(o); if (this.closed || !this.S || this.S.off[who] !== o) return // I changed my mind in the meantime
        o.id = c.idOf(r); this.put(r); this.saveRoom(); this.save()
      })
    }
  }
  // The newest counts, whichever comes first. One from before the chat or friendship we have now says nothing any more.
  _heardOff (m) {
    if (!(m.t <= this.now() + R.SKEW)) return // from a phone whose time was wrong. It sends another one
    const g = (this.S.gone = this.S.gone || {}); this._delivered(m.pre)
    if (!(m.t > (g[m.pk]?.t || 0)) || m.t < this.S.chats[m.pk]?.t) return
    g[m.pk] = { t: m.t, ...(m.k === 'pass' ? { off: 1 } : {}) }; this.save(); this.changed()
  }

  // They liked me before, and again after a backup. My like is what opens the chat on their phone.
  _likeBack (who) {
    const ck = c.hex(c.random(32)); this.S.chats[who].ks.push(ck); delete this.S.liked[who]; this.S.glances[who] = { t: this.now(), ck, todo: 1 }
    this.save(true); this._expect(who); this._meet(who); this._glance(who)
  }

  _checkGlance (who) {
    const a = this.S.glances[who]; const b = this.S.liked[who]
    if (!a || a.todo || !b || !this.shown(who)) return
    const ch = this.S.chats[who]; if (ch?.fr && !ch.end) { // friends go on in the chat they have
      ch.dt = this.now(); ch.m.push({ s: 'n', m: 'You like each other.', t: this.now() }); ch.un = (ch.un || 0) + 1; this._newer(who); delete this.S.glances[who]; delete this.S.liked[who]
      this.save(); this.changed(); this.note('glance', who); return
    }
    if (ch || a.fr) return
    this._startChat(who, [{ s: 'n', m: 'You like each other.' }], [a.ck, b.ck]); this.note('glance', who)
  }

  /* ---------- reacting to what arrives ---------- */
  _react (r, id, quiet) {
    const me = this.me.id
    if (r.k === 'h' && r.to === me) this._later()
    else if (r.k === 'q' && r.to === me) this._knock(r)
    else if (r.k === 'v') { this._keepChain(); if (this.waiting) this._later() } else if (r.k === 'p' || r.k === 'f') {
      if (r.k === 'f') { if (this.letters.size && !this._lettering) this._lettering = this.later(100, () => { this._lettering = null; this._letters() }); if (this.S.friends[r.pk]) this._friendLetters(); else if (this.S.chats[r.pk]?.again) this._againLetters(); this._keepChain() }
      if (this.waiting) this._later()
    } else if (r.k === 'g' || r.k === 'l') this._letter(r, id)
    else if (r.k === 's') {
      if (this.waiting) this._later()
      const cl = this.cl.get(r.pk); const s = this.S.sent[r.pk]; const how = s && [s.id, ...(s.was || [])].map(x => x && cl.get(x)).find(x => x && x !== 'v')
      if (how) { // void is no answer: a copy of my letter may have arrived first
        delete this.S.sent[r.pk]
        if (how === 'a') { this._startChat(r.pk, [...(s.had ? [{ s: 't', ...s.had, ask: this.S.profile.q }] : []), ...(s.text ? [{ s: 'm', m: s.text, t: s.t, ask: s.p.q }] : [])], [s.ck]); this._later(); this.note('answered', r.pk) } else { this.S.passed[r.pk] = this.now(); this.note('passed', r.pk) }
        this.save()
      }
    } else if (r.k === 'm') this._mail(r, null)
  }

  _later () { if (!this._reading) this._reading = this.later(50, () => { this._reading = null; this._readInbox() }) }

  _readInbox () {
    this._passOn(); const me = this.me.id; this.waiting = 0; this._readAgain = false
    const done = new Set(this.S.closes.map(x => x[0])); const opened = this._opened || new Map(); this._opened = new Map() // opening one takes work, so those that have to wait stay open
    for (const id of this.byTo.get(me) || []) {
      if (this.S.inbox[id] || done.has(id)) continue
      const r = this.get('h:' + id); const m = opened.get(id) || c.unseal(r.box, this.me)
      const bad = () => this._closeHello(id, 'v')
      if (!m || m.k !== 'hello' || m.to !== me || !c.isHex(m.pk, 32) || !c.isHex(m.ck, 32) || typeof m.m !== 'string' || m.pk === me) { bad(); continue }
      if (!(m.t > this.now() - R.TTL.h - DAY && m.t <= this.now() + R.SKEW)) { bad(); continue } // expired long ago, and someone sends it on again as if it were new
      const a = m.pk; const keys = this.keysFor(a)
      if (!keys || !this.linked(a) || !this.get('p:' + a)) { if (r.t < this.now() - 3 * DAY) bad(); else { this.waiting++; this._opened.set(id, m) } continue } // their profile or their chain has not reached us yet
      if (!c.verify(m, keys) || !this.sure(a)) { bad(); continue }
      if (this.S.chats[a] && !this.S.chats[a].end) {
        if (this._forgot(m)) { if (m.m) { const ch = this.S.chats[a]; ch.m.push({ s: 't', m: m.m.slice(0, 1000), t: r.t, ask: this.S.profile.q }); ch.un = (ch.un || 0) + 1; this.note('message', a) } } else this._addKey(a, m.ck)
        this._closeHello(id, 'a'); continue
      }
      const had = Object.values(this.S.inbox).find(h => h.a === a)
      if (had) { // one person waits once. The same letter again may be a copy by someone else, or the real one. A newer letter replaces the older
        if (had.ck === m.ck) (had.same = had.same || []).push(id); else if (m.t > (had.s || 0)) Object.assign(had, { m: m.m.slice(0, 1000), ck: m.ck, s: m.t, same: [id] })
        bad(); continue
      }
      if (!this.shown(a) || this.S.chats[a] || this.S.no[a] || (this.S.passed[a] && this._older(m.t))) { this._closeHello(id, 'n'); continue }
      const theirs = this.get('p:' + a); if (theirs && (!wants(this.S.profile.sk, theirs.g) || !wants(theirs.sk, this.S.profile.g))) { this._closeHello(id, 'n'); continue } // their card would never come, so they hear it now and do not wait
      if (this.S.sent[a] && !this.S.sent[a].id) continue // mine is still being made, and they need it too
      if (this.S.sent[a] && this._older(m.t)) { this._opened.set(id, m); continue } // my own letter goes first, see answer
      if (this.S.sent[a]) { // you both said hello
        const mine = this.S.sent[a]; delete this.S.sent[a]
        this._closeHello(id, 'a'); this._startChat(a, [{ s: 'n', m: 'You both wrote first.' }, ...(m.m ? [{ s: 't', m: m.m.slice(0, 1000), t: r.t, ask: this.S.profile.q }] : []), ...(mine.text ? [{ s: 'm', m: mine.text, t: mine.t, ask: mine.p?.q }] : [])], [mine.ck, m.ck]); this.note('answered', a); continue
      }
      this.S.inbox[id] = { id, a: a, m: m.m.slice(0, 1000), t: r.t, ck: m.ck, s: m.t }
      this.save(); if (this._likes(a)) { if (this.answer(id) !== 'wait') this.note('glance', a); continue } // you liked them already
      this.note('hello', a)
    }
    if (this._due()) for (const id in this.S.inbox) if (this.S.inbox[id].t < this.now() - 14 * DAY) delete this.S.inbox[id]
    for (const id of Object.keys(this.S.inbox)) { const a = this.S.inbox[id]?.a; if (a && !this.S.inbox[id].no && this._likes(a) && this.answer(id) !== 'wait') this.note('glance', a) } // a letter that waited from before, from someone you liked: that is a match too
    this.changed(true)
  }

  _closeHello (id, how) { if (this.S.closes.some(x => x[0] === id)) return; this.S.closes.push([id, how, this.now()]); this.save(); if (!this._sheeting) this._sheeting = this.later(100, () => { this._sheeting = null; this.publishSheet() }) }

  // Anyone can wrap a sealed letter again and send it on. Whichever wrapping came first, they all get the same answer,
  // so the sender always finds it under the one they sent.
  _closeInbox (h, how) { delete this.S.inbox[h.id]; if (h.same) this.S.closes = this.S.closes.filter(x => !h.same.includes(x[0])); for (const id of [h.id, ...(h.same || [])]) this._closeHello(id, how) }

  answer (id, text) {
    const h = this.S.inbox[id]; if (!h) return
    delete this.S.no[h.a]
    // A letter from before the backup was put back may have been answered already, by the phone I lost. The other phone is then
    // in that chat, with that key. So the answer is a first message of my own, and works for them either way.
    const p = this.get('p:' + h.a); if (this._older(h.s) && p) { delete this.S.inbox[id]; this._writeTo(h.a, String(text || '').trim().slice(0, 1000), p, { m: h.m, t: h.t }); return 'wait' }
    this._closeInbox(h, 'a')
    this._startChat(h.a, [{ s: 't', m: h.m, t: h.t, ask: this.S.profile.q }], [h.ck]) // ask: the question this answers. It stands above the words, in the same message
    if (text) this.say(h.a, text, null, p?.q)
  }

  // They hear it half a minute later. Until then Undo brings the card back with the answer on it.
  pass (id) { const h = this.S.inbox[id]; if (!h) return; this._skipped(h.a); this.S.no[h.a] = h.no = this.now(); this.later(UNDO, () => this._passOn()); this.save(); this.changed() }
  _passOn () { const now = this.now(); for (const h of Object.values(this.S.inbox)) if (h.no && !(h.no <= now && h.no > now - UNDO / this.fast)) { this._closeInbox(h, 'n'); this.save() } }
  _waits () { return Object.values(this.S.inbox).filter(h => !h.no) }
  _likes (w) { const g = this.S.glances[w]; return !!g && !(g.t < this.now() - 60 * DAY) } // a like counts for 60 days; this is the one place that says so
  _expireSent () { if (!this._due()) return
    for (const w in this.S.glances) if (!this._likes(w)) delete this.S.glances[w]
    for (const w in this.S.liked) if (this.S.liked[w].t < this.now() - 60 * DAY) delete this.S.liked[w]
    for (const to in this.S.sent) if (this.S.sent[to].t < this.now() - 14 * DAY) { delete this.S.sent[to]; this.S.passed[to] = this.now(); this.note('expired', to); this.save() } }

  /* ---------- chats: end-to-end encrypted, direct when both are online ---------- */
  // The first key is the one I send with. After a backup that is my own: the other phone may no longer listen to the older one.
  // When there was a chat before, that ended, its messages stay above the new ones.
  _startChat (who, m, ks, fr) {
    const was = this.S.chats[who]; if (was) m = [...this._keptOf(was), ...m]
    this.S.chats[who] = { fr: fr ? 1 : 0, ks: this.S.restored ? ks : [...ks].sort(), m, out: 0, in: 0, un: 1, t: this.now(), re: this.now(), end: 0, box: {}, p: slim(this.get('p:' + who) || this.S.sent[who]?.p || this.get('f:' + who)) }
    if (was) { this._newCount(who); this.S.chats[who].old = [...(was.old || []), ...was.ks].filter(k => !ks.includes(k)) }
    delete this.S.sent[who]; delete this.S.glances[who]; delete this.S.liked[who]; delete this.S.skipped?.[who]; this._onAgain(who); if (this.S.gone?.[who]) delete this.S.gone[who].off
    for (const id in this.S.inbox) if (this.S.inbox[id].a === who) this._closeInbox(this.S.inbox[id], 'a')
    this.save(); this._expect(who); this._meet(who); this.publishSheet(); this.changed()
    this._mails()
  }

  // What never left can not go any more, so it does not stay in the chat as if it did.
  _keptOf (was) {
    return was.m.filter(x => {
      if ((x.i !== undefined && was.box[x.i]) || (x.w && !x.out)) { if (x.p) try { fs.unlinkSync(path.join(this.dir, 'photos', x.p)) } catch {} return false }
      delete x.i; delete x.w; delete x.out; delete x.old; delete x.tell; return true
    })
  }
  // The messages count from the start again: nothing late from before may take the place of a new one, and the file of the chat
  // has to be written, also when it happens to be as long as it was.
  _newCount (who) {
    for (const [t, w] of this.tagWanted) if (w.who === who) this.tagWanted.delete(t)
    this._upto = null // make them again, see _expect
    delete this._saved[who]; delete this.S.told?.[who] // a phone with a backup from before my warning does not know it
    const f = this.S.friends[who]; if (f) { f.said = -1; delete f.see } // and may have an old answer about the cards. So we both tell it again
    if (this.S.glances[who]?.fr) delete this.S.glances[who].said
  }

  // Both people may have opened the chat at the same moment, each with a key of their own. Either key works.
  _addKey (who, ck) { const ch = this.S.chats[who]; if (ch.ks.includes(ck) || ch.old?.includes(ck) || ch.rs) return; ch.ks.push(ck); this.save(); this._expect(who); this._meet(who); this._mails() }
  _mails () { for (const k of [...this.of('m')]) { const r = this.get(k); if (r) this._mail(r, null) } }
  keysOf (who) { return this.S.chats[who].ks.map(ck => c.hash('pair', c.unhex(ck), ...[this.me.id, who].sort())) }
  _pre (key, from, i) { return c.hash('mail', key, from, String(i)) }
  // Every message has a key of its own, made from our shared secret, who sends it and its number. So a phone that passes
  // messages on can not put the locked text of one in the place of another, or send my own text back to me: it does not open.
  _lockKey (key, from, i) { return c.hash('mail key', key, from, String(i)) }
  // The next 64 messages, and the last 64: when the receipt of one got lost it comes again, and then needs a new receipt.
  _expect (who) {
    const ch = this.S.chats[who]; this._upto = this._upto || new Map() // per key: how far the tags are made, so that each is made once
    for (const key of this.keysOf(who)) {
      const k = c.hex(key); const to = ch.in + 64
      for (let i = this._upto.get(k) ?? Math.max(0, ch.in - 64); i < to; i++) { const tag = R.tagOf(c.hex(this._pre(key, who, i))); this.tagWanted.set(tag, { who, i, key }); this.tagShort.add(tag.slice(0, 12)) }
      this._upto.set(k, Math.max(to, this._upto.get(k) || 0))
    }
  }
  _here (key, myNoise) { return c.hex(c.hash('here', key, myNoise)).slice(0, 24) }
  _meet (who) { if (!this.swarm || this.S.chats[who].end) return; this._hot = who; this._meets(); for (const con of this.conns) this._announceChats(con) }

  // Whom to look for: recent chats directly, and a few friends together with their friends. That is where the people
  // near me are kept, so my own neighbourhood reaches me without anyone having to store everybody.
  _meets () {
    if (!this.swarm || !this.me) return
    this.meets = this.meets || new Map(); const want = new Map(); const day = String(nightOf(this.now()))
    const chats = Object.keys(this.S.chats).filter(w => !this.S.chats[w].end).sort((a, b) => (b === this._hot) - (a === this._hot) || (this.S.chats[b].m.at(-1)?.t || this.S.chats[b].t) - (this.S.chats[a].m.at(-1)?.t || this.S.chats[a].t))
    for (const w of chats.slice(0, MEETS)) for (const key of this.keysOf(w)) want.set(c.hex(key), c.hash('meet', key))
    const turn = (id) => c.hex(c.hash('turn', day, id)); const near = this.neighbours().filter(f => this.S.friends[f].nk).sort((a, b) => turn(a) < turn(b) ? -1 : 1).slice(0, NEAR)
    for (const nk of [this.S.nk, ...near.map(f => this.S.friends[f].nk)]) want.set(nk, c.hash('near', nk))
    for (const [k, t] of want) if (!this.meets.has(k)) this.meets.set(k, this.swarm.join(t, { client: true, server: true }))
    for (const [k, d] of this.meets) if (!want.has(k)) { this.meets.delete(k); d.destroy().catch(() => {}) }
  }

  _announceChats (con) { if (!this.me) return; const mine = c.hex(this.swarm.keyPair.publicKey); const t = Object.keys(this.S.chats).filter(w => !this.S.chats[w].end).slice(-1500).flatMap(w => this.keysOf(w).map(k => this._here(k, mine))); if (t.length) this._send(con, { a: 'here', t, g: 1, o: 1, c: 1, v: 1 }) } // g: this phone confirms a chat photo when it has it. o: it knows photos that open once. c: it knows words with a photo. v: it knows GIFs
  direct (who) { for (const con of this.conns) if (con.chats.has(who)) return con; return null }

  async _mailOut (who, body) {
    const ch = this.S.chats[who]; const i = ch.out++
    ch.box[i] = { t: this.now(), body }; this._counted = true; this.save()
    await this._deliver(who, i)
  }

  async _deliver (who, i) {
    const o = this.S.chats[who]?.box[i]; if (!o) return
    if (o.r && (o.v !== 2 || o.r.t < this.now() - 12 * DAY)) delete o.r // locked the way of an older version, or it expired on the way: send it again
    if (!o.r) {
      const key = this.keysOf(who)[0]; o.pre = c.hex(this._pre(key, this.me.id, i))
      const r = await c.work(this.rec({ k: 'm', tag: R.tagOf(o.pre), box: c.lock(this._lockKey(key, this.me.id, i), fill({ t: o.t, b: o.body })) }), R.BITS.m)
      if (!o.r) { o.r = r; o.v = 2; this.save() }
    }
    // First on disk, then on its way. If the app stopped in between, the next message would get the same number, and the other
    // phone would take it for one it has. When the disk is full it waits, and goes with a later round.
    if (this._counted) try { this.save(true) } catch (e) { this.emit('error', String(e?.stack || e)); return }
    const con = this.direct(who)
    if (con) { this._send(con, { a: 'mail', r: o.r }); this.later(8000, () => { if (this.S.chats[who]?.box[i]) this.put(o.r) }) } else this.put(o.r)
  }

  _resend (first, only) {
    for (const who in this.S.chats) {
      if (only && who !== only) continue
      for (const i in this.S.chats[who].box) { const o = this.S.chats[who].box[i]; if (first || only || !o.r || !this.ids.has(c.idOf(o.r))) this._deliver(who, i) }
    }
  }

  _mail (r, con) {
    const w = this.tagWanted.get(r.tag); if (!w) return
    const ch = this.S.chats[w.who]; const pre = c.hex(this._pre(w.key, w.who, w.i))
    const it = c.unlock(this._lockKey(w.key, w.who, w.i), r.box); if (!it?.b) return
    ch.got = ch.got || {}
    if (w.i >= ch.in && !ch.got[w.i]) {
      ch.got[w.i] = it; this._owed = true
      while (ch.got[ch.in]) { const { b, t } = ch.got[ch.in]; delete ch.got[ch.in]; ch.in++; this._take(w.who, b, t) } // in order, once each, with the time that is inside
      if (Object.keys(ch.got).length) ch.gap = ch.gap || this.now(); else delete ch.gap // one before it is missing
      this._expect(w.who)
      if (!this._remail) this._remail = this.later(20, () => { this._remail = null; this._mails() })
    }
    // It has to be on disk before I say that it arrived, also when it comes a second time: whoever sent it throws it away then.
    // When the disk is full I say nothing, keep the letter, and try again.
    if (this._owed) try { this.save(true) } catch (e) { this.emit('error', String(e?.stack || e)); if (!this._remailLater) this._remailLater = this.later(10e3, () => { this._remailLater = null; this._mails() }); return }
    // Acknowledge: shows the secret behind the tag, which lets every phone delete the message.
    if (con) this._send(con, { a: 'got', pre }); else this._delivered(pre)
  }

  _take (who, b, t) { if (b) this._incoming(who, b, Number.isInteger(t) && t > 0 ? Math.min(t, this.now()) : this.now()) }
  // A chat starts counting anew after a backup, here or on the other phone. What came before its turn was confirmed already, so
  // nobody sends it again: it goes into the chat now, also without the one that was missing.
  _held (who, held) {
    for (const i of Object.keys(held || {}).map(Number).sort((a, b) => a - b)) try { this._take(who, held[i].b, held[i].t) } catch (e) { this.emit('error', String(e?.stack || e)) }
  }
  _fromBackup () { for (const [who, ch] of Object.entries(this.S.chats)) if (ch.held) { const held = ch.held; delete ch.held; this._held(who, held); this.save() } }
  _incoming (who, b, t) {
    const ch = this.S.chats[who]
    if (b.k === 'warn') return this._heard(who, b)
    if (b.k === 'intro') return this._intro(who, b)
    if (b.k === 'stay') { if (b.on === 1) ch.stayed = 1; else { delete ch.stayed; this._unstay(who) } this.save(); this._stayed(who); return this.changed() } // nothing on the screen: they hear of each other's choice only when it is the same
    if (b.k === 'cards' || b.k === 'like') return this._fromFriend(who, b)
    if (b.k === 'react') { this._reacted(who, b); return this.changed() }
    if (b.k === 'end') { if (!ch.end) { ch.end = 1; if (this.S.friends[who]) { delete this.S.friends[who]; this._newKey(); this._shade = null; this.publishCard() } ch.m.push({ s: 'n', m: this.name(who) + ' ended this chat.' }); this.publishSheet(); this.note('ended', who) } } else if (typeof b.m === 'string') {
      if (ch.end) return
      // The words above a reply come from my own copy of that message. So nobody can put words there that were never written.
      const x = b.re && typeof b.re === 'object' ? this._meant(ch, b.re) : null
      const ask = b.ans === 1 && !ch.m.some(x => x.s === 't' && x.ask) && this.S.profile.q // they answer my question. Its words are my own too, and it is answered once
      ch.m.push({ s: 't', m: b.m.slice(0, 5000), t, ...(ask ? { ask } : {}), ...(b.re && typeof b.re === 'object' ? { q: x ? quote(x) : { s: b.re.by ? 't' : 'm' } } : {}) }); ch.un = (ch.un || 0) + 1; this._newer(who); this.note('message', who)
    }
    this.changed()
  }

  _acked (pre) { for (const g of Object.values(this.S.glances)) if (g.pre === pre && !g.done) { g.done = 1; this.save() }
    for (const o of Object.values(this.S.off || {})) if (o.pre === pre && !o.done) { o.done = 1; this.save() }
    for (const f of Object.values(this.S.friends)) if (f.pre === pre) f.done = 1
    for (const ch of Object.values(this.S.chats)) if (ch.again?.pre === pre) { ch.again = { done: 1 }; this.save() }
    for (const who in this.S.chats) { const box = this.S.chats[who].box; for (const i in box) if (box[i].pre === pre) { delete box[i]; this.save(); this.changed(); return } } }

  say (who, text, to, ask) { // to: the message this is a reply to. ask: the question on their card, when this answers it
    const ch = this.S.chats[who]; text = String(text).trim().slice(0, 5000); if (!ch || ch.end || !text) return
    const x = to && this._own(ch, to); ch.m.push({ s: 'm', m: text, t: this.now(), i: ch.out, ...(ask ? { ask } : {}), ...(x ? { q: quote(x) } : {}) }); this.changed(); return this._mailOut(who, { m: text, ...(ask ? { ans: 1 } : {}), ...(x ? { re: this._ref(x) } : {}) })
  }
  read (who) { const ch = this.S.chats[who]; if (ch && ch.un) { ch.un = 0; delete ch.rn; for (const x of ch.m) if (x.nr) { delete x.nr; delete this._saved[who] } this.save(); this.changed() } }

  /* Replies and reactions. Messages have no number that both phones know, and older ones never had. So a message is found by
     who wrote it, how it starts and when. Of two that are the same, the one nearest in time is meant. */
  _row (ch, s, fits, t) { let best = null; for (const x of ch.m) if (x.s === s && fits(x) && (!best || Math.abs((x.t || 0) - t) < Math.abs((best.t || 0) - t))) best = x; return best }
  _own (ch, x) { return x && (x.s === 'm' || x.s === 't') ? this._row(ch, x.s, y => x.p ? y.p === x.p : !y.p && y.m === x.m, x.t || 0) : null } // as my own screen names it
  _ref (x) { const mine = x.s === 'm'; return { by: mine ? 1 : 0, t: x.t, ...(x.p ? { p: mine ? x.p : x.oi } : { m: start(x.m) }) } } // as the other phone can find it. by: 1 when I wrote it
  _meant (ch, r) {
    const s = r.by ? 't' : 'm'; const t = Number.isFinite(r.t) ? r.t : 0
    if (c.isHex(r.p, 12)) return this._row(ch, s, x => x.p && (s === 'm' ? x.p : x.oi) === r.p, t)
    return typeof r.m === 'string' && r.m ? this._row(ch, s, x => !x.p && typeof x.m === 'string' && x.m.startsWith(r.m) && start(x.m) === r.m, t) : null
  }
  // One emoji from each person. The same one again takes it back.
  react (who, to, e) {
    const ch = this.S.chats[who]; const x = ch && !ch.end && this._own(ch, to); if (!x || !isEmoji(e) || (x.p && (x.w || (x.s === 't' && !x.oi)))) return // a photo that is not there yet, or has no name that both know
    const off = x.r?.m === e; this._mark(who, x, 'm', off ? '' : e); this.changed()
    // An older version does not know reactions and shows the line of text.
    return this._mailOut(who, { k: 'react', re: this._ref(x), e: off ? '' : e, ...(off ? {} : { m: `${e} ${x.p ? 'to a photo' : `to “${start(x.m, 60)}”`}` }) })
  }
  _mark (who, x, side, e) { const r = { ...x.r }; if (e) r[side] = e; else delete r[side]; if (r.m || r.t) x.r = r; else delete x.r; delete this._saved[who]; this.save() } // no message was added, so say that the file of this chat has to be written
  _reacted (who, b) {
    const ch = this.S.chats[who]; const x = !ch.end && b.re && typeof b.re === 'object' && this._meant(ch, b.re); if (!x || (b.e && !isEmoji(b.e))) return
    this._mark(who, x, 't', b.e || ''); if (x.s !== 'm') return
    // nr: this reaction is not seen yet, kept with its own message. It is the time it came, or 1 when a message came after it.
    // All of those together count as one in un. rn is only what the list of chats shows: the newest one that nothing came after.
    const any = () => ch.m.some(y => y.nr); const had = any()
    if (b.e) x.nr = this.now(); else delete x.nr
    ch.un = Math.max(0, (ch.un || 0) + any() - had)
    let last = null; for (const y of ch.m) if (y.nr > 1 && (!last || y.nr >= last.nr)) last = y
    if (b.e) ch.rn = b.e; else if (last) ch.rn = last.r.t; else delete ch.rn
    if (b.e) this.note('reacted', who, { e: b.e })
  }
  _newer (who) { const ch = this.S.chats[who]; delete ch.rn; for (const x of ch.m) if (x.nr) { x.nr = 1; delete this._saved[who] } } // something came after the reactions, so the list shows that
  wrap (who) { const ch = this.S.chats[who]; if (!ch || ch.end) return; this._unstay(who); this.stay(who, false); if (this.S.friends[who]) return this.unfriend(who); ch.end = 1; ch.m.push({ s: 'n', m: 'You ended this chat.' }); this.publishSheet(); this.changed(); this.save(); for (const w in this.S.glances) this._checkGlance(w); return this._mailOut(who, { k: 'end' }) }

  // The end of a chat with a date waits for a minute, so a slip of the finger can be undone and they never knew. For me it looks
  // ended at once. Underneath it goes on, so nothing they send in that minute is lost.
  endSoon (who) { const ch = this._talking(who); if (!ch || ch.fr || ch.ends) return; ch.ends = this.now(); this.later(END, () => this._ends()); this.save(); this.changed() }
  _soonOver (ch) { return ch.ends && !ch.fr && !ch.end ? 1 : 0 }
  goOn (who) { const ch = this.S.chats[who]; if (!ch?.ends) return; delete ch.ends; this.save(); this.changed() }
  _ends (now) {
    const out = []; const t = this.now()
    for (const [who, ch] of Object.entries(this.S.chats)) if (ch.ends && (now || ch.ends > t || ch.ends <= t - END / this.fast)) { delete ch.ends; this.save(); if (!ch.end && !ch.fr) out.push(this.wrap(who)) }
    return out
  }

  /* From date to friend, while the chat goes on or after it ended, when both choose it. Each choice goes to the other phone in
     that chat, and that phone keeps it to itself until its own person chose the same. An older version leaves it out. */
  // A chat that had ended before a backup was made counts from an earlier moment, and what I send there would not arrive.
  _mayStay (who) { const ch = this.S.chats[who]; return !!ch && !ch.fr && !this.S.friends[who] && !this.S.blocked.includes(who) && !(ch.end && this.S.restored > (ch.re || ch.t)) }
  stay (who, on = true) {
    const ch = this.S.chats[who]; if (!this._mayStay(who) || !!ch.stay === !!on) return
    if (ch.ends) { delete ch.ends; this.wrap(who) } // staying friends comes after the end, also on their phone
    if (on) ch.stay = 1; else delete ch.stay
    const out = this._mailOut(who, { k: 'stay', on: on ? 1 : 0 }); this._stayed(who); this.changed(); return out
  }
  _stayed (who) {
    const ch = this.S.chats[who]; if (!ch.stay || !ch.stayed || !this._mayStay(who)) return
    delete ch.stay; delete ch.stayed; if (this.S.intros) delete this.S.intros[who]; const sure = ch.sure; this._befriend(who, !sure)
    const f = this.S.friends[who]; if (sure) f.sure = sure; f.date = 1; f.n = this.name(who); this.save(); this._letters(); this.changed()
  }
  // They took it back while my yes was on its way, or the chat starts again. No letter of theirs came, so we are no friends yet.
  // What is left is my own choice, as before.
  _unstay (who) {
    const f = this.S.friends[who]; if (!f?.date || f.ok) return
    delete this.S.friends[who]; this.S.chats[who].stay = 1; this._newKey(); this._shade = null; this.publishCard()
  }

  // Photos never enter the shared storage. They go straight from one phone to the other.
  photo (who, data, once, words) { // once: true, or the number of seconds it stays open. words: they belong to the photo, and go when it goes
    const con = this.direct(who); const ch = this.S.chats[who]
    if (!ch || ch.end) return
    const gif = typeof data === 'string' && data.startsWith('data:image/gif') // from their own phone. It always stays in the chat
    if (gif) { data = once ? null : Gif.read(data); if (!data) throw Error('This GIF can’t be sent. It is damaged, or larger than 2 MB.') }
    else if (typeof data !== 'string' || !JPEG.test(data) || data.length > PHOTO) throw Error('That photo is too large.')
    words = typeof words === 'string' ? words.trim().slice(0, 5000) : ''
    // Photos only travel directly between the two phones. When the other one is away, it waits here and goes when they are back.
    ch.m.push({ s: 'm', p: this._keepPhoto(data), t: this.now(), w: 1, ...(gif ? { g: 1 } : {}), ...(once ? { o: 1, ...(once > 1 && once <= 60 ? { sec: Math.round(once) } : {}) } : {}), ...(words ? { c: words } : {}) }); this._photosOut(who); this.save(); this.changed()
  }
  // A photo that has not left yet can be taken back.
  unphoto (who, id) {
    const ch = this.S.chats[who]; const i = ch ? ch.m.findIndex(m => m.w && !m.out && m.p === id) : -1; if (i < 0) return false // once it left, it may be there already
    ch.m.splice(i, 1); try { fs.unlinkSync(path.join(this.dir, 'photos', id)) } catch {}
    delete this._saved[who]; this.save(); this.changed(); return true // the next message makes the chat as long as it was, and it has to be written all the same
  }
  _photosOut (who) {
    const con = this.direct(who); const ch = this.S.chats[who]; if (!con || !ch || ch.end) return
    for (const m of ch.m) {
      if (!m.w || !m.p) continue
      if (con.pout?.has(m.p)) continue // sent over this connection already
      if (m.o && !(con.once && con.rcpt && (con.words || !m.c))) { if (!m.old) { m.old = 1; delete this._saved[who] } continue } // an older version would show it as a normal photo, or leave the words out, so it waits
      if (m.g && !(con.gif && con.rcpt)) { if (!m.old) { m.old = 1; delete this._saved[who] } continue } // an older version can not show it, so it waits
      let data = null; try { data = this.photoData(m.p) } catch {} // after a backup the photo itself is not here any more
      if (data && m.c && !con.words) { const words = m.c; delete m.c; delete this._saved[who]; Promise.resolve(this.say(who, words)).catch(() => {}) } // an older version would leave the words out, so they go as a message of their own
      // A phone that confirms photos gets it again on the next connection, until it says it has it. An older phone gets it once, as before.
      // That it left is written down before it leaves: after that it may be there, so it can not be taken back, also if the app stops right now.
      if (data && con.rcpt && !m.out) { m.out = 1; delete m.old; delete this._saved[who]; try { this.save(true) } catch { delete m.out; continue } }
      if (data) this._send(con, { a: 'photo', who: this.me.id, box: c.lock(this._lockKey(this.keysOf(who)[0], this.me.id, 'photo'), { p: data, i: m.p, ...(m.o ? { o: 1, s: m.sec } : {}), ...(m.c ? { c: m.c } : {}) }) })
      if (data && con.rcpt) { (con.pout = con.pout || new Set()).add(m.p); continue }
      delete m.w; delete m.out; delete this._saved[who] // otherwise the file of this chat is not written, because no message was added
    }
  }

  _keepPhoto (data) { const id = c.hex(c.random(12)); fs.mkdirSync(path.join(this.dir, 'photos'), { recursive: true }); this._put('photos/' + id, data); return id }
  photoData (id) { return c.isHex(id, 12) ? fs.readFileSync(path.join(this.dir, 'photos', id), 'utf8') : null }

  _photo (m, con) {
    const ch = this.S.chats[m.who]; if (!ch || ch.end || typeof m.box !== 'string' || m.box.length > Gif.FILE * 1.8) return // a GIF is the largest
    let b = null; for (const k of this.keysOf(m.who)) b = b || c.unlock(this._lockKey(k, m.who, 'photo'), m.box)
    if (!b || typeof b.p !== 'string') return
    const gif = b.p.startsWith('data:image/gif'); if (gif ? b.o || !(b.p = Gif.read(b.p)) : !JPEG.test(b.p) || b.p.length > PHOTO) return
    const i = c.isHex(b.i, 12) ? b.i : null // the sender's name for this photo, so a second copy is seen as the same one
    const words = typeof b.c === 'string' ? b.c.trim().slice(0, 5000) : ''
    const had = i && ch.m.find(x => x.s === 't' && x.oi === i)
    if (!had) {
      // It only counts, and is only confirmed, when the photo and its place in the chat are really on this phone. If writing fails, nothing stays and the sender tries again.
      let row = null; try { row = { s: 't', p: this._keepPhoto(b.p), t: this.now(), ...(i ? { oi: i } : {}), ...(gif ? { g: 1 } : {}), ...(b.o && i ? { o: 1, ...(b.s > 1 && b.s <= 60 ? { sec: Math.round(b.s) } : {}) } : {}), ...(words ? { c: words } : {}) }; ch.m.push(row); ch.un = (ch.un || 0) + 1; this.save(true) } catch (e) { if (row) { const at = ch.m.indexOf(row); if (at >= 0) { ch.m.splice(at, 1); ch.un = Math.max(0, ch.un - 1) } delete this._saved[m.who]; try { fs.unlinkSync(path.join(this.dir, 'photos', row.p)) } catch {} } return }
      this._newer(m.who); this.save(); this.note('photo', m.who); this.changed()
    } else if (!this._hasPhoto(had)) { // the row is here but the photo is not: put the photo back under the same row, and confirm only when that is written
      try { fs.mkdirSync(path.join(this.dir, 'photos'), { recursive: true }); this._put('photos/' + had.p, b.p); delete this._saved[m.who]; this.save(true) } catch { return }
      this.changed()
    }
    con = con || this.direct(m.who); if (i && con) this._send(con, { a: 'pgot', who: this.me.id, box: c.lock(this._lockKey(this.keysOf(m.who)[0], this.me.id, 'pgot'), { i }) }) // only after it is saved here
  }
  _hasPhoto (row) { return row.o === 2 || fs.existsSync(path.join(this.dir, 'photos', row.p)) } // a photo that was opened once was here, and is gone on purpose
  _photoGot (m) {
    const ch = this.S.chats[m.who]; if (!ch || typeof m.box !== 'string' || m.box.length > 500) return
    let b = null; for (const k of this.keysOf(m.who)) b = b || c.unlock(this._lockKey(k, m.who, 'pgot'), m.box)
    const x = b && ch.m.find(x => x.s === 'm' && x.w && x.p === b.i); if (!x) return
    delete x.w; delete x.out; delete this._saved[m.who]
    if (x.o) { delete x.c; try { fs.unlinkSync(path.join(this.dir, 'photos', x.p)) } catch {} } // a photo that opens once: now that it is there, the sender keeps no copy
    this.save(); this.changed()
  }

  /* A photo that opens once. The phone that receives it erases it when it is opened, and tells the sender.
     This is a promise of the other person's app, not a lock: a changed app, or a second camera, can still keep it. */
  once (who, id) {
    const ch = this.S.chats[who]; const m = ch && ch.m.find(m => m.s === 't' && m.o === 1 && m.p === id); if (!m) return null
    let data = null
    try { data = this.photoData(id) } catch (e) {
      if (e.code !== 'ENOENT') throw e
    }
    // Save the chat's place in me.json first. The chat file then commits the open and its pending notice together.
    this.save(true)
    const words = m.c; m.o = 2; delete m.c // the words go together with the photo
    if (data) m.tell = 1
    try { this._saveChat(who, ch.m) } catch (e) { m.o = 1; delete m.tell; if (words) m.c = words; throw e }

    this._eraseOnce(id)
    // The open is already committed. If clearing a sent notice fails, it can go again after a restart.
    try { if (this._onceOut(who)) this.save(true) } catch {}
    this.changed()
    return data
  }
  _eraseOnce (id) {
    if (c.isHex(id, 12)) try { fs.unlinkSync(path.join(this.dir, 'photos', id)) } catch {}
  }
  _cleanOnce () {
    // A previous open may have stopped before deleting the bytes, or deletion may have failed.
    let files; try { files = new Set(fs.readdirSync(path.join(this.dir, 'photos'))) } catch { return }
    if (!files.size) return
    for (const ch of Object.values(this.S.chats)) {
      for (const m of ch.m) if (m.s === 't' && m.o === 2 && files.has(m.p)) this._eraseOnce(m.p)
    }
  }
  shot (who) { const ch = this.S.chats[who]; if (!ch || ch.end) return; ch.shot = 1; this._onceOut(who); this.save(); this.changed() }
  _onceOut (who) {
    const con = this.direct(who); const ch = this.S.chats[who]; if (!con || !ch || ch.end) return
    const key = (i) => this._lockKey(this.keysOf(who)[0], this.me.id, i)
    let sent = false
    for (const m of ch.m) if (m.tell) {
      if (this._send(con, { a: 'seen', who: this.me.id, box: c.lock(key('seen'), { i: m.oi }) }) === false) continue
      delete m.tell; delete this._saved[who]; sent = true
    }
    if (ch.shot) { this._send(con, { a: 'shot', who: this.me.id, box: c.lock(key('shot'), { t: this.now() }) }); delete ch.shot; sent = true }
    return sent
  }
  _onceIn (m) {
    const ch = this.S.chats[m.who]; if (!ch || ch.end || typeof m.box !== 'string' || m.box.length > 500) return
    let b = null; for (const k of this.keysOf(m.who)) b = b || c.unlock(this._lockKey(k, m.who, m.a), m.box); if (!b) return
    if (m.a === 'seen') { const x = ch.m.find(x => x.s === 'm' && x.o === 1 && x.p === b.i); if (!x) return; x.o = 2; delete x.w; delete x.out; delete x.c; try { fs.unlinkSync(path.join(this.dir, 'photos', x.p)) } catch {} /* opened, so it certainly arrived */ } else { if (ch.m.at(-1)?.shot) return; ch.m.push({ s: 'n', shot: 1, m: this.name(m.who) + ' took a screenshot while a photo that opens once was open.', t: this.now() }); ch.un = (ch.un || 0) + 1; this._newer(m.who) }
    delete this._saved[m.who]; this.save(); this.changed()
  }

  // My own no stays until I take it back, so the same people do not return to be passed again. And I go off their cards.
  _skipped (who) { (this.S.skipped = this.S.skipped || {})[who] = this.now(); this._off(who) }
  skip (who) { const waiting = Object.values(this.S.inbox).find(h => h.a === who); if (waiting) return this.pass(waiting.id)
    this._skipped(who); this.save(); this.changed() }
  unskip (who) { for (const h of Object.values(this.S.inbox)) if (h.a === who) delete h.no
     delete this.S.skipped?.[who]; delete this.S.passed[who]; delete this.S.no[who]; this._onAgain(who); this.save(); this._tellOff(); this.changed() }
  // Only the already-retained history of the requested chat is searched.
  searchMessages (who, query, before, limit) { return search(this.S, who, query, before, limit) }
  more (who) { this._pages = this._pages || {}; this._pages[who] = (this._pages[who] || PAGE) + PAGE; this.changed() } // older messages
  // Not today: the card is away until the cards of the next day, and at least 12 hours. Nobody else hears of it. If they answer my
  // question after this, the card comes back with it: that is something new.
  hide (who) { const now = this.now(); this.S.hidden[who] = { to: Math.max((nightOf(now) + 1.5) * DAY, now + DAY / 2), a: this._waits().find(h => h.a === who)?.id }; this.save(); this.changed() }
  unhide (who) { delete this.S.hidden[who]; this.save(); this.changed() }
  _away (who, ans) { const h = this.S.hidden[who]; const left = h?.to - this.now(); return left > 0 && left <= DAY && (!ans || ans.id === h.a) } // more than a day left: the clock was wrong
  // Their name is kept with it, because their profile disappears from this phone after a while.
  // What was still open with them ends too: an answer that comes later opens no chat.
  _shut (who) {
    for (const x of [this.S.sent, this.S.glances, this.S.liked, this.S.intros]) if (x) delete x[who]
    this.S.adds = this.S.adds.filter(a => a.to !== who)
    if (!this.S.blocked.includes(who)) this.S.blocked.push(who)
     this.S.names = this.S.names || {}; this.S.names[who] = this.name(who)
  }

  // Takes back a block, and the warning if there was one: friends get a new list without it. A chat that ended stays ended.
  unblock (who) {
    this.S.blocked = this.S.blocked.filter(x => x !== who); for (const x of [this.S.names, this.S.warn, this.S.no, this.S.passed, this.S.skipped]) if (x) delete x[who]
    this._onAgain(who)
    this._shade = null; this.save(); this._knocks(); this.publishWarnings(); this.changed()
  }

  block (who) {
    this._unstay(who); this.stay(who, false)
    this._shut(who)
    if (this.S.friends[who]) this.unfriend(who)
    for (const id in this.S.inbox) if (this.S.inbox[id].a === who) { this.S.no[who] = this.now(); this._closeInbox(this.S.inbox[id], 'n') }
    if (this.S.chats[who] && !this.S.chats[who].end) this.wrap(who)
    this.save(); this.changed()
  }

  setPrefs (p) { const was = this.S.prefs.steps; this.S.prefs = { min: Math.max(18, p.min | 0), max: Math.min(120, p.max | 0), steps: Math.max(1, Math.min(7, (p.steps | 0) || was)), near: Math.max(1, Math.min(7, (p.near | 0) || this.S.prefs.near || 2)) }; if (this.S.prefs.near > this.S.prefs.steps) this.S.prefs.near = this.S.prefs.steps; this.save(); this._tellFriends(); this.changed(); if (was !== this.S.prefs.steps) return this.publishProfile() }

  // Leaves the room and wipes the phone. Copies elsewhere expire within 14 days.
  erase (keepPics) { return (this._erasing = this._erasing || this._erase(keepPics)) }
  async _erase (keepPics) {
    for (const w in this.S.chats) if (!this.S.chats[w].end) this._try(() => this.wrap(w)) // also with a full disk everything goes
    await new Promise(resolve => setTimeout(resolve, 600 / this.fast))
    this.S = null; this._shade = null; this.closed = this.erased = true; // from here on nothing is written any more, also not when the phone goes to sleep
    clearInterval(this.beat); for (const t of this.timers) clearTimeout(t)
    for (const f of ['me.json', 'me.json.tmp', 'room.log', 'room.log.tmp', ...this._asides(path.join(this.dir, 'me.json')).map(n => 'me.json.bad' + n)]) { try { fs.unlinkSync(path.join(this.dir, f)) } catch {} }
    try { for (const d of ['photos', 'chats']) fs.rmSync(path.join(this.dir, d), { recursive: true, force: true }); if (!keepPics) fs.rmSync(path.join(this.dir, 'pics'), { recursive: true, force: true }) } catch {}
    if (this.swarm) await this.swarm.destroy().catch(() => {})
  }

  /* ---------- profile photos: shared between phones, checked by their hash ---------- */
  _pp (h) { return path.join(this.dir, 'pics', h) }
  _pic (h) { if (this.keeper) return null; try { return fs.readFileSync(this._pp(h), 'utf8') } catch { return null } }
  _keepPic (h, d) {
    if (typeof d !== 'string' || d.length > PIC || !JPEG.test(d) || c.hex(c.hash('photo', d)) !== h) return false
    if (!this.keeper) { try { fs.mkdirSync(path.join(this.dir, 'pics'), { recursive: true }); this._put('pics/' + h, d) } catch (e) { this.emit('error', String(e?.stack || e)) } } // a keeper passes a photo on and keeps none
    for (const done of this.asked.get(h) || []) done(d)
    this.asked.delete(h); return true
  }

  _ownPhotos (p) {
    if (!p.photos) return p
    const { photos, ...rest } = p
    rest.ph = [...new Set(photos.slice(0, PHOTOS).map(d => { if (c.isHex(d, 32)) return d; const h = c.hex(c.hash('photo', String(d))); if (!this._keepPic(h, d)) throw Error('That photo could not be used.'); return h }))]
    return rest
  }

  // From this phone, or from whichever phone nearby has it. con: the line of the phone that wants it, when it is not for me.
  img (h, con) {
    if (!c.isHex(h, 32)) return null
    const d = this._pic(h); if (d) return d
    return new Promise(resolve => {
      const all = [...this.conns].filter(x => x.hi && x !== con); push(this.asked, h, resolve)
      const next = () => { if (!this.asked.has(h)) return; const some = all.splice(0, 3); if (!some.length) { this.later(15000, () => { for (const done of this.asked.get(h) || []) done(null); this.asked.delete(h) }); return } for (const x of some) this._send(x, con ? { a: 'want', h, on: 1 } : { a: 'want', h }); this.later(4000, next) }
      next()
    })
  }

  // Each phone carries the photos of the people it shows today, so profiles stay visible when their owner is offline.
  async _carryPhotos () {
    if (this._carrying || this.closed || this.keeper) return
    this._carrying = true
    try {
      const mine = new Set(this.S?.profile.ph || []); const used = new Set(mine); const chats = Object.values(this.S?.chats || {}).flatMap(x => x.p?.ph || []); for (const h of chats) used.add(h)
      for (const k of this.of('p')) for (const h of this.get(k).ph) used.add(h)
      let size = 0; let have = []; try { have = fs.readdirSync(path.join(this.dir, 'pics')) } catch {}
      const files = have.map(h => { const s = fs.statSync(this._pp(h)); return { h, s: s.size, t: s.mtimeMs } }).sort((a, b) => b.t - a.t)
      const space = PIC_SPACE
      for (const f of files) { size += f.s; if (!mine.has(f.h) && (!used.has(f.h) || size > space)) fs.unlinkSync(this._pp(f.h)) }
      const list = this.me ? this.people().tonight : [...this.of('p')].map(k => this.get(k))
      const kept = new Set(have)
      for (const p of list) for (const h of p.ph) { if (this.closed) return; if (kept.has(h)) continue
        await this.img(h) }
    } catch {} finally { this._carrying = false }
  }

  /* ---------- computed by every phone, from the same records ---------- */
  hellosTo (who) { return (this.byTo.get(who) || []).filter(id => this.closeOf(who, id) !== 'v') }
  crowd (who) { const old = this.now() - 7 * DAY; return this.hellosTo(who).filter(id => !this.closeOf(who, id) && this.get('h:' + id).t > old) }
  facts (who) {
    const all = this.hellosTo(who); let yes = 0; let done = 0; const old = this.now() - 7 * DAY
    for (const id of all) { const r = this.closeOf(who, id); if (r === 'a' || r === 'n') { done++; if (r === 'a') yes++ } else if (this.get('h:' + id).t < old) done++ }
    let answered = 0; for (const id of all) { const r = this.closeOf(who, id); if (r === 'a' || r === 'n') answered++ }
    const s = this.get('s:' + who)
    return { w: this.crowd(who).length, o: s?.o || 0, st: s?.st || 0, ap: all.length, done, a: done ? Math.round(100 * answered / done) : null, yes: (yes + 1) / (done + 3) }
  }

  people () {
    const me = this.S.profile; const night = nightOf(this.now()); const out = []
    const wrote = new Map(this._waits().map(h => [h.a, h])) // they answered your question: their card comes first, with the answer on it
    if (!this.inside()) return { eligible: 0, tonight: [], within: [] }
    const far = this.S.prefs.steps || 6; const near = this.S.prefs.near || 2; const within = Array(7).fill(0) // how many people each distance would show
    const shade = this.shade(); const part = this.shares().s
    if (this._draws?.n !== night) this._draws = { n: night, m: new Map() }
    for (const k of this.of('p')) {
      const r = this.get(k); if (r.pk === this.me.id) continue
      if (!this.shown(r.pk) || this._away(r.pk, wrote.get(r.pk)) || this.S.sent[r.pk] || this.S.glances[r.pk] || ((this.S.chats[r.pk] || this.S.friends[r.pk]) && !this._friendCard(r.pk))) continue
      const ans = wrote.get(r.pk); if (!ans && (this.S.skipped?.[r.pk] || this.S.gone?.[r.pk]?.off || (this.S.passed[r.pk] || 0) > this.now() - 14 * DAY)) continue // an answer is something new, so it brings a card you passed back once
      // someone who answered you is shown, also outside the ages and the distance you chose: you decide on the card
      if (!wants(me.sk, r.g) || !wants(r.sk, me.g) || (!ans && (r.age < this.S.prefs.min || r.age > this.S.prefs.max))) continue
      const steps = this._friendCard(r.pk) ? 1 : this.steps(r.pk) // a friend is a friend, also while their card with friends is still on its way
      if (!ans && steps > r.rd && r.rd < 7) continue // they are looking closer to home
      for (let i = Math.min(steps, 7); i <= 7; i++) within[i - 1]++
      if (!ans && ((steps > far && far < 7) || Math.min(steps, 7) < near)) continue
      const f = this.facts(r.pk); const both = r.tags.filter(t => me.tags.includes(t)).length
      const share = both / Math.sqrt(Math.max(1, r.tags.length) * Math.max(1, me.tags.length)) // ticking every interest does not help
      const fit = Math.min(1, 0.3 + share * 0.6 + (r.want === me.want ? 0.2 : 0))
      // Today's order. Who fits comes earlier, who is already busy later, so attention spreads without forbidding anything.
      // Then the way to them counts, see T.chance. The seed is the same on both phones, so if you see them they often see you.
      let seed = this._draws.m.get(r.pk)
      if (seed === undefined) this._draws.m.set(r.pk, seed = parseInt(c.hex(c.hash('draw', String(night), ...[r.pk, this.me.id].sort()).subarray(0, 6)), 16) / 2 ** 48)
      out.push({ id: r.pk, t: r.t, n: r.n, age: r.age, g: r.g, want: r.want, tags: r.tags, job: r.job, q: r.q, bio: r.bio, ph: r.ph, ...f, fit, warned: (shade.base.get(r.pk) || 0) >= 0.25, steps, branch: this.branch(r.pk), ...(ans ? { ans: ans.m, aid: ans.id, at: ans.t } : {}), draw: { seed: seed || 2 ** -48, w: (0.4 + fit) / (1 + f.w / 3 + f.o / 6), part: part.get(r.pk) || 0 } })
    }
    const chance = T.chance(out.map(p => p.draw.part)) // the logarithm of what it was: a number this small would become 0
    for (const p of out) p.draw = Math.log(p.draw.seed) / (p.draw.w * chance(p.draw.part)) + Math.log(1 - (shade.reach.get(p.id) || 0))
    const eligible = out.length
    // People who answered come first, and take turns per branch: one from each, then the next. So a pile of fakes under one person can not push everyone else back.
    const turn = new Map(); for (const p of out.filter(p => p.ans).sort((a, b) => a.at - b.at)) { const n = turn.get(p.branch) || 0; turn.set(p.branch, n + 1); p.draw = 2 + 1 / (1 + n) + 1e-3 / (1 + p.at / 1e12) }
    // No branch gets more than a third of the day while others are waiting, so a pile of fakes under one person stays small.
    const count = new Map(); const later = []; const first = []; const quiet = []
    // Whoever did not renew their profile for over a week is probably not using the app. They come after everyone else, and are not hidden (#297).
    // An active phone renews every 3 days, and a copy from further away can be 5 days behind, see FRESH in sync.js.
    for (const p of out.sort((a, b) => b.draw - a.draw)) { if (!p.ans && p.t < this.now() - QUIET) { quiet.push(p); continue }
      const n = (count.get(p.branch) || 0) + 1; count.set(p.branch, n); (p.ans || n <= WINDOW / 3 ? first : later).push(p) }
    // Before someone appears, everything about them gets the full check. What does not fit now follows in a moment.
    const tonight = []; const end = Date.now() + PROOF
    for (const p of first.concat(later, quiet)) {
      if (tonight.length >= WINDOW) break
      const ok = this.sure(p.id, Math.max(0, end - Date.now())); if (ok) tonight.push(p)
      if (ok === null) { if (!this._proving) this._proving = this.later(20, () => { this._proving = null; this.changed() }); break }
    }
    this._today = new Set(tonight.map(p => p.id))
    return { eligible, within, tonight: tonight.map(p => ({ ...p, t: undefined, branch: undefined, kb: this.knownBy(p.id), odds: Math.max(0.03, Math.min(0.92, p.yes * (0.7 + 0.9 * p.fit) / (1 + 0.12 * p.w))), sent: !!this.S.sent[p.id], liked: !!this.S.glances[p.id], chat: !!this.S.chats[p.id] })) }
  }

  circleState () {
    const a = this.allowance(); const now = this.now()
    return { inside: this.inside(), by: this.S.by ? (this.get('p:' + this.S.by)?.n || this.S.byName || this.S.claim?.name || 'Someone') : null, alone: this.alone(), late: this._needsNew(), yes: !this.inside() && this.S.claim?.yes ? { from: this.S.claim.from } : null,
      left: this.inside() ? Math.max(0, a.total - this.S.invites.filter(i => i.v).length) : 0, wait: Math.max(0, Math.ceil((a.from - now) / DAY)),
      intros: Object.entries(this.S.intros || {}).map(([id, i]) => { const p = this.get('p:' + id); return { id, n: i.n, age: p?.age || 0, ph: p?.ph || [], by: this.name(i.by), ok: i.ok } }),
      knocks: this.S.invites.filter(i => !i.who && i.asks).flatMap(i => i.asks.map(a => { const p = this.get('p:' + a.who); return { id: a.who, n: this.name(a.who), age: p?.age || 0, job: p?.job || '', ph: p?.ph || [], nw: a.nw, yes: a.yes || 0, more: i.more || 0 } })),
      codes: this.S.invites.filter(i => this._open(i) && !i.asks?.length).map(i => ({ k: i.s.slice(0, 8), t: i.t })), adds: this.S.adds.map(a => a.name), waiting: Object.entries(this.S.friends).filter(([, f]) => !f.ok).map(([id]) => this.name(id)) }
  }

  ranks () {
    const everyone = [...this.of('p')].map(k => k.slice(2)).filter(id => id === this.me.id || this.linked(id)).map(id => ({ id, ...this.facts(id) }))
    const mine = everyone.find(x => x.id === this.me.id) || { ap: 0, st: 0, a: null }
    const pos = (f) => ({ v: mine[f], pos: 1 + everyone.filter(x => x.id !== this.me.id && (x[f] ?? -1) > (mine[f] ?? -1)).length })
    return { of: everyone.length, ap: pos('ap'), st: pos('st'), a: pos('a') }
  }

  state () {
    const net = { peers: [...this.conns].filter(x => x.hi).length, records: this.store.size, city: this.rm, off: this.offTime() || undefined }
    if (!this.me || !this.S) return { net, old: this.old || undefined }
    const card = (id) => { const p = this.get('p:' + id) || this.get('f:' + id) || this.S.chats[id]?.p; return p ? { id, n: p.n, age: p.age || 0, job: p.job || '', tags: p.tags || [], ph: p.ph || [], bio: p.bio, want: p.want, q: p.q } : { id, n: 'Someone', age: 0, job: '', tags: [], ph: [], bio: '', want: 0, q: '' } }
    const P = this.people()
    const f = this.facts(this.me.id)
    return {
      net,
      me: { id: this.me.id, ...this.S.profile, prefs: this.S.prefs },
      back: this.S.restored ? { lost: (this.S.lost || []).map(id => ({ id, n: this.name(id), ph: this.get('p:' + id)?.ph || [] })), wait: this.unsure() ? 1 : 0 } : null, // after a backup: friends to add again, and whether letting new people in still has to wait
      passed: Object.keys(this.S.skipped || {}).filter(id => this.get('p:' + id) && this.shown(id) && (!this.S.chats[id] || this._friendCard(id))).sort((a, b) => this.S.skipped[b] - this.S.skipped[a]).slice(0, 200).map(id => { const p = this.get('p:' + id); return { id, n: p.n, age: p.age, ph: p.ph } }),
      night: nightOf(this.now()), blocked: this.S.blocked.map(id => ({ id, n: this.S.names?.[id] || this.name(id), warned: this.S.warn[id] ? 1 : 0 })), people: P.tonight, eligible: P.eligible, within: P.within, others: [...this.of('p')].filter(k => k.slice(2) !== this.me.id && this.linked(k.slice(2))).length, mates: Object.keys(this.S.friends).filter(id => this.get('p:' + id) && this.linked(id)).length, circle: this.circleState(),
      inbox: this._waits().map(h => ({ ...h, p: card(h.a), card: P.tonight.some(p => p.id === h.a) })), // card: their card really comes
      sent: Object.keys(this.S.sent).map(id => ({ id, p: this.S.sent[id].p })),
      chats: Object.entries(this.S.chats).map(([id, x]) => ({ id, p: card(id), more: Math.max(0, x.m.length - (this._pages?.[id] || PAGE)), m: x.m.slice(-(this._pages?.[id] || PAGE)).map(m => (m.i !== undefined && x.box[m.i]) || m.w ? { ...m, wait: 1 } : m).concat(this._soonOver(x) ? [{ s: 'n', m: 'You ended this chat.' }] : []), un: x.un, rn: x.rn, end: x.end || this._soonOver(x), undo: this._soonOver(x), fr: x.fr, stay: this._mayStay(id) ? (x.stay ? 2 : 1) : 0, sure: this.S.friends[id]?.sure || x.sure ? 1 : 0, via: this.S.friends[id]?.via && this.name(this.S.friends[id].via), mut: x.fr && !x.end ? this.knownBy(id) : 0, gap: x.gap && !x.end && this.now() - x.gap > GAP ? 1 : 0, live: !!this.direct(id), t: x.m.at(-1)?.t || x.t })).sort((a, b) => b.t - a.t),
      facts: { ...f, w: this._waits().length, o: this.openChats(), st: this.startedWeek() }, looks: this.S.looks.filter(x => x[0] > this.now() - 7 * DAY).length, ranks: this.ranks()
    }
  }
}

const start = (m, n = 120) => { const a = [...m.slice(0, n * 2)]; return a.length > n || m.length > n * 2 ? a.slice(0, n).join('') : m } // whole characters only, also of emoji
const quote = (x) => ({ s: x.s, t: x.t, ...(x.p ? { p: x.p, ...(x.g ? { g: 1 } : {}) } : { m: start(x.m) }) })
const isEmoji = (e) => typeof e === 'string' && e.length <= 32 && /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator})[\p{Extended_Pictographic}\p{Emoji_Component}]*$/u.test(e)
const slim = (p) => { if (!p) return p; const { keys, sig, w, fr, ...rest } = p; return rest }
const wants = (sk, g) => sk === 'a' || sk === g
function push (map, k, v) { const a = map.get(k); if (a) { if (!a.includes(v)) a.push(v) } else map.set(k, [v]) }
function pull (map, k, v) { const a = (map.get(k) || []).filter(x => x !== v); if (a.length) map.set(k, a); else map.delete(k) }

module.exports = Room
