// Run with node test/preview.test.js after building the browser UI.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const http = require('node:http')
const os = require('node:os')
const path = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'evenly-preview-test-'))
const area = 'preview-test'
const profile = n => ({ n, age: 30, g: 'n', sk: 'x', want: 2, tags: [], job: '', q: 'Test?', bio: '', photos: [] })
let request = 0
const call = (api, cmd, ...args) => api.handle({ id: ++request, cmd, args })

async function until (description, check) {
  const deadline = Date.now() + 15000
  while (!check()) {
    assert(Date.now() < deadline, 'Timed out waiting for ' + description)
    await delay(50)
  }
}

async function join (host, guest) {
  await call(guest, 'signup', profile('Preview Guest'), area, host.room.invite())
  const id = guest.room.me.id
  await until('the invite request', () => host.room.state().circle.knocks.some(knock => knock.id === id))
  await call(host, 'accept', id)
  await until('both friends', () =>
    host.room.state().chats.some(chat => chat.fr && chat.id === id) &&
    guest.room.state().chats.some(chat => chat.fr && chat.id === host.room.me.id))
}

async function message (from, to, text) {
  await call(from, 'say', to.room.me.id, text)
  await until('the incoming chat message', () => to.room.state().chats.some(chat =>
    chat.id === from.room.me.id && chat.m.some(message => message.s === 't' && message.m === text)))
}

async function checkLoopback (api) {
  const dht = api.room.swarm.dht
  await dht.fullyBootstrapped()
  assert.equal(dht.address().host, '127.0.0.1')
}

async function replaceRoom (api, action, ...args) {
  const oldRoom = api.room
  const oldDht = oldRoom.swarm.dht
  await call(api, action, ...args)
  assert.notEqual(api.room, oldRoom)
  assert(oldRoom.closed)
  assert(oldDht.destroyed)
  if (action === 'move') await checkLoopback(api)
}

async function main () {
  process.argv[2] = '2'
  process.argv[3] = root
  const { net, apis } = await require('../tools/preview')
  const bootstrapCount = net.nodes.length
  const [host, guest] = apis
  try {
    assert(net.bootstrap.every(node => node.host === '127.0.0.1'))
    // Another website in the same browser may not give commands, also not under a name of its own.
    const post = (headers) => new Promise((resolve, reject) => { const q = http.request({ host: '127.0.0.1', port: 4100, path: '/cmd', method: 'POST', headers }, s => { s.resume(); resolve(s.statusCode) }); q.on('error', reject); q.end('{"id":0,"cmd":"state"}') })
    assert.equal(await post({ host: 'localhost:4100', origin: 'http://localhost:4100' }), 200)
    assert.equal(await post({ host: 'localhost:4100', origin: 'https://example.com' }), 403)
    assert.equal(await post({ host: 'localhost:4100', origin: 'null' }), 403)
    assert.equal(await post({ host: 'example.com:4100' }), 403)
    await call(host, 'signup', profile('Preview Host'), area)
    await join(host, guest)
    await Promise.all(apis.map(checkLoopback))
    await message(host, guest, 'Before moving')
    await replaceRoom(guest, 'move', 'preview-move-a')
    await replaceRoom(guest, 'move', 'preview-move-b')
    await message(guest, host, 'After moving twice')
    await replaceRoom(guest, 'erase')
    await join(host, guest)
    await checkLoopback(guest)
    await message(host, guest, 'After signing up again')
    await message(guest, host, 'Received after signing up again')
    assert.equal(net.nodes.length, bootstrapCount, 'The bootstrap network retains preview peers')
    console.log('preview: released replaced peers, kept DHTs on loopback, and delivered chats after reopening')
  } finally {
    await Promise.all(apis.map(api => api.room.close()))
    await net.destroy()
  }
}

const watchdog = setTimeout(() => { console.error('Preview test timed out'); process.exit(1) }, 60000)
main().catch(error => {
  console.error(error)
  process.exitCode = 1
}).finally(() => {
  clearTimeout(watchdog)
  fs.rmSync(root, { recursive: true, force: true })
  process.exit(process.exitCode || 0)
})
