// Entry point inside the Android and iOS apps. Talks to the screen in lines of JSON.
/* global Bare */
const b4a = require('b4a')
const fs = require('fs')
const start = require('./api')
const { IPC } = Bare
// The well-known first addresses can be replaced by your own, one ["host:port", ...] list in bootstrap.json.
const doors = (dir) => { try { return { bootstrap: JSON.parse(fs.readFileSync(dir + '/bootstrap.json', 'utf8')) } } catch { return {} } }
let api = null; let failed = ''; let rest = b4a.alloc(0)
const out = (m) => IPC.write(b4a.from(JSON.stringify(m) + '\n'))
Bare.on('uncaughtException', (e) => out({ ev: 'error', data: String((e && e.stack) || e) }))
Bare.on('unhandledRejection', (e) => out({ ev: 'error', data: String((e && e.stack) || e) }))
IPC.on('data', (d) => {
  rest = b4a.concat([rest, d]); let i
  while ((i = rest.indexOf(10)) !== -1) {
    const line = b4a.toString(rest.subarray(0, i)); rest = rest.subarray(i + 1)
    let m; try { m = JSON.parse(line) } catch { continue }
    if (m.cmd === 'init') { if (!api) try { api = start({ dir: m.dir, swarm: doors(m.dir) }, out) } catch (e) { failed = String(e?.message || e); out({ ev: 'error', data: String(e?.stack || e) }) } } else if (m.cmd === 'sleep') { const done = () => out({ ev: 'asleep' }); if (api) api.room.suspend().then(done, done); else done() }
    else if (m.cmd === 'wake') api?.room.resume().catch(() => {})
    else if (m.cmd === 'calm') api?.calm(!!m.on)
    else if (api) api.handle(m); else if (failed) out({ re: m.id, err: failed }) // then the screen can say so
  }
})
