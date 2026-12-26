// Desktop preview: several real people on one computer, each with their own screen.
//   node tools/preview.js        ->  http://localhost:4100, 4101, ...
// Uses a private local network, never the public one.
const http = require('http'); const fs = require('fs'); const path = require('path'); const os = require('os')
const start = require('../core/api'); const DHT = require('hyperdht'); const createTestnet = require('hyperdht/testnet')
const N = +(process.argv[2] || 3); const root = process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), 'evenly-preview-'))
module.exports = (async () => {
  const net = await createTestnet(10); const apis = []
  for (let i = 0; i < N; i++) {
    const subs = new Set(); const out = (m) => { for (const s of subs) s.write('data: ' + JSON.stringify(m) + '\n\n') }
    // Hyperswarm owns this DHT and destroys it when the room closes. Keep
    // only bootstrap nodes in the testnet so it cannot retain closed rooms.
    const swarm = { get dht () { return new DHT({ bootstrap: net.bootstrap, host: '127.0.0.1', ephemeral: true }) } }
    const api = start({ dir: path.join(root, 'p' + i), swarm }, out); apis.push(api)
    http.createServer((q, s) => {
      // Another website in the same browser can also reach this address. Only the preview itself may give commands.
      const mine = ['localhost', '127.0.0.1'].map(h => h + ':' + (4100 + i)); if (!mine.includes(q.headers.host) || (q.headers.origin && !mine.includes(q.headers.origin.replace('http://', '')))) { s.writeHead(403); return s.end() }
      if (q.url === '/events') { s.writeHead(200, { 'content-type': 'text/event-stream' }); subs.add(s); q.on('close', () => subs.delete(s)); s.write(': hi\n\n'); return }
      if (q.url === '/cmd' && q.method === 'POST') { let b = ''; q.on('data', d => { b += d }); q.on('end', () => { api.handle(JSON.parse(b)); s.end() }); return }
      const f = q.url === '/cities.js' ? 'cities.js' : 'index.html'
      s.writeHead(200, { 'content-type': f.endsWith('js') ? 'text/javascript' : 'text/html; charset=utf-8' }); s.end(fs.readFileSync(path.join(__dirname, '../ui', f)))
    }).listen(4100 + i, '127.0.0.1')
    console.log('http://localhost:' + (4100 + i))
  }
  return { net, apis }
})()
