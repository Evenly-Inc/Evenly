// A host selects their existing friends. Every pair still uses the original independent
// introduction protocol. This local journal is a UI guard, not a network idempotency key.
const Intro = (() => {
 // The per-pair journal is about 170 characters per pair. Bound local storage and
 // memory usage independently of social policy. Dispatch one pair at a time and yield.
 const MAX_PAIRS=5000,states=['pending','sending','queued','unknown'],id=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
 function plan(ids){
  if(!Array.isArray(ids)||ids.some(x=>!id(x)))throw Error('Choose your friends.');
  const sorted=[...new Set(ids)].sort();
  if(sorted.length<2)throw Error('Choose at least two friends.');
  if(sorted.length*(sorted.length-1)/2>MAX_PAIRS)throw Error('Too many introductions to track on this device. Choose fewer friends.');
  return sorted.flatMap((a,i)=>sorted.slice(i+1).map(b=>({a,b,status:'pending'})));
 }
 function recover(raw,owner){
  if(!raw||raw.v!==1||raw.owner!==owner||!Array.isArray(raw.pairs)||!raw.pairs.length||raw.pairs.length>MAX_PAIRS)return null;
  const seen=new Set(),members=new Set(),pairs=[];
  for(const p of raw.pairs){
   if(!p||!id(p.a)||!id(p.b)||p.a>=p.b||p.a===owner||p.b===owner||seen.has(p.a+':'+p.b))return null;
   // Old drafts recorded a distinct skip outcome. Count that request the same as a
   // successful one and keep unfinished or otherwise unconfirmed requests protected.
   let status=p.status;
   if(status==='skipped')status='queued';
   if(status==='sending'||status==='failed')status='unknown';
   if(!states.includes(status))return null;
   seen.add(p.a+':'+p.b);members.add(p.a);members.add(p.b);
   pairs.push({a:p.a,b:p.b,status});
  }
  // Do not accept a journal with missing or fabricated extra pair combinations.
  if(members.size*(members.size-1)/2!==pairs.length)return null;
  if(raw.round!==undefined&&(typeof raw.round!=='string'||!/^intro-[0-9a-f]{32}-[1-9][0-9]*$/.test(raw.round)))return null;
  return raw.round===undefined?{v:1,owner,pairs}:{v:1,owner,round:raw.round,pairs};
 }
 function counts(batch){return Object.fromEntries(states.map(s=>[s,batch.pairs.filter(p=>p.status===s).length]));}
 // Only known terminal results can be retired; an uncertain pair remains visible.
 function complete(batch){return batch.pairs.every(p=>p.status==='queued');}
 async function run(batch,{save,request,continue:canContinue,update}){
  // Save before sending. If saving fails, do not issue that request.
  for(const p of batch.pairs){
   if(p.status!=='pending')continue;
   if(!canContinue())break;
   p.status='sending';
   try{save(batch)}catch(e){p.status='pending';throw e}
   update();
   // The core acknowledges both eligible cases the same way. A rejected or lost
   // reply cannot tell us whether the core got far enough to send either request.
   try{await request(p.a,p.b);p.status='queued'}catch{p.status='unknown'}
   save(batch);update();
   // An error may have occurred after one or both sends. Never automatically retry it or
   // start another pair on a potentially broken connection. The rest remain untouched.
   if(p.status==='unknown')break;
   await new Promise(resolve=>setTimeout(resolve,0));
  }
 }
 return {MAX_PAIRS,plan,recover,counts,complete,run};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Intro;
