const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),last=a=>a[a.length-1];
const TAGS=['cooking','live music','hiking','film','books','board games','dancing','cycling','gardening','photography','travel','football','art','baking','running','dogs','cats','theatre','sailing','climbing','gaming','languages','volunteering','science'];
const WANT=['Someone to build a life with','A date','Just a chat'],HUE=['#a3164f','#b8481a','#8a2f6b','#7a3b12','#c22f45','#5d2148'];

/* the door to the core */
let S=null,seq=0;const wait={};let ONCE=null; // the one photo that opens once and is being opened or is open: only it may end the protection
const native=window.EvenlyNative?m=>window.EvenlyNative.post(m):window.webkit&&webkit.messageHandlers&&webkit.messageHandlers.core?m=>webkit.messageHandlers.core.postMessage(m):null;
const send=m=>{const s=JSON.stringify(m);return native?native(s):fetch('/cmd',{method:'POST',body:s})};
const ask=(cmd,...args)=>new Promise((y,n)=>{const id=++seq;wait[id]=[y,n];send({id,cmd,args})});
const tell=(cmd,...args)=>ask(cmd,...args).catch(e=>toast(e.message));
// The bridge echoes opaque IDs, and a reply can outlive its document. Scope
// introduction and journal-erase replies to this document without changing other IDs.
const introDocument=(()=>{try{return Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('')}catch{return null}})();
let introSequence=0,introAbort=null;
const introId=()=>`intro-${introDocument}-${++introSequence}`;
const introCommand=(cmd,...args)=>new Promise((resolve,reject)=>{
 const id=introId(),abort=()=>finish(reject,Error('No response')),timer=setTimeout(abort,15000);
 let settled=false;
 function finish(reply,value){
  if(settled)return;
  settled=true;clearTimeout(timer);delete wait[id];
  if(introAbort===abort)introAbort=null;
  reply(value);
 }
 wait[id]=[value=>finish(resolve,value),error=>finish(reject,error)];
 if(cmd==='introduce')introAbort=abort;
 try{const sent=send({id,cmd,args});if(!native)sent.then(r=>{if(!r.ok)abort()},abort)}catch{abort()}
});
window.fromCore=m=>{if(typeof m=='string')m=JSON.parse(m);if(m.re){const w=wait[m.re];delete wait[m.re];if(w)m.err?w[1](Error(m.err)):w[0](m.ok)}else if(m.ev=='state'){const first=!S,was=S&&S.me;S=m.data;if(was?.id&&was.id!==S.me?.id)introReset();if(first||!was!=!S.me){U.ed=null;route()}else render();askNear()}else if(m.ev=='note')note(m.data);else if(m.ev=='error')console.error(m.data)};
if(!native){const e=new EventSource('/events');e.onmessage=x=>window.fromCore(x.data);e.onopen=()=>send({id:++seq,cmd:'state'})}
window.insets=(t,b)=>{const s=document.documentElement.style;s.setProperty('--sat',t+'px');s.setProperty('--sab',b+'px')};

const U={tab:'find',cur:null,draft:{},ed:null,step:0,city:null,find:'',ranks:true,stay:false,icon:{},gone:{},undo:[],pics:{}};
try{Object.assign(U,JSON.parse(localStorage.getItem('ui')||'{}'))}catch{}
const keep=()=>{try{localStorage.setItem('ui',JSON.stringify({ranks:U.ranks,draft:U.draft,stay:U.stay,icon:U.icon,area:U.area,near:U.near}))}catch{}};
let tt,tgo;function toast(m,go){$('toast').textContent=m;tgo=go;clearTimeout(tt);tt=setTimeout(()=>$('toast').textContent='',4500)}
$('toast').onclick=()=>{const g=tgo;$('toast').textContent='';if(g){if($('dlg').open)$('dlg').close();g()}};
function note(d){const n=d.name,c=()=>toChat(d.who);if((d.kind=='message'||d.kind=='photo')&&U.tab=='chat'&&U.cur==d.who)return;if(d.kind=='glance'){U.matched=d.who;return render()}
 const f=()=>go('friends'),m={intro:[`${n} wants you to meet ${d.other}`,f],knock:[`${n} used your code. Is it who you think?`,f],friend:[`You and ${n} are friends now`,c],in:['You’re in',()=>go(S.me.sk=='x'?'friends':'find')],reach:[`Through ${n}, ${d.n} ${d.n==1?'person':'people'} came within reach`,()=>go('find')],code:[`${d.why=='old'?'That code is too old.':'That code was already used.'} Ask ${esc(d.n)} for a new one`,f],noroom:[d.days>0?`Someone used your code. You can let them in ${d.days==1?'tomorrow':'in '+d.days+' days'}`:'Someone used your code, but your invitations for this month are used up',f],hello:[`${n} answered your question`,()=>go('find')],answered:[`${n} answered you`,c],message:[`${n}: new message`,c],photo:[`${n} sent you a photo`,c],passed:[`${n} read your message and passed`],expired:[`${n} didn’t get to your message`],ended:[`${n} ended your chat`,c]}[d.kind];if(m)toast(...m)}
function put(el,html){if(el._h===html)return;el._h=html;const f=document.activeElement,id=f&&el.contains(f)&&f.id,v=id&&f.value,a=id&&f.selectionStart,b=id&&f.selectionEnd;el.innerHTML=html;pics(el);if(id&&$(id)){const e=$(id);if(v&&e.tagName!='BUTTON'&&e.value!==v)e.value=v;e.focus({preventScroll:true});try{if(a!=null)e.setSelectionRange(a,b)}catch{}}}

/* photos come from this phone or from other phones, so they fill in when they arrive */
const passed=()=>`${S.passed.map(p=>`<div class="it">${av(p)}<div style="flex:1"><h3>${esc(p.n)}, ${p.age}</h3></div><button class="link" data-do="again" data-i="${p.id}" style="color:var(--main)">Show again</button></div>`).join('')}<p class="s">They stay off your cards until you choose Show again. Nobody else sees this list.</p>`;
// A photo that opens once is never loaded into the chat itself.
const ans=()=>S.inbox.filter(h=>h.card).length; // answers whose card really comes
function onceOr(m){if(!m.o||m.wait)return im(m.p,'photoData');if(m.s=='m')return m.o==2?'Photo that opens once. Opened.':'Photo that opens once. Not opened yet.';return m.o==2?'Photo that opened once. It is gone.':`<button class="link" data-do="once" data-i="${m.p}" data-sec="${m.sec||''}">Photo that opens once${m.sec?`, for ${m.sec} seconds`:''}. Tap to open it.</button>`}
// While such a photo is open the phone blocks screenshots where it can (Android). Where it can not (iPhone), the app hears of one and tells the sender.
const secure=on=>{try{if(window.EvenlyNative&&EvenlyNative.secure)EvenlyNative.secure(!!on);else if(window.webkit&&webkit.messageHandlers&&webkit.messageHandlers.secure)webkit.messageHandlers.secure.postMessage(on?'1':'')}catch{}};
window.shot=()=>{if(U.once)tell('shot',U.once)};
function im(h,kind='img'){
 const photo=U.pics[h];
 const size=photo?.width?` width="${photo.width}" height="${photo.height}"`:'';
 return `<img alt="" data-h="${h}" data-k="${kind}"${photo?` src="${photo.src}"${size}`:' hidden'}>`;
}
function pics(el){el.querySelectorAll('img[data-h]:not([src])').forEach(i=>{
 const h=i.dataset.h;
 if(U.pics[h]===0)return;
 U.pics[h]=0;
 ask(i.dataset.k,h).then(async d=>{
  if(!/^data:image\/jpeg;base64,/.test(d||'')){delete U.pics[h];return}
  const photo={src:d};
  const chatPhoto=i.dataset.k=='photoData';
  if(chatPhoto){
   // Reserve the photo's size before revealing it, including on later renders.
   const image=new Image();
   image.src=d;
   await image.decode();
   photo.width=image.naturalWidth;
   photo.height=image.naturalHeight;
  }
  const log=chatPhoto&&!$('chat').hidden&&$('log');
  const follow=log&&atChatBottom(log);
  U.pics[h]=photo;
  document.querySelectorAll(`img[data-h="${h}"]`).forEach(x=>{
   if(chatPhoto){x.width=photo.width;x.height=photo.height}
   x.src=photo.src;
   x.hidden=false;
  });
  if(follow)log.scrollTop=log.scrollHeight;
 }).catch(()=>{delete U.pics[h]});
})}
const hue=id=>HUE[parseInt(String(id).slice(0,4),16)%HUE.length||0],av=p=>`<span class="av" style="background:${hue(p.id)}">${esc((p.n||'?')[0])}${p.ph&&p.ph[0]?im(p.ph[0]):''}</span>`;
const common=p=>p.tags.filter(t=>S.me.tags.includes(t)).map(t=>TAGS[t]).filter(Boolean),opens=()=>S.chats.filter(c=>!c.end&&!c.fr).length,nm=p=>esc(p.n)+(p.age?', '+p.age:'')
,far=(n,k)=>n<2?'You know each other':n==2?(k>1?`Friend of ${k} of your friends`:'Friend of a friend'):n<99?n+' handshakes away':'';
const HEART='<svg class="ic" viewBox="0 0 24 24"><path d="M12 20S4 15 4 9.500A4.300 4.300 0 0112 7.500 4.300 4.300 0 0120 9.500C20 15 12 20 12 20z"/></svg>',CROSS='<svg class="ic" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';

const HL='M11.400 20.500C6 16.500 2 13 2 8.600A5.300 5.300 0 0 1 11.400 5.500Z',HR='M12.600 20.500C18 16.500 22 13 22 8.600A5.300 5.300 0 0 0 12.600 5.500Z',halves=(v='0 0 24 24')=>`<svg viewBox="${v}" aria-hidden="true"><path class="l" d="${HL}"/><path class="r" d="${HR}"/></svg>`,calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches,rnd=(a,b)=>a+Math.random()*(b-a);
const pulse=()=>`<div class="pulse" aria-hidden="true"><i></i><i></i>${av(S.me)}</div>`;

/* discover */
const deck=()=>{const l=S.people.filter(p=>!U.gone[p.id]);if(U.top){const i=l.findIndex(p=>p.id==U.top);if(i>0)l.unshift(l.splice(i,1)[0])}return l};
const busy=p=>p.w?`${p.w} ${p.w>1?'people':'person'} waiting`:'Nobody waiting';
function odds(p){const why=[p.w?`${p.w} ${p.w>1?'people wrote':'person wrote'} before you`:'nobody else is waiting for an answer'],c=common(p);why.push(p.done>=3?`${p.n} answers ${p.a} in 100 messages`:'it’s too early to say how often they answer');if(c.length)why.push(`you both like ${c.join(' and ')}`);if(p.want==S.me.want)why.push('you want the same thing');const s=why.join(', ');
 return[p.done<3?(p.w<2?'Good moment to write':'Could go either way'):p.odds>=.45?'Likely to answer':p.odds>=.22?'Could go either way':'A long shot today',s[0].toUpperCase()+s.slice(1)+'.']}
const facts=p=>`<div class="sig"><div><b>${p.w}</b>waiting for an answer</div><div><b>${p.o}</b>open chats</div><div><b>${p.st}</b>chats started this week</div><div><b>${p.done>=3?p.a+'%':'New'}</b>${p.done>=3?'of messages answered':'here'}</div></div>`;
const chips=p=>{const c=common(p);return`<span class="${p.w>=4?'hot':''}">${busy(p)}</span>${c.length?`<span class="ok">${c.length} in common</span>`:''}<span>${far(p.steps,p.kb)}</span>`};
const live=p=>{const o=odds(p);return`<h2>How busy ${esc(p.n)} is</h2>${facts(p)}<div class="odds"><h3>${o[0]}</h3><p class="s">${esc(o[1])}</p></div>`};
const pcard=(p,under)=>`<div class="card${under?' under':''}" ${under?'aria-hidden="true"':`id="card" data-id="${p.id}"`}><div class="st l">Like</div><div class="st n">Pass</div>
 <div class="ph first" style="background-color:${hue(p.id)}"><div class="no">${esc(p.n[0])}</div>${p.ph[0]?im(p.ph[0]).replace('<img','<img style="position:absolute;top:0;left:0"'):''}<div class="cap"><h2>${esc(p.n)}, ${p.age}</h2>${p.job?`<p>${esc(p.job)}</p>`:''}<div class="chips" ${under?'':'id="chips"'}>${chips(p)}</div></div></div>
 ${under?'':`${p.warned?'<div class="info"><p class="warn">Someone in your network had a bad experience with this person.</p></div>':''}${p.ans?`<div class="info ans"><p class="s">${esc(p.n)} answered your question</p><p class="s">${esc(S.me.q)}</p><p class="quote">${esc(p.ans)}</p><p class="s">Like ${esc(p.n)} or write back, and you can chat. Pass, and this goes away.</p></div>`:''}<div class="info" id="live">${live(p)}</div>${p.bio?`<div class="info"><p class="s">About me</p><p class="quote">${esc(p.bio)}</p></div>`:''}${p.ph[1]?`<div class="ph more">${im(p.ph[1])}</div>`:''}<div class="info"><p class="s">Ask me, or answer this</p><p class="quote">${esc(p.q)}</p></div>${p.ph[2]?`<div class="ph more">${im(p.ph[2])}</div>`:''}<div class="info"><p class="s">Hoping for</p><p class="quote">${WANT[p.want]}</p><div class="tags">${p.tags.map(t=>`<span class="${S.me.tags.includes(t)?'y':''}">${TAGS[t]||''}</span>`).join('')}</div></div>${p.ph.slice(3).map(h=>`<div class="ph more">${im(h)}</div>`).join('')}<div class="info end"><button class="link" data-do="rep" data-i="${p.id}">Block ${esc(p.n)}</button></div>`}</div>`;
// Phones refuse what comes from the future, so with the wrong time nearly nothing arrives. Say it where people look for it.
const long=ms=>{const m=Math.round(Math.abs(ms)/6e4),h=Math.round(m/60),d=Math.round(h/24);return m<90?m+' minutes':h<36?h+' hours':d+' days'};
const clock=()=>(S.net&&S.net.off?`<p class="warn">The time on this phone is about ${long(S.net.off)} ${S.net.off>0?'behind':'ahead of'} the phones around you. Set the date and time to automatic in your phone’s settings. Until then, people and messages can stay away.</p>`:'')+wifi();
// Android 17 without permission: two phones on one Wi-Fi never meet unless a third one passes things on. Say it where someone waits for a connection.
const wifi=()=>S.net&&!S.net.peers&&noWifi()&&(U.tab=='find'||U.tab=='friends'&&!S.circle.inside)?`<p class="warn">Is your friend on the same Wi-Fi? Your phones can’t reach each other there yet. If Android doesn’t ask, allow “Nearby devices” for Evenly in your phone’s settings.</p><button class="link" data-do="near">Allow phones on the same Wi-Fi</button>`:'';
const used=C=>`${C.late=='old'?'This code is too old. A code works for 24 hours.':'This code was already used.'} Ask ${esc(C.by||'your friend')} for a new one. Your profile stays the same.`;
// They said yes, but are new themselves, or have no invitation left. Their phone knows the day.
const almost=C=>C.yes?`${esc(C.by||'Your friend')} said yes. ${C.yes.from?`You get in from ${esc(new Date(C.yes.from).toLocaleString(undefined,{weekday:'long',hour:'numeric',minute:'2-digit'}))}, when both your phones are online.`:'You get in as soon as their phone can let someone in.'} Nobody has to say yes again.`:'';
let looked;function find(){const l=deck(),p=l[0],d=$('deck');$('undo').style.visibility=U.undo.length?'visible':'hidden';
 const C=S.circle;
 if(!p){U.top=null;if(C.late)return put(d,`<div class="none">${pulse()}<h1>You need a new invitation</h1><p>${used(C)}</p><button class="b" data-do="enter">Enter a new code</button></div>`);if(!C.inside)return put(d,`<div class="none">${pulse()}<h1>Almost in</h1>${clock()}${C.yes?`<p>${almost(C)}</p>`:`<p>Ask ${esc(C.by||'your friend')} to open Evenly and say yes to you. Your phones have to meet once, and then you’re in.</p><p class="s">Did they say yes already? If they are new too, you’ll get in when their phone is online after their first day. They don’t have to say yes again.</p>`}<p class="s">${S.net.peers?'Connected, waiting for their phone':'Not connected to anyone yet'}</p></div>`);
 if(S.me.sk=='x')return put(d,`<div class="none"><h1>Dating is off</h1><p>Turn it on to see people who also want to date, with friends in common. Until then, nobody sees you here.</p><button class="b" data-do="date">Turn on dating</button></div>`);
 if(C.alone&&!S.others)return put(d,`<div class="none">${pulse()}<h1>Your circle starts here</h1><p>Evenly grows from friend to friend. Invite someone, and through them you’ll meet people neither of you knows yet.</p><button class="b" data-do="invite">Invite a friend</button><button class="link" data-do="enter">I got an invitation</button></div>`);
 return put(d,`<div class="none">${pulse()}${clock()}${U.swiped&&!S.eligible&&S.others?`<h1>You’ve seen everyone who fits</h1><p>Come back later, or widen your settings.</p><button class="b" data-do="filters">Change who you see</button>`:S.others&&!S.eligible?`<h1>No match with your settings</h1><p>${S.others>1?`There are ${S.others} people`:'There is 1 person'} of your circle in this area. Whom you look for and how far have to fit for both of you. Ages only count for whom you see yourself.</p><button class="b" data-do="filters">Change who you see</button>`:S.net.peers?'<h1>Nobody new nearby</h1><p>Nobody else has a profile in this area yet.</p>':'<h1>Looking for people</h1><p>Evenly lives on the phones of the people who use it. For two phones to find each other the first time, both need the app open, and at least one should be on Wi-Fi.</p>'}<button class="b o" data-do="invite">Invite a friend</button>${S.passed.length?'<button class="link" data-do="passed">People you passed</button>':''}<p class="s">${U.area?esc(U.area)+' area. ':''}${S.net.peers?`Connected to ${S.net.peers} ${S.net.peers>1?'phones':'phone'}`:'Not connected to anyone yet'}</p></div>`)}
 const top=p.id+'|'+(l[1]?l[1].id:'')+'|'+[p.ph,p.bio,p.q,p.ans,p.tags,p.warned,p.steps,p.kb,p.n,p.age,p.job,p.want].join('|');
 if(U.top!=p.id||d._k!=top){if(drag)return;U.top=p.id;d._k=top;d._h=null;put(d,(l[1]?pcard(l[1],1):'')+pcard(p)+`<div id="acts"><button class="c" data-do="pass" aria-label="Pass">${CROSS}</button><button class="msg" id="mb" data-do="write"></button><button class="c like" data-do="like" aria-label="Like">${HEART}</button></div>`);clearTimeout(looked);looked=setTimeout(()=>{if(U.top==p.id&&U.tab=='find')ask('look',p.id).catch(()=>{})},1500)}
 else{put($('live'),live(p));put($('chips'),chips(p))}
 $('mb').textContent=p.ans?'Answer back':'Answer'}
function leave(dir,fn){U.swiped=1;const c=$('card'),id=c&&c.dataset.id;if(!id)return;c.classList.add('go');c.style.transform=`translateX(${dir*130}%) rotate(${dir*14}deg)`;setTimeout(()=>{U.gone[id]=1;U.top=null;fn(id);render()},calm()?0:240)}
// hearts fly up from the button after a like
function burst(){if(calm())return;for(let i=0;i<9;i++){const e=document.createElement('span');e.className='fly logo';e.innerHTML=halves();e.style.cssText=`--x:${rnd(-150,60)}px;--y:${rnd(-330,-120)}px;--a:${rnd(-50,50)}deg;animation-delay:${i*25}ms`;$('find').append(e);setTimeout(()=>e.remove(),1300)}}
let drag=null;const D=$('deck');
D.addEventListener('pointerdown',e=>{if(e.target.closest('button')||!e.target.closest('#card'))return;drag={x:e.clientX,y:e.clientY,id:e.pointerId,on:0}});
D.addEventListener('pointermove',e=>{if(!drag||e.pointerId!=drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y,c=$('card');if(!drag.on){if(Math.abs(dx)<12||Math.abs(dx)<Math.abs(dy))return;drag.on=1;try{c.setPointerCapture(e.pointerId)}catch{}}drag.dx=dx;c.style.transform=`translateX(${dx}px) rotate(${dx/26}deg)`;$('acts').style.setProperty('--go',Math.max(-1,Math.min(1,dx/95)));c.querySelector('.l').style.opacity=Math.max(0,Math.min(1,dx/90));c.querySelector('.n').style.opacity=Math.max(0,Math.min(1,-dx/90))});
const drop=e=>{if(!drag)return;const{dx=0,on}=drag,c=$('card');drag=null;if(!on||!c)return;if(e.type=='pointerup'&&Math.abs(dx)>95)return act[dx>0?'like':'pass']();c.classList.add('go');c.style.transform='';$('acts').style.setProperty('--go',0);c.querySelectorAll('.st').forEach(x=>x.style.opacity=0);setTimeout(()=>c.classList.remove('go'),300)};
D.addEventListener('dragstart',e=>e.preventDefault());D.addEventListener('pointerup',drop);D.addEventListener('pointercancel',drop);

/* sheets */
const sheet=(h,c='')=>{const d=$('dlg');d.className=c;d._h=null;put(d,h);if(!d.open)d.showModal();d.scrollTop=0},shut=()=>{if(introView())U.introStop=true;$('dlg').close()};
$('dlg').addEventListener('click',e=>{if(e.target==$('dlg'))shut()});$('dlg').addEventListener('close',()=>{U.bk=null;U.bkpw='';if(CROP){URL.revokeObjectURL(CROP.u);CROP=null;put($('dlg'),'')}if(U.introRunning&&!introView())U.introStop=true}); // a password that was typed for a backup does not stay around
function match(id){const p=S.chats.find(c=>c.id==id).p;const half=x=>`<span>${esc((x.n||'?')[0])}${x.ph&&x.ph[0]?im(x.ph[0]):''}</span>`;sheet(`<div class="conf" aria-hidden="true">${calm()?'':Array.from({length:36},()=>`<i style="left:${rnd(0,100)}%;--a:${rnd(-900,900)}deg;animation-delay:${rnd(.35,1.6)}s"></i>`).join('')}</div><div class="g"><div class="duo">${half(S.me)}${half(p)}</div><h1>You like each other</h1><p>Say something to ${esc(p.n)}. They asked: “${esc(p.q||'')}”</p><button class="b w" data-do="chat" data-i="${id}">Write to ${esc(p.n)}</button><button class="link" data-do="shut">Keep looking</button></div>`,'match')}

/* chats */
// A chat with a friend is also a chat: once someone wrote, it is in the list here too. Friends keeps the list of people.
const wrote=c=>c.m.some(m=>m.s!='n');
function chats(){const on=S.chats.filter(c=>!c.end&&!c.fr),old=S.chats.filter(c=>c.end),fresh=on.filter(c=>!wrote(c)),talk=S.chats.filter(c=>!c.end&&wrote(c)),n=talk.length;
 put($('chats'),`<h1>Chats</h1>${clock()}${fresh.length?`<section><h2>New matches</h2><div class="fresh">${fresh.map(c=>`<button id="c-${c.id}" data-do="chat" data-i="${c.id}"><span class="ring">${av(c.p)}</span><span>${esc(c.p.n)}</span></button>`).join('')}</div></section>`:''}${ans()?`<section><h2>Answers to your question</h2><p>${ans()==1?'One person':ans()+' people'} answered your question. Their card${ans()==1?' comes':'s come'} first in Dating, with the answer on it. Like them or write back, and you can chat.</p><button class="b" data-do="tofind">Look at ${ans()==1?'the card':'the cards'}</button></section>`:''}
 <section><h2>Your chats</h2>${n?talk.map(li).join(''):`<p class="s">${fresh.length?'Pick a new match and say something.':ans()?'Someone answered your question. Look at their card in Dating.':S.me.sk=='x'?'When you or a friend writes, the chat appears here.':'When you or a friend writes, or you and someone like each other, the chat appears here.'}</p>`}</section>
 ${S.sent.length?`<section><h2>You answered their question</h2>${S.sent.map(s=>`<div class="it">${av({...s.p,id:s.id})}<div><h3>${esc(s.p.n)}, ${s.p.age}</h3><p class="s">Your answer is on your card for them</p></div></div>`).join('')}</section>`:''}${old.length?`<section><h2>Ended</h2>${old.map(li).join('')}</section>`:''}`)}
const OKAY=' <svg class="ck" viewBox="0 0 24 24" role="img" aria-label="Checked"><circle cx="12" cy="12" r="11"/><path d="M7 12.500l3.500 3.500L17 9"/></svg>';
const li=(c,x)=>{const m=last(c.m)||{};x=typeof x=='string'?x:'';return`<button class="it" id="c-${c.id}" data-do="chat" data-i="${c.id}">${c.live&&!c.end?`<span class="on">${av(c.p)}</span>`:av(c.p)}<div><h3>${nm(c.p)}${c.sure?OKAY:''}</h3><p class="s">${x&&!(c.un&&m.s=='t')?x:m.p?'Photo':esc(m.m||'')}</p></div>${c.un&&!c.end?'<span class="dot" role="img" aria-label="New"></span>':''}</button>`};
const atChatBottom=log=>log.scrollHeight-log.clientHeight-log.scrollTop<=1;
// The keyboard makes the log lower. Someone who was reading the latest messages keeps seeing them.
const followSize=log=>{let h=log.clientHeight;new ResizeObserver(()=>{if(log.clientHeight&&log.scrollHeight-h-log.scrollTop<=1)log.scrollTop=log.scrollHeight;h=log.clientHeight||h}).observe(log)};
function chat(){const c=S.chats.find(c=>c.id==U.cur);if(!c){$('chat')._id=null;return put($('chat'),'')}if(c.un)tell('read',c.id);const p=c.p,l=last(c.m)||{},k=c.id+(l.t||0)+(l.m||l.p||''),opened=U.seen==null,grew=U.seen!=k;U.seen=k;
 if(!$('log')||$('chat')._id!=c.id+c.end+c.sure){$('chat')._id=c.id+c.end+c.sure;$('chat')._h=null;put($('chat'),`<div class="hd"><button class="rnd" data-do="back" aria-label="Back"><svg class="ic" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button class="it" style="padding:0;flex:1" data-do="who">${av(p)}<div><h3>${nm(p)}${c.sure?OKAY:''}</h3><p class="s" id="cs"></p></div></button><button class="link" data-do="more">More</button></div><div id="log" aria-live="polite"></div>${c.end?'':`<form id="cf"><button type="button" class="rnd" data-do="pick" aria-label="Send a photo"><svg class="ic" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="9" cy="11" r="1.800"/><path d="M5 18l5-4 3 2 3-3 4 4"/></svg></button><input type="text" id="ci" maxlength="5000" aria-label="Message" autocomplete="off" placeholder="Message" value="${esc(U.draft['c'+c.id]||'')}"><button class="b">Send</button></form>`}`);followSize($('log'))}
 $('cs').textContent=c.end?'Ended':c.live?'Online':'Offline. They’ll get it later';
 const log=$('log'),scroll=log.scrollTop;
 const follow=opened||grew&&l.s=='m'||(grew||!log._gap!=!c.gap)&&atChatBottom(log);log._gap=c.gap;
 // The first retained message can move when the core drops older rows from its window.
 const first=`[data-message="${c.more}"]`;
 const oldTop=!follow&&c.m.length?log.querySelector(first)?.offsetTop:undefined;
 put(log,(c.more?`<button class="link" id="older" data-do="older" style="align-self:center">Older messages</button>`:'')+c.m.map((m,i)=>`<p data-message="${c.more+i}" class="${m.s}${m.wait?' wait':''}">${m.p?onceOr(m):esc(m.m)}</p>${m.wait&&m.p&&!m.out?`<p class="n mine">Not sent yet. ${m.old?`A photo that opens once only goes to the newest Evenly, and ${esc(c.p.n)} has an older one.`:`It goes when ${esc(c.p.n)} is online.`} <button class="link" data-do="unphoto" data-i="${m.p}">Cancel this photo</button></p>`:''}`).join('')+(c.m.some(m=>m.wait&&(!m.p||m.out))?'<p class="n">Faded messages are still on their way.</p>':'')+(c.gap?'<p class="n">An earlier message from them is still on its way.</p>':'')+(U.photo&&U.photo.who==c.id&&!c.end?`<p class="n">Your photo is ready.<span style="display:flex;gap:16px;justify-content:center;flex-wrap:wrap;margin:6px 0"><button class="link" data-do="sendpic">Send it</button><button class="link" data-do="sendonce">Send to open once</button><button class="link" data-do="sendonce" data-i="3">Once, for 3 seconds</button><button class="link" data-do="sendonce" data-i="10">Once, for 10 seconds</button><button class="link" data-do="nopic">Don’t send</button></span>Once means: ${esc(c.p.n)} can open it one time, and then it is gone from both phones. Someone can still take a picture of their screen with another phone.</p>`:''));
 if(follow)log.scrollTop=log.scrollHeight;
 else if(oldTop!==undefined)log.scrollTop=scroll+log.querySelector(first).offsetTop-oldTop;
}

/* friends */
function friends(){const C=S.circle,on=S.chats.filter(c=>c.fr&&!c.end),wait=[...new Set([...C.adds,...C.waiting])],n=S.within,k=S.me.prefs.steps;
 put($('friends'),`<h1>Friends</h1>${clock()}${C.inside?`<div class="row" style="padding-top:16px"><button class="b" style="flex:1" data-do="invite">Invite or add</button><button class="b o" style="flex:1" data-do="enter">Enter a code</button></div>
 <p class="s" style="padding-top:10px"${S.back&&S.back.wait?' hidden':''}>${C.wait>0?`You can invite new people ${C.wait==1?'from tomorrow':`in ${C.wait} days`}. Friends who are already on Evenly can be added now.`:C.left?`You can let in ${C.left} new ${C.left==1?'person':'people'}. Adding someone who is already here doesn’t use one up.`:'You have used your invitations. You get 10 new ones every month. Friends who are already here can still be added.'}</p>`:C.late?`<p style="padding-top:12px">${used(C)}</p><button class="b" data-do="enter">Enter a new code</button>`:`<p style="padding-top:12px">Almost in. ${almost(C)||`Ask ${esc(C.by||'your friend')} to open Evenly and say yes to you. If they did and they are new too, you’ll get in when their phone is online after their first day. They don’t have to say yes again.`} After that you can add friends.</p>`}
 ${S.back&&S.back.wait?'<p class="warn" style="margin-top:14px">Your backup is back. Evenly is checking with other phones what changed since. Until that is done you can’t let new people in. It can take up to three days.</p>':''}
 ${S.back&&S.back.lost.length?`<section><h2>Friends from after your backup</h2>${S.back.lost.map(k=>`<div class="req"><div class="it" style="padding:0">${av(k)}<div><h3>${esc(k.n)}</h3><p class="s">Became your friend after the backup was made</p></div></div><div class="row"><button class="b" data-do="refriend" data-i="${k.id}">Friends again</button><button class="b o" data-do="notfriend" data-i="${k.id}">No</button></div></div>`).join('')}<p class="s">The chat with them starts again.</p></section>`:''}
 ${C.knocks.length?`<section><h2>${C.knocks.length>1?'These people':'This person'} used your code</h2>${C.knocks.map(k=>`<div class="req"><div class="it" style="padding:0">${av(k)}<div><h3>${nm(k)}</h3><p class="s">${k.yes?`Gets in ${C.wait==1?'tomorrow':C.wait?`in ${C.wait} days`:'when you have a new invitation'}`:k.nw?'New on Evenly':'Already on Evenly'}</p></div></div>${k.more?'<p class="warn">Someone else tried this code too. Only let in the one you gave it to.</p>':''}${k.yes?'':`<div class="row"><button class="b" data-do="yes" data-i="${k.id}">Yes, I know them</button><button class="b o" data-do="nope" data-i="${k.id}">No</button></div>`}</div>`).join('')}<p class="s">Not sure? Call them first. Anyone can pick a name and a photo.</p></section>`:''}
 ${C.intros.length?`<section><h2>Introductions</h2>${C.intros.map(k=>`<div class="req"><div class="it" style="padding:0">${av(k)}<div><h3>${nm(k)}</h3><p class="s">${esc(k.by)} brings you together${k.ok?' and checked them':''}</p></div></div><div class="row"><button class="b" data-do="meet" data-i="${k.id}">Become friends</button><button class="b o" data-do="nomeet" data-i="${k.id}">No, thanks</button></div></div>`).join('')}</section>`:''}
 <section>${on.length?on.map(c=>li(c,c.mut?`Knows ${c.mut} of your friends`:c.via?`Met through ${esc(c.via)}`:'').replace('id="c-','id="f-')).join('')+(on.length>1?`<button class="b o" data-do="intro">Introduce friends</button><p class="s">Friends who also know each other make your group stronger: someone known by several of you is hard to fake.</p>`:''):'<p class="s">No friends here yet.</p>'}${wait.map(w=>`<div class="it"><span class="av" style="background:var(--soft)">${esc(w[0]||'?')}</span><div><h3>${esc(w)}</h3><p class="s">Waiting until your phones meet</p></div></div>`).join('')}</section>
 ${C.inside&&S.me.sk!='x'?`<section><h2>Your reach</h2><p>${n[k-1]?`${n[k-1]} ${n[k-1]==1?'person':'people'} you could meet`:'Nobody you could meet yet'} ${k>6?'in your whole circle':`within ${k} handshakes`}.</p>${reach(k)}<p class="s">A friend is 1 handshake away, their friends are 2. Every new friendship, yours or theirs, changes this by itself.</p><button class="b o" data-do="filters">Change how far you look</button></section>`:''}
 ${C.codes.length?`<section><h2>Codes nobody used yet</h2>${C.codes.map(c=>`<div class="it"><div><h3>Made ${ago(c.t)}</h3><p class="s">Works for one person, until ${new Date(c.t+864e5).toLocaleString(undefined,{weekday:'long',hour:'numeric',minute:'2-digit'})}</p></div><button class="link" data-do="reshare" data-i="${c.k}" style="color:var(--main)">Send</button><button class="link" data-do="uncode" data-i="${c.k}">Cancel</button></div>`).join('')}</section>`:''}`)}
const ago=t=>{const d=Math.floor((Date.now()-t)/864e5);return d<1?'today':d==1?'yesterday':d+' days ago'};
const reach=k=>{const n=S.within,m=Math.max(1,n[6]);return`<div class="rc" role="img" aria-label="People within reach at each distance">${[2,3,4,5,6,7].map(i=>`<div class="${i<=k?'y':''}"><b>${n[i-1]}</b><i style="height:${Math.round(6+64*n[i-1]/m)}px"></i><span>${i>6?'All':i}</span></div>`).join('')}</div>`};

/* profile form */
const MIN_QUESTION_LENGTH=3;
const blank=()=>({n:'',age:'',g:null,sk:null,want:null,tags:[],job:'',q:'',bio:'',photos:[]});
const seg=(k,v,o,c='')=>`<div class="opts ${c}" role="group">${o.map(([x,t])=>`<button type="button" id="e-${k}-${x}" data-set="${k}" data-v="${x}" aria-pressed="${v===x}">${t}</button>`).join('')}</div>`;
// The box for a friend's message. The phone reads the code in it by itself, whatever else came along.
const reads=()=>!!(window.EvenlyNative&&EvenlyNative.paste||window.webkit&&webkit.messageHandlers&&webkit.messageHandlers.paste||navigator.clipboard&&navigator.clipboard.readText);
const box=(id,v='')=>`${reads()?'<button type="button" class="b w" data-do="paste">Paste your friend’s message</button>':''}<label for="${id}">${reads()?'Or put it here':'Paste your friend’s message'}<textarea id="${id}" rows="3" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="EVENLY…">${esc(v)}</textarea></label><p id="cs" aria-live="polite" style="font-weight:650">${esc(U.by?'Invitation from '+U.by:'')}</p>`;
const place=()=>$('dlg').open&&$('ec')||$('code');
async function look(){const e=place();if(!e)return '';const t=e.value;let by='',m='';if(t.trim())try{by=await ask('whose',t)}catch(x){m=x.message}if((e.isConnected?e:$(e.id)||e).value!==t)return m;U.by=by;if($('cs'))$('cs').textContent=by?'Invitation from '+by:m;return m||(by?'':'Paste your friend’s message first.')}
window.pasted=t=>{const e=place();if(!e)return;if(!t)return toast('Nothing to paste yet. Copy your friend’s message first.');e.value=t;if(e.id=='code')U.code=t;e.blur();look()};
// Someone shared a message with this app.
window.shared=t=>{if(!S){U.shared=t;return}if(S.me){act.enter();return window.pasted(t)}if(!U.ed)join();U.solo=0;U.step=0;U.code=t;if($('code'))$('code').value=t;render();look()};
const F={code:()=>`${box('code',U.code||'')}<p class="s">You join through someone you know. That keeps fake accounts out, and it’s how you reach the friends of their friends.</p><button type="button" class="link" style="justify-self:start;color:var(--main)" data-do="nocode">I don’t have one, start a new circle</button>`,
 basics:e=>`<div class="two"><label for="i-n">First name<input type="text" id="i-n" data-in="n" maxlength="24" autocomplete="off" value="${esc(e.n)}"></label><label for="i-age">Age<input type="number" id="i-age" data-in="age" inputmode="numeric" min="18" max="120" value="${esc(e.age)}"></label></div><label for="i-job">What you do<input type="text" id="i-job" data-in="job" maxlength="40" value="${esc(e.job)}"></label>`,
 who:e=>`<h3>I want to date</h3>${seg('sk',e.sk,[['w','Women'],['m','Men'],['a','Everyone'],['x','Not dating now']])}<p class="s">People who date see each other on the cards. Not dating now? Then nobody sees you there, and you can still chat with friends. You can change this at any time.</p><h3>I am</h3>${seg('g',e.g,[['w','A woman'],['m','A man'],['n','Non-binary']])}`,
 want:e=>seg('want',e.want,WANT.map((t,j)=>[j,t]),'v'),
 photos:e=>`<div class="pg">${e.photos.map((d,j)=>`<div>${d.length>64?`<img alt="Photo ${j+1}" src="${d}">`:im(d)}<button type="button" class="x" data-do="unpic" data-i="${j}" aria-label="Remove photo ${j+1}">×</button></div>`).join('')}${e.photos.length<9?`<button type="button" class="add" data-do="addpic"><svg class="ic" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Add a photo</button>`:''}</div>`,
 tags:e=>`<div class="opts">${TAGS.map((t,j)=>`<button type="button" id="t-${j}" data-tag="${j}" aria-pressed="${e.tags.includes(j)}">${t}</button>`).join('')}</div>`,
 words:e=>`<label for="i-bio">About you<textarea id="i-bio" data-in="bio" rows="4" maxlength="1000">${esc(e.bio)}</textarea></label><label for="i-q">A question for people who write to you<input type="text" id="i-q" data-in="q" maxlength="120" placeholder="What’s worth staying up late for?" value="${esc(e.q)}"></label>`,
 town:()=>`<label for="town">Town<input type="text" id="town" autocomplete="off" value="${esc(U.find)}"></label><div id="cl"></div>${U.city?`<p>You’ll meet people in the ${esc(U.city.name)} area.</p>`:'<p class="s">Your phone’s location is never used.</p>'}`,
 last:()=>`<p>Your name, age, area, photos and answers are copied to phones of other people nearby. The copies expire 14 days after you were last here. Only your name and your list of friends stay for up to a year, so that your friends stay connected while you’re away.</p><p>Likes stay secret until they’re returned. Chats are encrypted.</p><p>Everyone came in through someone, but nobody has checked who people are. Meet in a public place, tell a friend, and never send money.</p>`};
const CHECK={code:look,basics:e=>!e.n.trim()?'Add your first name.':!(+e.age>=18)?'You need to be 18 or older.':+e.age>120?'Check your age.':'',who:e=>!e.g?'Choose what you are.':!e.sk?'Choose who you want to date, or “Not dating now”.':'',want:e=>e.want==null?'Choose one.':'',photos:e=>e.photos.length||e.sk=='x'?'':'Add at least one photo.',tags:()=>'',words:e=>e.q.trim().length<MIN_QUESTION_LENGTH&&e.sk!='x'?'Write a question.':'',town:()=>U.city?'':'Choose your town from the list.',last:()=>''};
const ALL=[['code','Who invited you?'],['basics','Who are you?'],['who','Who would you like to meet?'],['want','What are you hoping for?'],['photos','Add your photos'],['tags','What do you like?'],['words','In your own words'],['town','Where do you live?'],['last','Before you go in']],steps=()=>ALL.filter(x=>!(x[0]=='code'&&U.solo)&&!(U.ed&&U.ed.sk=='x'&&['want','tags','words'].includes(x[0])));
const clean=e=>{
 const q=e.q.trim();
 return {n:e.n.trim(),age:Math.floor(+e.age),g:e.g,sk:e.sk,want:e.want==null?2:e.want,tags:e.tags,job:e.job.trim(),q:q.length<MIN_QUESTION_LENGTH?'What are you up to?':q,bio:e.bio.trim(),photos:e.photos};
};
let cities=null;function loadCities(){if(cities||U.loading)return;U.loading=1;const s=document.createElement('script');s.src='cities.js';s.onload=()=>{const nm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();cities={nm,H:window.CITIES.hubs.split('\n').map(l=>l.split('|')),T:window.CITIES.towns.split('\n').map(l=>{const[a,b,c]=l.split('|');return[a,b,+c,nm(a)]})};window.CITIES=null;list()};document.head.appendChild(s)}
function list(){if(!$('cl'))return;const q=cities&&cities.nm(U.find.trim());if(!q||q.length<2||U.city)return $('cl').innerHTML='';const a=cities.T.filter(t=>t[3].startsWith(q)).slice(0,5);$('cl').innerHTML=a.length?a.map(t=>`<button type="button" data-city="${t[2]}" data-l="${esc(t[0]+', '+t[1])}">${esc(t[0])}, ${t[1]} <span class="s">${esc(cities.H[t[2]][1])} area</span></button>`).join(''):'<p class="s">Not found. Try the nearest larger town.</p>'}
function join(){if(!U.ed){const o=S.old&&S.old.profile;U.ed=o?{...blank(),...o,photos:(o.ph||[]).slice()}:blank();delete U.ed.ph;U.step=-1;U.code=undefined;U.by=''}loadCities();const L=steps(),k=L[U.step];$('join').classList.toggle('hi',!k);if(!k)return put($('join'),`<div class="art">${halves('0 1 24 21')}</div><div class="step"><h1>Evenly</h1><p style="font-size:20px;line-height:1.4">Find a date through your friends, and their friends. No company, no ads, no fees. It runs on the phones of the people who use it.</p>${S.old?'<p>This version works with invitations, so everyone starts again. Your profile is filled in already.</p>':''}</div><div><button class="b w" data-do="next">Create your profile</button><p class="s" style="text-align:center;padding-top:12px">For people aged 18 and over</p>${canBk()&&!S.old?'<button class="link w" data-do="bkin">I have a backup</button>':''}</div>`);
 put($('join'),`<div class="row" style="flex-wrap:nowrap"><button class="rnd" data-do="prev" aria-label="Back"><svg class="ic" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><div class="bar" style="flex:1" role="img" aria-label="Step ${U.step+1} of ${L.length}"><i style="width:${100*(U.step+1)/L.length}%"></i></div></div><div class="step"><h1>${k[1]}</h1>${F[k[0]](U.ed)}</div><button class="b w" id="nx" data-do="next" ${U.busy?'disabled':''}>${U.busy?'One moment':U.step==L.length-1?'I’m 18 or older, start':'Next'}</button>`);list()}

/* you */
// The small picture in the status bar. The same shapes are in android/app/src/main/res/drawable/ic_note*.xml
const ICONS=[['heart','Heart','M11.400 20.500C6 16.500 2 13 2 8.600A5.300 5.300 0 0 1 11.400 5.500ZM12.600 20.500C18 16.500 22 13 22 8.600A5.300 5.300 0 0 0 12.600 5.500Z'],['dot','Dot','M6 12a6 6 0 1 0 12 0a6 6 0 1 0-12 0Z'],['bell','Bell','M12 2.500a1.600 1.600 0 0 0-1.600 1.700A6.300 6.300 0 0 0 5.700 10.300V15L4 17.200V18.500H20V17.200L18.300 15V10.300A6.300 6.300 0 0 0 13.600 4.200A1.600 1.600 0 0 0 12 2.500ZM9.700 20a2.300 2.300 0 0 0 4.600 0Z'],['chat','Speech bubble','M5 3.500H19A3 3 0 0 1 22 6.500V14.500A3 3 0 0 1 19 17.500H12L7 21.500V17.500H5A3 3 0 0 1 2 14.500V6.500A3 3 0 0 1 5 3.500Z']];
const icons=()=>`${[['match','Icon for matches'],['message','Icon for messages and the rest']].map(([w,h])=>`<h3>${h}</h3><div class="opts ico" role="group" aria-label="${h}">${ICONS.map(([k,t,p])=>`<button type="button" data-icon="${k}" data-w="${w}" aria-label="${t}" aria-pressed="${(U.icon[w]||'heart')==k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg></button>`).join('')}</div>`).join('')}<p class="s">The small picture at the top of your screen. The name Evenly and what happened are still in the notification itself.</p><button class="b o" data-do="notices">Choose sounds, or turn off</button><p class="s">Matches, messages and friends each have their own switch there.</p>${EvenlyNative.hideLine?'<button class="b o" data-do="hideline">Hide “Staying connected”</button><p class="s">Android shows that line while this is on. You can switch off only that one, and still hear about matches and messages.</p>':''}`;
const ord=n=>n+(n%10==1&&n%100!=11?'st':n%10==2&&n%100!=12?'nd':n%10==3&&n%100!=13?'rd':'th');
function you(){const f=S.facts,R=S.ranks,m=S.me;
 if(U.ed)return put($('you'),`<h1>Edit profile</h1>${['photos','basics','who',...(U.ed.sk=='x'?[]:['want','tags','words'])].map(k=>`<section>${k=='photos'?'<h2>Photos</h2>':k=='want'?'<h2>Hoping for</h2>':k=='tags'?'<h2>What you like</h2>':''}${F[k](U.ed)}</section>`).join('')}<section><button class="b w" data-do="saveme" ${U.savingProfile?'disabled':''}>${U.savingProfile?'Saving…':'Save'}</button><button class="link" data-do="unedit">Cancel</button></section>`);
 const RK=[['Popularity',R.ap,`${R.ap.v} ${R.ap.v==1?'person wrote':'people wrote'} to you`],['Starting chats',R.st,`${R.st.v} started`],['Answering people',R.a,f.done?`${f.a}% answered`:'Nothing to answer yet']],few=R.of<8,weak=RK.slice().sort((a,b)=>b[1].pos-a[1].pos)[0][0];
 const tip={Popularity:S.looks>=10&&f.ap<S.looks/8?'People look but don’t write. A new first photo or an easier question often helps.':'Fuller profiles give people something to write about.','Starting chats':'You wait more than most.','Answering people':'A quick “No, thanks” also counts as an answer.'}[weak];
 if(U.page=='stats')return put($('you'),`<button class="rnd" data-do="unpage" aria-label="Back" style="margin-left:-12px"><svg class="ic" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h1>Your numbers</h1>
 <section><h2>Your week</h2><div class="big3"><div><b>${S.looks}</b><span class="s">looked at you</span></div><div><b>${f.ap}</b><span class="s">wrote to you</span></div><div><b>${S.chats.length}</b><span class="s">${S.chats.length==1?'chat':'chats'} so far</span></div></div></section>
 <section><h2>Where you stand</h2>${few?`<p>${R.of==1?'You’re the only person':`There are ${R.of} people`} of your circle in this area so far. Your ranking appears once there are 8, because with fewer it says very little.</p>`:U.ranks?`<p class="s">Only you see this. It’s worked out on your phone.</p>${RK.map(([t,r,x])=>`<div class="rk"><h3>${t}: ${ord(r.pos)} of ${R.of}</h3><div class="ln" role="img" aria-label="${ord(r.pos)} of ${R.of}"><i style="left:${100*(1-(r.pos-1)/(R.of-1))}%"></i></div><div class="ends s"><span>${x}</span><span>1st</span></div></div>`).join('')}<div class="odds"><h3>What could help</h3><p>${tip}</p></div>`:'<p>Hidden.</p>'}${few?'':`<button class="link" data-do="ranks" style="justify-self:start">${U.ranks?'Hide my ranking':'Show my ranking'}</button>`}</section>
 <section><h2>What others see about you</h2>${facts(f)}<p class="s">You see the same four facts about them. Nobody sees a score or a ranking of someone else.</p></section>`);
 if(U.page=='about')return put($('you'),`<button class="rnd" data-do="unpage" aria-label="Back" style="margin-left:-12px"><svg class="ic" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h1>How Evenly works</h1>
 <section><h2>The network</h2><p>Connected to ${S.net.peers} ${S.net.peers==1?'phone':'phones'}${U.area?` in the ${esc(U.area)} area`:''}. Your phone keeps the people nearest to you, and the photos of those you see today.</p></section>
 <section><h2>Good to know</h2><dl><dt>Who runs this?</dt><dd>Nobody. There is no company, no account and nothing to pay.</dd><dt>What can other phones learn?</dt><dd>Everything on your profile, and your internet address while you’re connected to them.</dd><dt>Can they see who my friends are?</dt><dd>The app only shows how many handshakes away someone is. But phones near you store the links between people, so someone with a modified app could look them up.</dd><dt>Can my friends see that I date?</dt><dd>Evenly never puts you on the cards of your friends. But someone with a modified app could find out, so we can’t promise that they never will.</dd><dt>How is it encrypted?</dt><dd>Messages and signatures use two methods at once, a proven one and a newer one made to withstand quantum computers. Someone has to break both. The connections between phones still use only the older method, so in future it might be possible to find out who connected to whom, but not what they wrote.</dd><dt>Is anyone checked?</dt><dd>You decide who gets in with your code. You can compare numbers with anyone you chat with, to be sure nobody is in between. Nobody checks whether people are who they say they are. Meet in public, tell a friend, and never send money.</dd></dl><p class="s">Town names: GeoNames, CC BY 4.0. Networking: Hyperswarm and Bare by Holepunch.</p></section>`);
 put($('you'),`<div class="hero"><span class="ring">${av(m)}</span><h1>${esc(m.n)}, ${m.age}</h1>${U.area?`<p class="s">${esc(U.area)} area</p>`:''}<div class="row"><button class="b" data-do="edit">Edit profile</button><button class="b o" id="mv" data-do="move">Change town</button></div></div>
 <section>${clock()}${noWifi()?'<p>Phones on the same Wi-Fi can’t be reached yet. If Android doesn’t ask, allow “Nearby devices” for Evenly in your phone’s settings.</p><button class="link" data-do="near" style="justify-self:start">Allow phones on the same Wi-Fi</button>':''}${window.EvenlyNative&&EvenlyNative.stay?`<label class="sw" for="stay"><span><b>Stay connected</b><span class="s">Get notified while the app is closed. Uses more battery.</span></span><input type="checkbox" id="stay" ${U.stay?'checked':''}></label>${U.stay&&EvenlyNative.icon?icons():''}`:`<p class="s">${window.webkit&&webkit.messageHandlers?'iPhone pauses apps in the background, and there is no server to wake this one. ':''}Open Evenly now and then. Messages keep trying until they arrive.</p>`}<div class="odds"><h3>Stay safe</h3><p>Nobody has checked who people are. Meet in a public place, tell a friend, and never send money.</p></div></section>
 <section style="gap:0"><button class="it" id="pg-stats" data-do="page" data-i="stats"><div><h3>Your numbers</h3><p class="s" style="white-space:normal">Who looked at you, who wrote, and where you stand</p></div><svg class="ic" viewBox="0 0 24 24" aria-hidden="true" style="color:var(--soft)"><path d="M9 5l7 7-7 7"/></svg></button><button class="it" id="pg-about" data-do="page" data-i="about"><div><h3>How Evenly works</h3><p class="s" style="white-space:normal">Who runs it, what others can see, and how it is protected</p></div><svg class="ic" viewBox="0 0 24 24" aria-hidden="true" style="color:var(--soft)"><path d="M9 5l7 7-7 7"/></svg></button></section>
 ${S.passed.length?`<section id="passed"><h2>People you passed</h2>${passed()}</section>`:''}
 ${S.blocked.length?`<section><h2>Blocked</h2>${S.blocked.map(b=>`<div class="it"><div style="flex:1"><h3>${esc(b.n)}</h3>${b.warned?'<p class="s" style="white-space:normal">Your friends were warned. Unblocking takes that back.</p>':''}</div><button class="link" data-do="unblock" data-i="${b.id}" style="color:var(--main)">Unblock</button></div>`).join('')}<p class="s">Chats that ended stay ended. To be friends again, use a code.</p></section>`:''}
 ${canBk()?'<section><h2>Backup</h2><p class="s">A file with your profile, friends and chats, locked with a password. With it you come back as yourself on a new phone. The photos in your chats are not in it.</p><button class="b o" data-do="bk">Make a backup</button></section>':''}
 <section><h2>Leave</h2><p class="s">Wipes your identity, chats and photos from this phone. Copies of your profile on other phones expire within 14 days, your name and your list of friends within a year.</p>${U.sure?`<div class="row"><button class="b" data-do="erase" style="background:#b3122b;color:#fff">Erase everything</button><button class="link" data-do="unsure">Keep it</button></div>`:'<button class="b o" data-do="sure">Delete my profile</button>'}</section>`)}

/* frame */
const V={find,chats,friends,chat,you,join},TABS=['find','chats','friends','you'];
function render(){if(!S)return;if(U.shared){const t=U.shared;U.shared=null;return window.shared(t)}if(U.matched&&S.chats.some(c=>c.id==U.matched)){const m=U.matched;U.matched=null;match(m)}V[S.me?U.tab:'join']();if(S.me)$('badge').textContent=ans()+S.chats.filter(c=>c.un&&!c.end&&(!c.fr||wrote(c))).length||'',$('fb').textContent=S.circle.knocks.filter(k=>!k.yes).length+S.chats.filter(c=>c.un&&!c.end&&c.fr&&!wrote(c)).length||''}
function route(){const h=location.hash.slice(1);U.tab=V[h]&&h!='join'?h:S&&S.me&&S.me.sk!='x'?'find':'friends';if(U.tab=='chat'&&!U.cur)U.tab='chats';if(U.tab!='you')U.page=null;if(!S)return;const t=S.me?U.tab:'join';document.body.classList.toggle('new',!S.me);for(const x in V)$(x).hidden=x!=t;for(const x of TABS)x==t||t=='chat'&&x==home()?$('n-'+x).setAttribute('aria-current','page'):$('n-'+x).removeAttribute('aria-current');render();if(t!='chat')$(t).scrollTop=0}
const home=()=>{const c=S&&S.chats&&S.chats.find(c=>c.id==U.cur);return U.from||(c&&c.fr&&!c.end?'friends':'chats')};addEventListener('hashchange',route);
const go=t=>{if(location.hash=='#'+t)route();else location.hash=t},toChat=i=>{$('toast').textContent='';U.from=U.tab=='chats'||U.tab=='friends'?U.tab:U.tab=='chat'?U.from:null;U.cur=i;U.seen=null;if($('dlg').open)shut();go('chat')};
// The keyboard makes the page smaller. Keep the box someone types in in view.
addEventListener('resize',()=>{const e=document.activeElement;if(e&&/^(INPUT|TEXTAREA)$/.test(e.tagName))setTimeout(()=>e.scrollIntoView({block:'nearest'}),50)});
window.goBack=()=>{if($('dlg').open){shut();return true}if(S&&!S.me){if(U.step>=0){U.step--;render();return true}return false}if(U.ed){U.ed=null;render();return true}if(U.page&&U.tab=='you'){U.page=null;render();return true}if(U.tab=='chat'){go(home());return true}{const h=S&&S.me&&S.me.sk!='x'?'find':'friends';if(U.tab!=h){go(h);return true}}return false};
const person=i=>S.people.find(p=>p.id==i)||(S.chats.find(c=>c.id==i)||{}).p;
const reps=(i,n)=>`<div class="g"><h2>Block ${esc(n)}?</h2><p>You won’t see each other any more. You can undo this under You.</p><button class="b o w" data-do="report" data-i="${i}" data-w="block">Just block</button><button class="b w" data-do="report" data-i="${i}" data-w="warn">Block and warn my friends</button><p class="s">Warn when it was a bad experience, like a fake profile or harassment. Your friends’ phones then show ${esc(n)} less or not at all, and are a little more careful with people ${esc(n)} invited. It fades with every step, so nobody’s whole circle gets blocked. If you’re in danger, call your local emergency number.</p><button class="link" data-do="shut">Cancel</button></div>`;
const share=async t=>{try{if(window.EvenlyNative&&EvenlyNative.share)return EvenlyNative.share(t);if(window.webkit&&webkit.messageHandlers&&webkit.messageHandlers.share)return webkit.messageHandlers.share.postMessage(t);await navigator.clipboard.writeText(t);toast('Copied. Paste it to a friend.')}catch{toast('Could not copy here.')}};
const invitation=c=>`Join me on Evenly, an app for meeting people through people you know. No company, no fees. Install it, copy this whole message, and tap Paste in the app. The code works once, for 24 hours:\n\n${c}`;

// Android 17 asks before an app may reach phones on the same Wi-Fi. Say why first, once, also to someone who still waits to get in: the friend who has to say yes is often on the same Wi-Fi.
const noWifi=()=>!!(window.EvenlyNative&&EvenlyNative.near&&!EvenlyNative.near());
const askNear=()=>{if(U.near||!S.me||$('dlg').open||!noWifi())return;U.near=1;keep();sheet(`<div class="g"><h2>Phones on the same Wi-Fi</h2><p>Evenly connects phones directly. To reach someone on the same Wi-Fi as you, it needs your permission. Android calls this “nearby devices”.</p><p class="s">Without it you can still reach people over the internet. You can change this under You.</p><button class="b w" data-do="near">Continue</button><button class="link" data-do="shut">Not now</button></div>`)};
// A backup is offered where the file can be saved: in a browser, and in an app that says it can.
const nat=n=>(window.EvenlyNative&&EvenlyNative[n])||(window.webkit&&webkit.messageHandlers&&webkit.messageHandlers[n]),canBk=()=>!nat('share')||!!nat('save');
// The app asks where to keep the file and says with saved() whether it is there. A browser just downloads it.
const saveFile=(name,text)=>new Promise(y=>{window.saved=ok=>{window.saved=()=>{};y(!!ok)};if(window.EvenlyNative&&EvenlyNative.save)return EvenlyNative.save(name,text);if(nat('save'))return webkit.messageHandlers.save.postMessage(JSON.stringify({name,text}));const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));a.download=name;a.click();window.saved(true)});
const bkErr=m=>{const e=$('bkerr');if(e){e.textContent=m;e.hidden=!m}};

/* independent pairwise introductions */
const INTRO_KEY='evenly-introductions-v1';
// Both bundled shells own one file WebView: Android's activity is singleTask and
// iOS creates one Screen. The browser preview shares its journal across tabs.
const introSingleView=!!native&&location.protocol==='file:';
const introCanLock=()=>introSingleView||!!navigator.locks?.request;
const introWithLock=(work,wait=false)=>introSingleView?work():navigator.locks.request(INTRO_KEY,{ifAvailable:!wait},lock=>lock?work():false);
const introFriends=()=>S.chats.filter(c=>c.fr&&!c.end&&c.id!==S.me.id);
const introName=id=>esc(S.chats.find(c=>c.id===id)?.p.n||'Former friend');
function introReset(){
 U.introStop=true;U.introBatch=null;U.introStored=null;U.introError='';introAbort?.();
}
function introRead(owner){
 try{
  const raw=localStorage.getItem(INTRO_KEY);
  if(raw===null)return {raw,batch:null};
  const data=JSON.parse(raw);
  if(typeof data?.owner==='string'&&data.owner!==owner)return {raw,batch:null};
  const batch=Intro.recover(data,owner);
  if(batch)return {raw,batch};
 }catch{}
 throw Error('Could not read your introduction progress on this device.');
}
function introShow({raw,batch}){
 U.introStored=raw;U.introBatch=batch;U.introError='';
 if(batch&&!Intro.complete(batch))introResults();else introPick();
}
const introView=()=> $('dlg').open&&$('dlg').classList.contains('intro-batch');
$('dlg').addEventListener('cancel',()=>{if(introView())U.introStop=true});
window.addEventListener('pagehide',()=>{U.introStop=true;introAbort?.()});
function introPick(){
 U.two=[];
 sheet(`<div class="g"><h2>Who should meet?</h2><p>Choose two or more friends. If two people don’t know each other yet, they both get your introduction and decide for themselves.</p><div class="opts v">${introFriends().map(c=>`<button data-two="${esc(c.id)}" aria-pressed="false">${esc(c.p.n)}</button>`).join('')}</div><p id="intro-count" role="status" class="s">0 friends selected · 0 introductions</p><p class="s">If you introduce the same people again, they may get another request.</p><button class="b w" id="ing" data-do="doint" disabled>Introduce them</button><button class="link" data-do="shut">Cancel</button></div>`,'intro-select');
}
function introSelect(id){
 if(U.two.includes(id))U.two=U.two.filter(x=>x!==id);else if(U.two.length*(U.two.length+1)/2<=Intro.MAX_PAIRS)U.two.push(id);else return toast('Too many introductions to track on this device. Choose fewer friends.');
 const n=U.two.length,k=n*(n-1)/2;
 $('dlg').querySelectorAll('button[data-two]').forEach(x=>{x.setAttribute('aria-pressed',U.two.includes(x.dataset.two));x.disabled=n*(n+1)/2>Intro.MAX_PAIRS&&!U.two.includes(x.dataset.two)});
 $('intro-count').textContent=n+' '+(n===1?'friend':'friends')+' selected · '+k+' '+(k===1?'introduction':'introductions')+(n*(n+1)/2>Intro.MAX_PAIRS?' Choose fewer friends to stay within this device’s storage.':'');
 $('ing').disabled=n<2;
}
function introUpdate(){
 if(!introView()||!U.introBatch)return;
 const batch=U.introBatch,c=Intro.counts(batch);
 $('intro-progress').textContent=[c.queued+' '+(c.queued===1?'introduction':'introductions')+' requested',c.unknown&&c.unknown+' not confirmed',(c.pending+c.sending)>0&&(c.pending+c.sending)+' left'].filter(Boolean).join(' · ');
 $('intro-problem').innerHTML=batch.pairs.filter(p=>p.status==='unknown').map(p=>`<p class="s">${introName(p.a)} + ${introName(p.b)}: not confirmed; not sent again</p>`).join('');
 $('intro-error').textContent=U.introError||'';
 $('intro-stop').hidden=!U.introRunning;$('intro-more').hidden=U.introRunning||!c.pending;$('intro-new').hidden=U.introRunning;
 $('intro-close').textContent=U.introRunning?'Close (stop after current request)':'Done';
}
function introResults(){
 sheet('<div class="g"><h2>Separate introductions</h2><p>If two people don’t know each other yet, they get your introduction. They become friends if both agree. You can stop at any time. Unconfirmed requests are not sent again automatically.</p><p id="intro-progress" role="status"></p><div id="intro-problem"></div><p class="warn" id="intro-error" role="status"></p><button class="b o w" id="intro-stop" data-do="introstop">Stop after current request</button><button class="b w" id="intro-more" data-do="introcontinue">Continue with remaining pairs</button><button class="b o w" id="intro-new" data-do="intropick">New selection</button><button class="link" id="intro-close" data-do="shut">Done</button></div>','intro-batch');
 introUpdate();
}
async function introRun(pairs){
 if(U.introRunning)return;
 if(!introDocument||!introCanLock())return toast('This screen can’t safely share introduction progress.');
 const owner=S.me.id,expected=U.introStored,view=pairs?'intro-select':'intro-batch';
 let batch,stored;
 U.introRunning=true;U.introStop=false;U.introError='';introUpdate();
 try{
  const ran=await introWithLock(async()=>{
   if(U.introStop||S?.me?.id!==owner||!$('dlg').open||!$('dlg').classList.contains(view))return true;
   const fresh=introRead(owner);
   if(fresh.raw!==expected){
    introShow(fresh);toast('Introduction progress changed. Check it before continuing.');return true;
   }
   batch=pairs?{v:1,owner,round:introId(),pairs}:fresh.batch;
   if(!batch||Intro.complete(batch)){introShow(fresh);return true}
   if(!batch.round)batch.round=introId();
   U.introBatch=batch;stored=fresh.raw;
   const check=()=>{
    if(S?.me?.id!==owner||U.introBatch!==batch||localStorage.getItem(INTRO_KEY)!==stored)throw Error('Introduction progress changed');
   };
   const save=()=>{
    check();const next=JSON.stringify(batch);localStorage.setItem(INTRO_KEY,next);stored=next;U.introStored=next;
   };
   save();introResults();
   await Intro.run(batch,{save,request:(a,b)=>introCommand('introduce',a,b),continue:()=>!U.introStop&&introView()&&S?.me?.id===owner,update:introUpdate});
   if(Intro.complete(batch)){check();localStorage.removeItem(INTRO_KEY);U.introStored=null}
   return true;
  });
  if(!ran)toast('Introductions are running in another tab. Try again when they stop.');
 }catch(e){
  if(S?.me?.id===owner){
   if(!batch)toast(e.message);
   else{
    try{const fresh=introRead(owner);U.introStored=fresh.raw;U.introBatch=fresh.batch||batch}catch{}
    U.introError='Could not save introduction progress on this device. Sending stopped.';
    toast(U.introError);
   }
  }
 }finally{U.introRunning=false;introUpdate()}
}
async function eraseAccount(){
 const owner=S.me.id,wait=U.introRunning;
 U.introStop=true;introAbort?.();
 const erase=async()=>{
  if(S?.me?.id!==owner)return true;
  let journal,round;
  try{
   const raw=localStorage.getItem(INTRO_KEY),data=JSON.parse(raw);
   if(data?.owner===owner){journal=raw;round=data.round}
  }catch{}
  Object.assign(U,{sure:0,cur:null,draft:{},area:null,city:null,find:'',gone:{},undo:[],pics:{},top:null,step:-1});keep();
  try{
   if(introDocument)await introCommand('erase');else await ask('erase');
   if(journal&&!S?.me){
    // Progress can advance in another view while erase is in flight. Remove only
    // the erased account's original round, and recheck the value before removal.
    try{
     const raw=localStorage.getItem(INTRO_KEY),data=JSON.parse(raw);
     const sameRound=typeof round==='string'&&data?.owner===owner&&data.round===round;
     if((raw===journal||sameRound)&&localStorage.getItem(INTRO_KEY)===raw)localStorage.removeItem(INTRO_KEY);
    }catch{}
   }
  }catch(e){toast(e.message)}
  return true;
 };
 if(!introCanLock()||!introDocument)return erase();
 try{if(!await introWithLock(erase,wait))toast('Stop introductions in the other tab before erasing this account.')}
 catch{toast('Could not check introduction progress. Try erasing again.')}
}
const act={shut,
 bk(){sheet(`<div class="g"><h2>Make a backup</h2><p>A file with your profile, your friends and your chats up to today. The photos in your chats are not in it. Choose a password for it.</p><p class="warn">Nobody can get this password back for you. There is no company that can reset it. Write it down.</p><label>Password, at least 8 characters<input id="bk1" type="password" autocomplete="new-password"></label><label>The same password again<input id="bk2" type="password" autocomplete="new-password"></label><p class="warn" id="bkerr" hidden></p><button class="b w" data-do="bkmake">Save the file</button><p class="s">Keep the file somewhere else than on this phone, and make a new one now and then. What happens after today is not in it.</p><button class="link" data-do="shut">Not now</button></div>`)},
 async bkmake(){const a=$('bk1').value,b=$('bk2').value;if(a!==b)return bkErr('The two passwords are not the same.');bkErr('');try{const t=await ask('backup',a);if(!await saveFile('evenly-backup-'+new Date().toISOString().slice(0,10)+'.txt',t))return bkErr('The file was not saved. Try again.');shut();toast('Backup made. Keep the file and the password safe.')}catch(e){bkErr(e.message)}},
 bkin(){sheet(`<div class="g"><h2>Put back a backup</h2><p>Choose the file you saved, and type its password.</p><p class="warn">From then on, use Evenly only on this phone. Erase it on the old one first, if you still have it.</p><button class="b o w" data-do="bkpick">${U.bk?esc(U.bk.name):'Choose the file'}</button><label>Password<input id="bk1" type="password" value="${esc(U.bkpw||'')}"></label><p class="warn" id="bkerr" hidden></p><button class="b w" data-do="bkback">Put it back</button><p class="s">You come back as yourself, with your friends and your chats up to the day of the backup. Evenly then checks with other phones what changed since. That can take up to three days, and until then you can’t let new people in.</p><button class="link" data-do="shut">Not now</button></div>`)},
 bkpick(){U.bkpw=$('bk1').value;$('bkfile').click()},
 async bkback(){if(!U.bk)return bkErr('Choose the file first.');bkErr('');try{await ask('restore',U.bk.text,$('bk1').value);U.bk=null;U.bkpw='';U.ed=null;U.gone={};U.undo=[];shut();go('friends')}catch(e){bkErr(e.message)}},
 refriend(i){tell('refriend',i)},notfriend(i){tell('notfriend',i)},
near(){if($('dlg').open)shut();EvenlyNative.askNear()},notices(){EvenlyNative.notices()},hideline(){EvenlyNative.hideLine()},
 like(){const p=person(U.top);if(!p)return;burst();leave(1,i=>{U.undo=[];tell('glance',i)})},pass(){leave(-1,i=>{U.undo.push(i);tell('skip',i)})},passed(){sheet(`<div class="g"><h2>People you passed</h2>${passed()}<button class="link" data-do="shut">Close</button></div>`)},again(i){delete U.gone[i];U.undo=U.undo.filter(x=>x!=i);tell('unskip',i);if($('dlg').open)shut();toast('They can come by on your cards again')},undo(){const i=U.undo.pop();if(!i)return;delete U.gone[i];U.top=i;$('deck')._k=null;tell('unskip',i)},
 write(){const p=person(U.top);sheet(`<div class="g"><div class="it" style="padding:0">${av(p)}<div><h3>Answer ${esc(p.n)}</h3><p class="s" style="white-space:normal">${busy(p)}. ${odds(p)[0]}.</p></div></div><label for="hi"><span class="quote">${esc(p.q)}</span><textarea id="hi" rows="3" maxlength="1000" placeholder="Your answer">${esc(U.draft['h'+p.id]||'')}</textarea></label><p class="s" style="white-space:normal">${p.ans?`${esc(p.n)} answered your question. Answer theirs and you can chat.`:`${esc(p.n)} sees your answer on your card. You can chat when ${esc(p.n)} likes you or answers back.`}</p><button class="b w" data-do="say" data-i="${p.id}">Send</button></div>`);$('hi').focus()},
 async say(i){const t=$('hi').value.trim();if(t.length<3)return $('hi').focus();delete U.draft['h'+i];keep();shut();try{const p=ask('hello',i,t);leave(1,()=>{U.undo=[]});await p}catch(e){delete U.gone[i];U.draft['h'+i]=t;toast(e.message);render()}},
 rep(i){sheet(reps(i,person(i).n))},report(i,d){shut();U.gone[i]=1;U.top=null;if(U.tab=='chat')go('chats');tell(d.w,i);toast(d.w=='warn'?'Blocked. Your friends will be warned.':'Blocked.');render()},
 filters(){const p=S.me.prefs;sheet(`<div class="g"><h2>Show me</h2>${seg('fsk',S.me.sk,[['w','Women'],['m','Men'],['a','Everyone'],['x','Nobody, turn dating off']])}<h2>Aged</h2><div class="two"><label for="mn">From<input type="number" id="mn" min="18" max="120" inputmode="numeric" value="${p.min}"></label><label for="mx">To<input type="number" id="mx" min="18" max="120" inputmode="numeric" value="${p.max}"></label></div><p class="s">Only for whom you see. Someone of another age can still see you and write to you.</p><h2>How far to look</h2><p id="fl"></p><input type="range" id="st" min="2" max="7" value="${Math.max(2,p.steps)}" aria-label="Handshakes"><p class="s">Counted from you, over your friends and their friends. People who look closer to home than you do won’t see you either.</p><button class="b w" data-do="setf">Show</button></div>`);U.fsk=S.me.sk;reachText()},
 date(){act.edit();go('you');setTimeout(()=>{const e=$('e-sk-w');if(e)e.scrollIntoView({block:'center'})},60)},
 setf(){const min=+$('mn').value,max=+$('mx').value;if(!(min>=18&&max>=min))return $('mn').focus();tell('setPrefs',{min,max,steps:+$('st').value});U.gone={};if(U.fsk!=S.me.sk)tell('edit',{sk:U.fsk});shut()},
 chat(i){toChat(i)},back(){go(home())},async answer(i,d){await tell('answer',i);toChat(d.w)},no(i){tell('pass',i)},
 who(){const p=person(U.cur);sheet(`<div class="g">${p.ph.length?`<div class="pg">${p.ph.map(h=>`<div style="background:${hue(p.id)}">${im(h)}</div>`).join('')}</div>`:''}<h1>${nm(p)}</h1>${WANT[p.want]?`<p>${p.job?esc(p.job)+'. ':''}Hoping for: ${WANT[p.want].toLowerCase()}.</p>`:'<p>Their profile isn’t on your phone right now. It comes back by itself when they are around again.</p>'}${p.bio?`<p>${esc(p.bio)}</p>`:''}<div class="tags">${p.tags.map(t=>`<span>${TAGS[t]||''}</span>`).join('')}</div><button class="link" data-do="shut">Close</button></div>`)},
 more(){const c=S.chats.find(c=>c.id==U.cur);sheet(`<div class="g">${!c.end?`<button class="b w" data-do="check" data-i="${c.id}">${c.sure?'See the numbers again':c.fr?`Check that it’s really ${esc(c.p.n)}`:'Check that nobody is in between'}</button>`:''}${c.end?'':`<button class="b o w" data-do="wrap">${c.fr?'End this friendship':'End this chat'}</button>`}<button class="b o w" data-do="rep" data-i="${c.id}">Block</button><button class="link" data-do="shut">Cancel</button></div>`)},wrap(){shut();tell('wrap',U.cur)},
 tofind(){go('find')},pick(){U.pick='chat';$('file').click()},sendpic(){const p=U.photo;U.photo=null;if(p)tell('photo',p.who,p.d);render()},sendonce(i){const p=U.photo;U.photo=null;if(p)tell('photo',p.who,p.d,+i||true);render()},nopic(){U.photo=null;render()},once(i,d0){if(ONCE)return;const me=ONCE={},who=U.cur,sec=+d0.sec||0,free=()=>{if(ONCE==me)ONCE=null};ask('once',who,i).then(d=>{if(!/^data:image\/jpeg;base64,/.test(d||'')){free();return toast('This photo is gone.')}secure(true);U.once=who;const o=document.createElement('div');o.id='once';o.setAttribute('role','dialog');o.innerHTML=`<img alt="" src="${d}"><p>${sec?`This photo closes after ${sec} seconds. Then it is gone.`:'This photo opens once. Tap to close it. Then it is gone.'}</p>`;let t=0;o.onclick=()=>{if(ONCE!=me)return;clearTimeout(t);o.remove();U.once=null;secure(false);free()};document.body.appendChild(o);if(sec)t=setTimeout(o.onclick,sec*1000)}).catch(e=>{free();toast(e.message)})},usepic(){const o=CROP;if(!o||!U.ed)return shut();const c=document.createElement('canvas');c.width=Math.round(Math.min(800,o.w));c.height=Math.round(c.width*5/4);{const g=c.getContext('2d'),k=c.width/o.w;g.drawImage(o.bg,0,0,c.width,c.height);g.drawImage(o.i,-o.x*k,-o.y*k,o.i.width*k,o.i.height*k)}U.ed.photos=[...U.ed.photos,jpeg(c,165000)].slice(0,9);shut();render()},addpic(){U.pick='me';$('file').click()},unpic(i){U.ed.photos=U.ed.photos.filter((_,j)=>j!=i);render()},
 async next(){$('toast').textContent='';if(U.step<0){U.step=0;U.solo=0;return render()}const L=steps(),k=L[U.step][0],at=U.step,m=await CHECK[k](U.ed);if(U.step!=at)return;if(m)return toast(m);if(U.step<L.length-1){U.step++;render();$('join').scrollTop=0}else act.signup()},prev(){U.step--;render()},
 async signup(){const home=U.ed.sk=='x'?'friends':'find';U.busy=1;render();try{await ask('signup',clean(U.ed),U.city.id,U.solo?null:U.code);U.area=U.city.name;U.gone={};U.undo=[];keep();go(home)}catch(e){toast(e.message)}U.busy=0;render()},
 move(){put($('join'),'');U.city=null;U.find='';loadCities();act.mvs()},
 mvs(){sheet(`<div class="g"><h2>Change town</h2>${F.town()}<p class="s">Your chats come along. Likes and first messages that are still open in your old area end, and your profile disappears there within 14 days.</p><button class="b w" id="mvgo" data-do="mvgo" ${U.city?'':'disabled'}>Move</button><button class="link" data-do="shut">Cancel</button></div>`);list()},
 async mvgo(){const t=U.city;$('mvgo').disabled=true;$('mvgo').textContent='Moving';try{await ask('move',t.id);Object.assign(U,{area:t.name,gone:{},undo:[],top:null});keep();if($('dlg').open)shut();toast(`You’re now in the ${t.name} area`)}catch(e){toast(e.message)}render()},
 ranks(){U.ranks=!U.ranks;keep();render()},page(i){U.page=i;render();$('you').scrollTop=0},unpage(){U.page=null;render();$('you').scrollTop=0},edit(){const{prefs,id,ph,...p}=S.me;U.ed={...blank(),...p,photos:ph.slice()};render();$('you').scrollTop=0},unedit(){U.ed=null;render()},
 async saveme(){
  const ed=U.ed;
  if(U.savingProfile)return;
  for(const k of['photos','basics','who','want','words']){const m=CHECK[k](ed);if(m)return toast(m)}
  const draft={...ed};
  const profile=clean(draft);
  U.savingProfile=true;
  $('toast').textContent='';
  render();
  try{
   await ask('edit',profile);
   if(U.ed===ed){
    if(Object.keys(draft).some(k=>draft[k]!==ed[k]))return toast('Save again to keep your latest changes.');
    U.ed=null;
    $('you').scrollTop=0;
   }
   toast('Saved');
  }catch(e){toast(e.message)}
  finally{U.savingProfile=false;render()}
 },
 async invite(){try{share(invitation(await ask('invite')))}catch(e){toast(e.message)}},async reshare(k){try{share(invitation(await ask('inviteCode',k)))}catch(e){toast(e.message)}},uncode(k){tell('uninvite',k)},
 enter(){U.by='';sheet(`<div class="g"><h2>Enter a code</h2>${box('ec')}<p class="s">${S.circle.late?'You’ll come in with this code. Your profile stays the same.':S.circle.alone?'You’ll join your friend’s circle. Your profile stays the same.':'You’ll become friends, and the people around them come closer to you.'}</p><button class="b w" data-do="useit">${S.circle.alone||S.circle.late?'Join':'Add'}</button><button class="link" data-do="shut">Cancel</button></div>`)},
 async paste(){if(window.EvenlyNative&&EvenlyNative.paste)return window.pasted(EvenlyNative.paste());if(window.webkit&&webkit.messageHandlers&&webkit.messageHandlers.paste)return webkit.messageHandlers.paste.postMessage('');try{window.pasted(await navigator.clipboard.readText())}catch{toast('Hold your finger on the box and choose Paste.')}},
 async useit(){const t=$('ec').value,a=S.circle.late||S.circle.alone&&!S.chats.some(c=>c.fr),m=await look();if(m)return toast(m);try{await ask(a?'rejoin':'addFriend',t);shut();toast(a?'Joining. Ask your friend to open Evenly.':'Almost done. It’s complete once your phones meet.')}catch(e){toast(e.message)}},
 meet(i){tell('meet',i);toast('It’s complete once they agree too.')},nomeet(i){tell('nomeet',i)},
 intro(){if(U.introRunning){if(U.introBatch)introResults();return}try{introShow(introRead(S.me.id))}catch(e){toast(e.message)}},
 intropick(){if(!U.introRunning)introPick()},
 introstop(){U.introStop=true;toast('Stopping after the current request.')},
 introcontinue(){if(!U.introRunning)introRun()},
 doint(){
  if(U.introRunning||!$('dlg').classList.contains('intro-select'))return;
  const friends=new Set(introFriends().map(c=>c.id));
  if(U.two.some(id=>!friends.has(id)))return toast('Your friends changed. Choose again.');
  try{introRun(Intro.plan(U.two))}catch(e){toast(e.message)}
 },
 older(){tell('more',U.cur)},unphoto(i){tell('unphoto',U.cur,i)},yes(i){tell('accept',i)},nope(i){tell('refuse',i);toast('They stay out. You can undo this under You.')},unblock(i){delete U.gone[i];tell('unblock',i);toast('Unblocked')},
 async check(i,_,why){const n=esc(person(i).n),fr=S.chats.some(c=>c.id==i&&c.fr);let d;try{d=await ask('digits',i)}catch(e){return toast(e.message)}sheet(`<div class="g"><h2>${fr?`Is it really ${n}?`:`Is anybody between you and ${n}?`}</h2>${why?`<p><b>${esc(why)}</b></p>`:''}<p>${fr?`Meet or call ${n}, and read`:`Meet ${n}, or call with your cameras on. Then read`} these numbers to each other. Don’t send them in a message.</p><div class="dg">${d.match(/.{4}/g).map(x=>`<b>${x}</b>`).join('')}</div><p class="s">${n} finds the same numbers in your chat, under More. ${fr?'If they match and you recognise the voice or face, nobody is in between.':'If they match, nobody reads along or changes what you write. It doesn’t tell you whether someone is honest about who they are.'}</p><button class="b w" data-do="same" data-i="${i}">They match</button><button class="b o w" data-do="diff" data-i="${i}">They don’t match</button><button class="link" data-do="shut">Later</button></div>`)},
 async same(i){shut();try{await ask('checked',i,true)}catch(e){const c=S.chats.find(c=>c.id==i);return c&&!c.end?act.check(i,0,e.message):toast('This chat has ended.')}toast('Checked')},diff(i){const fr=S.chats.some(c=>c.id==i&&c.fr);shut();go(fr?'friends':'chats');tell('checked',i,false);toast(fr?'Blocked. Someone may have used your code. Give your friend a new one, in person.':'Blocked. Someone may have read along. Don’t trust what was written in this chat.')},
 nocode(){U.solo=1;U.step=0;render()}, sure(){U.sure=1;render()},unsure(){U.sure=0;render()},erase:eraseAccount};
const jpeg=(c,cap)=>{let q=.84,d;do{d=c.toDataURL('image/jpeg',q);q-=.1}while(d.length>cap&&q>.1);return d};
/* a profile photo is 4:5: you choose which part, by sliding it and zooming (two fingers, the wheel, the slider or the keys) */
let CROP=null;
function crop(i,u){const W=i.width,H=i.height,r=4/5,w0=Math.min(W,H*r),z0=w0/Math.max(W,H*r),lim=(v,a,b)=>Math.min(b,Math.max(a,v));let z=1,cx=W/2,cy=(H-w0/r)*.35+w0/r/2;
 const bg=document.createElement('canvas');bg.width=24;bg.height=30;{const g=bg.getContext('2d');g.drawImage(i,(W-w0)/2,(H-w0/r)/2,w0,w0/r,0,0,24,30);g.fillStyle='rgba(0,0,0,.3)';g.fillRect(0,0,24,30)}
 sheet(`<div class="g"><h2>Choose what people see</h2><div id="crop" tabindex="0" role="img" aria-label="Your photo. Slide it, or use the arrow keys." style="background-image:url(${bg.toDataURL()})"><img alt="" src="${u}" draggable="false"></div><p class="s">Slide the photo until it fits.</p><label>Smaller or larger<input type="range" id="zoom" min="${z0}" max="4" step="any" value="1"></label><button class="b w" data-do="usepic">Use this photo</button><button class="link" data-do="shut">Not this one</button></div>`);
 const f=$('crop'),m=f.firstChild,P=new Map(),size=()=>w0/z,
  draw=()=>{const w=size(),h=w/r,k=f.clientWidth/w;cx=w>W?W/2:lim(cx,w/2,W-w/2);cy=h>H?H/2:lim(cy,h/2,H-h/2);m.style.width=W*k+'px';m.style.transform=`translate(${(w/2-cx)*k}px,${(h/2-cy)*k}px)`;CROP={i,u,bg,x:cx-w/2,y:cy-h/2,w,h}},
  zoom=v=>{z=lim(v,z0,4);$('zoom').value=z;draw()},move=(x,y)=>{const k=size()/f.clientWidth;cx-=x*k;cy-=y*k;draw()};
 new ResizeObserver(draw).observe(f);draw();$('zoom').oninput=e=>zoom(+e.target.value);
 f.onpointerdown=e=>{f.setPointerCapture(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY])};f.onpointerup=f.onpointercancel=e=>P.delete(e.pointerId);
 f.onpointermove=e=>{const a=P.get(e.pointerId);if(!a)return;const b=[e.clientX,e.clientY];P.set(e.pointerId,b);if(P.size==1)return move(b[0]-a[0],b[1]-a[1]);
  const o=[...P].find(p=>p[0]!=e.pointerId)[1],d=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])||1;move((b[0]-a[0])/2,(b[1]-a[1])/2);zoom(z*d(b,o)/d(a,o))};
 f.onwheel=e=>{e.preventDefault();zoom(z*Math.exp(-e.deltaY/300))};
 f.onkeydown=e=>{const s=f.clientWidth/12,k={ArrowLeft:[s,0],ArrowRight:[-s,0],ArrowUp:[0,s],ArrowDown:[0,-s]}[e.key];if(k)move(...k);else if(e.key=='+'||e.key=='=')zoom(z*1.15);else if(e.key=='-')zoom(z/1.15);else return;e.preventDefault()}}
const reachText=()=>{const k=+$('st').value,n=S.within[k-1];$('fl').textContent=(k>6?'Everyone in your circle':k==2?'Friends of friends':`Up to ${k} handshakes away`)+`: ${n} ${n==1?'person':'people'} right now`};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset,E=U.ed;
 if(d.do)act[d.do](d.i,d);else if(d.two){introSelect(d.two)}else if(d.icon){U.icon={...U.icon,[d.w]:d.icon};keep();EvenlyNative.icon(d.w,d.icon);render()}else if(d.set=='fsk'){U.fsk=d.v;b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x==b))}else if(d.set){E[d.set]=d.set=='want'?+d.v:d.v;render()}
 else if(d.tag){const t=+d.tag;if(E.tags.includes(t))E.tags=E.tags.filter(x=>x!=t);else E.tags=[...E.tags,t];render()}
 else if(d.city){const h=cities.H[+d.city];U.city={id:h[0],name:h[1]};U.find=d.l;if($('dlg').open)return act.mvs();$('join')._h=null;$('town').value=d.l;render()}});
document.addEventListener('input',e=>{const t=e.target;if(t.id=='hi')U.draft['h'+U.top]=t.value;else if(t.id=='ci')U.draft['c'+U.cur]=t.value;else if(t.dataset.in){U.ed[t.dataset.in]=t.value;return}else if(t.id=='code'){U.code=t.value;look();return}else if(t.id=='ec'){look();return}else if(t.id=='st')return reachText();else if(t.id=='town'){U.find=t.value;U.city=null;if($('mvgo'))$('mvgo').disabled=true;list();return}else return;keep()});
document.addEventListener('change',e=>{const t=e.target;if(t.id=='stay'){U.stay=t.checked;keep();EvenlyNative.stay(t.checked);render()}
 else if(t.id=='bkfile'&&t.files[0]){const f=t.files[0],r=new FileReader();t.value='';r.onload=()=>{U.bk={name:f.name,text:String(r.result)};act.bkin()};r.readAsText(f)}
 else if(t.id=='file'&&t.files[0]){const u=URL.createObjectURL(t.files[0]),i=new Image(),me=U.pick=='me',who=U.cur;t.value='';i.onload=()=>{const c=document.createElement('canvas'),g=c.getContext('2d');let W=i.width,H=i.height;if(me)return crop(i,u);const k=Math.min(1,900/Math.max(W,H));c.width=W*k;c.height=H*k;g.drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);U.photo={who,d:jpeg(c,380000)};render()};i.onerror=()=>toast('This phone can’t open that photo.');i.src=u}});
document.addEventListener('submit',e=>{e.preventDefault();const t=$('ci').value.trim();if(!t)return;delete U.draft['c'+U.cur];keep();$('ci').value='';tell('say',U.cur,t)});
document.addEventListener('keydown',e=>{if(S&&S.me&&U.tab=='find'&&!$('dlg').open&&U.top){if(e.key=='ArrowRight')act.like();if(e.key=='ArrowLeft')act.pass()}});
send({id:++seq,cmd:'state'});
