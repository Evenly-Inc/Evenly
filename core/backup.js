// A backup: one file with the account in it, locked with a password. No server and no public keys are involved.
// The key is made from the password with Argon2id, made slow on purpose, because whoever has the file can keep guessing.
// Nobody can open the file without the password, and nobody can bring the password back.
// In it: who you are, your profile and its photos, friends, chats without their photos, blocks and invitations.
// Not in it: the people in the area. The phone finds those again.
const sodium = require('sodium-universal')
const b4a = require('b4a')
const fs = require('fs')
const path = require('path')
const c = require('./crypto')

const OPS = 3; const MEM = 64 * 1024 * 1024 // as much work as a phone can do in a second or two
const HEX = /^[0-9a-f]+$/

function key (password, salt, ops, mem) {
  const out = b4a.alloc(sodium.crypto_secretbox_KEYBYTES)
  sodium.crypto_pwhash(out, b4a.from(String(password).normalize('NFKC').trim()), salt, ops, mem, sodium.crypto_pwhash_ALG_ARGON2ID13)
  return out
}

// The text of the file, made from a room that is in use.
function make (room, password) {
  if (!room.S) throw Error('There is no account to back up yet.')
  if (String(password || '').trim().length < 8) throw Error('Choose a password of at least 8 characters.')
  room.save(true)
  const pics = {}; for (const h of room.S.profile.ph || []) try { pics[h] = fs.readFileSync(path.join(room.dir, 'pics', h), 'base64') } catch {}
  // The words with a photo that opens once are as short-lived as the photo, so they stay out of the file too.
  const chats = {}; for (const id in room.S.chats) { const ch = room.S.chats[id]; chats[id] = { ...ch, m: ch.m.map(m => { if (!m.o || !m.c) return m; const { c: words, ...rest } = m; return rest }) } }
  const salt = c.random(sodium.crypto_pwhash_SALTBYTES)
  return JSON.stringify({ evenly: 'backup', v: 1, t: room.now(), salt: c.hex(salt), ops: OPS, mem: MEM, box: c.lock(key(password, salt, OPS, MEM), { S: { ...room.S, chats }, pics, t: room.now() }) })
}

// What is in a file, or null when the password is wrong or the file is damaged.
function read (text, password) {
  let f; try { f = JSON.parse(text) } catch { return null }
  if (!f || f.evenly !== 'backup' || f.v !== 1 || typeof f.box !== 'string' || !c.isHex(f.salt, sodium.crypto_pwhash_SALTBYTES)) return null
  if (!Number.isInteger(f.ops) || f.ops < 1 || f.ops > 10 || !Number.isInteger(f.mem) || f.mem < 8 * 1024 * 1024 || f.mem > 256 * 1024 * 1024) return null // a made-up file must not be able to tire the phone
  const d = c.unlock(key(password, c.unhex(f.salt), f.ops, f.mem), f.box)
  return d && d.S && d.S.v === 2 && typeof d.S.seed === 'string' ? d : null
}

// Is there an account in this folder? A file that is damaged is none: the app starts without it, and then a backup is the way back.
// A file that is there and can not be read may still be good, so nothing goes over it.
function account (dir) {
  let text; try { text = fs.readFileSync(path.join(dir, 'me.json'), 'utf8') } catch (e) { if (e.code === 'ENOENT') return false; throw Error('Something on this phone could not be read. Close Evenly, open it again and try once more.') }
  try { const S = JSON.parse(text); return !!S && typeof S === 'object' } catch { return false }
}

// Put a backup in a folder without an account. After this the app starts as usual.
function restore (dir, text, password, now = Date.now()) {
  if (account(dir)) throw Error('There is already an account on this phone.')
  const d = read(text, password); if (!d) throw Error('That did not work. Check the password and the file.')
  const { S, pics } = d; const chats = {}
  // The other side only goes along with a restart that is newer than what it knows. With a clock that is behind, it would not.
  if (Object.values(S.chats || {}).some(ch => ch.re > now) || d.t > now + 10 * 60e3) throw Error('The date or time on this phone is not right. Set it and try again.')
  // A code that was still open may have been used since. Drop them all, so that nobody can come in on one twice.
  S.invites = (S.invites || []).filter(i => i.who)
  S.restored = now
  // What the phone found out after an earlier backup does not count for this one: it asks around again.
  for (const f of ['read', 'answered', 'answeredAt', 'found', 'mine', 'mineT']) delete S[f]
  // Friends find my phone with this key. Someone who was a friend when the backup was made may not be one any more.
  S.nk = c.hex(c.random(16)); for (const f of Object.values(S.friends || {})) { delete f.g; delete f.pre; delete f.done; delete f.see }
  for (const g of Object.values(S.glances || {})) if (g.fr) delete g.said
  delete S.since // this phone starts collecting people again, a part each day
  // Every chat goes on with a fresh key and counts from the start. The numbers in the backup are from an earlier moment,
  // so with the old key messages would get lost, or a number would be used twice. The other side hears it in a letter.
  for (const [who, ch] of Object.entries(S.chats || {})) if (!ch.end) {
    if (S.friends?.[who]?.date && !S.friends[who].ok) delete S.friends[who] // becoming friends was only half done: both choose again
    delete ch.stay; delete ch.stayed; for (const i in ch.box) if (ch.box[i].body?.k === 'stay') delete ch.box[i]
    ch.old = [...(ch.old || []), ...(ch.ks || [])]; ch.ks = [c.hex(c.random(32))]; ch.in = 0; ch.re = now; ch.rs = 1; ch.again = {}; delete ch.gap
    if (Object.keys(ch.got || {}).length) ch.held = ch.got // came before its turn and was confirmed: read when the phone starts
    delete ch.got
    // What I wrote and was still on its way goes again, numbered from the start. If it did arrive, it comes twice. That is better than never.
    const wait = Object.keys(ch.box || {}).map(Number).sort((a, b) => a - b); const nr = new Map(wait.map((i, n) => [i, n])); const box = {}
    wait.forEach((i, n) => { box[n] = { t: now, body: ch.box[i].body } }); ch.box = box; ch.out = wait.length
    for (const x of ch.m || []) if (x.i !== undefined) { if (nr.has(x.i)) x.i = nr.get(x.i); else delete x.i }
  }
  fs.mkdirSync(path.join(dir, 'chats'), { recursive: true }); fs.mkdirSync(path.join(dir, 'pics'), { recursive: true })
  for (const id in S.chats || {}) { const { m, ...x } = S.chats[id]; chats[id] = x; if (HEX.test(id)) fs.writeFileSync(path.join(dir, 'chats', id), JSON.stringify(m || [])) }
  for (const h in pics || {}) if (HEX.test(h)) fs.writeFileSync(path.join(dir, 'pics', h), b4a.from(pics[h], 'base64'))
  // The account comes last and all at once. If this stops halfway, for example because the phone is full, it can be done again.
  const to = path.join(dir, 'me.json')
  try { fs.writeFileSync(to + '.tmp', JSON.stringify({ ...S, chats })); fs.renameSync(to + '.tmp', to) } catch (e) { try { fs.unlinkSync(to + '.tmp') } catch {} throw e }
}

module.exports = { make, read, restore }
