const dgram = require('dgram')
const s = dgram.createSocket('udp4')
s.on('error', e => { console.error('UDP_ECHO_ERROR', e); process.exit(1) })
s.on('message', (m, r) => {
  console.log('UDP_ECHO_RECEIVED', m.toString(), r.address, r.port)
  if (m.toString() === 'evenly-private-udp-probe') s.send(Buffer.from('evenly-private-udp-reply'), r.port, r.address)
})
s.bind(48888, '127.0.0.1', () => console.log('UDP_ECHO_READY', JSON.stringify(s.address())))
