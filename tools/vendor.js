// The post-quantum signatures (@noble/post-quantum) are published as a modern JavaScript module. The engine on iPhones cannot
// load those: the app closes as soon as it opens. This makes one plain file of it, unchanged otherwise.
//   npm run vendor          make it again, after updating the library
//   npm run vendor -- check does the file still match the library?
const fs = require('fs'); const path = require('path'); const file = path.join(__dirname, '../core/vendor/ml-dsa.js'); const pkg = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, '../node_modules', n, 'package.json')))
const out = require('esbuild').buildSync({ stdin: { contents: "export { ml_dsa44 } from '@noble/post-quantum/ml-dsa.js'", resolveDir: path.join(__dirname, '..') }, bundle: true, write: false, format: 'cjs', platform: 'neutral', target: 'es2020', charset: 'utf8', legalComments: 'inline' }).outputFiles[0].text
const text = `// Made by tools/vendor.js. Do not edit. @noble/post-quantum ${pkg('@noble/post-quantum').version} and @noble/hashes ${pkg('@noble/hashes').version}, (c) Paul Miller, MIT licence.\n${out}`
if (process.argv[2] === 'check') { if (fs.readFileSync(file, 'utf8') !== text) { console.error('core/vendor/ml-dsa.js does not match the library. Run: npm run vendor'); process.exit(1) } console.log('vendor: matches the library') } else { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); console.log('core/vendor/ml-dsa.js', text.length) }
