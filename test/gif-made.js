// A tiny GIF for the tests: two pictures of 2 by 2, played for ever, with things in it that nobody needs to get.
const line = (s) => [s.length, ...Buffer.from(s)]
const bits = (codes) => { const o = []; let v = 0; let n = 0; for (const x of codes) { v |= x << n; n += 3; while (n >= 8) { o.push(v & 255); v >>= 8; n -= 8 } } if (n) o.push(v); return o }
const size = (w, h) => [w & 255, w >> 8, h & 255, h >> 8]
const frame = (px, { w = 2, h = 2, x = 0 } = {}) => { const d = bits([4, ...px, 5]); return [0x21, 0xf9, 4, 0, 20, 0, 0, 0, 0x2c, ...size(x, 0), ...size(w, h), 0, 2, d.length, ...d, 0] }
const HEAD = (w = 2, h = 2) => [...Buffer.from('GIF89a'), ...size(w, h), 0x80, 0, 0, 255, 0, 0, 0, 0, 255]; const LOOP = [0x21, 0xff, ...line('NETSCAPE2.0'), 3, 1, 0, 0, 0]
const COMMENT = [0x21, 0xfe, ...line('made by Anna at home'), 0]; const XMP = [0x21, 0xff, ...line('XMP DataXMP'), ...line('52.09, 5.12'), 0]
// One of almost 1.9 MB, close to the largest that may go: 470 pictures of noise, 64 by 64.
const big = () => {
  let seed = 5; const noise = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed >> 16 & 127 }; const all = [Buffer.from([...Buffer.from('GIF89a'), ...size(64, 64), 0xf6, 0, 0, ...Array.from({ length: 384 }, (_, i) => i % 256), ...LOOP])]
  for (let f = 0; f < 470; f++) { // clears its table before the codes grow longer than a byte, so every pixel takes one byte
    const d = []; for (let i = 0; i < 4096; i++) { if (i % 120 === 0) d.push(128); d.push(noise()) } d.push(129); const o = [0x21, 0xf9, 4, 0, 10, 0, 0, 0, 0x2c, 0, 0, 0, 0, ...size(64, 64), 0, 7]; for (let i = 0; i < d.length; i += 255) { const x = d.slice(i, i + 255); o.push(x.length, ...x) } all.push(Buffer.from([...o, 0]))
  }
  return Buffer.concat([...all, Buffer.from([0x3b])])
}
const A = frame([0, 1, 1, 0]); const B = frame([1, 0, 0, 1])
const url = (b) => 'data:image/gif;base64,' + Buffer.from(b).toString('base64')
module.exports = { big, frame, HEAD, LOOP, COMMENT, XMP, A, B, url, plain: [...HEAD(), ...LOOP, ...A, ...B, 0x3b], full: [...HEAD(), ...COMMENT, ...LOOP, ...XMP, ...A, ...COMMENT, ...B, 0x3b, 1, 2, 3] }
