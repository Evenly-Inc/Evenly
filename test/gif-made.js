// A tiny GIF for the tests: two pictures of 2 by 2, played for ever, with things in it that nobody needs to get.
const line = (s) => [s.length, ...Buffer.from(s)]
const bits = (codes) => { const o = []; let v = 0; let n = 0; for (const x of codes) { v |= x << n; n += 3; while (n >= 8) { o.push(v & 255); v >>= 8; n -= 8 } } if (n) o.push(v); return o }
const size = (w, h) => [w & 255, w >> 8, h & 255, h >> 8]
const frame = (px, { w = 2, h = 2, x = 0 } = {}) => { const d = bits([4, ...px, 5]); return [0x21, 0xf9, 4, 0, 20, 0, 0, 0, 0x2c, ...size(x, 0), ...size(w, h), 0, 2, d.length, ...d, 0] }
const HEAD = (w = 2, h = 2) => [...Buffer.from('GIF89a'), ...size(w, h), 0x80, 0, 0, 255, 0, 0, 0, 0, 255]; const LOOP = [0x21, 0xff, ...line('NETSCAPE2.0'), 3, 1, 0, 0, 0]
const COMMENT = [0x21, 0xfe, ...line('made by Anna at home'), 0]; const XMP = [0x21, 0xff, ...line('XMP DataXMP'), ...line('52.09, 5.12'), 0]
const A = frame([0, 1, 1, 0]); const B = frame([1, 0, 0, 1])
const url = (b) => 'data:image/gif;base64,' + Buffer.from(b).toString('base64')
module.exports = { frame, HEAD, LOOP, COMMENT, XMP, A, B, url, plain: [...HEAD(), ...LOOP, ...A, ...B, 0x3b], full: [...HEAD(), ...COMMENT, ...LOOP, ...XMP, ...A, ...COMMENT, ...B, 0x3b, 1, 2, 3] }
