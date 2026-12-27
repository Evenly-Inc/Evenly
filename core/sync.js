// Who keeps what, and how phones bring each other up to date. Made to stay light on a phone.
//
// A phone keeps a fixed number of people, however large the network gets: the nearest ones first, and within
// that a fair share per branch (see shares in trust.js). Only taking the nearest would let one friend who lets in thousands
// of fakes fill almost the whole phone (sim/branches.c). Limiting the distance would not help either: about five
// handshakes already reach almost everybody.
// Phones first tell each other in a few characters what they hold, and then ask only for what they miss.
const c = require('./crypto')
// Kept on a phone. Friends and their friends come at once, however many. Only people further away wait: a new phone
// takes a little more of them every day, so nobody has to download it all at once.
// More makes the phone heavy: a person takes about 23 KB. Measure with sim/phone.js before raising it.
const PEOPLE = { first: 1500, daily: 500, most: 5000 }
const CAP = { h: 3000, m: 700, g: 700, l: 300, d: 3000, q: 300, x: 500 }
const LOT = new Set(['m', 'h', 'g', 'l']) // of these, a full phone keeps a random choice
const PART = ['v', 'f', 'p', 's']   // what there is to know about one person
const ASK = 30                      // people per request; the next request waits for the answer
const FRESH = 5 * 864e5             // so old may a profile or sheet of someone further away be. They live 14 days
const LINE = 28                     // characters per person in a summary
const short = (s) => s.slice(0, 12)

class Sync {
  constructor (room, people) {
    this.room = room; this.any = parseInt(c.hex(c.random(4)), 16); this.bar = {}; this.seen = new Set(); this.fixed = people; this.close = 0; this.limit = Infinity // how far away the last one is who still gets a place
    this.pk = new Map(); this.id = new Map() // short -> full
    this.asking = new Map(); this.far = new Map(); this.ring = new Map(); this.edge = Infinity; this.count = 0; this.old = true; this.top = (people || PEOPLE.first) * 1.1 + 5
    this.stats = { in: 0, out: 0 }
  }

  /* ---------- what to keep ---------- */
  get max () {
    const S = this.room.S; if (this.fixed || !S) return this.fixed || PEOPLE.first
    if (!S.since) { S.since = this.room.now(); this.room.save() }
    const far = PEOPLE.first + PEOPLE.daily * Math.max(0, Math.floor((this.room.now() - S.since) / 864e5))
    return Math.min(PEOPLE.most, Math.max(far, this.close + PEOPLE.daily))
  }
  // How many friends and friends of friends there are, also those I do not hold yet.
  circle () { const R = this.room; const s = new Set(); for (const f in R.S?.friends || {}) { s.add(f); for (const x of R.get('f:' + f)?.fr || []) s.add(x) } return s.size }
  special (id) { const r = this.room; const S = r.S; return !!S && (id === r.me.id || (S.intros && id in S.intros) || id === S.by || id in S.friends || id in S.chats || id in S.sent || id in S.glances || id in S.liked || S.adds.some(a => a.to === id) || S.invites.some(i => i.asks?.some(a => a.who === id))) }
  held () { const s = new Set(); for (const k of this.room.of('f')) s.add(k.slice(2)); for (const id of this.room.who.keys()) s.add(id); return s }

  // Give everyone a place by their part, and note who is still missing.
  scope () {
    const R = this.room; this.close = this.circle(); this.old = false; this.last = Date.now(); const all = [...R.of('f')].map(k => k.slice(2)); this.edge = Infinity; const now = R.now()
    const d = R.me ? R.dist() : new Map(); let keep = null; const { s, next } = R.me ? R.shares() : { s: new Map(), next: new Map() }; this.limit = Infinity
    if (all.length >= this.max) {
      this.usual(d, s); const l = all.map(id => { const n = d.get(id) ?? 99; return { id, d: n, s: this.special(id) ? -1 : this.steps(n, s.get(id)), t: R.seen(id) } }).sort((a, b) => a.s - b.s || b.t - a.t)
      keep = new Set(l.slice(0, this.max).map(x => x.id)); if (R.me) { this.edge = l.slice(0, this.max).reduce((n, x) => Math.max(n, x.d === 99 ? 0 : x.d), 0); this.limit = l[this.max - 1].s }
      for (const x of l.slice(this.max)) { for (const k of ['p:', 's:', 'f:']) R._drop(k + x.id); this.far.set(x.id, now); for (const con of R.conns) con.did?.delete(con.theirs?.get(short(x.id))) }
      if (this.far.size > 20000) this.far.clear()
    }
    // Of the people in between, only the invitation is needed: it proves that someone further down belongs.
    const need = new Set(R.S ? R.S.chain.map(v => v.who) : []); const up = (id) => { const w = R.who.get(id); return w && R.get([...w][0])?.pk }; const gone = []
    for (const k of R.of('f')) { let id = k.slice(2); while (id && !need.has(id)) { need.add(id); if (!R.who.has(id) && R.get('f:' + id)?.by !== '') gone.push(id); id = up(id) } }
    if (R.me) for (const id of [...R.who.keys()]) if (!need.has(id)) for (const k of [...R.who.get(id)]) if (now - R.store.get(k).at > 36e5) R._drop(k)
    this.ring.clear(); for (const id of gone) this.ring.set(short(id), 0)
    for (const k of R.of('f')) { const r = R.get(k); if (d.has(r.pk) || !R.me) this.near(r, (d.get(r.pk) ?? 98) + 1, next) }
    if (this.pk.size > 6 * this.max + 1000) for (const [s, id] of this.pk) if (!R.store.has('f:' + id) && !R.who.has(id)) this.pk.delete(s)
    for (const [id, t] of this.far) if (t < now - 216e5) this.far.delete(id)
    this.count = R.of('f').size; this.top = Math.max(this.max, this.count) * 1.1 + 5
  }

  // The usual part of people at each distance: half of all parts there go to people with at least this much.
  usual (d, s) {
    const at = []; for (const [id, n] of d) (at[n] = at[n] || []).push(s.get(id) || 0)
    this.part = at.map(l => { l.sort((a, b) => b - a); const half = l.reduce((a, b) => a + b, 0) / 2; let sum = 0; for (const x of l) if ((sum += x) >= half) return x; return 0 })
  }
  // Someone who has to divide their part with very many others counts as further away: one step more for every halving,
  // below an eighth of what is usual. Friends and their friends always count as close.
  steps (n, part) { return n <= 2 || n >= 99 ? n : n + Math.max(0, Math.log2((this.part?.[n] || 0) / 8 / (part || 1e-300))) }

  // Whom to look for next. Once the phone is full: only who would clearly get a place, because every change costs a download.
  near (r, n, next) { for (const x of r.fr) if (!this.room.store.has('f:' + x) && (n <= 2 || this.limit === Infinity || (next && this.steps(n, next.get(x)) < this.limit - 1))) { const s = short(x); const o = this.ring.get(s); if (!o || o > n) this.ring.set(s, n) } }

  // Something new about the network arrived: go on from there, outwards, without starting over.
  grew (r, con) {
    this.old = true; const s = short(r.k === 'v' ? r.who : r.pk); const add = (x) => { const l = con?.theirs?.get(short(x)); if (l && !con.want.has(short(x)) && this.miss(l, con)) con.want.set(short(x), l) }
    if (r.k === 'f') { const n = this.ring.get(s); this.ring.delete(s); if (n) { this.near(r, n + 1); r.fr.forEach(add) } }
    const up = r.k === 'v' ? r.pk : r.by; if (up && !this.room.who.has(up) && !this.room.store.has('f:' + up)) { if (!this.ring.has(short(up))) this.ring.set(short(up), 0); add(up) }
  }

  // Whose news I want at once: my friends and theirs, whoever I am in touch with, and the people on my cards today.
  // Of everyone else most news is a number that changed. All of that together was most of the daily traffic.
  nearby (id) { const R = this.room; return !R.me || !!R._today?.has(id) || this.special(id) || (R.dist().get(id) ?? 99) <= 2 }

  // Would I keep this person? 0: no, 1: everything, 2: only their invitation. Decided before anything is downloaded.
  wants (s) {
    const id = this.pk.get(s); if (id && (this.room.store.has('f:' + id) || this.room.me?.id === id)) return 1
    if (this.names().has(s)) return 1
    const n = this.ring.get(s); if (n > 0 && !(id && this.far.has(id))) return 1
    return n === 0 ? 2 : this.spare(id)
  }
  spare (id) { return this.count < this.max && !(id && this.far.has(id)) ? 1 : 0 }

  // Everyone I have something to do with, in short. Made once, and again after something was saved or before a new look around.
  names () {
    if (this._names) return this._names
    const S = this.room.S; if (!S) return new Set()
    const asks = S.invites.flatMap(i => i.asks || []).map(a => a.who)
    return (this._names = new Set([S.by, ...Object.keys(S.friends), ...Object.keys(S.chats), ...S.adds.map(a => a.to), ...asks, ...Object.keys(S.intros || {})].filter(Boolean).map(short)))
  }

  // Waiting letters and messages for others. A full phone keeps its own random choice of them: if every phone kept the same
  // ones, the rest would be nowhere. What I sent stays until it arrived, and so does what is for me. Of the rest that is not
  // chosen by lot, the oldest goes first.
  get salt () { const S = this.room.S; if (!S) return this.any; if (S.salt === undefined) { S.salt = this.any; this.room.save() } return S.salt } // the same after a restart, so the choice does not change
  lot (id) { const n = Math.imul(parseInt(id.slice(0, 8), 16) ^ this.salt, 0x9e3779b1); return Math.imul(n ^ (n >>> 15), 0x85ebca6b) >>> 0 }
  space (k) { return CAP[k] * (this.room.keeper ? 5 : 1) }
  own () { // what I sent and nobody received yet
    const S = this.room.S; const l = new Set(); if (!S) return l
    for (const ch of Object.values(S.chats || {})) { for (const o of Object.values(ch.box || {})) if (o.r) l.add(c.idOf(o.r)); if (ch.again?.g) l.add(c.idOf(ch.again.g)) }
    for (const f of Object.values(S.friends || {})) if (f.g && !f.done) l.add(c.idOf(f.g))
    for (const g of Object.values(S.glances || {})) if (g.id && !g.done) l.add(g.id)
    for (const h of Object.values(S.sent || {})) if (h.id) l.add(h.id)
    return l
  }
  // 3: never goes. 1 to 2: a letter for me whose sender I do not know yet. 0 or less: by lot.
  rank ({ r, id }, own) {
    if (own.has(id) || (r.k === 'm' && this.room.tagShort.has(short(r.tag))) || (r.k === 'h' && this.room.S?.inbox?.[id])) return 3
    return ((r.k === 'h' && r.to === this.room.me?.id) || this.room.letters.has(id) ? 2 : 0) - this.lot(id) / 2 ** 32
  }
  fits (k, id) { return this.room.of(k).size < this.space(k) || (this.lot(id) < (this.bar[k] ?? Infinity) && this.room.of(k).size < 1.5 * this.space(k)) }
  // Someone can make a thousand fake first messages for one person. Then every phone keeps a different thousand of all that
  // wait for them, so a real one is still somewhere. Returns which one has to go, if any.
  crowd (to, id) {
    const R = this.room; const l = (R.byTo.get(to) || []).filter(h => !R.closeOf(to, h)); if (l.length < 1000) return null
    const own = new Set(Object.values(R.S?.sent || {}).map(h => h.id)); return l.concat(id).filter(x => !own.has(x)).reduce((a, b) => this.lot(b) > this.lot(a) ? b : a)
  }

  // Anyone can make up people and proofs about them. So a proof about someone near me never gives way to those.
  linked (who) { const R = this.room; return !!R.me && R.dist().has(who) }
  keeps (who) { return this.linked(who) || this.room.of('x').size < this.space('x') }

  tidy () {
    const R = this.room
    for (const k in CAP) {
      const s = R.of(k); const over = s.size - this.space(k); if (over <= 0) continue
      const own = LOT.has(k) ? this.own() : null
      const l = [...s].map(x => { const e = R.store.get(x); return [x, own ? this.rank(e, own) : k === 'x' && this.linked(e.r.pk) ? e.at + 1e15 : e.at] }).sort((a, b) => a[1] - b[1])
      for (const [x] of l.slice(0, over)) { const e = R.store.get(x); if (k === 'g' || k === 'l') { if (this.seen.size > 20000) this.seen.clear(); this.seen.add(short(e.id)) } R._drop(x) }
      if (own) this.bar[k] = l[over] ? Math.max(0, -l[over][1]) * 2 ** 32 : 0
    }
    // Other people on my cards, or an hour went by: what was left alone before may be wanted now.
    const day = [...(R._today || [])].sort().join(); if (day !== this._day || R.now() - (this._hour || 0) > 36e5) { this._day = day; this._hour = R.now(); this.scan() }
    if (this.old || this.count > this.max) { this.scope(); this.scan() }
  }

  /* ---------- telling each other ---------- */
  line (id, same) { const R = this.room; const v = R.who.get(id); const at = (k) => R.store.get(k)?.id.slice(0, 4) || '0000'; return short(id) + (v ? at([...v][0]) : '0000') + at('f:' + id) + (same ? at('p:' + id) + at('s:' + id) : '00000000') }
  other (key, e) { const r = e.r; const aux = r.to || r.tag || r.pk || key.slice(2); return r.k + short(e.id) + short(aux) }

  hello (con) { // everything I hold, in short
    const R = this.room; const same = con.hi; let l = [...this.held()]
    if (!same && l.length > 500) { const d = R.me ? R.dist() : new Map(); l = l.sort((a, b) => (d.get(a) ?? 99) - (d.get(b) ?? 99)).slice(0, 500) }
    const o = []; for (const k in CAP) for (const key of R.of(k)) { const e = R.store.get(key); if (same || e.r.rm === '*') o.push(this.other(key, e)) }
    con.news = null; R._send(con, { a: 'sum', p: l.map(id => this.line(id, same)).join(''), o: o.join('') })
  }

  announce (key, e, from) {
    for (const con of this.room.conns) {
      if (con === from || !con.alive || (!con.hi && e.r.rm !== '*')) continue
      const n = con.news || (con.news = { p: new Set(), o: new Set() })
      if (PART.includes(e.r.k)) n.p.add(e.r.k === 'v' ? e.r.who : e.r.pk); else n.o.add(key)
    }
    if (!this.flushing) this.flushing = this.room.later(300, () => { this.flushing = null; this.flush() })
  }

  flush () {
    const R = this.room
    for (const con of R.conns) {
      const n = con.news; if (!n) continue; con.news = null
      R._send(con, { a: 'sum', p: [...n.p].map(id => this.line(id, con.hi)).join(''), o: [...n.o].filter(k => R.store.has(k)).map(k => this.other(k, R.store.get(k))).join('') })
    }
  }

  /* ---------- asking ---------- */
  miss (l, con) { // which parts of this person do I lack?
    const s = l.slice(0, 12); let w = this.wants(s); const id = this.pk.get(s)
    if (w === 2 && (l.slice(12, 16) === '0000' || this.room.who.has(id))) w = this.spare(id) // nothing left to prove, so like anyone else
    if (!w) return ''
     const mine = id ? this.line(id, true) : ''; let m = ''; const fine = (k) => this.room.now() - (this.room.get(k + ':' + id)?.t || 0) < FRESH && !this.nearby(id)
    for (let i = 0; i < (w === 2 ? 1 : 4); i++) { const x = l.slice(12 + i * 4, 16 + i * 4); if (x !== '0000' && x !== mine.slice(12 + i * 4, 16 + i * 4) && !con.did?.get(l)?.includes(i) && !(i > 1 && id && fine(PART[i]))) m += i } // ask one phone for the same thing only once: mine may be newer
    return m
  }

  missO (l) {
    const R = this.room; const k = l[0]; const id = l.slice(1, 13); const aux = l.slice(13); if (this.id.has(id) || !CAP[k]) return false
    const full = R.of(k).size >= this.space(k); const me = R.me ? short(R.me.id) : ''
    if (k === 'h') return aux === me || (this.pk.has(aux) && this.fits(k, id))
    if (k === 'q') return aux === me || !full
    if (k === 'x') { const who = this.pk.get(aux); return !!who && !R.store.has('x:' + who) && this.keeps(who) }
    if (k === 'm') return R.tagShort.has(aux) || this.fits(k, id)
    return !this.seen.has(id) // letters for me look like any other, so I look at each of them once
  }

  heard (con, m) {
    if (this.old && Date.now() - (this.last || 0) > 3000 / this.room.fast) this.scope()
    con.want = con.want || new Map(); con.theirs = con.theirs || new Map()
    const fresh = new Map() // only what is new needs a look. What was said before was looked at then, and again when I got an answer
    if (typeof m.p === 'string' && m.p.length <= LINE * 60000) for (let i = 0; i + LINE <= m.p.length && con.theirs.size < 60000; i += LINE) { const l = m.p.slice(i, i + LINE); const s = l.slice(0, 12); if (con.theirs.get(s) !== l) fresh.set(s, l); con.theirs.set(s, l) }
    con.budget -= (fresh.size + (typeof m.o === 'string' ? m.o.length / 25 : 0)) / 200
    if (this.old) this.settle(); this.look(con, fresh)
    if (typeof m.o === 'string' && m.o.length <= 25 * 60000) for (let i = 0; i + 25 <= m.o.length; i += 25) { const l = m.o.slice(i, i + 25); if (this.missO(l)) con.want.set(l.slice(1, 13), l) }
    this.pump(con)
  }

  // Go through what someone holds. People near me first; strangers only when it is certain that nobody nearer is missing.
  look (con, lines = con.theirs) {
    const near = []; const rest = []
    for (const [s, l] of lines) if (this.miss(l, con)) { const id = this.pk.get(s); const n = this.ring.get(s) ?? (id && this.room.store.has('f:' + id) ? 1 : this.names().has(s) ? 0 : 99); (n < 99 ? near : rest).push([n, s, l]) }
    near.sort((a, b) => a[0] - b[0])
    for (const [, s, l] of near.length ? near : this.old ? [] : rest.slice(0, 3 * ASK)) con.want.set(s, l)
  }

  scan () { this._names = null; for (const con of this.room.conns) if (con.theirs) { this.look(con); this.pump(con) } }

  // One request at a time per phone, so a slow phone is never flooded.
  pump (con) {
    const R = this.room; if (con.busy || !con.want?.size || R.closed) return
    const now = Date.now(); const p = []; const o = []; let wait = false
    const at = (s) => this.ring.get(s) ?? 50; const all = [...con.want]; if (all.length > ASK) all.sort((a, b) => at(a[0]) - at(b[0]))
    for (const [s, l] of all) { // nearest first
      if (p.length >= ASK || o.length >= 100) break
      const person = l.length === LINE; const miss = person ? this.miss(l, con) : this.missO(l)
      if (!miss) { con.want.delete(s); continue }
      if (this.asking.get(l) > now - 8000) { wait = true; continue } // someone else is already sending it
      this.asking.set(l, now); con.want.delete(s); if (person) { p.push(s + miss); con.did = con.did || new Map(); con.did.set(l, (con.did.get(l) || '') + miss); if (con.did.size > 60000) con.did.clear() } else o.push(s)
    }
    if (this.asking.size > 5000) for (const [l, t] of this.asking) if (t < now - 8000) this.asking.delete(l)
    if (!p.length && !o.length) { if (wait && !con.again) con.again = R.later(3000, () => { con.again = null; this.pump(con) }); return }
    con.busy = R.later(15000, () => { con.busy = null; this.pump(con) })
    R._send(con, { a: 'ask', p, o })
  }

  // A new phone may need everything I hold. Whoever asks for many times more than that only wants to keep my phone busy, or
  // to use up my data. Behind one address can be many people, all customers of one mobile provider for example, so an
  // address may have a lot more than one line. Friends are never counted. A keeper is there to give.
  tooMuch (con, n) {
    if (con.chats.size) return false
    const R = this.room; const day = Math.floor(R.now() / 864e5); if (this.gaveDay !== day) { this.gaveDay = day; this.gave = new Map() }
    const host = con.host || con.pk || ''; const all = (this.gave.get(host) || 0) + n; this.gave.set(host, all); con.given = (con.given || 0) + n
    const mine = 5 * R.store.size + 2000
    if (con.given <= mine && all <= mine * (R.keeper ? 200 : 20)) return false
    con.budget -= 200; return true
  }
  // What someone needs from me to get in: who I am, and how I got in myself. They always get that.
  way (r) { const me = this.room.me?.id; return !!me && (r.pk === me || r.who === me || (r.k === 'v' && this.room.S.chain.some(v => v.who === r.who))) }

  give (con, m) {
    const R = this.room; const out = []; const ok = (r) => r && (con.hi || r.rm === '*')
    for (const x of (Array.isArray(m.p) ? m.p : []).slice(0, ASK)) {
      const id = this.pk.get(String(x).slice(0, 12)); if (!id) continue
      for (const i of String(x).slice(12, 16)) { const k = PART[i]; const r = k === 'v' ? R.get([...(R.who.get(id) || [])][0]) : R.get(k + ':' + id); if (ok(r)) out.push(r) }
    }
    for (const x of (Array.isArray(m.o) ? m.o : []).slice(0, 100)) { const r = R.get(this.id.get(x)); if (ok(r)) out.push(r) }
    R._send(con, { a: 'r', r: this.pack(con, this.tooMuch(con, out.length) ? out.filter(r => this.way(r)) : out), e: 1 })
  }

  // Someone's keys occur in several records. Over one line they travel once.
  pack (con, l) {
    con.gave = con.gave || new Set()
    return l.map(r => { if (!r.keys) return r; const h = c.keyHash(r.keys); if (con.gave.has(h)) return { ...r, keys: h }; con.gave.add(h); return r })
  }

  unpack (con, r) {
    con.keys = con.keys || new Map(); if (!r || typeof r.keys !== 'string') return r
    if (r.keys.length === 64) return { ...r, keys: con.keys.get(r.keys) }
    if (con.keys.size > 20000) throw Error('too much')
    const mine = this.room.keyring.get(r.keys.slice(0, 40)); if (mine === r.keys) r.keys = mine // one copy in memory, however many phones send it
    con.keys.set(c.keyHash(r.keys), r.keys); return r
  }

  got (con) {
    clearTimeout(con.busy); con.busy = null
    this.room.later(0, () => {
      this.pump(con); if (con.busy || con.again || !con.theirs) return
      if (this.old && Date.now() - this.last > 3000 / this.room.fast) this.scope()
      this.look(con); this.pump(con)
      if (this.old) this.settle()
    })
  }

  settle () { if (!this.soon) this.soon = this.room.later(1500, () => { this.soon = null; if (this.old) { this.scope(); this.scan() } }) }

  // The distances changed, for example through a new friend: people who were too far may now be near.
  again (all) { if (all) this.far.clear(); for (const con of this.room.conns) con.did = null; this.scope(); this.scan() }
}

module.exports = { Sync, PEOPLE }
