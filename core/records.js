// The record types that phones pass around, and the rules for accepting one.
// Every phone applies the same rules, so nobody has to be trusted.
const c = require('./crypto')

const DAY = 864e5
// Sizes, not rules: these keep records small enough to pass around. Nobody should notice them in normal use.
// People may write, chat and like as much as they want. See CLAUDE.md before adding anything here.
const FRIENDS = 150   // that count for distance, any number may be added
const PHOTOS = 9      // per profile, fetched separately and addressed by their hash
const BITS = { p: 18, h: 14, g: 12, l: 12, m: 12, q: 16 }
const TTL = { p: 14 * DAY, s: 14 * DAY, v: 3650 * DAY, q: 14 * DAY, h: 14 * DAY, g: 14 * DAY, l: 2 * DAY, f: 365 * DAY, m: 14 * DAY, d: 14 * DAY, x: 3650 * DAY } // a proof of cheating has the date of the newest invitation in it, so it has to last as long as they do
// A card outlives a profile by far: someone who is away for months is not shown any more, but still connects their friends.
const SKEW = 10 * 60e3

const nightOf = (t) => Math.floor((t - DAY / 2) / DAY) // a day turns over at noon UTC
const str = (s, max, min = 0) => typeof s === 'string' && s.length >= min && s.length <= max
const int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi
const GENDER = ['w', 'm', 'n']; const SEEK = ['w', 'm', 'a', 'x'] // x: not dating, only here for friends
const by = (s) => s === '' || c.isHex(s, 32)
const FULL = 0; const QUICK = 1; const TRUST = 2 // how thoroughly to check: both signatures, the old one only, or my own disk
const self = (r, how) => by(r.by) && (how === TRUST ? typeof r.keys === 'string' && r.keys.length === c.KEYLEN : c.isB64(r.keys, c.KEYLEN) && c.idFrom(c.keyHash(r.keys), r.by) === r.pk)
const signed = (r, keys, how) => how === TRUST || c.verify(r, keys, how === QUICK)
const sealed = (r, max) => c.isHex(r.hint, 1) && str(r.box, max, 1500)

// An invitation inside a proof: nothing else may be in it, or it could be made as large as someone likes
const within = (v) => !!v && v.k === 'v' && v.rm === '*' && int(v.t, 1, 1e14) && Object.keys(v).every(f => FIELDS.v.has(f))

const RULES = {
  // profile, checked against the keys on this person's card
  p: (r, keys, how) => str(r.n, 24, 1) && int(r.age, 18, 120) && GENDER.includes(r.g) && SEEK.includes(r.sk) && int(r.want, 0, 2) &&
    Array.isArray(r.tags) && r.tags.length <= 64 && new Set(r.tags).size === r.tags.length && r.tags.every(t => int(t, 0, 63)) && str(r.job, 40) && str(r.q, 120, 3) && str(r.bio, 1000) && int(r.rd, 1, 7) &&
    Array.isArray(r.ph) && r.ph.length <= PHOTOS && new Set(r.ph).size === r.ph.length && r.ph.every(x => c.isHex(x, 32)) && (how === TRUST || c.checkWork(r, BITS.p)) && (keys ? signed(r, keys, how) : 'wait'),
  // sheet: open chats, chats started, and what happened to first messages received
  s: (r, keys, how) => int(r.o, 0, 1e4) && int(r.st, 0, 1e4) &&
    Array.isArray(r.cl) && r.cl.length <= 500 && r.cl.every(x => Array.isArray(x) && x.length === 2 && c.isHex(x[0], 16) && ['a', 'n', 'f', 'v'].includes(x[1])) &&
    (keys ? signed(r, keys, how) : 'wait'),
  // invitation: "pk let who in". It carries the inviter's keys, so a chain can be checked without meeting everyone in it
  v: (r, _, how) => c.isHex(r.kh, 32) && (how === TRUST || c.idFrom(r.kh, r.pk) === r.who) && int(r.n, 0, 9999) && self(r, how) && signed(r, r.keys, how),
  // card: keys, name and friends. A friendship counts when both cards name the other
  f: (r, _, how) => str(r.n, 24, 1) && Array.isArray(r.fr) && r.fr.length <= FRIENDS && new Set(r.fr).size === r.fr.length && r.fr.every(x => c.isHex(x, 32)) && self(r, how) && signed(r, r.keys, how),
  // someone uses a code: to be let in, or to become friends
  q: r => c.isHex(r.to, 32) && c.isHex(r.kh, 32) && by(r.by) && c.isHex(r.tag, 32) && c.checkWork(r, BITS.q),
  // first message: everyone sees whom it is for (that is the crowd), nobody else sees whom it is from
  h: r => c.isHex(r.to, 32) && str(r.box, 14000, 1500) && c.checkWork(r, BITS.h),
  g: r => c.isHex(r.tag, 32) && sealed(r, 8000) && c.checkWork(r, BITS.g), // like, or a friend's first letter
  l: r => c.isHex(r.tag, 32) && sealed(r, 2200) && c.checkWork(r, BITS.l), // look
  m: r => c.isHex(r.tag, 32) && str(r.box, 30000, 40) && c.checkWork(r, BITS.m), // chat message
  d: r => c.isHex(r.pre, 32), // delivered: every phone may delete it
  // proof of cheating: one invitation used for two people
  x: r => within(r.a) && within(r.b) && r.a.pk === r.b.pk && self(r) && r.pk === r.a.pk && r.a.n === r.b.n && r.a.who !== r.b.who && RULES.v(r.a) && RULES.v(r.b)
}

const FIELDS = {
  p: 'n age g sk want tags job q bio ph rd w pk sig', s: 'o st cl pk sig', v: 'pk keys by who kh n sig', f: 'pk keys by n fr sig', q: 'to kh by tag w', h: 'to box w', g: 'tag hint box w', l: 'tag hint box w', m: 'tag box w', d: 'pre', x: 'a b pk keys by'
}
for (const k in FIELDS) FIELDS[k] = new Set(['k', 'rm', 't', ...FIELDS[k].split(' ')])
const ANYWHERE = new Set(['v', 'q', 'x', 'f', 'g']) // not tied to one area

// true, false, or 'wait' when the sender's profile has not arrived yet
function valid (r, room, now, keysOf = () => null, how = FULL) {
  try {
    if (!r || typeof r !== 'object' || !Object.hasOwn(RULES, r.k)) return false
    if (r.rm !== room && !(ANYWHERE.has(r.k) && r.rm === '*')) return false
    if (!int(r.t, 1, now + SKEW) || r.t < now - TTL[r.k]) return false
    if (Object.keys(r).some(f => !FIELDS[r.k].has(f))) return false
    const v = RULES[r.k](r, r.k === 's' || r.k === 'p' ? keysOf(r.pk) : null, how)
    return v === 'wait' ? 'wait' : !!v
  } catch { return false }
}

const tagOf = (pre) => c.hex(c.hash('tag', c.unhex(pre)))
// One slot per key. For signed records of the same key, the newest wins.
function keyOf (r, id) {
  switch (r.k) {
    case 'p': case 's': case 'x': case 'f': return r.k + ':' + r.pk
    case 'v': return 'v:' + r.pk + ':' + r.n
    // The tag is there for everyone to see, so someone else can use it too. Under the tag alone, rubbish could take the
    // place of the real one and keep it from arriving. With the content in the key both are kept, and only the real one opens.
    // The date counts as well: a copy of the real one with an old date would expire early and leave nothing behind.
    case 'q': case 'm': case 'g': case 'l': return r.k + ':' + r.tag + ':' + c.hex(c.hash('content', String(r.t), r.box || r.kh + r.by + r.to)).slice(0, 32)
    case 'd': return 'd:' + tagOf(r.pre)
    default: return r.k + ':' + id
  }
}

module.exports = { DAY, SKEW, PHOTOS, FRIENDS, BITS, TTL, FULL, QUICK, TRUST, nightOf, valid, keyOf, tagOf }
