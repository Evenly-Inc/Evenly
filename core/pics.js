// Profile photos. They are shared between phones and checked by their hash, so it does not matter who gives one.
// This knows about files, hashes and lines to other phones, and nothing about people: whoever uses it says which photos count.
const fs = require('fs')
const path = require('path')
const c = require('./crypto')

const SIZE = 170 * 1024
const SPACE = 80 * 1024 * 1024 // most that other people's photos may take up here
const JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/

class Pics {
  // lines: the phones I can ask. send, later: how. store: false for a keeper, which passes photos on and keeps none.
  constructor ({ dir, store, lines, send, later }) {
    Object.assign(this, { dir: path.join(dir, 'pics'), store, lines, send, later })
    this.asked = new Map() // photo hash -> waiting requests
  }

  file (h) { return path.join(this.dir, h) }

  get (h) {
    if (!this.store) return null
    try { return fs.readFileSync(this.file(h), 'utf8') } catch { return null }
  }

  // False when it is not the photo it is said to be.
  keep (h, d) {
    if (typeof d !== 'string' || d.length > SIZE || !JPEG.test(d) || c.hex(c.hash('photo', d)) !== h) return false
    if (this.store) {
      fs.mkdirSync(this.dir, { recursive: true })
      fs.writeFileSync(this.file(h), d)
    }
    this._answer(h, d)
    return true
  }

  // My own photo, straight from the screen. Returns its hash.
  add (d) {
    const h = c.hex(c.hash('photo', String(d)))
    if (!this.keep(h, d)) throw Error('That photo could not be used.')
    return h
  }

  // From this phone, or from whichever phone nearby has it. con: the line of the phone that wants it, when it is not for me.
  find (h, con) {
    if (!c.isHex(h, 32)) return null
    const d = this.get(h); if (d) return d
    return new Promise(resolve => {
      const all = this.lines().filter(x => x !== con)
      const waiting = this.asked.get(h)
      if (waiting) waiting.push(resolve); else this.asked.set(h, [resolve])
      const next = () => {
        if (!this.asked.has(h)) return
        const some = all.splice(0, 3)
        if (!some.length) { this.later(15000, () => this._answer(h, null)); return }
        for (const x of some) this.send(x, con ? { a: 'want', h, on: 1 } : { a: 'want', h })
        this.later(4000, next)
      }
      next()
    })
  }

  // Throws away what nobody uses, and the oldest ones when there are too many. Mine always stay. Returns what was here.
  tidy (mine, used) {
    let have = []; try { have = fs.readdirSync(this.dir) } catch {}
    const files = have.map(h => { const s = fs.statSync(this.file(h)); return { h, size: s.size, t: s.mtimeMs } }).sort((a, b) => b.t - a.t)
    let size = 0
    for (const f of files) {
      size += f.size
      if (!mine.has(f.h) && (!used.has(f.h) || size > SPACE)) fs.unlinkSync(this.file(f.h))
    }
    return new Set(have)
  }

  _answer (h, d) {
    for (const done of this.asked.get(h) || []) done(d)
    this.asked.delete(h)
  }
}

module.exports = { Pics, JPEG }
