// A code works once, for 24 hours. Real peers on a local network: whoever comes too late hears why, and whom to ask.
const fs = require('fs'); const os = require('os'); const path = require('path'); const assert = require('assert'); const createTestnet = require('hyperdht/testnet')
const Room = require('../core/room'); const c = require('../core/crypto'); const R = require('../core/records'); const T = require('../core/trust'); const Code = require('../core/code')
T.RULE.wait = 0; R.BITS.p = 0; const ok = (m) => console.log('  ok ', m); const DAY = 864e5; let skew = 0; const rest = ms => new Promise(resolve => setTimeout(resolve, ms))
const until = async (what, f, ms = 30000) => { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw Error('timed out: ' + what); await rest(40) } }
const prof = (n) => ({ n, age: 30, g: 'w', sk: 'x', want: 0, tags: [1], job: '', q: 'Tea?', bio: '', photos: [] })

async function main () {
  const net = await createTestnet(10); const root = fs.mkdtempSync(path.join(os.tmpdir(), 'codes-')); const all = []
  const make = (n, off = () => 0) => { const r = new Room({ dir: path.join(root, n), now: () => Date.now() + skew + off(), fast: 6, swarm: { bootstrap: net.bootstrap }, onevent: (e, d) => { if (e === 'note') r.notes.push(d) } }); r.notes = r.notes || []; all.push(r); return r }
  const come = async (n, code) => { const r = make(n); await r.signup(prof(n), 'x1', code); return r }; const knocks = (r) => r.state().circle.knocks
  const Max = make('Max'); await Max.signup(prof('Max'), 'x1')

  const code = Max.invite(); assert(Math.abs(Code.read(code).until - Date.now() - DAY) < 5000); const Ann = await come('Ann', code); await until('Ann asks', () => knocks(Max).length === 1); assert.strictEqual(knocks(Max)[0].more, 0)
  const Bob = await come('Bob', code); await until('Bob hears', () => Bob.state().circle.late === 'used'); assert.deepStrictEqual(knocks(Max).map(k => k.id), [Ann.me.id]); assert.strictEqual(knocks(Max)[0].more, 1); assert.strictEqual(Bob.state().circle.by, 'Max'); ok('the first one asks. The second reads that the code was used, and I see that someone tried')
  assert(!Max.S.invites.some(i => i.asks?.some(a => a.who === Bob.me.id))); await Bob.close(); const Bob1 = make('Bob'); await Bob1.open(); assert.strictEqual(Bob1.state().circle.late, 'used'); await rest(500); assert(!Bob1._hand().length); ok('that stays after the app was closed, and the phone stops asking')
  Max.accept(Ann.me.id); await until('Ann in', () => Ann.inside()); assert(!Ann.state().circle.late)
  const Cas = await come('Cas', code); await until('Cas hears', () => Cas.state().circle.late === 'used'); assert.strictEqual(knocks(Max).length, 0); ok('also when the first one is in already')

  // Bob gets a new one, and comes in with the same profile.
  const next = Max.invite(); await assert.doesNotReject(Bob1.rejoin(next)); await Bob1.erase(true); const Bob2 = make('Bob'); await Bob2.signup(prof('Bob'), 'x1', next); await until('Bob asks', () => knocks(Max).some(k => k.id === Bob2.me.id)); Max.accept(Bob2.me.id); await until('Bob in', () => Bob2.inside()); await assert.rejects(Bob2.rejoin(Max.invite()), /already belong/); ok('with a new code they come in after all')

  // Too old: said at once by the phone that reads it, without anyone else.
  const late = Max.invite(); skew += DAY + R.SKEW + 60e3; assert.throws(() => Ann.whose(late), /too old.*Ask Max/); const Dee = make('Dee'); await assert.rejects(Dee.signup(prof('Dee'), 'x1', late), /24 hours/); assert(!Dee.S); assert.throws(() => Ann.addFriend(late), /too old/); assert(!Max.state().circle.codes.some(x => late.includes(x.k))); assert.throws(() => Max.inviteCode(Code.read(late).s.slice(0, 8)), /Make a new one/); ok('a code of more than a day does not work, and the phone says so before it asks')
  // A changed app uses it anyway. (It could also write an earlier date in its request. Then Max is asked, and can say no.)
  const Eve = make('Eve'); Eve._read1 = (x) => Code.read(x); await Eve.signup(prof('Eve'), 'x1', late); await until('Eve hears', () => Eve.state().circle.late === 'old'); assert(!knocks(Max).some(k => k.id === Eve.me.id)); ok('and the inviter does not even see someone who tries it anyway')
  // Used in time, while Max was away for days.
  const intime = Max.invite(); await Max.close(); const Fay = await come('Fay', intime); skew += 2 * DAY; const Max2 = make('Max'); await Max2.open(); await until('Fay asks', () => knocks(Max2).some(k => k.id === Fay.me.id)); assert(!Fay.state().circle.late); ok('whoever used it in time still counts, also when I open the app days later')
  // Max was away for more than a week. By then the phone of Ida has asked again, with a new date.
  const slow = Max2.invite(); await Max2.close(); const Ida = await come('Ida', slow); await until('Ida asked', () => Ida.S.claim.q); skew += 8 * DAY; await Ida._ask(); assert(Ida.S.claim.q.t > Date.now() + skew - 60e3 && Ida.S.claim.q.u < Ida.S.claim.q.t - 7 * DAY)
  const Max3 = make('Max'); await Max3.open(); Max3._doors(); assert(Max3.doors.has(Code.read(slow).s)); await until('Ida asks', () => knocks(Max3).some(k => k.id === Ida.me.id)); assert(!Ida.state().circle.late); ok('also after more than a week, when the phone has asked again')

  // Max says yes, but has to wait.
  const from = Max3.now() + 2 * DAY; const real = Max3.allowance; Max3.allowance = () => ({ total: 10, from }); Max3.accept(Fay.me.id); await until('Fay hears', () => Fay.state().circle.yes?.from === from); assert(!Fay.inside() && !Fay.state().circle.late); ok('a yes that has to wait is told, with the day')
  // Nobody else can say that a code was used.
  const tag = Fay.S.claim.q.tag; const lie = (id, x) => Fay._heardCode(c.sign({ k: 'code', t: Date.now(), tag, s: 'used', by: id.by, keys: id.keys, ...x }, id)); lie(Ann.me); lie({ ...Ann.me, keys: Max3.me.keys, by: Max3.me.by }); Fay._heardCode(null); Fay._heardCode({ k: 'code', tag }); assert(!Fay.S.claim.no); ok('only the one who made the code can say that')
  Max3.allowance = real; Max3._knocks(); await until('Fay in', () => Fay.inside()); assert.strictEqual(Fay.state().circle.yes, null)

  // A no: not told, dead for others, and it can be taken back.
  const no = Max3.invite(); const Gus = await come('Gus', no); await until('Gus asks', () => knocks(Max3).some(k => k.id === Gus.me.id)); Max3.refuse(Gus.me.id); const Hal = await come('Hal', no); await until('Hal hears', () => Hal.state().circle.late === 'used'); await rest(500); assert(!Gus.state().circle.late); Max3.unblock(Gus.me.id); await until('again', () => knocks(Max3).some(k => k.id === Gus.me.id)); assert(!knocks(Max3).some(k => k.id === Hal.me.id)); ok('after a no the code is dead for everyone else, the no is not told, and it can be taken back')

  for (const r of all) if (!r.closed) await r.close(); await net.destroy(); fs.rmSync(root, { recursive: true, force: true }); console.log('codes: all passed'); process.exit(0)
}
main().catch(e => { console.error(e); process.exit(1) })
