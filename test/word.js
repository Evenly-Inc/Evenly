// Computers that share only a word can work out Mia's identity and her codes from it. Only for tests: real ones are random.
const fs = require('fs'); const os = require('os'); const path = require('path'); const b4a = require('b4a')
const Room = require('../core/room'); const c = require('../core/crypto')
module.exports = (word) => {
  const area = 'test-' + c.hex(c.hash('area', String(word))).slice(0, 10); const t0 = Date.now(); const seed = c.hash('test', String(word), 'mia'); const mia = c.identity(seed, '')
  const say = (s) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6) + ' s  ' + s)
  const until = async (what, f, s = 150) => { const t = Date.now(); for (;;) { const v = f(); if (v) { say(what); return v } if (Date.now() - t > s * 1000) throw Error('this did not happen within ' + s + ' seconds: ' + what); await new Promise(resolve => setTimeout(resolve, 200)) } }
  const secret = (n) => c.hex(c.hash('test code', String(word), n).subarray(0, 16))
  const code = (n) => 'EVENLY-' + b4a.toString(b4a.from(JSON.stringify([2, mia.id, secret(n), area, 'Mia'])), 'base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  const pic = (n) => 'data:image/jpeg;base64,' + Buffer.from(n.repeat(9000)).toString('base64')
  // The next identity that is made here is Mia's. Returns how to go back to normal.
  const asMia = () => { const real = c.random; let first = true; c.random = (n) => { if (first) { first = false; return seed } return real(n) }; return () => { c.random = real } }
  return { fs, os, path, Room, area, mia, secret, code, pic, say, until, asMia }
}
