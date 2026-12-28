/* Emoji and stickers for a chat. Everything is in the app itself, so choosing one asks nobody anything.
   The phone draws the emoji. Only ones that Android 10 knows are here. */
const EMOJI=[
 ['Smileys','😀 😃 😄 😁 😆 😅 😂 🤣 🙂 🙃 😉 😊 😇 🥰 😍 🤩 😘 😗 😚 😙 😋 😛 😜 🤪 😝 🤗 🤭 🤫 🤔 🤨 😐 😑 😶 😏 😒 🙄 😬 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤧 🥵 🥶 🥴 😵 🤯 🤠 🥳 😎 🤓 🧐 😕 😟 🙁 😮 😯 😲 😳 🥺 😦 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 😈 💀 💩 🤡 👻 👽 🤖 😺 😹 😻 🙈 🙉 🙊'],
 ['Hearts','❤️ 🧡 💛 💚 💙 💜 🤎 🖤 🤍 💕 💞 💓 💗 💖 💘 💝 💔 💋 💌 🌹 💐 💍 💑 👩‍❤️‍👩 👨‍❤️‍👨 🔥 ✨ 💫 💯'],
 ['Hands and people','👋 🤚 ✋ 🖖 👌 🤏 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 👍 👎 ✊ 👊 👏 🙌 👐 🤝 🙏 ✍️ 💪 👀 🙋‍♀️ 🙋 🙋‍♂️ 🤷‍♀️ 🤷 🤷‍♂️ 🤦‍♀️ 🤦 🤦‍♂️ 💃 🕺 🚶 🏃 🧘 👫 👭 👬'],
 ['Animals and nature','🐶 🐱 🐭 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🐦 🦆 🦉 🐴 🦄 🐝 🦋 🐌 🐢 🐙 🐬 🐳 🦥 🌸 🌻 🌷 🌵 🌲 🍀 🍂 🌍 🌙 ⭐ ☀️ ⛅ 🌧️ ⛈️ 🌈 ❄️ ⛄ 🌊'],
 ['Food and drink','🍎 🍌 🍉 🍇 🍓 🍒 🍑 🥑 🌶️ 🥐 🧀 🥞 🍔 🍟 🍕 🌮 🥗 🍝 🍜 🍣 🍦 🍩 🍪 🎂 🍰 🧁 🍫 🍿 ☕ 🍵 🍺 🍻 🥂 🍷 🍸 🍹 🍾'],
 ['Things to do','⚽ 🏀 🎾 🏐 🏓 🏸 🏊 🚴 🧗 ⛵ ⛷️ 🎳 🎯 🎲 🎮 🧩 ♟️ 🎨 🎬 🎤 🎧 🎸 🎹 🎻 📚 📷 🏕️ 🏖️ ⛰️ 🗺️ 🚲 🚗 🚆 ✈️ 🏠 🎉 🎁 🎈 🎄 📅 ⏰ 📍 📞 💡 ✅ ❌ ❓ ❗']
].map(([n,l])=>[n,l.split(' ')]);
// A message that is only one, two or three emoji is shown big.
const ONE='(?:[0-9#*]\\uFE0F?\\u20E3|\\p{Regional_Indicator}{2}|\\p{Extended_Pictographic}[\\u{E0020}-\\u{E007F}]+|\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier})*(?:\\u200D\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier})*)*)',BIG=new RegExp(`^${ONE}(?:\\s*${ONE}){0,2}$`,'u'),END=new RegExp(`(?:${ONE}|.\\p{M}*)$`,'us');
// The last whole character as people see it. Older phones do not have Segmenter, and get nearly the same from END.
const tail=t=>{if(window.Intl&&Intl.Segmenter){let x='';for(const s of new Intl.Segmenter().segment(t))x=s.segment;return x}return(t.match(END)||[''])[0]};

/* The stickers are the heart of two halves with a face. A sticker travels as its line of text, "👋 Hi! (sticker)",
   so nothing new goes between phones, and a version that does not know it shows that line. Never change a line that is
   already in use: chats keep it. */
const NIGHT='#2a0d1f',ln=(d,w=7,c=NIGHT)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`,fl=(d,c)=>`<path d="${d}" fill="${c}"/>`,ci=(x,y,r,c=NIGHT)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const mini=(x,y,k,a=0)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${k}) translate(-12 -12)">${fl(HL,'#d4145a')}${fl(HR,'#ff8a3d')}</g>`;
const EYES=ci(74,90,8)+ci(126,90,8)+ci(77,87,2.6,'#fff')+ci(129,87,2.6,'#fff'),SHUT=ln('M64 92q10 9 20 0')+ln('M116 92q10 9 20 0'),GLAD=ln('M63 94q11-14 22 0')+ln('M115 94q11-14 22 0'),SMILE=ln('M82 110q18 17 36 0'),OPEN=fl('M78 107h44q-2 27-22 27t-22-27z',NIGHT)+fl('M88 126q12-9 24 0-5 8-12 8t-12-8z','#ff6b9b'),BLUSH=ci(58,108,8,'#ffb3c7')+ci(142,108,8,'#ffb3c7');
// [the line of text, its name, the face, what is around the heart]
const STICKERS=[
 ['👋 Hi!','Hi!',EYES+SMILE,ln('M166 104q14-10 16-30',9,'#ff8a3d')+`<g transform="rotate(14 182 56)">${ln('M173 58V42M182 56V36M191 58V42',8,'#ff8a3d')}${ci(182,64,13,'#ff8a3d')}</g>`+ln('M150 30q8 2 12 9M158 16q12 3 18 12',5,'#d4145a')],
 ['😂 Haha!','Haha!',ln('M64 82l18 9-18 9')+ln('M136 82l-18 9 18 9')+OPEN,fl('M44 96q-20 8-18 21 3 11 14 6 9-6 4-27zM156 96q20 8 18 21-3 11-14 6-9-6-4-27z','#4aa8ff')],
 ['😍 Love it!','Love it!',`<g fill="#fff">${[74,126].map(x=>`<path transform="translate(${x} 90) scale(1.500) translate(-12 -12)" d="M12 20.500C6 16 2 13 2 8.600A5.300 5.300 0 0 1 12 5.500A5.300 5.300 0 0 1 22 8.600C22 13 18 16 12 20.500Z"/>`).join('')}</g>`+OPEN,mini(28,46,1.5,-18)+mini(174,40,1.9,16)],
 ['😘 Kiss!','Kiss!',ci(74,90,8)+ci(77,87,2.6,'#fff')+ln('M116 92q10 9 20 0')+BLUSH+ln('M108 106q13 3 3 9 12 3-1 11',6),mini(160,142,1.6,14)+mini(182,112,1.1,24)],
 ['😊 Aww!','Aww!',GLAD+BLUSH+SMILE,mini(100,24,1.4)],
 ['🎉 Yay!','Yay!',GLAD+OPEN,fl('M70 50L100 2l30 48q-30 12-60 0z','#6a2bd9')+ci(100,6,8,'#ffd23f')+ln('M84 32l32 12',6,'#ffd23f')+ln('M20 60l10 8M178 56l-9 10',7,'#d4145a')+ln('M14 100h12M174 100h12',7,'#ff8a3d')],
 ['👍 Yes!','Yes!',EYES+SMILE,ci(158,142,27,'#1f9d61')+ln('M146 143l9 9 16-19',8,'#fff')],
 ['☕ Coffee?','Coffee?',EYES+SMILE,ln('M181 136h6q9 0 9 9t-13 9',6)+fl('M134 126h48v24q0 18-18 18h-12q-18 0-18-18z',NIGHT)+ln('M142 140h32',6,'#ff8a3d')+ln('M148 114q-6-7 0-14M166 114q-6-7 0-14',5,'#b98aa3')],
 ['🤔 Hmm…','Hmm…',EYES+ln('M62 72q10-8 22-4M116 76h20',6)+ln('M86 118q14-8 28 0'),ci(160,42,6)+ci(174,26,8)+ci(190,6,9)],
 ['😅 Oops!','Oops!',EYES+ln('M78 116q7-9 14.500 0t14.500 0 14.500 0'),fl('M164 34q18 22 12 34-6 9-17 5-11-6-7-18 3-9 12-21z','#4aa8ff')],
 ['🥺 Miss you','Miss you',ci(74,92,11)+ci(126,92,11)+ci(78,87,4,'#fff')+ci(130,87,4,'#fff')+ln('M88 122q12-10 24 0'),fl('M138 104q13 16 9 25-5 7-13 4-8-5-5-14 3-7 9-15z','#4aa8ff')],
 ['😴 Good night','Good night',SHUT+ln('M92 114q8 6 16 0'),fl('M40 14a30 30 0 1 0 28 40A26 26 0 0 1 40 14z','#ffd23f')+ln('M146 44h18l-18 20h18M176 8h14l-14 16h14',6)]
].map(([m,n,f,x])=>({m:m+' (sticker)',n,f,x}));
const sticker=m=>STICKERS.find(s=>s.m==m);
const stick=s=>`<svg class="stk" viewBox="-8 -14 220 196" role="img" aria-label="Sticker: ${s.n}"><g transform="translate(13.600 18) scale(7.200)"><g class="u">${fl(HL)}${fl(HR)}</g></g><g class="u">${s.x}</g><g transform="translate(13.600 18) scale(7.200)">${fl('M10 6h4v11l-2 2-2-2z','#fff')}${fl(HL,'#d4145a')}${fl(HR,'#ff8a3d')}</g>${s.f}${s.x}</svg>`;

/* the panel under the message box */
const FACE='<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 14.500q4 4 8 0M9 9.500v.01M15 9.500v.01"/></svg>';
const picker=()=>{const e=U.pk!='s',b=x=>`<button type="button" data-do="emoji" data-i="${x}">${x}</button>`,used=(U.used||[]).filter(x=>EMOJI.some(g=>g[1].includes(x)));
 return`<div class="pt"><button type="button" data-do="pkt" data-i="e" aria-pressed="${e}">Emoji</button><button type="button" data-do="pkt" data-i="s" aria-pressed="${!e}">Stickers</button>${e?'<button type="button" class="rnd" data-do="unemoji" aria-label="Delete"><svg class="ic" viewBox="0 0 24 24"><path d="M9 5h11a1 1 0 011 1v12a1 1 0 01-1 1H9l-6-7zM12 9.500l5 5M17 9.500l-5 5"/></svg></button>':''}</div>
 <div class="pl" tabindex="-1">${e?(used.length?`<h3>Used before</h3><div class="em">${used.map(b).join('')}</div>`:'')+EMOJI.map(([n,l])=>`<h3>${n}</h3><div class="em">${l.map(b).join('')}</div>`).join(''):`<div class="ss">${STICKERS.map((s,i)=>`<button type="button" data-do="stick" data-i="${i}" aria-label="Send sticker: ${s.n}">${stick(s)}<span aria-hidden="true">${s.n}</span></button>`).join('')}</div>`}</div>`};
function showPicker(on){const p=$('pk');if(!p)return;p.hidden=!on;$('pkb').setAttribute('aria-expanded',on);if(on){$('ci').blur();p.innerHTML=picker()}else p.innerHTML=''}
// Type into the message box without opening the keyboard of the phone.
function type(t,del){const i=$('ci');let a=i.selectionStart,b=i.selectionEnd;if(del&&a==b)a-=tail(i.value.slice(0,a)).length;if(i.value.length-(b-a)+t.length>i.maxLength)return;i.setRangeText(t,a,b,'end');i.scrollLeft=i.scrollWidth;U.draft['c'+U.cur]=i.value;keep()}
