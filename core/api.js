// The one door between a screen and the core. Used by Android, iOS and the desktop preview.
const Room = require('./room'); const Backup = require('./backup')
const CMDS = ['here', 'signup', 'edit', 'hello', 'look', 'glance', 'answer', 'pass', 'say', 'react', 'read', 'wrap', 'endSoon', 'goOn', 'stay', 'photo', 'unphoto', 'once', 'shot', 'photoData', 'img', 'skip', 'unskip', 'more', 'hide', 'unhide', 'block', 'unblock', 'warn', 'setPrefs', 'invite', 'inviteCode', 'whose', 'uninvite', 'addFriend', 'unfriend', 'refriend', 'notfriend', 'accept', 'refuse', 'digits', 'checked', 'introduce', 'meet', 'nomeet']

module.exports = function start (opts, out) {
  let room = null; let calm = false
  const make = () => { room = new Room({ ...opts, onevent: (ev, data) => out({ ev, data }) }); room.calm(calm); return room }
  make()
  const ready = room.S ? room.open() : Promise.resolve()
  ready.catch(e => out({ ev: 'error', data: e.message }))
  return {
    get room () { return room },
    calm (on) { calm = on; room.calm(on) }, // nobody looks at the app, but it stays connected
    async handle (m) {
      const reply = (x) => out({ re: m.id, ...x })
      try {
        if (m.cmd === 'state') { await ready; out({ ev: 'state', data: room.state() }); return reply({ ok: null }) }
        if (m.cmd === 'erase') { await room.erase(); make(); out({ ev: 'state', data: room.state() }); return reply({ ok: null }) }
        if (m.cmd === 'rejoin') { const { profile, city } = room.S; await room.rejoin(m.args[0]); await room.erase(true); make(); await room.signup(profile, m.args[1] || city, m.args[0]); return reply({ ok: null }) }
        if (m.cmd === 'move') { if (await room.prepareMove(m.args[0])) { await room.close(); make(); await room.open() } return reply({ ok: null }) }
        // One explicit structured read-only reply; leave existing string/null commands unchanged.
        if (m.cmd === 'searchMessages') {
          if (!Array.isArray(m.args) || m.args.length < 2 || m.args.length > 4) throw Error('Invalid search arguments.')
          await ready
          return reply({ ok: room.searchMessages(...m.args) })
        }
        // A backup: a locked text to keep somewhere else, and putting one back on a phone without an account.
        if (m.cmd === 'backup') { await ready; return reply({ ok: Backup.make(room, m.args[0]) }) }
        if (m.cmd === 'restore') {
          if (room.S) throw Error('There is already an account on this phone.')
          Backup.restore(opts.dir, String(m.args[0]), m.args[1], (opts.now || Date.now)()); await room.close(); make(); await room.open(); out({ ev: 'state', data: room.state() }); return reply({ ok: null })
        }
        if (!CMDS.includes(m.cmd)) throw Error('Unknown command')
        const v = await room[m.cmd](...(m.args || []))
        reply({ ok: typeof v === 'string' ? v : null })
      } catch (e) { reply({ err: e.message }) }
    }
  }
}
