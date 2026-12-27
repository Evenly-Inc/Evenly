// "Ken jij hem?", a short video for Evenly. frame(t) draws the picture at second t. ../crisisoverleg uses the same people.
const W=1080,H=1920,DUR=32
const C={cherry:'#d4145a',tang:'#ff8a3d',plum:'#2a0d1f',tint:'#fff0f3',soft:'#75566a',wall:'#7a2c3c',peach:'#ffc98a',teal:'#2d7f86',mint:'#6fb7a8',yellow:'#ffcf5a',line:'#f1dde5'}
const cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),seg=(t,a,b)=>cl((t-a)/(b-a))
const out=x=>1-Math.pow(1-x,3),io=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2
const pop=x=>x<=0?0:x>=1?1:1+2.2*Math.pow(x-1,3)+1.2*Math.pow(x-1,2)
const lerp=(a,b,x)=>a+(b-a)*x,rnd=i=>{const x=Math.sin(i*127.1+3.7)*43758.5453;return x-Math.floor(x)}
const shade=(h,f)=>'#'+[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(h.substr(i,2),16)*f))).toString(16).padStart(2,'0')).join('')
let uid=0;const ctx=document.createElement('canvas').getContext('2d')
const tw=(s,size,w,f)=>{ctx.font=`${w} ${size}px ${f}`;return ctx.measureText(s).width}
const T=(x,y,s,size,{w=500,f='Figtree',c=C.plum,a='start',o=1,ls=0}={})=>`<text x="${x}" y="${y}" font-family="${f}" font-weight="${w}" font-size="${size}" fill="${c}" text-anchor="${a}" opacity="${o}" letter-spacing="${ls}">${s}</text>`
const G=(x,y,s,size,o={})=>T(x,y,s,size,{w:800,f:'Gabarito',ls:-size*.015,...o})
const at=(x,y,s,inner,r=0)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${inner}</g>`
const HL='M11.4 20.5C6 16.5 2 13 2 8.6A5.3 5.3 0 0 1 11.4 5.5Z',HR='M12.6 20.5C18 16.5 22 13 22 8.6A5.3 5.3 0 0 0 12.6 5.5Z'
const logo=(x,y,s,l=C.cherry,r=C.tang)=>`<g transform="translate(${x} ${y}) scale(${s/24}) translate(-12 -12)"><path d="${HL}" fill="${l}"/><path d="${HR}" fill="${r}"/></g>`

// ---------- people, after the drawings of the look ----------
const back={messy:'',short:'',side:'',bun:c=>`<circle cx="360" cy="135" r="78" fill="${c}"/>`,curls:c=>[[215,330],[205,260],[250,195],[320,160],[395,160],[465,195],[512,260],[505,330],[196,410],[524,410],[190,490],[530,490]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="62" fill="${c}"/>`).join(''),
 pony:c=>`<path d="M470 210Q640 190 620 420 610 560 540 610 570 440 480 330Z" fill="${shade(c,.85)}"/>`,
 long:c=>`<path d="M190 380Q170 150 360 150T530 380L560 760H160Z" fill="${c}"/>`,
 bob:c=>`<path d="M185 380Q170 150 360 150T535 380L545 570Q540 600 500 600H220Q180 600 175 570Z" fill="${c}"/>`}
const front={short:c=>`<path d="M212 350Q200 170 360 165T508 350Q500 290 470 255 360 220 250 255 220 290 212 350Z" fill="${c}"/>`,
 side:c=>`<path d="M212 360Q190 165 370 160 530 165 508 360 500 300 480 270 360 280 290 215 270 270 235 285 220 310 212 360Z" fill="${c}"/>`,
 bun:c=>`<path d="M210 360Q200 160 360 160T510 360Q490 250 360 225 230 250 210 360Z" fill="${c}"/>`,messy:c=>`<path d="M212 350Q190 180 300 165L330 130 360 160 410 125 430 165Q540 190 508 350 490 300 470 270 420 290 380 255 330 300 270 270 230 300 212 350Z" fill="${c}"/>`,
 curls:c=>[[270,225],[330,205],[395,205],[450,230]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="42" fill="${c}"/>`).join(''),
 pony:c=>`<path d="M210 370Q195 165 360 162T510 370Q505 280 440 235 330 290 240 285 218 310 210 370Z" fill="${c}"/>`,
 long:c=>`<path d="M205 420Q190 165 360 162T515 420Q510 280 362 215 210 280 205 420Z" fill="${c}"/>`,
 bob:c=>`<path d="M205 400Q195 160 360 158T515 400L505 310Q360 330 215 310Z" fill="${c}"/>`}
const M='#6b1026',mouths={
 sad:`<path d="M308 540q52-40 104 0" stroke="${M}" stroke-width="12" fill="none" stroke-linecap="round"/>`,
 praat:`<ellipse cx="360" cy="530" rx="44" ry="24" fill="${M}"/><path d="M326 517q34-14 68 0v6h-68Z" fill="#fff"/>`,
 grin:'<path d="M295 505h130q-8 72-65 72t-65-72Z" fill="#6b1026"/><path d="M302 505h116l-5 20H307Z" fill="#fff"/>',
 smile:`<path d="M305 515q55 50 110 0" stroke="${M}" stroke-width="12" fill="none" stroke-linecap="round"/>`,
 flat:`<path d="M318 528h84" stroke="${M}" stroke-width="12" fill="none" stroke-linecap="round"/>`,
 smirk:`<path d="M312 530q60 14 104-26" stroke="${M}" stroke-width="12" fill="none" stroke-linecap="round"/>`,
 oh:`<ellipse cx="360" cy="535" rx="24" ry="30" fill="${M}"/>`,
 bite:`<path d="M304 530q14-20 28 0t28 0 28 0 28 0" stroke="${M}" stroke-width="12" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
 oeps:`<path d="M296 512q64-16 128 0v34q-64 14-128 0Z" fill="#fff" stroke="${M}" stroke-width="10" stroke-linejoin="round"/><path d="M328 509v40M360 507v44M392 509v40" stroke="${M}" stroke-width="4"/>`}
const HER={skin:'#f3bf9a',hair:'#a63324',shirt:C.yellow,h:'bob'},BAS={skin:'#f0b48c',hair:'#7a4a22',shirt:C.teal,h:'messy'}
const NOOR={skin:'#b97a50',hair:'#2a1518',shirt:C.mint,h:'long',ear:1},EMMA={skin:'#f6c4a2',hair:'#e0a13c',shirt:C.tang,h:'pony'},YARA={skin:'#c98a58',hair:'#3a1a1c',shirt:C.cherry,h:'curls',ear:1}
// e: lx,ly where they look; bl/br eyebrows up; lid eyes closing; wide big eyes; m mouth; r head tilted
function person(p,e={}){const {lx=0,ly=0,bl=0,br=0,tilt=0,lid=0,wide=0,m='smile',r=0,dy=0,extra='',blush=0,happy=0}=e,d=shade(p.skin,.84),hb=shade(p.hair,.8),ry=Math.max(2.5,19*(1-lid)*(1+wide*.3)),rx=14*(1+wide*.22),fx=lx*13,fy=ly*11
 const eye=x=>happy?`<path d="M${x-24} 400q24-32 48 0" stroke="${C.plum}" stroke-width="12" fill="none" stroke-linecap="round"/>`:`<ellipse cx="${x}" cy="392" rx="${rx}" ry="${ry}" fill="${C.plum}"/>${ry>9?`<circle cx="${x+5+lx*3}" cy="${385+ly*3}" r="5.500" fill="#fff"/>`:''}`
 return `<path d="M70 1160Q60 740 270 700H450Q660 740 650 1160Z" fill="${p.shirt}"/><path d="M450 700Q660 740 650 1160H500Q520 800 450 700Z" fill="${shade(p.shirt,.85)}"/>${extra}${p.pak?`<path d="M285 700L360 880 435 700Z" fill="#fff"/><path d="M268 700L352 900 300 900 232 760ZM452 700L368 900 420 900 488 760Z" fill="${shade(p.shirt,.75)}"/>`:''}${p.das?`<path d="M340 745h40l-8 34 14 96-26 34-26-34 14-96Z" fill="${p.das}"/>`:''}
<g transform="translate(0 ${dy}) rotate(${r} 360 640)">${back[p.h]?back[p.h](p.hair):''}<path d="M290 560h140v140q-70 90-140 0Z" fill="${d}"/>
<circle cx="205" cy="400" r="34" fill="${p.skin}"/><circle cx="515" cy="400" r="34" fill="${d}"/>
<path d="M210 340Q210 200 360 200T510 340V430Q500 610 360 620 220 610 210 430Z" fill="${p.skin}"/><path d="M430 210Q510 240 510 340V430Q500 600 380 619 470 520 460 380Z" fill="${d}" opacity=".45"/>
${p.beard?`<path d="M210 420Q225 470 270 465 360 440 450 465 495 470 510 420 512 620 360 645 208 620 210 420Z" fill="${p.hair}"/>`:''}${p.ear?`<circle cx="200" cy="445" r="15" fill="none" stroke="#ffcf5a" stroke-width="8"/><circle cx="520" cy="445" r="15" fill="none" stroke="#ffcf5a" stroke-width="8"/>`:''}
${front[p.h](p.hair)}<g transform="translate(${fx} ${fy})">
<g stroke="${hb}" stroke-width="13" stroke-linecap="round" fill="none"><path transform="translate(0 ${-bl*24}) rotate(${-tilt} 294 335)" d="M262 345q32-22 64-4"/><path transform="translate(0 ${-br*24}) rotate(${tilt} 426 335)" d="M394 341q32-18 64 4"/></g>
${eye(295)}${eye(425)}<path d="M365 400q18 45-12 54" stroke="${shade(p.skin,.7)}" stroke-width="8" fill="none" stroke-linecap="round"/>
<circle cx="255" cy="460" r="26" fill="#ff5a6b" opacity="${.28+blush*.3}"/><circle cx="465" cy="460" r="26" fill="#ff5a6b" opacity="${.28+blush*.3}"/>${mouths[m]}${p.glasses?'<g fill="none" stroke="#2a0d1f" stroke-width="9"><circle cx="295" cy="392" r="46"/><circle cx="425" cy="392" r="46"/><path d="M341 385q19-10 38 0M249 385l-36-8M471 385l36-8"/></g>':''}</g></g>`}
const blink=(t,k=0)=>{const x=(t+k)%2.7;return x<.14?1:0}
const hills='<rect width="720" height="1200" fill="#ffd9a8"/><circle cx="560" cy="200" r="82" fill="#ff8a3d"/><path d="M0 470L190 250 360 460 540 300 720 480V1200H0Z" fill="#5d9c97"/><path d="M0 600Q200 470 400 600T720 560V1200H0Z" fill="#2d6b62"/>'
function avatar(p,x,y,r,bg,e){const i='a'+uid++;return `<clipPath id="${i}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath><g clip-path="url(#${i})"><rect x="${x-r}" y="${y-r}" width="${2*r}" height="${2*r}" fill="${bg}"/>${at(x-360*r/300,y-405*r/300,r/300,person(p,e))}</g>`}

// ---------- bubbles ----------
function bubble(x,y,lines,{size=62,bg='#fff',c=C.plum,k=1,tail='down',a='middle'}={}){const w=Math.max(...lines.map(l=>tw(l,size,800,'Gabarito')))+90,h=lines.length*size*1.12+58
 return k<=0?'':`<g transform="translate(${x} ${y}) scale(${k})"><rect x="${-w/2}" y="${-h-34}" width="${w}" height="${h}" rx="48" fill="${bg}"/>${tail=='down'?`<path d="M-34 -44L0 4 30 -44Z" fill="${bg}"/>`:tail=='think'?`<circle cx="-6" cy="-6" r="17" fill="${bg}"/><circle cx="14" cy="32" r="10" fill="${bg}"/>`:''}${lines.map((l,i)=>G(0,-h-34+29+size*.88+i*size*1.12,l,size,{c,a:'middle'})).join('')}</g>`}

// ---------- living room ----------
function phoneBack(on){return `<rect x="-82" y="-150" width="164" height="300" rx="28" fill="${C.plum}"/><rect x="-74" y="-142" width="148" height="284" rx="22" fill="#43203a"/><circle cx="-42" cy="-106" r="15" fill="${C.plum}"/><circle cx="-42" cy="-68" r="15" fill="${C.plum}"/>${logo(0,20,86)}`}
function cat(t,look){const tail=Math.sin(t*2.6)*16,b=blink(t,1.3)
 return `<path d="M96 -20Q190 ${-10+tail} 176 ${90+tail}" stroke="${C.plum}" stroke-width="30" fill="none" stroke-linecap="round"/><path d="M-90 40Q-100 -130 0 -140 110 -130 116 40Z" fill="${C.plum}"/><g transform="translate(-10 -150) rotate(${look*-5})"><path d="M-78 -20L-74 -110 -24 -72H24L74 -110 78 -20Z" fill="${C.plum}"/><ellipse rx="80" ry="66" fill="${C.plum}"/><ellipse cx="${-30-look*8}" cy="${-4+look*6}" rx="17" ry="${b?2:19}" fill="${C.yellow}"/><ellipse cx="${28-look*8}" cy="${-4+look*6}" rx="17" ry="${b?2:19}" fill="${C.yellow}"/>${b?'':`<ellipse cx="${-31-look*13}" cy="${-3+look*11}" rx="6" ry="13" fill="${C.plum}"/><ellipse cx="${27-look*13}" cy="${-3+look*11}" rx="6" ry="13" fill="${C.plum}"/>`}<path d="M-8 22h16l-8 9Z" fill="${C.tang}"/></g>`}
const roomBg=()=>`<rect width="1080" height="1920" fill="${C.wall}"/>
<rect x="70" y="450" width="300" height="400" rx="150" fill="#3a1a4a"/><circle cx="260" cy="570" r="44" fill="#ffe0a8"/><circle cx="150" cy="600" r="6" fill="#fff"/><circle cx="185" cy="720" r="5" fill="#fff"/><path d="M220 450v400M70 660h300" stroke="${C.wall}" stroke-width="16"/>
<path d="M905 0V420" stroke="${C.plum}" stroke-width="8"/><path d="M800 520Q800 410 905 410T1010 520Z" fill="${C.tang}"/><path d="M800 520H1010L1230 1200H580Z" fill="${C.peach}" opacity=".2"/><circle cx="905" cy="522" r="30" fill="#fff0d0"/>
<rect x="20" y="1040" width="1040" height="760" rx="120" fill="${C.teal}"/><path d="M540 1060V1700" stroke="${shade(C.teal,.8)}" stroke-width="10"/>`
function room(t,e,{shake=0,catLook=0,glow=0}={}){const sx=Math.sin(t*90)*shake
 const arm=`<path d="M160 850Q80 1010 330 1000" stroke="${HER.shirt}" stroke-width="104" fill="none" stroke-linecap="round"/><path d="M560 850Q640 1010 390 1000" stroke="${shade(HER.shirt,.85)}" stroke-width="104" fill="none" stroke-linecap="round"/>`
 return `${roomBg()}
${at(880,1010,1,cat(t,catLook))}
${at(180,690,1,person(HER,e))}
<rect x="-80" y="1290" width="230" height="700" rx="110" fill="${shade(C.teal,1.18)}"/><rect x="930" y="1290" width="230" height="700" rx="110" fill="${shade(C.teal,.85)}"/>
<path d="M110 1920V1760Q180 1590 400 1640 540 1670 680 1640 900 1590 970 1760V1920Z" fill="${C.cherry}"/><path d="M190 1920Q200 1760 280 1660M400 1920V1650M680 1920V1650M890 1920Q880 1760 800 1660" stroke="#ff7aa6" stroke-width="16" fill="none"/>
${at(180,690,1,arm)}<g transform="translate(${540+sx} 1650) rotate(${sx*.25})">${phoneBack()}</g>
<g fill="${HER.skin}">${[0,1,2,3].map(i=>`<rect x="${428+sx}" y="${1618+i*38}" width="62" height="34" rx="17"/><rect x="${590+sx}" y="${1618+i*38}" width="62" height="34" rx="17"/>`).join('')}</g>
${glow?`<circle cx="540" cy="1650" r="${200+glow*90}" fill="none" stroke="${C.tang}" stroke-width="12" opacity="${1-glow}"/>`:''}`}

// ---------- scenes ----------
function sA(t){const buzz=t>1.25&&t<1.95,e=t<1.35?{m:'flat',lid:.45,ly:1,r:-5+Math.sin(t*1.5)*1.5,bl:-.2,br:-.2}:{m:t<2.1?'oh':'grin',wide:pop(seg(t,1.35,1.6)),bl:1,br:1,ly:.9,dy:-26*Math.sin(Math.PI*seg(t,1.35,1.7)),lid:t>2.5&&t<2.62?1:0,blush:seg(t,2,2.4)}
 let s=room(t,e,{shake:buzz?7:0,catLook:t>1.4?1:0,glow:buzz?((t-1.25)*2.8)%1:0})
 s+=G(70,330,'Zaterdagavond.',104,{c:'#fff',o:seg(t,0,.05)})
 if(t>1.25){const k=pop(seg(t,1.25,1.5));s+=`<g transform="rotate(${Math.sin(t*40)*(buzz?3:0)+6} 790 1500)">${bubble(800,1500,['Bzzt!'],{k,bg:C.tang,size:76})}</g>`}
 if(t>1.9)for(let i=0;i<7;i++){const p=seg(t,1.9+i*.07,3.1+i*.07);if(p>0&&p<1)s+=`<g opacity="${1-p}">${logo(540+(rnd(i)-.5)*620*p,1520-p*(600+rnd(i+9)*350),70+rnd(i+4)*50)}</g>`}
 return s}
function confetti(t){let s='';for(let i=0;i<34;i++){const x=rnd(i)*1080,v=380+rnd(i+50)*420,y=-80+(t-.25-rnd(i+20)*.5)*v;if(y>-60&&y<1950)s+=`<path transform="translate(${x+Math.sin(t*3+i)*30} ${y}) rotate(${t*220*(rnd(i+7)-.5)+i*40})" d="M0 -26A26 26 0 0 0 0 26Z" fill="${[C.tang,C.plum][i%2]}"/>`}return s}
function sB1(t){const l=pop(seg(t,.12,.6)),y=560,i=uid++
 const half=(d,x,bg,inner,dx,r)=>`<g transform="translate(${dx} 0) rotate(${r} 540 ${y})"><clipPath id="h${i}${x}"><path transform="translate(140 ${y-470}) scale(33.34)" d="${d}"/></clipPath><g clip-path="url(#h${i}${x})">${bg}${inner}</g></g>`
 const tl=pop(seg(t,.6,.95))
 return `<rect width="1080" height="1920" fill="${C.cherry}"/>${confetti(t)}<g transform="translate(0 210)">
${half(HL,'l',`<rect width="1080" height="1920" fill="${C.tang}"/>`,at(162,205,.62,person(HER,{m:'grin',lx:.5,lid:blink(t,.4)})),-900*(1-l),-24*(1-l))}
${half(HR,'r',at(400,220,1,hills),at(472,205,.62,person(BAS,{m:'grin',lx:-.5})),900*(1-l),24*(1-l))}
<g transform="translate(540 1050) scale(${tl})">${G(0,0,'Jullie vinden',124,{c:'#fff',a:'middle'})}${G(0,124,'elkaar leuk!',124,{c:'#fff',a:'middle'})}</g></g>`}
function chip(x,y,s,{bg='rgba(255,255,255,.22)',c='#fff',k=1,size=42}={}){const w=tw(s,size,650,'Figtree')+64;return {w,s:`<g transform="translate(${x+w/2} ${y}) scale(${k})"><rect x="${-w/2}" y="-39" width="${w}" height="78" rx="39" fill="${bg}"/>${T(0,size*.34,s,size,{w:650,c,a:'middle'})}</g>`}}
function sB2(t){const i=uid++,hi=pop(seg(t,.95,1.3)),dim=.55*seg(t,.9,1.2),a=chip(96,1475,'1 iemand wacht')
 const b=chip(96,1575,'Vriend van 2 van je vrienden',{bg:hi>0?C.tang:undefined,c:hi>0?C.plum:'#fff',k:1+hi*.24+Math.sin(t*9)*.012*hi})
 const nx=96*(1-hi)+ (540-b.w/2)*hi
 const b2=chip(nx,lerp(1575,1560,hi),'Vriend van 2 van je vrienden',{bg:hi>0?C.tang:undefined,c:hi>0?C.plum:'#fff',k:1+hi*.24+Math.sin(t*9)*.012*hi})
 return `<rect width="1080" height="1920" fill="#fff"/>${logo(100,150,96)}${G(160,176,'Evenly',84)}
<clipPath id="c${i}"><rect x="36" y="240" width="1008" height="1620" rx="80"/></clipPath><g clip-path="url(#c${i})">${at(-20,240,1.56,hills)}${at(26,190,1.42,person(BAS,{m:'grin',lid:blink(t,2.1),r:Math.sin(t*2)*1.5}))}
<linearGradient id="g${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.plum}" stop-opacity="0"/><stop offset=".45" stop-color="${C.plum}" stop-opacity=".62"/><stop offset="1" stop-color="${C.plum}" stop-opacity=".95"/></linearGradient><rect y="1000" width="1080" height="900" fill="url(#g${i})"/>
${G(96,1330,'Bas, 31',124,{c:'#fff'})}${T(98,1398,'Fietsenmaker',46,{c:'#fff'})}${a.s}
<circle cx="290" cy="1735" r="78" fill="#fff"/><path d="M262 1707l56 56M318 1707l-56 56" stroke="${C.plum}" stroke-width="9" stroke-linecap="round"/><rect x="400" y="1670" width="290" height="130" rx="65" fill="#fff"/>${T(545,1752,'Bericht',46,{w:700,f:'Gabarito',a:'middle'})}<circle cx="810" cy="1735" r="96" fill="${C.cherry}"/><path transform="translate(738 1660) scale(6)" d="M12 20S4 15 4 9.500A4.300 4.300 0 0112 7.500 4.300 4.300 0 0120 9.500C20 15 12 20 12 20z" fill="#fff"/>
<rect width="1080" height="1920" fill="${C.plum}" opacity="${dim}"/>${b2.s}</g>`}
function sC(t){const z=lerp(1.35,1.5,out(seg(t,0,1.6))),w=t<.35,e=w?{m:'grin',ly:1,bl:.6,br:.6}:{m:'smirk',bl:-.35,br:1.25,lx:t<1.0?0:.9,ly:t<1.0?1:-.9,lid:t<1.0?.35:.15,r:4*out(seg(t,.35,.6))}
 const fl=seg(t,1.72,1.78)*(1-seg(t,1.8,2.1))
 return `<g transform="translate(540 1120) scale(${z}) translate(-540 -1130)">${room(t+5,e,{catLook:t>.6?1:0})}</g>${t>.55?bubble(600,560,['Wélke vrienden?!'],{k:pop(seg(t,.55,.8)),tail:'think',size:92}):''}
${t>1.72?`<rect width="1080" height="1920" fill="#fff" opacity="${fl}"/><rect x="24" y="24" width="1032" height="1872" rx="70" fill="none" stroke="#fff" stroke-width="${22*(1-seg(t,1.9,2.1))}"/>`:''}`}

// chat: messages move up when the screen is full
function shot(x,y){const i='s'+uid++;return `<clipPath id="${i}"><rect x="${x}" y="${y}" width="250" height="330" rx="30"/></clipPath><g clip-path="url(#${i})">${at(x-8,y-8,.37,hills)}${at(x+4,y-26,.34,person(BAS,{m:'grin'}))}<rect x="${x}" y="${y+205}" width="250" height="130" fill="${C.plum}" opacity=".8"/>${G(x+18,y+252,'Bas, 31',42,{c:'#fff'})}<rect x="${x+16}" y="${y+270}" width="216" height="38" rx="19" fill="${C.tang}"/>${T(x+124,y+296,'Vriend van 2 van…',21,{w:700,a:'middle'})}</g><rect x="${x}" y="${y}" width="250" height="330" rx="30" fill="none" stroke="${C.cherry}" stroke-width="8"/>`}
const SZ=54,LH=66
function chat(t,items,top,bot){const id='k'+uid++;let hs=items.map(m=>{const g=out(seg(t,m.t,m.t+.22))*(m.end?1-seg(t,m.end,m.end+.12):1);const h=m.shot?354:m.dots?122:m.lines.length*LH+52+(m.name?48:0)+22;return {g,h}})
 const tot=hs.reduce((s,a)=>s+a.g*a.h,0);let y=top+Math.min(0,bot-top-tot),s=''
 items.forEach((m,i)=>{const {g,h}=hs[i];if(g>0){const k=m.end&&t>m.end?g:pop(seg(t,m.t,m.t+.28)),me=m.me,ax=me?1040:m.p?148:40
  let b='';if(m.shot)b=shot(790,y)
  else if(m.dots){b=`<rect x="${ax}" y="${y}" width="170" height="96" rx="46" fill="#fff"/>`+[0,1,2].map(j=>`<circle cx="${ax+45+j*40}" cy="${y+48-Math.max(0,Math.sin(t*9-j*.9))*14}" r="12" fill="${C.soft}"/>`).join('')}
  else{const yy=y+(m.name?48:0),w=Math.max(...m.lines.map(l=>tw(l,SZ,600,'Figtree')))+72,hh=m.lines.length*LH+48,x=me?1040-w:ax;b=(m.name?T(ax+10,y+32,m.name,36,{w:700,c:C.soft}):'')+`<rect x="${x}" y="${yy}" width="${w}" height="${hh}" rx="44" fill="${me?C.cherry:'#fff'}"/><rect x="${me?x+w-44:x}" y="${yy+hh-44}" width="44" height="44" rx="10" fill="${me?C.cherry:'#fff'}"/>`+m.lines.map((l,j)=>T(x+36,yy+72+j*LH,l,SZ,{w:600,c:me?'#fff':C.plum})).join('')}
  if(m.p)b+=avatar(m.p,84,y+h-22-48,48,m.bg,{m:m.dots?'smile':m.face||'grin'})
  s+=`<g transform="translate(${ax} ${y+h-22}) scale(${k}) translate(${-ax} ${-(y+h-22)})">${b}</g>`}
  y+=g*h})
 return `<clipPath id="${id}"><rect y="${top-14}" width="1080" height="${bot-top+40}"/></clipPath><g clip-path="url(#${id})">${s}</g>`}
const EB='#ffc98a',NB='#3a1a4a',YB=C.tang
const MSG=[{t:.1,me:1,shot:1},{t:.65,me:1,lines:['Kennen jullie deze??']},
 {t:1.75,p:NOOR,bg:NB,name:'Noor',lines:['Nee. Wel een leuk hoofd.']},
 {t:2.95,p:EMMA,bg:EB,name:'Emma',lines:['Als jij hem niet wil,','wil ik hem wel.']},
 {t:3.9,end:4.75,p:YARA,bg:YB,dots:1},{t:5.15,end:5.95,p:YARA,bg:YB,dots:1},
 {t:6.0,p:YARA,bg:YB,name:'Yara',lines:['Jaaa! Dat is de','huisgenoot van Tim!']},
 {t:7.4,p:YARA,bg:YB,lines:['Leuke gozer.']},{t:8.45,p:YARA,bg:YB,lines:['Kan alleen niet koken.']}]
function faceD(t){const b=blink(t);if(t<.6)return {m:'smirk',ly:1,lid:b};if(t<1.75)return {m:'bite',ly:-1,bl:.7,br:.7,lid:b}
 if(t<2.95)return {m:'flat',ly:-1,lx:-.3,lid:.2,bl:0,br:.6};if(t<3.9)return {m:'flat',ly:-1,lid:.5,bl:-.6,br:-.6,tilt:-12,r:-4}
 if(t<4.75)return {m:'bite',ly:-1,wide:.7,bl:1,br:1};if(t<5.15)return {m:'oh',ly:-1,wide:1,bl:1.3,br:1.3,dy:-10}
 if(t<6)return {m:'bite',ly:-1,wide:1,bl:1.2,br:1.2,r:Math.sin(t*50)*1.2,dy:-10}
 if(t<7.4)return {m:'grin',ly:-1,wide:.4,bl:1.1,br:1.1,dy:-34*Math.abs(Math.sin((t-6)*7))*(1-seg(t,6.6,7.2)),blush:1}
 if(t<8.6)return {m:'smile',ly:-.8,lid:b,bl:.6,br:.6,r:5,blush:1};return {m:'smirk',ly:-.7,br:1.2,bl:-.2,lid:.2,r:3,lx:t>9.1?.3:0}}
const panel=(t,e)=>`<g>${`<rect y="1290" width="1080" height="640" fill="${C.wall}"/><rect x="60" y="1480" width="960" height="560" rx="110" fill="${C.teal}"/>`}${at(200,1158,.945,person(HER,e))}</g>`
const head=(title,sub,avs)=>`<rect width="1080" height="290" fill="#fff"/><rect y="288" width="1080" height="4" fill="${C.line}"/><path d="M66 186l-26 28 26 28" stroke="${C.plum}" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${avs}${G(avs.length?330:110,212,title,64)}${T(avs.length?332:112,258,sub,36,{c:C.soft})}`
const avs3=()=>avatar(NOOR,130,214,44,NB)+avatar(EMMA,196,214,44,EB,{m:'grin'})+avatar(YARA,262,214,44,YB,{m:'grin'})
const bgChat=`<rect width="1080" height="1920" fill="#fbe0e7"/>`
const sD=t=>bgChat+chat(t,MSG,330,1262)+head('Meidenoverleg','Noor, Emma, Yara',avs3())+panel(t,faceD(t))
const LINE='Ik hoor dat jij niet kunt koken?'
function sE(t){const n=Math.floor(seg(t,.35,1.35)*LINE.length),sent=t>1.6,it=[{t:-1,me:0,lines:['Hoi! Jij ook op de bank?']},{t:1.6,me:1,lines:['Ik hoor dat jij niet','kunt koken?']},{t:2.35,end:3.2,dots:1},{t:3.25,lines:['Klopt. Maar ik kan wel','heel goed pizza bestellen.']}]
 const cur=(t*3%1)<.5?'|':'',ty=sent?'Bericht':LINE.slice(0,n)+cur,sz=44
 const e=t<1.6?{m:'smirk',ly:-.5,bl:.2,br:1,r:3,lid:blink(t)}:t>2.35&&t<3.25?{m:'bite',ly:-.7,wide:.6,bl:1,br:1}:{m:'grin',ly:-.4,dy:t>3.25?-26*Math.abs(Math.sin((t-3.25)*7))*(1-seg(t,3.8,4.4)):0,bl:.9,br:.9,r:5,blush:1,happy:(t>1.95&&t<2.35)||t>3.75?1:0}
 const pr=1-.12*Math.sin(Math.PI*seg(t,1.48,1.68))
 return `<rect width="1080" height="1920" fill="${C.tint}"/>`+chat(t,it,400,1090)+T(540,360,'Jullie vinden elkaar leuk.',36,{c:C.soft,a:'middle'})
 +head('Bas, 31','Online',avatar(BAS,200,214,52,C.peach,{m:'grin'})+logo(990,214,84)).replace('x="330"','x="280"').replace('x="332"','x="282"')
 +`<rect x="36" y="1130" width="792" height="112" rx="40" fill="#fff" stroke="${C.line}" stroke-width="5"/>${T(70,1201,ty,sz,{c:sent?C.soft:C.plum})}<g transform="translate(940 1186) scale(${pr})"><rect x="-96" y="-56" width="192" height="112" rx="56" fill="${C.cherry}"/>${T(0,16,'Stuur',46,{w:750,f:'Gabarito',c:'#fff',a:'middle'})}</g>`+panel(t,e)}
const slice=`<path d="M-62 -40Q0 -66 62 -40L4 96Z" fill="#fff0c2"/><path d="M-66 -36Q0 -68 66 -36" stroke="#c9793a" stroke-width="26" fill="none" stroke-linecap="round"/><circle cx="-16" cy="0" r="14" fill="${C.cherry}"/><circle cx="18" cy="14" r="13" fill="${C.cherry}"/><circle cx="2" cy="50" r="10" fill="${C.cherry}"/>`
function sF(t){const see=t>2.45,up=out(seg(t,1.35,1.75))-io(seg(t,2.2,2.6)),took=t>1.95
 const near=x=>see?{m:'oh',ly:1,lx:x*.5,wide:1,bl:1.2,br:1.2,dy:-14}:{m:t>.35&&t<1?(Math.floor(t*7)%2?'smirk':'smile'):'grin',lx:x,ly:0,bl:.5,br:.5,r:x*(3+3*out(seg(t,.9,1.4))),blush:1,happy:t>1.05?1:0}
 const armU=(p,x,k)=>`<path d="M${x} 1450Q${x-k*30} 1640 ${x+k*70} 1590" stroke="${p.shirt}" stroke-width="84" fill="none" stroke-linecap="round"/>`
 const bite=see?0:Math.max(0,Math.sin(t*5))*16
 const hand=(p,x,rt)=>`<g transform="translate(${x} ${1500-bite}) rotate(${180+rt}) scale(1.2)">${slice}</g><circle cx="${x}" cy="${1572-bite}" r="38" fill="${p.skin}"/>`
 let hearts='';for(let i=0;i<5;i++){const p=seg(t,.9+i*.22,2.3+i*.22);if(p>0&&p<1)hearts+=`<g opacity="${1-p}">${logo(540+(rnd(i)-.5)*200*p,960-p*(260+rnd(i+9)*160),60+rnd(i+4)*40)}</g>`}
 return `${roomBg()}${at(20,790,.84,person(HER,{...near(.9)}))}${at(455,770,.84,person(BAS,{...near(-.9)}))}
<rect x="-80" y="1290" width="200" height="700" rx="100" fill="${shade(C.teal,1.18)}"/><rect x="960" y="1290" width="200" height="700" rx="100" fill="${shade(C.teal,.85)}"/>
<path d="M50 1920V1770Q160 1640 400 1680 540 1700 680 1680 920 1640 1030 1770V1920Z" fill="${C.cherry}"/><path d="M130 1920Q140 1780 220 1690M950 1920Q940 1780 860 1690" stroke="#ff7aa6" stroke-width="16" fill="none"/>
${armU(HER,150,1)}${armU(BAS,930,-1)}${hand(HER,262,8)}${hand(BAS,818,-8)}
<path d="M352 1690L376 1480H704L728 1690Z" fill="#d99a5b"/><path d="M376 1660L396 1500H684L704 1660Z" fill="#e8b27a"/>${logo(540,1575,120)}
<path d="M340 1690H740L770 1800H310Z" fill="#e8b27a"/><ellipse cx="540" cy="1740" rx="190" ry="44" fill="#c9793a"/><ellipse cx="540" cy="1736" rx="172" ry="36" fill="#fff0c2"/><g fill="${C.cherry}"><ellipse cx="430" cy="1730" rx="20" ry="9"/><ellipse cx="640" cy="1728" rx="20" ry="9"/><ellipse cx="600" cy="1752" rx="20" ry="9"/><ellipse cx="480" cy="1754" rx="20" ry="9"/><ellipse cx="540" cy="1718" rx="20" ry="9"/></g>${took?'<path d="M540 1732L470 1784H610Z" fill="#e8b27a"/>':''}<path d="M310 1800H770V1850H310Z" fill="#c98548"/>
${up>0?at(550,2120-up*232,1.15,cat(t,took?0:-1)+(took?`<g transform="translate(-22 -86) rotate(-90) scale(.72)">${slice}</g>`:'')):''}${hearts}
${G(70,240,'Zaterdagavond,',100,{c:'#fff'})}${G(70,350,'een week later.',100,{c:'#fff'})}`}
function sG(t){const l=pop(seg(t,.15,.65)),n=pop(seg(t,.6,.95)),s=out(seg(t,1.0,1.35)),beat=1+.035*Math.pow(Math.max(0,Math.sin((t-.7)*5.2)),6),k=30
 return `<rect width="1080" height="1920" fill="${C.cherry}"/><g transform="translate(540 660) scale(${k*beat}) translate(-12 -12.6)"><path d="${HL}" fill="#fff" transform="translate(${-30*(1-l)} 0) rotate(${-20*(1-l)} 12 12)"/><path d="${HR}" fill="${C.tang}" transform="translate(${30*(1-l)} 0) rotate(${20*(1-l)} 12 12)"/></g>
<g transform="translate(540 1180) scale(${n})">${G(0,0,'Evenly',230,{c:'#fff',a:'middle'})}</g><g opacity="${s}" transform="translate(0 ${40*(1-s)})">${G(540,1330,'Dates die je vrienden',84,{c:'#fff',a:'middle',w:700})}${G(540,1426,'al kennen.',84,{c:'#fff',a:'middle',w:700})}</g>`}
const TA=3,TB=4.9,TC=8.7,TD=10.8,TE=20.4,TF=25.4,TG=29
function frame(t){uid=0;let s=''
 const up=(a,b,x)=>x>=1?b:a+`<g transform="translate(0 ${H*(1-x)})">${b}</g>`
 if(t<TA)s=sA(t);else if(t<TB)s=up(t<TA+.25?sA(t):'',sB1(t-TA),io(seg(t,TA,TA+.25)))
 else if(t<TC)s=up(t<TB+.3?sB1(t-TA):'',sB2(t-TB),io(seg(t,TB,TB+.3)));else if(t<TD)s=sC(t-TC)
 else if(t<TE)s=sD(t-TD);else if(t<TF){const x=io(seg(t,TE,TE+.3));s=x>=1?sE(t-TE):`<g transform="translate(${-1080*x} 0)">${sD(t-TD)}</g><g transform="translate(${1080*(1-x)} 0)">${sE(t-TE)}</g>`}
 else if(t<TG)s=sF(t-TF);else{const x=seg(t,TG,TG+.35);s=x<1?sF(t-TF)+`<clipPath id="w"><circle cx="540" cy="960" r="${1150*io(x)}"/></clipPath><g clip-path="url(#w)">${sG(t-TG)}</g>`:sG(t-TG)}
 document.getElementById('s').innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">${s}</svg>`}
window.ready=Promise.all(['800 60px Gabarito','700 60px Gabarito','500 40px Figtree','700 40px Figtree'].map(f=>document.fonts.load(f)))
