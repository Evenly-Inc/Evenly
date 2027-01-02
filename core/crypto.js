// Small, boring wrappers around libsodium and noble-post-quantum. No home-made primitives.
const sodium = require('sodium-universal')
const b4a = require('b4a')
const { ml_dsa44 } = require('./vendor/ml-dsa') // @noble/post-quantum as a plain file, see tools/vendor.js

const hex = (b) => b4a.toString(b, 'hex')
const unhex = (s) => b4a.from(s, 'hex')
const isHex = (s, bytes) => typeof s === 'string' && s.length === bytes * 2 && /^[0-9a-f]*$/.test(s)

function hash (...parts) {
  const out = b4a.alloc(32)
  // length-prefixed so that ('ab','c') and ('a','bc') never collide
  const bufs = [b4a.from('evenly/2')]
  for (const p of parts) {
    const b = typeof p === 'string' ? b4a.from(p) : p
    bufs.push(b4a.from(b.byteLength + ':'), b)
  }
  sodium.crypto_generichash(out, b4a.concat(bufs))
  return out
}

function random (n = 32) { const b = b4a.alloc(n); sodium.randombytes_buf(b); return b }

// Every identity has an old and a new key of each kind. A forger or eavesdropper has to break both.
//   signatures: Ed25519 and ML-DSA-44 (FIPS 204), both must be valid
//   encryption: X-Wing, which combines X25519 and ML-KEM-768 (FIPS 203)
const ED = 32; const DSA = 1312; const KEM = sodium.crypto_kem_xwing_PUBLICKEYBYTES; const CT = sodium.crypto_kem_xwing_CIPHERTEXTBYTES
const EDSIG = 64; const DSASIG = 2420; const KEYLEN = 4 * Math.ceil((ED + DSA + KEM) / 3); const SIGLEN = 4 * Math.ceil((EDSIG + DSASIG) / 3)
const u8 = (b) => new Uint8Array(b.buffer, b.byteOffset, b.byteLength)
const isB64 = (s, len) => typeof s === 'string' && s.length === len && /^[A-Za-z0-9+/]+={0,2}$/.test(s)

// The inviter is part of the identity itself, so nobody can swap or deny where they came from.
const idFrom = (kh, by) => hex(hash('person', unhex(kh), by))
const keyHash = (keys) => hex(hash('keys', keys))

function identity (seed, by = '') {
  const pk = b4a.alloc(ED); const sk = b4a.alloc(sodium.crypto_sign_SECRETKEYBYTES)
  sodium.crypto_sign_seed_keypair(pk, sk, hash('seed-ed25519', seed))
  const dsa = ml_dsa44.keygen(u8(hash('seed-mldsa44', seed)))
  const kpk = b4a.alloc(KEM); const ksk = b4a.alloc(sodium.crypto_kem_xwing_SECRETKEYBYTES)
  sodium.crypto_kem_xwing_seed_keypair(kpk, ksk, hash('seed-xwing', seed))
  const keys = b4a.toString(b4a.concat([pk, b4a.from(dsa.publicKey), kpk]), 'base64'); const kh = keyHash(keys)
  return { keys, kh, by, id: idFrom(kh, by), sk, dsk: dsa.secretKey, kpk, ksk }
}

const parsed = new Map()
function parse (keys) {
  let p = parsed.get(keys)
  if (!p) { const b = b4a.from(keys, 'base64'); p = { ed: b.subarray(0, ED), dsa: u8(b.subarray(ED, ED + DSA)), kem: b.subarray(ED + DSA) }; if (parsed.size > 2000) parsed.clear(); parsed.set(keys, p) }
  return p
}

// Deterministic JSON: sorted keys, so every phone hashes and signs the same bytes.
function canon (v) {
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']'
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}'
  return JSON.stringify(v)
}

const bare = (r) => { const { sig, ...rest } = r; return rest }

function sign (rec, me) {
  const h = hash('sig', canon(bare(rec))); const ed = b4a.alloc(EDSIG)
  sodium.crypto_sign_detached(ed, h, me.sk)
  const pq = ml_dsa44.sign(u8(h), me.dsk, { extraEntropy: u8(random(32)) })
  return { ...rec, sig: b4a.toString(b4a.concat([ed, b4a.from(pq)]), 'base64') }
}

// quick: only the old signature. Enough to store and pass on, never enough to show someone. The new signature
// takes long on phones without fast compilation, so it is checked for the people who are about to be shown.
function verify (rec, keys, quick) {
  if (!isB64(rec.sig, SIGLEN) || !isB64(keys, KEYLEN)) return false
  const h = hash('sig', canon(bare(rec))); const s = b4a.from(rec.sig, 'base64'); const k = parse(keys)
  return sodium.crypto_sign_verify_detached(s.subarray(0, EDSIG), h, k.ed) && (quick || ml_dsa44.verify(u8(s.subarray(EDSIG)), u8(h), k.dsa))
}

const idOf = (rec) => hex(hash('id', canon(rec)).subarray(0, 16))

// Anonymous box: only the receiver can open it, and the outside does not say who sent it.
function seal (msg, keys) {
  const ct = b4a.alloc(CT); const ss = b4a.alloc(32)
  sodium.crypto_kem_xwing_enc(ct, ss, parse(keys).kem)
  return b4a.toString(ct, 'base64') + lock(hash('seal', ss, ct), msg)
}

const CT64 = 4 * Math.ceil(CT / 3)
function unseal (box, me) {
  try {
    const ct = b4a.from(box.slice(0, CT64), 'base64'); if (ct.byteLength !== CT) return null
    const ss = b4a.alloc(32); sodium.crypto_kem_xwing_dec(ss, ct, me.ksk)
    return unlock(hash('seal', ss, ct), box.slice(CT64))
  } catch { return null }
}

// One byte that lets a phone skip most boxes that are not for it, without naming the receiver.
const hint = (id, night) => hex(hash('hint', id, String(night)).subarray(0, 1))

function lock (key, msg) {
  const m = b4a.isBuffer(msg) ? msg : b4a.from(JSON.stringify(msg))
  const n = random(sodium.crypto_secretbox_NONCEBYTES)
  const c = b4a.alloc(m.byteLength + sodium.crypto_secretbox_MACBYTES)
  sodium.crypto_secretbox_easy(c, m, n, key)
  return b4a.toString(b4a.concat([n, c]), 'base64')
}

// raw: what was locked was bytes, such as a photo, and comes back as bytes.
function unlock (key, box, raw) {
  try {
    const b = b4a.from(box, 'base64')
    const N = sodium.crypto_secretbox_NONCEBYTES
    const m = b4a.alloc(b.byteLength - N - sodium.crypto_secretbox_MACBYTES)
    if (!sodium.crypto_secretbox_open_easy(m, b.subarray(N), b.subarray(0, N), key)) return null
    return raw ? m : JSON.parse(b4a.toString(m))
  } catch { return null }
}

// Twelve digits that stand for one person. Made slow on purpose (Argon2id, 64 MB): 40 bits are short enough to read
// aloud, and trying out keys until the digits match someone else's would take thousands of years of computing.
const DIGITS = new Map()
function digits (id) {
  if (DIGITS.has(id)) return DIGITS.get(id)
  const out = b4a.alloc(16); sodium.crypto_pwhash(out, b4a.from('evenly digits ' + id), hash('digits').subarray(0, sodium.crypto_pwhash_SALTBYTES), 3, 64 * 1024 * 1024, sodium.crypto_pwhash_ALG_ARGON2ID13)
  const n = String(parseInt(hex(out.subarray(0, 6)), 16) % 1e12).padStart(12, '0'); DIGITS.set(id, n); return n
}

// Proof of work: a moment of effort per record makes flooding the room expensive.
function zeros (h) { let n = 0; for (const b of h) { if (b === 0) { n += 8; continue } return n + Math.clz32(b) - 24 } return n }
const workBase = (rec) => { const { w, sig, ...rest } = rec; return hash('work', canon(rest)) }
const checkWork = (rec, bits) => Number.isInteger(rec.w) && rec.w >= 0 && zeros(hash('w', workBase(rec), String(rec.w))) >= bits
async function work (rec, bits) {
  const base = workBase(rec)
  for (let w = 0; ; w++) {
    if (zeros(hash('w', base, String(w))) >= bits) return { ...rec, w }
    if (w % 4000 === 3999) await new Promise(resolve => setTimeout(resolve, 0))
  }
}

module.exports = { hex, unhex, isHex, isB64, KEYLEN, hash, random, identity, idFrom, keyHash, canon, sign, verify, idOf, seal, unseal, hint, lock, unlock, work, checkWork, digits }
