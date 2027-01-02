// Sends a large GIF in the real Android app, through its own page: from the page to the core, on the disk, and back to the page.
//   node test/gif-app.js PORT      PORT leads to the page of the app, see test/android.sh
const G = require('./gif-made'); const gif = G.big().toString('base64')
const step = async (gif) => {
  const until = async (what, f) => { for (let i = 0; i < 240; i++) { const v = f(); if (v) return v; await new Promise(resolve => setTimeout(resolve, 250)) } throw Error('not on the screen: ' + what + '. It says: ' + document.body.innerText.slice(0, 400)) }
  document.querySelector('#n-friends').click(); (await until('the chat', () => document.querySelector('#friends [id^="c-"]'))).click(); await until('the open chat', () => document.querySelector('#log'))
  const files = new DataTransfer(); files.items.add(new File([Uint8Array.from(atob(gif), x => x.charCodeAt(0))], 'cat.gif', { type: 'image/gif' })); const input = document.querySelector('#file'); input.files = files.files; input.dispatchEvent(new Event('change', { bubbles: true }))
  await until('the question before sending', () => document.querySelector('#pf')); const t = performance.now(); document.querySelector('#pf .row .b:not(.o)').click()
  const img = await until('the GIF in the chat', () => [...document.querySelectorAll('#log img')].find(i => i.naturalWidth === 64)); const ms = Math.round(performance.now() - t)
  // A phone with less movement, like the test phone, shows the first picture and a button to play it.
  const play = document.querySelector('#log [data-do="play"]'); if (play) { if (!img.src.startsWith('data:image/png')) throw Error('it moves on a phone with less movement'); play.click() }
  if (img.src !== 'data:image/gif;base64,' + gif) throw Error('another GIF came back'); return ms
}
async function main () {
  const page = (await (await fetch(`http://localhost:${process.argv[2]}/json`)).json()).find(p => p.webSocketDebuggerUrl && p.type === 'page'); if (!page) throw Error('the page of the app is not there')
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(Error('no connection to the page')) })
  const answer = new Promise(resolve => { ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id === 1) resolve(m) } }); ws.onclose = () => { console.error('the page went away'); process.exit(1) }
  ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: `(${step})(${JSON.stringify(gif)})`, awaitPromise: true, returnByValue: true } }))
  const { result, error } = await answer; if (error || result.exceptionDetails) throw Error(error?.message || result.exceptionDetails.exception?.description || result.exceptionDetails.text); console.log(`ok  a GIF of ${(gif.length * 3 / 4 / 2 ** 20).toFixed(1)} MB went to the core and back in ${result.result.value} ms`); process.exit(0)
}
setTimeout(() => { console.error('no answer from the page'); process.exit(1) }, 120e3).unref(); main().catch(e => { console.error(e.message); process.exit(1) })
