const {createCanvas,GlobalFonts,Path2D}=require('@napi-rs/canvas');const fs=require('fs')
for(const f of fs.readdirSync(__dirname+'/fonts'))if(f.endsWith('.ttf'))GlobalFonts.registerFromPath(__dirname+'/fonts/'+f,f.slice(0,-4))
const W=1080,H=1920,cv=createCanvas(W,H),c=cv.getContext('2d')
const C={ink:'#2a0d1f',plum:'#7a2a3a',wine:'#5c1c30',teal:'#2c7f84',teal2:'#23676f',teal3:'#38979c',mint:'#73bba6',cherry:'#d4145a',pink:'#ff79a8',rose:'#fbdbe6',tint:'#fff0f3',orange:'#ff8a3d',yellow:'#ffcb52',cream:'#ffe4d6',peach:'#ffd0b0',moon:'#ffe0a6',night:'#3a1a49',lilac:'#b79aa0',white:'#fff',phone:'#44203a',soft:'#75566a',sky:'#8fc9d6',grass:'#6fae7c'}
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,k)=>a+(b-a)*k,seg=(t,a,b)=>clamp((t-a)/(b-a))
const io=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2,out=k=>1-Math.pow(1-k,3),inn=k=>k*k*k
const back=k=>k<=0?0:k>=1?1:1+2.7*Math.pow(k-1,3)+1.7*Math.pow(k-1,2)
const pop=(t,t0,d=.32)=>back(seg(t,t0,t0+d)),wob=(t,f,a=1,p=0)=>Math.sin(t*f*2*Math.PI+p)*a
const rnd=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)}
// events for the sound, collected while drawing
const E=new Map();let base=0
const ev=(t0,name,o={})=>{const k=(base+t0).toFixed(3)+name+(o.k||'');if(!E.has(k))E.set(k,{t:+(base+t0).toFixed(3),n:name,...o})}
const at=(t,t0,name,o)=>{if(t>=t0)ev(t0,name,o)}
const S=(f)=>{c.save();f();c.restore()}
const G=(x,y,s,r,f)=>{c.save();c.translate(x,y);if(r)c.rotate(r);if(s!==1){if(Array.isArray(s))c.scale(s[0],s[1]);else c.scale(s,s)}f();c.restore()}
const fill=k=>{c.fillStyle=k;c.fill()},bg=k=>{c.fillStyle=k;c.fillRect(-W,-H,3*W,3*H)}
const rect=(x,y,w,h,k)=>{c.fillStyle=k;c.fillRect(x,y,w,h)}
const rr=(x,y,w,h,r,k)=>{c.beginPath();c.roundRect(x,y,w,h,r);if(k)fill(k)}
const circ=(x,y,r,k)=>{c.beginPath();c.arc(x,y,Math.max(0,r),0,7);if(k)fill(k)}
const ell=(x,y,a,b,k,r=0)=>{c.beginPath();c.ellipse(x,y,Math.max(0,a),Math.max(0,b),r,0,7);if(k)fill(k)}
const P={};const pth=(d,k)=>{const p=P[d]||(P[d]=new Path2D(d));c.fillStyle=k;c.fill(p)}
const line=(d,k,w,cap='round')=>{const p=P[d]||(P[d]=new Path2D(d));c.strokeStyle=k;c.lineWidth=w;c.lineCap=cap;c.lineJoin='round';c.stroke(p)}
const stroke=(pts,k,w,cap='round')=>{c.beginPath();c.moveTo(pts[0],pts[1]);if(pts.length==6)c.quadraticCurveTo(...pts.slice(2));else for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.strokeStyle=k;c.lineWidth=w;c.lineCap=cap;c.lineJoin='round';c.stroke()}
const HEAD='gabarito800',BODY='figtree600'
const text=(s,x,y,o={})=>{const {f=HEAD,z=90,k=C.white,a='left',lh=1.12,ls}=o;c.font=`${z}px ${f}`;c.textAlign=a;c.textBaseline='alphabetic';c.fillStyle=k;if(ls)c.letterSpacing=ls+'px';String(s).split('\n').forEach((l,i)=>c.fillText(l,x,y+i*z*lh));if(ls)c.letterSpacing='0px'}
const tw=(s,z,f=HEAD)=>{c.font=`${z}px ${f}`;return Math.max(...String(s).split('\n').map(l=>c.measureText(l).width))}
const title=(t,t0,s,o={})=>{const k=seg(t,t0,t0+.35);if(k<=0)return;S(()=>{c.globalAlpha=k;c.translate(0,(1-out(k))*40);text(s,o.x??72,o.y??290,{z:100,ls:-1.5,...o})})}
// logo: two halves, never touching
const HL='M11.4 20.5C6 16.5 2 13 2 8.6A5.3 5.3 0 0 1 11.4 5.5Z',HR='M12.6 20.5C18 16.5 22 13 22 8.6A5.3 5.3 0 0 0 12.6 5.5Z'
const heart=(x,y,s,a=C.cherry,b=C.orange,gap=0,r=0)=>G(x,y,s/20,r,()=>{c.translate(-12,-12);gap/=5;S(()=>{c.translate(-gap,0);pth(HL,a)});S(()=>{c.translate(gap,0);pth(HR,b)})})
const full='M50 91 C22 70 3 56 3 33 C3 17 14 7 27 7 C37 7 46 13 50 22 C54 13 63 7 73 7 C86 7 97 17 97 33 C97 56 78 70 50 91Z'
// speech: appears with a spring, leaves quickly; every bubble gets a small voice
const bubble=(t,t0,t1,s,x,y,o={})=>{if(t<t0||t>t1+.14)return;const {z=70,k=C.white,ink=C.ink,tail=1,tx=0,v=300,think=0,r=0,mute}=o
 if(!mute)ev(t0,think?'pluk':'talk',{v,n2:s.replace(/[^a-zA-Zéëó]/g,'').length,k:s});const n=s.split('\n').length,w=tw(s,z)+z*1.5,h=n*z*1.12+z*.95,q=Math.min(pop(t,t0),1-seg(t,t1,t1+.14)*1);if(q<=0)return
 G(x,y,q,r+(1-Math.min(1,q))*.08,()=>{c.translate(0,-(tail>0?h/2+z*.55:tail<0?-(h/2+z*.55):0));rr(-w/2,-h/2,w,h,Math.min(z*.8,h/2),k);if(think){circ(tx,h/2+z*.3,z*.19,k);circ(tx+z*.25,h/2+z*.68,z*.11,k)}else if(tail){const d=tail>0?1:-1;c.beginPath();c.moveTo(tx-z*.36,d*(h/2-3));c.lineTo(tx+z*.36,d*(h/2-3));c.lineTo(tx+(o.lean||0)*z*.4,d*(h/2+z*.55));c.closePath();fill(k)}
  text(s,0,-h/2+z*.47+z*.86,{z,k:ink,a:'center',ls:-1})})}
/* people. 0,0 is between the eyes, a face is about 300 wide */
const SK={a:'#f4bf9b',b:'#eeb18d',c:'#c98a5e',d:'#8a5638',e:'#dba27a',ghost:'#fff'}
const MOOD={flat:{b:0,m:'flat'},bored:{b:0,m:'flat',lid:.45},happy:{b:.4,m:'open'},smile:{b:.3,m:'smile'},shy:{b:.5,m:'smile',eyes:'arc',blush:1},laugh:{b:.6,m:'open',eyes:'arc'},oh:{b:1,m:'o',big:1},shock:{b:1.2,m:'gape',big:1.25},wavy:{b:.7,sad:1,m:'wavy'},sad:{b:.3,sad:1.3,m:'frown'},teeth:{b:.9,sad:.6,m:'teeth'},smirk:{b:0,cock:1,m:'smirk'},angry:{b:-.4,ang:1,m:'frown'},doubt:{b:0,cock:1,m:'wavy'},love:{b:.6,m:'open',eyes:'heart'},ko:{b:.4,m:'gape',eyes:'x'}}
const mouth=(m,y=138)=>{const M='#6d0d26';if(m=='flat')line(`M-34 ${y} L34 ${y}`,M,9);else if(m=='smile')line(`M-46 ${y-6} Q0 ${y+38} 46 ${y-6}`,M,9);else if(m=='smirk')line(`M-38 ${y+8} Q8 ${y+26} 48 ${y-14}`,M,9);else if(m=='frown')line(`M-36 ${y+16} Q0 ${y-20} 36 ${y+16}`,M,9);else if(m=='o')ell(0,y+4,19,26,M);else if(m=='gape'){ell(0,y+20,36,50,M);ell(0,y+50,22,16,'#e2566f')}
 else if(m=='wavy')line(`M-44 ${y+6} q11 -22 22 0 t22 0 t22 0 t22 0`,M,9);else if(m=='teeth'){rr(-66,y-24,132,54,10,M);for(let i=0;i<4;i++)rect(-56+i*28.5,y-15,25,36,'#fff')}
 else if(m=='open'){pth(`M-62 ${y-22} H62 C60 ${y+30} 34 ${y+50} 0 ${y+50} C-34 ${y+50} -60 ${y+30} -62 ${y-22}Z`,M);pth(`M-57 ${y-22} H57 L51 ${y-2} H-51Z`,'#fff')}
 else if(m=='talk')ell(0,y+4,30,17,M)}
const face=(t,p)=>{const {mood='smile',look=[0,0],seed=1}=p,m={...MOOD[mood]};if(p.talk&&Math.floor(t*9)%2)m.m=m.m=='talk'?'flat':'talk';const lx=look[0]*13,ly=look[1]*9,bl=((t+seed*1.7)%3.4)<.11&&!m.eyes
 c.globalAlpha=.55*(m.blush?1.6:1)>1?1:.55*(m.blush?1.6:1);circ(-105+lx*.3,72,m.blush?32:26,'#f77f7f');circ(105+lx*.3,72,m.blush?32:26,'#f77f7f');c.globalAlpha=1
 line(`M${6+lx*.7} 10 q16 40 -14 58`,'rgba(110,60,45,.5)',8)
 for(const d of[-1,1]){const x=65*d+lx,y=ly;if(m.eyes=='arc'||bl)bl?line(`M${x-17} ${y} h34`,C.ink,8):line(`M${x-22} ${y+8} q22 -30 44 0`,C.ink,9);else if(m.eyes=='x'){line(`M${x-15} ${y-15} l30 30 m0 -30 l-30 30`,C.ink,9)}else if(m.eyes=='heart')G(x-29,y-28,.58,0,()=>pth(full,C.cherry));else{const g=m.big||1;if(g>1.1)ell(x,y,33,38,'#fff');ell(x+lx*.2,y,17*Math.min(g,1.05),24*Math.min(g,1.1),C.ink);circ(x+6+lx*.2,y-9,5.5,'#fff');if(m.lid)rect(x-22,y-30,44,30*m.lid+6,p.sk)}
  const by=-66-m.b*16+(m.cock&&d>0?-14:0),tl=(m.sad||0)*-10+(m.ang||0)*14;line(`M${65*d-34+lx*.6} ${by+(d<0?-tl:tl)+(d<0?6:-0)*0+4} q34 ${-16-(m.sad?-4:0)} 68 ${(d<0?2:-2)*tl*1}`,p.browK||p.hk||'#5b3416',11)}
 mouth(m.m)}
const HAIR={ // back, front
 bob:[k=>pth('M-172 40 C-185 -170 -110 -245 0 -245 C110 -245 185 -170 176 40 L186 170 Q186 200 150 200 H-150 Q-186 200 -184 170Z',k),k=>pth('M-172 30 C-190 -170 -110 -247 0 -247 C110 -247 190 -170 174 30 L148 -85 Q0 -70 -146 -85Z',k)],
 long:[k=>pth('M-172 0 C-190 -180 -110 -250 0 -250 C110 -250 195 -180 178 10 L215 330 Q120 380 90 300 H-90 Q-120 380 -215 330Z',k),k=>pth('M-170 60 C-200 -150 -120 -252 0 -250 C120 -252 200 -150 172 60 C150 -20 120 -100 -20 -150 C-60 -90 -140 -60 -170 60Z',k)],
 bun:[k=>{circ(0,-262,72,k)},k=>pth('M-160 20 C-185 -160 -110 -225 0 -225 C110 -225 185 -160 162 20 C150 -60 90 -125 0 -125 C-90 -125 -150 -60 -160 20Z',k)],
 spikes:[()=>{},k=>pth('M-150 -20 C-165 -130 -130 -190 -70 -205 L-35 -240 L0 -210 L50 -245 L70 -205 C130 -190 165 -130 152 -20 L112 -105 Q60 -90 20 -118 Q-40 -80 -92 -105Z',k)],
 side:[()=>{},k=>pth('M-152 0 C-175 -140 -120 -235 20 -232 C140 -230 175 -140 153 0 L130 -85 C60 -80 -20 -100 -50 -150 C-60 -110 -120 -90 -130 -60Z',k)],
 curly:[k=>{for(let i=0;i<13;i++){const a=Math.PI*(.86+i/12*1.28);circ(Math.cos(a)*158,Math.sin(a)*165-30,70,k)}},k=>{for(let i=0;i<8;i++){const a=Math.PI*(1.06+i/7*.88);circ(Math.cos(a)*132,Math.sin(a)*132-32,50,k)}}],
 afro:[k=>circ(0,-90,235,k),k=>pth('M-155 20 C-180 -150 -110 -215 0 -215 C110 -215 180 -150 155 20 C140 -70 100 -112 0 -112 C-100 -112 -140 -70 -155 20Z',k)],
 bald:[()=>{},k=>{pth('M-153 40 C-160 -10 -158 -50 -148 -80 L-132 -40 L-138 40Z',k);pth('M153 40 C160 -10 158 -50 148 -80 L132 -40 L138 40Z',k)}],
 curlers:[k=>{for(const[x,y]of[[-165,-100],[165,-100],[-172,-20],[172,-20]]){rr(x-50,y-40,100,80,30,C.pink);for(let i=-1;i<2;i++)rr(x+i*28-4,y-40,8,80,4,'#ffb3cd')}},k=>{pth('M-158 20 C-180 -150 -110 -215 0 -215 C110 -215 180 -150 158 20 L140 -80 Q0 -100 -140 -80Z',k);for(const[x,y]of[[-105,-190],[0,-228],[105,-190],[-60,-130],[60,-130]]){rr(x-50,y-34,100,68,26,C.pink);for(let i=-1;i<2;i++)rr(x+i*28-4,y-34,8,68,4,'#ffb3cd')}}],
 pony:[k=>pth('M60 -200 C230 -290 300 -120 235 60 C220 -40 180 -100 100 -120Z',k),k=>pth('M-155 10 C-180 -160 -110 -230 0 -230 C110 -230 180 -160 155 10 C140 -90 60 -130 -10 -130 C-80 -120 -140 -80 -155 10Z',k)]}
const torso=(k,o={})=>{pth('M-92 300 C-190 312 -262 400 -282 560 L-310 2000 H310 L282 560 C262 400 190 312 92 300Z',k);if(o.noShade!==1)S(()=>{c.globalAlpha=.17;pth('M88 300 C190 312 262 400 282 560 L310 2000 H130 C150 900 150 480 88 300Z','#401020')})}
const person=(t,p)=>{const {x=0,y=0,s=1,skin='a',hair='bob',hk='#a63122',shirt=C.yellow,tilt=0,bob=1}=p,sk=SK[skin]||skin;const br=wob(t,.38,4*bob,p.seed||0)
 G(x,y,s,p.lean||0,()=>{const hx=(p.look||[0,0])[0]*5
  G(hx*.4,br*.5+200,1,tilt,()=>{c.translate(0,-200);HAIR[hair][0](hk)})
  if(!p.noBody){torso(shirt,p);if(p.over)p.over()}
  c.save();c.translate(0,0);pth('M-70 150 H70 V300 Q0 382 -70 300Z',sk);S(()=>{c.globalAlpha=.2;pth('M-70 150 H70 V300 Q0 382 -70 300Z','#602818')});c.restore()
  G(hx*.4,br*.5+200,1,tilt,()=>{c.translate(0,-200);circ(-156,14,34,sk);circ(156,14,34,sk);S(()=>{c.globalAlpha=.18;circ(156,14,34,'#602818')})
   const F='M-150 -60 C-150 -150 -90 -190 0 -190 C90 -190 150 -150 150 -60 V40 C150 150 80 218 0 218 C-80 218 -150 150 -150 40Z';pth(F,sk);S(()=>{c.clip(new Path2D(F));c.globalAlpha=.13;pth('M90 -200 C120 -40 130 130 20 230 H200 V-200Z','#602818')})
   if(p.beard)pth('M-151 20 C-146 190 -70 246 0 246 C70 246 146 190 151 20 C128 90 100 100 60 96 Q0 74 -60 96 C-100 100 -128 90 -151 20Z',p.beard)
   face(t,{...p,sk});HAIR[hair][1](hk)
   if(p.glasses){for(const d of[-1,1]){c.beginPath();c.arc(65*d+(p.look||[0])[0]*6,2,50,0,7);c.strokeStyle=p.glasses;c.lineWidth=10;c.stroke()}line('M-16 -4 q16 -12 32 0',p.glasses,10)}
   if(p.hat)p.hat()})
  if(p.front)p.front()})}
const arm=(x1,y1,mx,my,x2,y2,k,sk,w=105,hr=44)=>{stroke([x1,y1,mx,my,x2,y2],k,w);if(sk)circ(x2,y2,hr,sk)}
const phone=(x,y,s=1,r=0,logo=1)=>G(x,y,s,r,()=>{rr(-82,-150,164,300,26,C.ink);rr(-74,-142,148,284,20,C.phone);circ(-44,-104,15,C.ink);circ(-44,-66,15,C.ink);if(logo)heart(0,22,74)})
const grip=(x,y,s,sk,side=0,r=0)=>G(x,y,s,r,()=>{for(let i=0;i<4;i++){if(side<=0)rr(-112,-32+i*38,62,33,16,sk);if(side>=0)rr(50,-32+i*38,62,33,16,sk)}})
const holds=(x,y,s,sk,r=0,logo=1)=>{phone(x,y,s,r,logo);grip(x,y,s,sk,0,r)}
/* screens */
const chip=(s,x,y,o={})=>{const z=o.z||34,w=tw(s,z,BODY)+z*1.5;rr(x,y,w,z*1.75,z,o.k||'rgba(255,255,255,.26)');text(s,x+z*.75,y+z*1.2,{f:BODY,z,k:o.ink||'#fff'});return w}
const scenery=(t,k1=C.moon,k2='#69a69b',k3='#3c7469')=>{rect(-600,-900,1200,1800,k1);circ(290,-330,140,C.orange);pth('M-600 100 L-290 -260 L60 160 L330 -180 L700 190 V900 H-600Z',k2);pth('M-600 420 C-250 220 200 420 600 200 V900 H-600Z',k3)}
const evCard=(t,p,o={})=>{bg('#fff');heart(104,152,72);text('Evenly',156,176,{z:66,k:C.ink,ls:-1});S(()=>{rr(36,240,W-72,1500,54);c.clip();G(540,820,1,0,()=>{(p.scene||scenery)(t);person(t,{...p.who,x:0,y:-60,s:1.32})})
  const g=c.createLinearGradient(0,1080,0,1740);g.addColorStop(0,'rgba(42,13,31,0)');g.addColorStop(.62,'rgba(42,13,31,.93)');g.addColorStop(1,C.ink);c.fillStyle=g;c.fillRect(36,1000,W-72,760)
  if(o.dim)rect(0,240,W,1560,`rgba(42,13,31,${o.dim*.62})`)})
 S(()=>{c.globalAlpha=1-(o.dim||0)*.6;text(p.name,96,1330,{z:100,ls:-1});text(p.job,98,1392,{f:BODY,z:40,k:'#f3dfe7'})})
 const q=o.hot?1+.1*pop(o.t,o.hot)+wob(o.t,1.4,.012):1;const z=o.hot&&o.t>o.hot;c.save();if(z){c.translate(540,1476);c.scale(q,q);const w=tw(p.chip,46,BODY)+69;chip(p.chip,-w/2,-40,{z:46,k:C.orange,ink:C.ink})}else chip(p.chip,96,1440,{z:40});c.restore()
 S(()=>{c.globalAlpha=1-(o.dim||0)*.55;circ(300,1628,76,'#fff');line('M272 1600 l56 56 m0 -56 l-56 56',C.ink,9);rr(404,1566,280,124,62,'#fff');text('Bericht',544,1642,{f:'gabarito700',z:42,k:C.ink,a:'center'});const b=1+(o.like?.25*Math.sin(clamp((o.t-o.like)/.35)*Math.PI):0);circ(792,1628,94*b,C.cherry);G(792-46*b,1628-42*b,.92*b,0,()=>pth(full,'#fff'))})}
const avatar=(t,who,x,y,r,k=C.peach)=>S(()=>{circ(x,y,r,k);c.clip();G(x,y+r*.12,r/215,0,()=>person(t,{bob:0,...who,x:0,y:0,s:1}))})
// msgs: {t,me,s,who,name}; fixed positions, scrolls by itself
const chat=(t,o)=>{const {top=0,h=1200,name,sub,avs=[],msgs,col=C.rose,typing}=o,hd=230;S(()=>{c.beginPath();c.rect(0,top,W,h);c.clip();rect(0,top,W,h,col);const pad=44,z=50;let y=top+hd+50;const L=[]
  for(const m of msgs){if(t<m.t)break;const w=tw(m.s,z,BODY)+72,n=m.s.split('\n').length,hh=n*z*1.24+44;L.push({m,w,hh,y});y+=hh+(m.gap||26)}
  const ty=typing&&typing.find(q=>t>=q[0]&&t<q[1]);if(ty)y+=110;const lim=top+h-40;const last=L.at(-1);let over=Math.max(0,y-lim);if(last){const prev=Math.max(0,(ty?y-110:last.y)-lim);over=lerp(prev,over,out(seg(t,ty?ty[0]:last.m.t,(ty?ty[0]:last.m.t)+.22)))}
  c.translate(0,-over);for(const{m,w,hh,y}of L){at(t,m.t,m.me?'send':'recv');const q=pop(t,m.t,.26),x=m.me?W-pad-w:pad+(m.who?110:0);G(m.me?W-pad:x,y+hh,q,0,()=>{const x0=m.me?-w:0;rr(x0,-hh,w,hh,m.me?[34,34,8,34]:[34,34,34,8],m.me?C.cherry:'#fff');text(m.s,x0+36,-hh+22+z*.92,{f:BODY,z,k:m.me?'#fff':C.ink,lh:1.24})});if(m.who)avatar(0,m.who,pad+46,y+hh-46,46,m.ak)}
  if(ty){const yy=y-110;rr(pad+(avs.length?110:0),yy,150,84,42,'#fff');for(let i=0;i<3;i++)circ(pad+(avs.length?110:0)+42+i*33,yy+42-Math.max(0,wob(t,1.8,12,-i*.9)),10,C.soft)}})
 rect(0,top,W,hd,'#fff');line(`M64 ${top+118} l-26 30 l26 30`,C.ink,10);avs.forEach((a,i)=>avatar(0,a,152+i*62,top+148,52,a.ak||C.peach));const nx=230+(avs.length-1)*62;text(name,nx,top+148,{z:56,k:C.ink,ls:-.5});text(sub,nx,top+194,{f:'figtree500',z:34,k:C.soft});rect(0,top+hd-3,W,3,'#f1dde5')}
const wipe=(t,a,k=C.cherry,x=540,y=960,d=.3)=>{const R=1300;if(t<a-d||t>a+d)return;ev(a-d,'whoosh');if(t<a)circ(x,y,R*inn(seg(t,a-d,a))+2,k);else S(()=>{c.beginPath();c.rect(0,0,W,H);{const q=R*out(seg(t,a,a+d));c.moveTo(x+q,y);c.arc(x,y,q,0,Math.PI*2,true);c.closePath()};fill(k)})}
const slide=(k,a,b,dir=1)=>{const e=io(k);S(()=>{c.translate(-dir*W*e,0);c.beginPath();c.rect(0,0,W,H);c.clip();a()});S(()=>{c.translate(dir*W*(1-e),0);c.beginPath();c.rect(0,0,W,H);c.clip();b()})}
const end=(t,l,extra)=>{bg(C.cherry);at(t,.12,'chord');const k=back(seg(t,.0,.42)),b=1+.03*Math.max(0,wob(t,1,1))*(t>1?1:0);G(540,720,b,0,()=>heart(0,0,560*Math.max(.01,Math.min(1.1,k)),'#fff',C.orange,(1-Math.min(1,k))*60));title(t,.35,'Evenly',{x:540,y:1220,z:190,a:'center',ls:-3});title(t,.8,l,{x:540,y:1350,z:l.length>46?66:72,a:'center',ls:-1,lh:1.2});if(extra)extra(t)}
const confetti=(t,t0,x=540,y=500,n=46)=>{const q=t-t0;if(q<0)return;for(let i=0;i<n;i++){const a=rnd(i)*6.28,v=500+rnd(i+99)*900,X=x+Math.cos(a)*v*q*Math.exp(-q*.8),Y=y+Math.sin(a)*v*q*Math.exp(-q)+560*q*q;G(X,Y,1,rnd(i+7)*6+q*5*(rnd(i+3)-.5),()=>{c.beginPath();c.arc(0,0,18,0,Math.PI);fill([C.orange,C.ink,C.yellow,'#fff'][i%4])})}}
const film=(name,scenes,o={})=>{const dur=scenes.at(-1)[1];return{name,dur,...o,draw(T){let i=scenes.findIndex(s=>T<s[1]);if(i<0)i=scenes.length-1;const s=scenes[i];c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;base=s[0];s[2](T-s[0],s[1]-s[0]);c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;base=0;if(o.over)o.over(T)}}}
module.exports={W,H,cv,c,C,clamp,lerp,seg,io,out,inn,back,pop,wob,rnd,E,ev,at,S,G,fill,bg,rect,rr,circ,ell,pth,line,stroke,text,tw,title,heart,full,bubble,SK,person,face,mouth,arm,phone,grip,holds,chip,scenery,evCard,avatar,chat,wipe,slide,end,confetti,film,Path2D,createCanvas,HEAD,BODY}
