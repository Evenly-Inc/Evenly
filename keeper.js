#!/usr/bin/env node
// Optional: keep an area alive from any always-on computer (a laptop, a Raspberry Pi).
// A keeper has no profile and no special powers. It holds the same records a phone does,
// cannot read messages, and the network works without it. Anyone can run one.
const Room = require('./core/room'); const path = require('path'); const os = require('os'); const fs = require('fs')
global.window = {}; require('./ui/cities.js')
const want = process.argv.slice(2).join(' ').trim().toLowerCase()
const hubs = window.CITIES.hubs.split('\n').map(l => l.split('|'))
const town = window.CITIES.towns.split('\n').map(l => l.split('|')).find(t => t[0].toLowerCase() === want || (t[0] + ', ' + t[1]).toLowerCase() === want)
if (!town) { console.log('Usage: npm run keeper -- "Town" or "Town, NL"'); process.exit(1) }
const [id, name, cc] = hubs[+town[2]]; const dir = path.join(os.homedir(), '.evenly-keeper', id); fs.mkdirSync(dir, { recursive: true })
const room = new Room({ dir, keeper: true })
room.open(id).then(() => { console.log(`Keeping the ${name}, ${cc} area online. Press Ctrl+C to stop.`); setInterval(() => console.log(new Date().toLocaleTimeString(), room.conns.size, 'phones connected,', room.store.size, 'records'), 60e3) })
process.on('SIGINT', async () => { await room.close(); process.exit() })
