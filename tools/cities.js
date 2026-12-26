// Builds ui/cities.js: every town over 5,000 people, assigned to a shared room about 40 km wide.
// While there are few people, a whole country can be one room, so they find each other. Splitting it later moves everyone in it.
const WHOLE = { NL: 'Netherlands' }
// Town data: GeoNames (CC BY 4.0) through the all-the-cities package.
const all = require('all-the-cities'); const fs = require('fs')
const rad = Math.PI / 180
const km = (a, b) => { const [x, y] = [a.loc.coordinates, b.loc.coordinates]; const s = Math.sin((y[1] - x[1]) * rad / 2) ** 2 + Math.cos(x[1] * rad) * Math.cos(y[1] * rad) * Math.sin((y[0] - x[0]) * rad / 2) ** 2; return 12742 * Math.asin(Math.sqrt(s)) }
const towns = all.filter(c => c.population >= 5000 && !/^PPLX$/.test(c.featureCode || '')).sort((a, b) => b.population - a.population || a.cityId - b.cityId)
const grid = new Map(); const cell = (lo, la) => lo + ':' + la; const hubs = []
const near = (c) => { const [lo, la] = c.loc.coordinates; const w = Math.min(180, Math.ceil(0.4 / Math.max(0.02, Math.cos(la * rad))) + 1); let best = null; let bd = 40; for (let i = -w; i <= w; i++) for (let j = -1; j <= 1; j++) for (const h of grid.get(cell(((Math.floor(lo) + i + 540) % 360) - 180, Math.floor(la) + j)) || []) { const d = km(c, h); if (d < bd) { bd = d; best = h } } return best }
for (const country in WHOLE) hubs.push({ cityId: country, name: WHOLE[country], country })
const room = (t) => WHOLE[t.country] ? hubs.findIndex(h => h.cityId === t.country) : near(t).h
for (const t of towns) if (!WHOLE[t.country] && !near(t)) { t.h = hubs.length; hubs.push(t); const [lo, la] = t.loc.coordinates; const k = cell(Math.floor(lo), Math.floor(la)); grid.set(k, [...(grid.get(k) || []), t]) }
const clean = (s) => s.replace(/[|\n]/g, ' ')
const out = { hubs: hubs.map(h => h.cityId + '|' + clean(h.name) + '|' + h.country).join('\n'), towns: towns.map(t => clean(t.name) + '|' + t.country + '|' + room(t)).join('\n') }
fs.writeFileSync(__dirname + '/../ui/cities.js', 'window.CITIES=' + JSON.stringify(out) + '\n')
console.log(hubs.length, 'rooms', towns.length, 'towns')
for (const n of ['Wageningen', 'Utrecht', 'Maastricht', 'Antwerpen', 'Berlin', 'Suva']) { const t = towns.find(x => x.name === n); if (t) console.log(n, '->', hubs[room(t)].name) }
