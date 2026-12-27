// "Crisisoverleg", the second video. Uses the people and the sofa of ../ken-jij-hem/film.js.
// The company hinder is made up: its own logo and its own colours.
window.LENGTH=39.7
const O={wall:'#c6cfd9',dark:'#a9b5c3',table:'#46525f',blue:'#3d6488',ink:'#26323f'}
const DIR={skin:'#e8a87c',hair:'#8d858a',shirt:'#33414f',h:'side',glasses:1,pak:1,das:O.blue},ANN={skin:'#7d4a30',hair:'#22141a',shirt:'#77859a',h:'bun',ear:1,pak:1},ROB={skin:'#f3bf9a',hair:'#8a5a34',shirt:'#566578',h:'short',beard:1,pak:1,das:'#8fa3b8'},STA={skin:'#9c6240',hair:'#1f1216',shirt:C.tang,h:'curls'}
// hinder: a burnt match, which is also the i in the name. Drawn by us.
const INKT='#17191c'
const lucifer=(x,y,h,rook=1)=>`<g transform="translate(${x} ${y}) scale(${h/100})">${rook?'<path d="M0 -122c-22 -18 20 -30 2 -52 -14 -18 12 -26 4 -42" stroke="#9aa3ad" stroke-width="9" fill="none" stroke-linecap="round"/>':''}<path d="M-11 0V-78H11V0Z" fill="#e2604f"/><path d="M-11 -46L-4 -56 3 -46 11 -58V-80H-11Z" fill="${INKT}"/><ellipse cy="-90" rx="19" ry="24" fill="${INKT}"/></g>`
const hlogo=(x,y,s,c=O.blue,w='#fff')=>`<g transform="rotate(18 ${x} ${y})">${lucifer(x,y+s*.66,s*.62)}</g>`
const merk=(x,y,s,c=O.blue,w)=>{const F='Georgia,serif',z=s*1.22,o={w:700,f:F,c:INKT},a=tw('h',z,700,F),i=z*.3,b=tw('nder',z,700,F),l=x-(a+i+b)/2;return T(l,y,'h',z,o)+lucifer(l+a+i/2,y,z*.62)+T(l+a+i,y,'nder',z,o)}
const praat=(t,a,b)=>t>a&&t<b?(Math.floor(t*8)%2?'praat':'flat'):null
const zaal=()=>`<rect width="1080" height="1920" fill="${O.wall}"/><path d="M0 560H1080M270 0V1500M810 0V1500" stroke="${O.dark}" stroke-width="6" opacity=".5"/>`
const tafel=y=>`<path d="M-40 ${y+60}Q540 ${y-60} 1120 ${y+60}V1920H-40Z" fill="${O.table}"/><path d="M-40 ${y+60}Q540 ${y-60} 1120 ${y+60}V${y+100}Q540 ${y-20} -40 ${y+100}Z" fill="${shade(O.table,1.35)}"/>`
const mok=(x,y,s=1)=>at(x,y,s,`<path d="M50 -70q52 0 48 36t-52 32" stroke="#fff" stroke-width="16" fill="none"/><path d="M-60 -90H60L50 20H-50Z" fill="#fff"/><ellipse cy="-90" rx="60" ry="15" fill="#e4e9ee"/><ellipse cy="-88" rx="50" ry="10" fill="#5b3a26"/>${hlogo(0,-34,52)}`)
// the chart on the wall: k is how much of the line is drawn
const LIJN='M90 640L200 690 290 660 420 800 520 770 660 930 770 910 985 1120'
const grafiek=k=>`<rect x="40" y="585" width="1000" height="640" rx="20" fill="#eef2f6"/><path d="M40 745H1040M40 905H1040M40 1065H1040" stroke="${O.wall}" stroke-width="5"/><path d="${LIJN}" pathLength="100" stroke-dasharray="${k*100} 200" stroke="${C.cherry}" stroke-width="22" fill="none" stroke-linejoin="round"/>${k>=1?`<path d="M1008 1142l-76 -12 58 -58Z" fill="${C.cherry}" stroke="${C.cherry}" stroke-width="10" stroke-linejoin="round"/>`:''}`
function overleg(t,d,a,b,k=1){return zaal()+merk(540,475,108)+grafiek(k)
 +at(540-360*.72,800,.72,person(DIR,d))+at(-120,900,.84,person(ANN,a))+at(595,900,.84,person(ROB,b))+tafel(1500)+mok(330,1640)+mok(770,1650)
 +`<g transform="translate(540 1720) rotate(-3)"><rect x="-120" y="-70" width="240" height="140" rx="8" fill="#fff"/><path d="M-90 -36L-40 -20 0 -30 40 20 90 44" stroke="${C.cherry}" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`}
function dicht(p,e,lines,k,{size=80,bg=O.wall,y=700}={}){return `<rect width="1080" height="1920" fill="${bg}"/><path d="M190 0V1920M890 0V1920" stroke="${O.dark}" stroke-width="8" opacity=".45"/><path d="M-20 300L170 420 300 380 480 640 640 600 830 900 930 880 1100 1160" stroke="${C.cherry}" stroke-width="26" fill="none" stroke-linejoin="round" opacity=".3"/>${at(540-360*1.35,620,1.35,person(p,e))}${tafel(1700)}${lines?bubble(540,y,lines,{k,size}):''}`}
const klik=(t,a)=>pop(seg(t,a,a+.22))
// 1 opening
function c1(t){const m=praat(t,1.25,2.5)||'flat',e={ly:.4,bl:.1,br:.1,lid:blink(t,.9)}
 return `<g transform="translate(540 1100) scale(${lerp(1,1.07,seg(t,0,3.3))}) translate(-540 -1100)">${overleg(t,{m,bl:-.3,br:-.3,tilt:-6,lid:blink(t)},{...e,lx:.8,ly:-.3,m:'flat'},{...e,lx:-.8,ly:-.3,m:'flat'},io(seg(t,.1,1.05)))}</g>${G(540,215,'Crisisoverleg.',116,{c:O.ink,a:'middle',o:1})}${bubble(540,850,['We zijn twee','klanten kwijt.'],{k:klik(t,1.15),size:84})}`}
const c2=t=>dicht(ANN,{m:praat(t,.1,.9)||'flat',bl:.8,br:.8,tilt:10,lid:blink(t,1)},['Hadden ze geen','zin meer?'],klik(t,.1),{size:96})
const c3=t=>dicht(DIR,{m:praat(t,.35,.75)||'flat',bl:-.6,br:-.6,tilt:-12,lid:.25,dy:lerp(0,14,out(seg(t,0,1.4)))},['Erger.'],klik(t,.35),{size:130,bg:O.dark})
// 2 the proof on the screen
function c4(t){const i='tv'+uid++,z=lerp(.9,.98,seg(t,0,3)),on=seg(t,.25,.4),sh=t>1.05&&t<1.4?Math.sin(t*80)*8*(1.4-t)/.35:0
 return `<rect width="1080" height="1920" fill="${O.ink}"/><g transform="translate(${540+sh} 900) scale(${z}) translate(-540 -900)"><rect x="20" y="420" width="1040" height="1010" rx="40" fill="#10161d"/><clipPath id="${i}"><rect x="50" y="450" width="980" height="950" rx="18"/></clipPath><g clip-path="url(#${i})"><rect width="1080" height="1920" fill="#1d2833"/><g opacity="${on}">${at(50,-340,.907,sF(1.2)+at(550,1888,1.15,cat(1.2,-1)))}</g></g>
 <path d="M60 390H1020" stroke="none"/></g>${bubble(540,400,['Ze hebben elkaar','gevonden.'],{k:klik(t,1.05),size:100})}
 ${at(-60,1440,.62,person(ANN,{m:t>1.05?'oh':'flat',ly:-1,wide:t>1.05?1:0,bl:1,br:1}))}${at(700,1440,.62,person(ROB,{m:t>1.05?'oh':'flat',ly:-1,wide:t>1.05?1:0,bl:1,br:1}))}`}
// 3 the cookie
function c5(t){const v=Math.max(0,t-.75),y=Math.min(1530,1240+2600*v*v),w=y>=1530,koek=`<circle r="62" fill="#c98548"/><g fill="#5b3a26"><circle cx="-22" cy="-16" r="10"/><circle cx="20" cy="-24" r="9"/><circle cx="8" cy="20" r="11"/><circle cx="-26" cy="24" r="8"/></g>`
 let sp='';if(w){const p=seg(t,1.08,1.65);for(let i=0;i<9;i++){const a=(i-4)*.34;sp+=`<circle cx="${540+Math.sin(a)*330*p}" cy="${1500-Math.cos(a)*420*p*(1-p)*1.9+p*120}" r="${18*(1-p)+4}" fill="#5b3a26" opacity="${1-seg(p,.8,1)}"/>`}}
 return `<rect width="1080" height="1920" fill="${O.wall}"/>${at(540-360*1.25,330,1.25,person(ROB,{m:'oh',wide:1,bl:1.3,br:1.3,ly:t>.95?1:0,lid:blink(t,2.4)}))}${tafel(1700)}${w?'':`<g transform="translate(540 ${y}) rotate(${v*200})">${koek}</g>`}${mok(540,1720,2.1)}${sp}
 <g transform="translate(700 ${1290})"><path d="M330 420Q300 60 0 0" stroke="${ROB.shirt}" stroke-width="110" fill="none" stroke-linecap="round"/><circle cx="-60" cy="-14" r="50" fill="${ROB.skin}"/>${[0,1,2].map(i=>`<rect x="-132" y="${-52+i*30}" width="70" height="26" rx="13" fill="${ROB.skin}" transform="rotate(${t>.75?-22:0} -62 0)"/>`).join('')}</g>${w&&t<1.7?bubble(790,1480,['Plop.'],{k:klik(t,1.1),size:70,bg:C.peach}):''}`}
// the order: the ideas after this are to prevent the next couple, not to get these two back
const c5b=t=>{const klap=t<.3?lerp(1500,1745,Math.pow(seg(t,.12,.3),2)):1745-26*Math.abs(Math.sin((t-.3)*14))*(1-seg(t,.3,.7)),sh=t>.3&&t<.6?Math.sin(t*90)*14*(.6-t)/.3:0
 return `<g transform="translate(0 ${sh})">${dicht(DIR,{m:praat(t,.35,1.5)||'flat',bl:-.7,br:-.7,tilt:-16,wide:.4,r:t>.3?2:0},['Hoe dan?!','Dit mag nooit meer!'],klik(t,.32),{size:92,bg:O.dark})}</g><path d="M1010 1960Q960 1800 850 ${klap+20}" stroke="${DIR.shirt}" stroke-width="120" fill="none" stroke-linecap="round"/><rect x="752" y="${klap-62}" width="136" height="118" rx="50" fill="${DIR.skin}"/><path d="M786 ${klap-56}v52M820 ${klap-60}v54M852 ${klap-56}v50" stroke="${shade(DIR.skin,.8)}" stroke-width="6" stroke-linecap="round"/>`}
// 4 panic
const pan=(t,x={})=>({wide:.6,dy:-14*Math.abs(Math.sin(t*9)),...x})
const c6=t=>dicht(ANN,pan(t,{m:praat(t,.05,1.2)||'grin',bl:1.1,br:1.1}),['Laten we meer','advertenties tonen!'],klik(t,.05),{size:92})
const al=(size,x={})=>t=>dicht(DIR,{m:praat(t,.08,.6)||'flat',lid:.4,bl:-.3,br:-.3,...x},['Doen we al.'],klik(t,.08),{size,bg:O.dark}),c7=al(104),c7b=al(120),c7c=al(140,{lid:.6,ly:.3})
const c8=t=>dicht(ROB,pan(t,{m:praat(t,.05,1.2)||'grin',bl:1.1,br:1.1}),['Laten we geld vragen','voor een antwoord!'],klik(t,.05),{size:88})
const VISSER={skin:'#eeb58f',hair:'#5a4030',shirt:'#5f7d5a',h:'short',beard:1}
const vis=`<path d="M-150 0Q-60 -85 70 -40L140 -90V90L70 40Q-60 85 -150 0Z" fill="#7fa8b8"/><path d="M-150 0Q-60 85 70 40L60 20Q-40 40 -150 0Z" fill="#dfe9ee"/><circle cx="-100" cy="-12" r="11" fill="${C.plum}"/><path d="M-62 -36q22 36 0 66" stroke="#5e8696" stroke-width="7" fill="none"/>`
const c9=t=>{const i='v'+uid++;return dicht(ANN,pan(t,{m:praat(t,.05,1.3)||'grin',bl:1.2,br:1.2,wide:1}),['Laten we alleen mannen','met een vis tonen!'],klik(t,.05),{size:80})+`<g transform="translate(825 ${lerp(2200,1545,pop(seg(t,.25,.55)))}) rotate(7)"><rect x="-210" y="-260" width="420" height="520" rx="26" fill="#fff"/><clipPath id="${i}"><rect x="-184" y="-234" width="368" height="430" rx="14"/></clipPath><g clip-path="url(#${i})"><rect x="-184" y="-234" width="368" height="430" fill="#bfe0ea"/><rect x="-184" y="40" width="368" height="200" fill="#4f93a6"/>${at(-360*.5,-275,.5,person(VISSER,{m:'grin'}))}${at(0,120,.98,vis)}<circle cx="-92" cy="150" r="24" fill="${VISSER.skin}"/><circle cx="84" cy="150" r="24" fill="${VISSER.skin}"/></g></g><circle cx="640" cy="1745" r="54" fill="${ANN.skin}"/>`}
// 5 the intern
const c9b=t=>`<g transform="translate(${t<.5?Math.sin(t*80)*8*(1-t*2):0} 0)">${dicht(DIR,{m:praat(t,.08,1.6)||'flat',wide:.8,bl:.9,br:.9,tilt:-8,dy:-10*Math.abs(Math.sin(t*6))*(1-seg(t,1.2,1.6))},['Hoe hebben ze elkaar','dan gevonden?!'],klik(t,.08),{size:88,bg:O.dark})}</g>`
// the intern knows the answer, and gives it away with the phone
const stage=(t,e,tel,tekst)=>`<rect width="1080" height="1920" fill="${O.wall}"/><path d="M190 0V1920M890 0V1920" stroke="${O.dark}" stroke-width="8" opacity=".45"/>${at(540-360*1.1,800,1.1,person(STA,e))}<g transform="translate(400 1740) rotate(-3)"><rect x="-130" y="-52" width="260" height="104" rx="14" fill="#fff"/>${T(0,18,'stagiair',54,{w:700,a:'middle'})}</g><g transform="translate(${tel.x} ${tel.y}) rotate(${tel.r})"><path d="M20 150Q60 330 -20 460" stroke="${shade(STA.shirt,.85)}" stroke-width="110" fill="none" stroke-linecap="round"/>${phoneBack()}${[0,1,2,3].map(i=>`<rect x="${-104}" y="${10+i*36}" width="58" height="32" rx="16" fill="${STA.skin}"/>`).join('')}<circle cx="84" cy="80" r="40" fill="${STA.skin}"/></g>${tekst||''}`
const c10=t=>{const o=pop(seg(t,.1,.4));return stage(t,{m:praat(t,.45,1.7)||(t<.45?'smile':'grin'),bl:.7,br:.7,lx:t<.45?.5:0,lid:blink(t,.3),blush:.5},{x:845,y:lerp(2150,1500,o),r:8+Math.sin(t*5)*2},bubble(540,880,['Via hun vrienden.','In Evenly.'],{k:klik(t,.4),size:104}))}
const c11=t=>{const z={m:'flat',lid:t>1.45&&t<1.6?1:.15,bl:-.4,br:-.4,tilt:-10};return `<g transform="translate(540 1150) scale(${lerp(1.12,1.24,seg(t,0,1.9))}) translate(-540 -1150)">${overleg(t,{...z,m:praat(t,.55,1.3)||'flat'},z,z)}</g>${bubble(540,850,['En hoe weet','jij dat?'],{k:klik(t,.5),size:96})}`}
const c11b=t=>stage(t,{m:'oeps',wide:1,bl:1.2,br:1.2,tilt:16,lx:t>.35?-.7:0,dy:6},{x:845,y:lerp(1500,2250,io(seg(t,.12,.45))),r:8})
// 6 outside
function c12(t){const blij=seg(t,2.35,2.9),mix=(a,b)=>{const p=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)),x=p(a),y=p(b);return `rgb(${x.map((v,i)=>Math.round(lerp(v,y[i],blij)))})`},buzz=t>1.75&&t<2.35?Math.sin(t*90)*7:0,b=blij>0
 let regen='';if(!b)for(let i=0;i<26;i++){const p=(t*1.5+rnd(i))%1;regen+=`<path d="M${rnd(i+40)*1120} ${p*2000-60}l-10 54" stroke="#7f91a5" stroke-width="6" stroke-linecap="round" opacity="${1-seg(t,2,2.4)}"/>`}
 let hrt='';for(let i=0;i<8;i++){const p=seg(t,2.5+i*.12,3.9+i*.12);if(p>0&&p<1)hrt+=`<g opacity="${1-p}">${logo(540+(rnd(i)-.5)*900*p,1500-p*(700+rnd(i+9)*400),70+rnd(i+4)*50)}</g>`}
 const e=t<1.75?{m:'sad',bl:.5,br:.5,tilt:14,ly:.6,lid:.25,r:-3}:!b?{m:'oh',ly:1,wide:.6,bl:.9,br:.9}:{m:'grin',ly:t<3.1?.9:0,bl:1,br:1,blush:1,happy:t>3.9?1:0,r:4*Math.sin(t*5)}
 const dicht=out(seg(t,0,.25))
 return `<rect width="1080" height="1920" fill="${mix('#9aa8b7',C.peach)}"/>
 <rect x="60" y="560" width="960" height="1100" fill="${mix('#6d7b8b','#8d7f92')}"/>${[0,1,2,3].map(i=>`<rect x="${120+(i%2)*690}" y="${800+(i>>1)*300}" width="150" height="190" rx="8" fill="${mix('#8b9aab','#ffe0a8')}"/>`).join('')}<rect x="150" y="${575}" width="780" height="${190}" rx="16" fill="#fff"/>${merk(540,742,96)}
 <rect x="330" y="820" width="420" height="840" fill="${O.ink}"/><rect x="${330+(1-dicht)*60}" y="820" width="206" height="840" fill="#54616f"/><rect x="${544-(1-dicht)*60}" y="820" width="206" height="840" fill="#54616f"/><rect y="1650" width="1080" height="270" fill="${mix('#59656f',C.wall)}"/>
 ${regen}${at(540-360*.95,770,.95,person(STA,e))}
 <path d="M372 1510q-40 -130 -96 -160q-10 100 60 160ZM352 1510q-20 -170 24 -230q48 110 20 230Z" fill="#3f7f4f"/><rect x="600" y="1420" width="110" height="110" rx="10" fill="#fff"/>${hlogo(655,1476,60)}
 <path d="M250 1500H830L800 1840H280Z" fill="#d99a5b"/><path d="M250 1500H830L826 1546H254Z" fill="#c98548"/>${T(540,1720,'Spullen',88,{w:800,f:'Gabarito',a:'middle',c:'#8a5426'})}<circle cx="262" cy="1660" r="50" fill="${STA.skin}"/><circle cx="818" cy="1660" r="50" fill="${STA.skin}"/>
 <g transform="translate(${520+buzz} 1446) rotate(${8+buzz*.4}) scale(.62)">${phoneBack()}</g><path d="M250 1500H830L826 1546H254Z" fill="#c98548"/>
 ${t>1.75?`<g opacity="${1-seg(t,2.5,2.7)}">${bubble(760,1400,['Bzzt!'],{k:klik(t,1.75),bg:C.tang,size:76})}</g>`:''}${hrt}
 ${t>2.6?`<g transform="translate(540 330) scale(${pop(seg(t,2.6,2.9))})"><rect x="-480" y="-170" width="960" height="340" rx="70" fill="#fff"/>${avatar(EMMA,-340,0,110,C.cherry,{m:'grin',lid:blink(t)})}${G(-200,-50,'Een match!',84)}${logo(400,-84,84)}${(()=>{const c=chip(-204,60,'Vriend van 3 van je vrienden',{bg:C.tang,c:C.plum,size:43});return c.s})()}</g>`:''}`}
// 7 the end
function c13(t){const l=pop(seg(t,.15,.6)),n=pop(seg(t,.5,.85)),k=27,beat=1+.035*Math.pow(Math.max(0,Math.sin((t-.7)*5.2)),6),r=(i,s)=>{const o=out(seg(t,1+i*.55,1.25+i*.55));return `<g opacity="${o}" transform="translate(0 ${36*(1-o)})">${G(540,1270+i*104,s,78,{c:i==2?C.peach:'#fff',a:'middle',w:700})}</g>`}
 return `<rect width="1080" height="1920" fill="${C.cherry}"/><g transform="translate(540 600) scale(${k*beat}) translate(-12 -12.6)"><path d="${HL}" fill="#fff" transform="translate(${-30*(1-l)} 0) rotate(${-20*(1-l)} 12 12)"/><path d="${HR}" fill="${C.tang}" transform="translate(${30*(1-l)} 0) rotate(${20*(1-l)} 12 12)"/></g><g transform="translate(540 1090) scale(${n})">${G(0,0,'Evenly',220,{c:'#fff',a:'middle'})}</g>${r(0,'Geen bedrijf.')}${r(1,'Geen advertenties.')}${r(2,'Wel vrienden van vrienden.')}`}
const PLAN=[[0,c1],[3.3,c2],[4.9,c3],[6.5,c4],[9.7,c5],[12,c5b],[14,c6],[15.7,c7],[16.7,c8],[18.4,c7b],[19.4,c9],[21.4,c7c],[22.4,c9b],[24.6,c10],[27.2,c11],[29.1,c11b],[29.8,c12],[35.3,c13]]
frame=function(t){uid=0;let i=PLAN.length-1;while(PLAN[i][0]>t+1e-6)i--;const [a,f]=PLAN[i];let s=f(t-a);if(f==c13){const x=seg(t,a,a+.35);if(x<1)s=c12(t-29.8)+`<clipPath id="w"><circle cx="540" cy="960" r="${1150*io(x)}"/></clipPath><g clip-path="url(#w)">${s}</g>`}
 document.getElementById('s').innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">${s}</svg>`}
