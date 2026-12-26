// An invitation code: who invites, a secret that works once, and a first name. People send it with other apps, and those
// break long lines, add spaces, change dashes or read _ and * as layout. So a code is only letters and digits, without
// the ones that look alike, capitals do not matter, and everything else in between is skipped. A check at the end tells
// whether it is complete, so it can be found in any text around it. It is one word, so holding a finger on it selects all.
const b4a = require('b4a')
const c = require('./crypto')

const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const VERSION = 3
const check = (b) => c.hash('invitation', c.hex(b)).subarray(0, 4)

function write (id, secret, name) {
  let n = b4a.from(''); for (const x of String(name).slice(0, 24)) { const m = b4a.concat([n, b4a.from(x)]); if (m.byteLength > 60) break; n = m }
  const b = b4a.concat([b4a.from([VERSION]), c.unhex(id), c.unhex(secret), b4a.from([n.byteLength]), n]); const all = b4a.concat([b, check(b)])
  let out = ''; let bits = 0; let v = 0
  for (const x of all) { v = (v << 8) | x; bits += 8; while (bits >= 5) { bits -= 5; out += ABC[(v >>> bits) & 31] } v &= 31 }
  return 'EVENLY' + out + (bits ? ABC[(v << (5 - bits)) & 31] : '')
}

// The code that starts here, or null.
function at (text, from) {
  const b = []; let bits = 0; let v = 0; let size = 54
  for (let i = from; i < text.length && b.length < size; i++) {
    let x = text[i].toUpperCase(); if (x === 'O') x = '0'; if (x === 'I' || x === 'L') x = '1'
    const n = ABC.indexOf(x); if (n < 0) { if (x === 'U') return null; continue }
    v = (v << 5) | n; bits += 5; if (bits < 8) continue
    bits -= 8; b.push((v >>> bits) & 255); v &= 255
    if (b.length === 1 && b[0] !== VERSION) return null
    if (b.length === 50) { if (b[49] > 60) return null; size += b[49] }
  }
  if (b.length < size) return null
  const all = b4a.from(b); const body = all.subarray(0, size - 4)
  return b4a.equals(check(body), all.subarray(size - 4)) ? { id: c.hex(body.subarray(1, 33)), s: c.hex(body.subarray(33, 49)), name: b4a.toString(body.subarray(50), 'utf8') } : null
}

// Finds the code in a message, also when the word EVENLY in front of it was not copied.
function read (text) {
  // Wide letters, as some keyboards make them, become normal ones.
  text = String(text || '').slice(0, 20000).replace(/[\uff01-\uff5e]/g, x => String.fromCharCode(x.charCodeAt(0) - 0xfee0))
  for (const m of text.matchAll(/E\W*V\W*E\W*N\W*L\W*Y/gi)) { const r = at(text, m.index + m[0].length); if (r) return r }
  return at(text, 0)
}

// Why a text could not be read, in words for the person. A code from before this form began with EVENLY-WzIs, and no
// version reads those any more: say so, instead of asking to copy the message once more.
const OLD = 'This invitation is from an older version of Evenly. Ask your friend to update the app and send a new one.'
const why = (text, other) => /EVENLY-WzIs[\w-]{20}/.test(String(text || '').slice(0, 20000)) ? OLD : other

module.exports = { write, read, why }
