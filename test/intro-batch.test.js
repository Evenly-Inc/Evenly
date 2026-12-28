const assert = require('node:assert/strict')
const Intro = require('../ui-src/intro')
const id = n => n.toString(16).padStart(64,'0')
const owner = id(99999)
const batch = n => ({v:1,owner,pairs:Intro.plan(Array.from({length:n},(_,i)=>id(i+1)))})
const snapshot = b => JSON.parse(JSON.stringify(b))
const calls = []
const asyncHooks = (extra={}) => ({save:()=>{},request:async(a,b)=>{calls.push([a,b])},continue:()=>true,update:()=>{},...extra})

async function main(){
 assert.equal(Intro.plan([id(2),id(1),id(1)]).length,1)
 assert.equal(batch(3).pairs.length,3)
 assert.equal(batch(10).pairs.length,45)
 assert.equal(batch(11).pairs.length,55)
 assert.equal(batch(100).pairs.length,4950)
 assert.throws(()=>batch(101),/track on this device/)
 assert.throws(()=>Intro.plan([id(1),'invalid']),/Choose your friends/)
 assert.throws(()=>Intro.plan([id(1)]),/at least two/)
 const b=batch(11),saveLog=[]
 await Intro.run(b,asyncHooks({save:x=>saveLog.push(snapshot(x))}))
 // Eleven friends must complete all 55 distinct pairs without a manual checkpoint.
 assert.equal(calls.length,55)
 assert.equal(Intro.counts(b).queued,55);assert.equal(Intro.counts(b).pending,0)
 assert.equal(new Set(calls.map(x=>x.join(':'))).size,55)
 assert.equal(saveLog[0].pairs[0].status,'sending')
 assert(Intro.complete(b));assert.equal(saveLog.at(-1).pairs.at(-1).status,'queued')
 await Intro.run(b,asyncHooks());assert.equal(calls.length,55)

 const c=batch(3),attempts=[]
 await Intro.run(c,asyncHooks({request:async(a,b)=>{attempts.push([a,b]);throw Error('Choose two of your friends.')}}))
 assert.deepEqual(Intro.counts(c),{pending:2,sending:0,queued:0,unknown:1})
 const restarted=Intro.recover(snapshot(c),owner)
 await Intro.run(restarted,asyncHooks({request:async(a,b)=>{attempts.push([a,b])}}))
 assert.deepEqual(attempts,c.pairs.map(p=>[p.a,p.b]))
 assert.deepEqual(Intro.counts(restarted),{pending:0,sending:0,queued:2,unknown:1})
 assert(!Intro.complete(restarted))
 const prior=batch(3);prior.pairs[0].status='sending';prior.pairs[1].status='queued'
 const recovered=Intro.recover(snapshot(prior),owner)
 assert.equal(recovered.pairs[0].status,'unknown');assert.equal(recovered.pairs[1].status,'queued');assert(!Intro.complete(recovered))
 assert.equal(Intro.recover(prior,id(38)),null)
 const round='intro-'+'a'.repeat(32)+'-1'
 assert.equal(Intro.recover({...prior,round},owner).round,round)
 assert.equal(Intro.recover({...prior,round:'bad journal identity'},owner),null)
 const duplicate=snapshot(prior);duplicate.pairs[1]=duplicate.pairs[0];assert.equal(Intro.recover(duplicate,owner),null)
 const omitted=snapshot(prior);omitted.pairs.pop();assert.equal(Intro.recover(omitted,owner),null)
 const self=snapshot(prior);self.pairs[0].b=owner;assert.equal(Intro.recover(self,owner),null)
 let sent=0;const d=batch(2)
 await assert.rejects(Intro.run(d,asyncHooks({save:()=>{throw Error('Storage full')},request:async()=>{sent++}})),/Storage full/)
 assert.equal(sent,0);assert.equal(d.pairs[0].status,'pending')
 // A successful bridge call followed by storage failure must leave the persisted
 // request uncertain on restart, never automatically retry it or dispatch later pairs.
 const afterSend=batch(3);let persisted,saveCalls=0,afterCalls=0;
 await assert.rejects(Intro.run(afterSend,asyncHooks({save:x=>{if(++saveCalls===2)throw Error('Storage full');persisted=snapshot(x)},request:async()=>{afterCalls++}})),/Storage full/)
 assert.equal(afterCalls,1);assert.equal(persisted.pairs[0].status,'sending')
 const afterRecover=Intro.recover(persisted,owner);assert.equal(afterRecover.pairs[0].status,'unknown');assert(!Intro.complete(afterRecover));assert.equal(Intro.counts(afterRecover).pending,2)
 const legacy=batch(3)
 legacy.pairs[0].status='queued'
 legacy.pairs[1].status='skipped';legacy.pairs[2].status='failed'
 const migrated=Intro.recover(legacy,owner)
 assert.deepEqual(migrated.pairs.map(p=>p.status),['queued','queued','unknown'])
 assert(!Intro.complete(migrated))
 await Intro.run(migrated,asyncHooks({request:async()=>assert.fail('Legacy results must never be replayed')}))
 const e=batch(3);let stop=false
 await Intro.run(e,asyncHooks({continue:()=>!stop,request:async()=>{sent++;stop=true}}))
 assert.equal(sent,1);assert.equal(Intro.counts(e).pending,2);assert(!Intro.complete(e))
 await Intro.run(e,asyncHooks());assert(Intro.complete(e))
 console.log('intro-batch: unique pairs, 55-pair continuous dispatch, explicit recovery, storage failures, legacy migration, account isolation and stop passed')
}
main().catch(e=>{console.error(e);process.exitCode=1})
