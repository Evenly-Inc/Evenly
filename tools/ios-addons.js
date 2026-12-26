// Lists the native add-ons that the packed core needs, so Xcode embeds exactly those.
const fs = require('fs'); const path = require('path'); const dir = path.join(__dirname, '../ios/app')
const names = [...new Set(fs.readFileSync(path.join(dir, 'app.bundle'), 'latin1').match(/linked:([\w.-]+?)\.framework/g).map(s => s.slice(7, -10)))].sort()
for (const n of names) if (!fs.existsSync(path.join(dir, 'addons', n + '.xcframework'))) { console.error('Missing ' + n + '. Run npm run link:ios on a Mac first.'); process.exitCode = 1 }
// The engine on iPhones cannot load modern modules. The app would compile, and close as soon as it opens.
const bundle = require('bare-bundle').from(fs.readFileSync(path.join(dir, 'app.bundle')))
const modern = [...bundle].filter(([k, d]) => /\.m?js$/.test(k) && /^\s*(import\s*[\w{*'"]|export\s+(\{|\*|default|const|function|class|let|var|async))/m.test(String(d))).map(([k]) => k)
if (modern.length) { console.error('These cannot run on an iPhone, see tools/vendor.js:\n  ' + modern.join('\n  ')); process.exit(1) }
fs.mkdirSync(path.join(dir, 'addons'), { recursive: true })
fs.writeFileSync(path.join(dir, 'addons/addons.yml'), 'targets:\n  Evenly:\n    dependencies:\n' + names.map(n => `      - framework: ${n}.xcframework\n`).join(''))
console.log(names.length + ' add-ons')
