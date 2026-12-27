// An invitation code has to survive other apps: broken lines, spaces, other dashes, layout signs, and text around it.
const assert = require('assert'); const c = require('../core/crypto'); const Code = require('../core/code'); const ok = (m) => console.log('  ok ', m)
const hex = (n) => c.hex(c.random(n)); const names = ['Mia', 'Zoë', 'Jan-Willem', '李小龙', '💛'.repeat(12), '', 'Łukasz O’Neil', 'x'.repeat(60)]
const every = (l, n, sep) => l.match(new RegExp('.{1,' + n + '}', 'g')).join(sep)
const ways = {
  'as it is': x => x, 'lines of 76': x => every(x, 76, '\n'), 'lines of 40, Windows': x => every(x, 40, '\r\n'), 'a space after every 4': x => every(x, 4, ' '), 'invisible spaces': x => every(x, 20, '\u200b'), 'soft hyphens': x => every(x, 11, '\u00ad'), 'long dashes': x => every(x, 30, '–'),
  'small letters': x => x.toLowerCase(), 'O for 0, l for 1': x => 'EVENLY' + x.slice(6).replace(/0/g, 'O').replace(/1/g, 'l'), 'bold and italics': x => '*_' + x + '_*', 'a quoted mail': x => every(x, 60, '\n> '), 'wide letters': x => x.replace(/[A-Z0-9]/g, y => String.fromCharCode(y.charCodeAt(0) + 0xfee0)), 'without EVENLY': x => x.slice(6), 'an old dash': x => x.replace('EVENLY', 'EVENLY-')
}
for (const name of names) for (const w in ways) {
  const id = hex(32); const s = hex(16); const until = 1000 * Math.floor(Date.now() / 1000 + Math.random() * 1e6); const x = Code.write(id, s, name, until); assert(/^EVENLY[0-9A-Z]+$/.test(x) && x.length < 200); const shown = Code.read(x).name; assert(name.startsWith(shown))
  for (const t of [ways[w](x), 'Join me on Evenly, an app for meeting people. No company:\n\n' + ways[w](x), ...(w === 'without EVENLY' ? [] : ['Hey! ' + ways[w](x) + ' See you there 2 night']), ways[w](x) + '\n']) if (w !== 'without EVENLY' || !t.startsWith('Join')) assert.deepStrictEqual(Code.read(t), { id, s, until, name: shown }, w + ': ' + t)
}
ok('a code is read whatever an app did to it')
let wrong = 0; for (let i = 0; i < 3000; i++) { const x = Code.write(hex(32), hex(16), 'Mia'); const k = 6 + Math.floor(Math.random() * (x.length - 7)); const y = x.slice(0, k) + (x[k] === 'A' ? 'B' : 'A') + x.slice(k + 1); if (Code.read(y)) wrong++; assert.strictEqual(Code.read(x.slice(0, k)), null) } assert.strictEqual(wrong, 0)
for (const t of ['', null, undefined, 'Evenly', 'Join me on Evenly, an app', 'EVENLY'.repeat(3000), '0'.repeat(20000), 'EVENLY' + 'Z'.repeat(200)]) assert.strictEqual(Code.read(t), null)
ok('a wrong or half code is never taken for a good one')
const b4a = require('b4a'); const before = 'Join me on Evenly:\n\nEVENLY-' + b4a.toString(b4a.from(JSON.stringify([2, hex(32), hex(16), 'utrecht', 'Mia'])), 'base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
assert.strictEqual(Code.read(before), null); assert(/older version/.test(Code.why(before, 'x'))); assert.strictEqual(Code.why('Join me on Evenly', 'x'), 'x'); assert.strictEqual(Code.why(Code.write(hex(32), hex(16), 'Mia').slice(0, 40), 'x'), 'x'); ok('an invitation from before says that it is old, and half a new one does not'); const t = Date.now(); Code.read('evenly0C'.repeat(2500)); assert(Date.now() - t < 500); ok('a long text does not tire the phone'); const v3 = 'EVENLY0C' + '0'.repeat(110); assert.strictEqual(Code.read(v3), null); assert.strictEqual(Code.why(v3, 'x').includes('older version'), true); assert.strictEqual(Code.why(v3.slice(0, 40), 'x'), 'x'); ok('and so does one from before codes had a last moment'); console.log('code: all passed'); process.exit(0)
