// Who came in through whom, and how far a bad experience reaches.
//
// The model follows TrustNet (Alexander Cobleigh, 2020): there is no global score. Every phone works
// out its own view, trust passes along the chain and fades, and blocks by people you trust count.
// Unlike TrustNet, warnings are not public. They travel inside the encrypted chats between friends.
const { DAY } = require('./records')

// How many new people someone can let in. Together with the distance this keeps fake accounts few and far away.
const RULE = { first: 10, monthly: 10, wait: DAY } // a newcomer can let others in after this wait
const DOWN = 0.5           // a bad experience with someone reaches the people they invited
const UP = 0.25            // and, more weakly, the person who invited them
const HEARD = 0.5          // how much a warning counts when it comes from a friend
const GONE = 0.999         // at this point a person disappears

class Circle {
  constructor (certs) { // certs: valid 'v' records
    this.up = new Map(); this.down = new Map(); this.all = new Map(); this.memo = new Map(); this.first = new Map()
    for (const v of certs) {
      const l = this.all.get(v.who); if (l) l.push(v); else this.all.set(v.who, [v])
      if (v.by === '' && !(this.first.get(v.pk) < v.t)) this.first.set(v.pk, v.t)
    }
    for (const who of this.all.keys()) { const v = this.cert(who); if (v) { this.up.set(who, v.pk); const d = this.down.get(v.pk); if (d) d.push(who); else this.down.set(v.pk, [who]) } }
  }

  // The invitation that counts for someone: the oldest one that its giver was allowed to give.
  cert (who, depth = 0) {
    if (this.memo.has(who)) return this.memo.get(who)
    if (depth > 500) return null
    this.memo.set(who, null)
    let best = null
    for (const v of this.all.get(who) || []) if ((!best || v.t < best.t) && this.allowed(v, depth)) best = v
    this.memo.set(who, best); return best
  }

  allowed (v, depth) {
    if (v.by === '') return v.n < slots(v.t - this.first.get(v.pk)) // the one who started the circle
    const own = this.cert(v.pk, depth + 1)
    return !!own && v.t >= own.t + RULE.wait && v.n < slots(v.t - own.t)
  }

  // From someone up to the start of the circle. Null while a link is missing.
  chain (id, by) {
    const out = [id]; let next = by
    while (next !== '') {
      const v = this.cert(out[out.length - 1]); if (!v || v.pk !== next || out.length > 500) return null
      out.push(next); next = v.by
    }
    return out
  }

  // Handshakes from one person to everyone else, over invitations and friendships.
  // Friendships let nobody in, but they do link circles: a friend from another circle brings theirs within reach, for as long
  // as the friendship lasts.
  near (id, cards) { const f = cards.get(id); const l = [...(this.down.get(id) || [])]; if (this.up.has(id)) l.push(this.up.get(id)); if (f) for (const x of f) if (cards.get(x)?.has(id)) l.push(x); return l }
  distances (from, cards) {
    const d = new Map([[from, 0]]); let layer = [from]
    while (layer.length) { const next = []; for (const id of layer) for (const x of this.near(id, cards)) if (!d.has(x)) { d.set(x, d.get(id) + 1); next.push(x) } layer = next }
    return d
  }

  // The shortest way from someone back to where the distances were counted from, both ends included.
  way (id, cards, d) { const out = [id]; for (let n = d.get(id); n > 0; n--) { id = this.near(id, cards).find(x => d.get(x) === n - 1); out.push(id) } return out }

  // Which part of the attention everyone gets, seen from one person. Each passes on half of their part, divided equally over
  // the people one step further. So someone who lets in thousands of fakes divides one part over all of them, and the
  // people of everyone else lose nothing. Also returns what people get whom nobody here holds a card of yet.
  shares (from, cards, d) {
    const s = new Map([[from, 1]]); const next = new Map(); const order = [...d.keys()] // distances() already goes outwards
    for (const id of order) {
      const f = cards.get(id); const l = new Set(this.down.get(id)); if (this.up.has(id)) l.add(this.up.get(id))
      if (f) for (const x of f) if (!cards.has(x) || cards.get(x).has(id)) l.add(x)
      const n = d.get(id) + 1; const to = [...l].filter(x => (d.get(x) ?? n) === n); const part = (s.get(id) || 0) / 2 / to.length
      for (const x of to) { const m = d.has(x) ? s : next; m.set(x, (m.get(x) || 0) + part) }
    }
    return { s, next }
  }

  // How far a set of bad experiences reaches. base: person -> 0..1. When base is what one of many friends said, total is
  // what they all said: how far it goes depends on that, or the more friends warn, the less would be left of it.
  reach (base, total = base) {
    const sum = new Map(); const add = (id, w) => sum.set(id, (sum.get(id) || 0) + w)
    for (const [bad, w] of base) {
      add(bad, w); const part = w / total.get(bad)
      let layer = this.down.get(bad) || []
      for (let f = w * DOWN; f >= 0.05 * part && layer.length; f *= DOWN) { const next = []; for (const id of layer) { add(id, f); next.push(...(this.down.get(id) || [])) } layer = next }
      let up = this.up.get(bad)
      for (let f = w * UP; f >= 0.05 * part && up; f *= UP) { add(up, f); up = this.up.get(up) }
    }
    return sum
  }

  // The same, for my own experiences together with what friends told me. What one friend says about several people can reach
  // the same person along the invitations. All of that together counts for a half at most, so nobody disappears by one friend.
  reachAll (parts) {
    const sum = new Map(); const total = whole(parts)
    for (const [from, base] of parts) for (const [id, w] of this.reach(base, total)) sum.set(id, (sum.get(id) || 0) + (from === ME ? w : Math.min(HEARD, w)))
    return sum
  }
}
// How much chance someone gets on the cards, by the part of the attention that comes to them along the invitations and
// friendships from me (see shares). A pile of fakes has to divide the parts of the few real people who let them in, however
// many they are and however human their own network looks. What is usual: half of all parts go to people with at least that
// much. From an eighth of it on, someone counts in full. Below it less, but never nothing: this is an order, nobody is hidden.
function chance (parts) {
  const l = [...parts].sort((a, b) => b - a); const half = l.reduce((a, b) => a + b, 0) / 2; let sum = 0; let usual = 0
  for (const x of l) if ((sum += x) >= half) { usual = x; break }
  return (part) => usual ? Math.max(1e-6, Math.min(1, 8 * part / usual)) : 1
}

const ME = '' // my own experiences, among what everyone told

const slots = (age) => RULE.first + RULE.monthly * Math.floor(Math.max(0, age) / (30 * DAY))

// Combine my own bad experiences with what the people next to me passed on.
// Each warning keeps a random tag, so hearing it twice does not count twice, and no single
// neighbour can make somebody disappear alone.
function parts (mine, heard) {
  const best = new Map()
  for (const from in heard) for (const [who, tag, w] of heard[from].it) { const k = who + tag; const b = best.get(k); const f = w * HEARD; if (!b || b.f < f) best.set(k, { who, from, f }) }
  const per = new Map()
  for (const { who, from, f } of best.values()) { let m = per.get(who); if (!m) per.set(who, m = new Map()); m.set(from, Math.min(HEARD, (m.get(from) || 0) + f)) }
  const out = new Map([[ME, new Map(Object.keys(mine).map(who => [who, 1]))]]) // from -> person -> 0..1
  for (const [who, m] of per) {
    if (who in mine) continue // I know that myself
    const all = [...m.values()].reduce((a, b) => a + b, 0) // many friends about one person: together not more than 1
    for (const [from, w] of m) { if (!out.has(from)) out.set(from, new Map()); out.get(from).set(who, w / Math.max(1, all)) }
  }
  return out
}
function whole (parts) { const base = new Map(); for (const l of parts.values()) for (const [who, w] of l) base.set(who, (base.get(who) || 0) + w); return base }
const combine = (mine, heard) => whole(parts(mine, heard))

// What I tell one friend: my own experiences, the newest first, and fading echoes of what others told me. A message holds
// only the first few of these, and whoever I warn about today has to be among them.
function pass (mine, heard, to) {
  const out = new Map()
  for (const who of Object.keys(mine).sort((a, b) => (mine[b].t || 0) - (mine[a].t || 0))) if (who !== to) out.set(who + mine[who].tag, [who, mine[who].tag, 1])
  for (const from in heard) if (from !== to) for (const [who, tag, w] of heard[from].it) { const f = w * HEARD; const k = who + tag; if (f >= 0.25 && who !== to && !(out.get(k)?.[2] >= f)) out.set(k, [who, tag, f]) }
  return [...out.values()].sort((a, b) => b[2] - a[2])
}

module.exports = { Circle, chance, combine, parts, pass, slots, RULE, GONE, HEARD }
