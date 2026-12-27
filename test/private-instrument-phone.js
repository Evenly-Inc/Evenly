// Build-time-only diagnostics. The source is restored immediately after the debug APK build.
const fs = require('fs')
const p = 'core/phone.js'
let s = fs.readFileSync(p, 'utf8')
const old = "if (m.cmd === 'init') { if (!api) api = start({ dir: m.dir, swarm: doors(m.dir) }, out) }"
const replacement = `if (m.cmd === 'init') {
      const sw = doors(m.dir)
      out({ ev: 'error', data: 'CANARY_BOOTSTRAP ' + JSON.stringify(sw) })
      if (!api) api = start({ dir: m.dir, swarm: sw }, out)
      if (!sw.bootstrap || sw.bootstrap.length !== 1 || sw.bootstrap[0].host !== '10.0.2.2') out({ev:'error',data:'CANARY_DHT_FAIL missing private bootstrap'})
      else (async () => {
        const DHT = require('hyperdht'); const d = new DHT({ bootstrap: sw.bootstrap })
        try {
          const reply = await Promise.race([d.ping(sw.bootstrap[0]), new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 15000))])
          out({ev:'error',data:'CANARY_DHT_PING_OK ' + JSON.stringify({from:reply.from || null})})
        } catch(e) { out({ev:'error',data:'CANARY_DHT_FAIL ' + String(e)}) }
        finally { await d.destroy() }
      })()
    }`
if (!s.includes(old)) throw Error('phone init did not match pinned source')
fs.writeFileSync(p, s.replace(old, replacement))
