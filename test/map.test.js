// docs/architecture.md is a map of the code. This keeps the lists in it complete, so whoever reads it can trust it.
const assert = require('assert'); const fs = require('fs'); const path = require('path')
const root = path.join(__dirname, '..'); const read = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const all = (text, re) => [...new Set([...text.matchAll(re)].map(m => m[1]))]
const map = read('docs/architecture.md'); const core = fs.readdirSync(path.join(root, 'core')).filter(f => f.endsWith('.js'))
const room = read('core/room.js'); const code = ['room.js', 'sync.js', 'backup.js'].map(f => read('core/' + f)).join('\n')
const part = (title) => { const l = map.split(/^(?=##+ )/m).find(x => x.replace(/^#+ /, '').startsWith(title)); assert(l, 'docs/architecture.md has no part "' + title + '"'); return l }

const check = (what, names, title) => {
  assert(names.length, 'found no ' + what + ' in the code: this test looks in the wrong place')
  const text = part(title); const missing = names.filter(n => !new RegExp('`' + n + '`').test(text))
  assert(!missing.length, `docs/architecture.md, "${title}", does not mention this ${what}: ${missing.join(', ')}. Say in a few words what it is for.`)
  console.log('  ok  ' + names.length + ' × ' + what)
}
check('file in core', core, 'Core')
check('message', all(room + read('core/sync.js'), /\{ a: '(\w+)'/g), 'Between two phones')
check('kind of record', Object.keys(require('../core/records').TTL), 'The records')
check('kind of note', all(room, /\bnote\('(\w+)'/g), 'Between a screen and the core')
check('field in S', all(code, /(?:this\.S|\bS|\bR\.S|room\.S)\??\.(\w+)/g), 'What a phone keeps')
const heads = all(room, /\/\* -+ ([^:,*]+?)(?:[:,].*?)? -+ \*\//g).filter(h => h !== 'basics'); const gone = heads.filter(h => !part('Core').includes('| ' + h)); assert(!gone.length, 'docs/architecture.md, "Core", does not mention these headings of core/room.js: ' + gone.join(', ')); console.log('  ok  ' + heads.length + ' × heading in room.js')
const old = all(part('What a phone keeps').split('What is in `S`')[1] || '', /`(\w+)`/g).filter(f => !new RegExp('\\.' + f + '\\b').test(code) && !code.includes(f + ':'))
assert(!old.length, 'docs/architecture.md still mentions fields that are gone: ' + old.join(', '))
console.log('map: all passed')
