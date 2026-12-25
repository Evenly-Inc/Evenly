// Lists the native add-ons that the packed core needs, so Xcode embeds exactly those.
const fs = require('fs'); const path = require('path'); const dir = path.join(__dirname, '../ios/app')
const names = [...new Set(fs.readFileSync(path.join(dir, 'app.bundle'), 'latin1').match(/linked:([\w.-]+?)\.framework/g).map(s => s.slice(7, -10)))].sort()
for (const n of names) if (!fs.existsSync(path.join(dir, 'addons', n + '.xcframework'))) { console.error('Missing ' + n + '. Run npm run link:ios on a Mac first.'); process.exitCode = 1 }
fs.mkdirSync(path.join(dir, 'addons'), { recursive: true })
fs.writeFileSync(path.join(dir, 'addons/addons.yml'), 'targets:\n  Evenly:\n    dependencies:\n' + names.map(n => `      - framework: app/addons/${n}.xcframework\n`).join(''))
console.log(names.length + ' add-ons')
