// A GIF from someone's own phone, in a chat. It comes from outside, so it is read block by block before it is sent and again
// when it arrives. What is not needed to show it is left out: comments, and what other programs wrote in it, like a place or a name.
const b4a = require('b4a')

const FILE = 2 * 1024 * 1024 // as large as fits in one message between two phones
const SIDE = 1280; const FRAMES = 500; const WORK = 2e8 // the most pixels in one round of all pictures, so showing it stays light
const HEAD = 'data:image/gif;base64,'
const LOOP = 'NETSCAPE2.0'

// The same GIF with only what is needed to show it, or null when it is damaged, too large or too heavy.
function clean (b) {
  if (b.byteLength > FILE || b.byteLength < 14 || !/^GIF8[79]a$/.test(b4a.toString(b.subarray(0, 6), 'latin1'))) return null
  const word = (i) => b[i] | b[i + 1] << 8; const table = (x) => x & 128 ? 3 * 2 ** ((x & 7) + 1) : 0
  const W = word(6); const H = word(8); if (!W || !H || W > SIDE || H > SIDE) return null
  let at = 13 + table(b[10]); const out = [b.subarray(0, at)]; let frames = 0
  const blocks = (i) => { while (i < b.byteLength) { const n = b[i]; i += n + 1; if (!n) return i } return Infinity } // small parts, until an empty one
  while (at < b.byteLength) {
    const from = at; const kind = b[at]
    if (kind === 0x3b) { if (!frames) return null; out.push(b.subarray(at, at + 1)); return b4a.concat(out) }
    if (kind === 0x21) {
      const label = b[at + 1]; at = blocks(at + 2); if (at > b.byteLength) return null
      const size = b[from + 2]; const time = label === 0xf9 && size === 4 && at - from === 8 // how long a picture stays
      const loop = label === 0xff && size === 11 && b4a.toString(b.subarray(from + 3, from + 14), 'latin1') === LOOP && b[from + 14] === 3 && at - from === 19
      if (time || loop) out.push(b.subarray(from, at))
    } else if (kind === 0x2c) {
      if (at + 11 > b.byteLength) return null
      const [x, y, w, h] = [word(at + 1), word(at + 3), word(at + 5), word(at + 7)]; if (!w || !h || x + w > W || y + h > H) return null
      if (++frames > FRAMES || frames * W * H > WORK) return null
      const data = at + 10 + table(b[at + 9]); if (!(b[data] >= 2 && b[data] <= 8)) return null
      at = blocks(data + 1); if (at > b.byteLength) return null
      out.push(b.subarray(from, at))
    } else return null
  }
  return null // it stops halfway
}

// The same for the text the screens and phones use. Null when it is not such a GIF.
function read (d) {
  if (typeof d !== 'string' || !d.startsWith(HEAD) || d.length > HEAD.length + Math.ceil(FILE / 3) * 4) return null
  const t = d.slice(HEAD.length); if (!/^[A-Za-z0-9+/]+={0,2}$/.test(t)) return null
  const b = clean(b4a.from(t, 'base64')); return b && HEAD + b4a.toString(b, 'base64')
}

module.exports = { read, clean, FILE }
