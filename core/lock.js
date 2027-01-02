// The lock on profiles: step 3a of docs/profile-access-design.md. The room does not use it yet.
//
// A circle has a key of 32 random bytes. Whoever has it can open the profiles, photos and sheets of that circle. Whoever
// has not can still check, store and pass them on. The key keeps out devices without an invitation. It is no wall
// between the people who are in: everyone who was let in has it.
// Nothing here is new cryptography. Locking is lock and unlock from crypto.js, which is libsodium's secretbox.
const b4a = require('b4a')
const c = require('./crypto')

const MOST = 4 // keys a phone keeps per circle
const SIZES = [1024, 2048, 4096, 8192] // what is locked is filled up to one of these, so its length says little
const JPEG = 'data:image/jpeg;base64,'

const isKey = (k) => c.isHex(k, 32)
const fresh = () => c.hex(c.random(32))

// A key's number is made from the key itself. So nobody can give a key the number of another one, and a phone that is
// handed a key can check that it is the key the number stands for.
const NUMBERS = new Map()
function number (key) {
  let n = NUMBERS.get(key)
  if (!n) { n = c.hex(c.hash('circle key', c.unhex(key)).subarray(0, 8)); if (NUMBERS.size > 500) NUMBERS.clear(); NUMBERS.set(key, n) }
  return n
}

// The keys a phone holds: { circle: [key, ...] }, the lowest number first. A circle is named by whoever started it.
// Two phones can each make a key for one circle. Then every phone locks with the lowest number and keeps the others to
// read. No date decides, so nobody can make their key the one that counts by writing a later date on it.
// add says whether the ring changed. Of more than MOST the lowest number always stays. Then come the keys that opened
// something (used), and then the other low numbers: keys that were only made up cannot push out one that is in use.
function add (ring, circle, key, used = () => false) {
  if (!c.isHex(circle, 32) || !isKey(key)) return false
  const had = ring[circle] || []; if (had.includes(key)) return false
  const all = [...had, key].sort((a, b) => number(a) < number(b) ? -1 : 1); const rest = all.slice(1)
  const keep = new Set([all[0], ...rest.filter(k => used(number(k))), ...rest.filter(k => !used(number(k)))].slice(0, MOST))
  const now = all.filter(k => keep.has(k)); if (now.join() === had.join()) return false
  ring[circle] = now; return true
}

const locker = (ring, circle) => ring[circle]?.[0] || null // the key to lock with
function find (ring, no) { for (const circle in ring) for (const k of ring[circle]) if (number(k) === no) return k; return null }

// What a record carries instead of its content: the number of the key, and the locked content.
function lock (key, what) {
  const n = b4a.byteLength(JSON.stringify({ ...what, z: '' })); const to = SIZES.find(x => x >= n)
  return { kn: number(key), box: c.lock(c.unhex(key), to ? { ...what, z: ' '.repeat(to - n) } : what) }
}

// The content again, or null without the key or when something was changed.
function open (ring, r) {
  const key = r && c.isHex(r.kn, 8) && typeof r.box === 'string' ? find(ring, r.kn) : null; if (!key) return null
  const o = c.unlock(c.unhex(key), r.box); if (!o || typeof o !== 'object' || Array.isArray(o)) return null
  delete o.z; return o
}

// A photo is locked as bytes. The result starts with the number of the key. Phones find a photo by the hash of this
// locked form, so any phone can check one and pass it on without being able to look at it.
function lockPhoto (key, data) {
  if (typeof data !== 'string' || !data.startsWith(JPEG)) return null
  return number(key) + c.lock(c.unhex(key), b4a.from(data.slice(JPEG.length), 'base64'))
}

function openPhoto (ring, locked) {
  const key = typeof locked === 'string' && c.isHex(locked.slice(0, 16), 8) ? find(ring, locked.slice(0, 16)) : null; if (!key) return null
  const b = c.unlock(c.unhex(key), locked.slice(16), true)
  return b ? JPEG + b4a.toString(b, 'base64') : null
}

module.exports = { MOST, SIZES, isKey, fresh, number, add, locker, find, lock, open, lockPhoto, openPhoto }
