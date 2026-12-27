// Temporary canary: private loopback DHT, no public bootstrap.
const createTestnet = require('hyperdht/testnet')
const fs = require('fs')
;(async () => {
  const net = await createTestnet(5)
  const port = net.bootstrap[0].port
  fs.writeFileSync('canary-peer-bootstrap.json', JSON.stringify([{host: '127.0.0.1', port}]))
  fs.writeFileSync('canary-android-bootstrap.json', JSON.stringify([{host: '10.0.2.2', port}]))
  console.log('private bootstrap bound to loopback port', port, 'all nodes', JSON.stringify(net.nodes.map(n => n.address())))
  process.on('SIGUSR1', () => console.log('DHT_STATS', JSON.stringify(net.nodes.map(n => n.stats))))
  process.on('SIGTERM', async () => { await net.destroy(); process.exit(0) })
})().catch(e => { console.error(e); process.exit(1) })
