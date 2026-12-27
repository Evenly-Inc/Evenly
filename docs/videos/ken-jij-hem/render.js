// node render.js <out folder> [t1,t2,... or 1-200]: no times is every picture, 30 a second; 1-200 is a range of pictures, so parts can run at the same time
const {spawn}=require('child_process'),fs=require('fs'),path=require('path'),os=require('os'),{pathToFileURL}=require('url')
// PAGE: another page to draw, from this folder. The letters come from the app itself
fs.writeFileSync(path.join(__dirname,'fonts.css'),fs.readFileSync(path.join(__dirname,'../../../ui/index.html'),'utf8').match(/@font-face\{[^}]*\}/g).join('\n'))
const out=process.argv[2],rg=(process.argv[3]||'').match(/^(\d+)-(\d+)$/),list=!rg&&process.argv[3]&&process.argv[3].split(',').map(Number),prof=fs.mkdtempSync(path.join(os.tmpdir(),'film-'))
const ch=spawn(process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port=0','--user-data-dir='+prof,'--allow-file-access-from-files','--hide-scrollbars','--no-first-run','about:blank'],{stdio:['ignore','ignore','pipe']})
let log='';ch.stderr.on('data',d=>{log+=d;const m=log.match(/ws:\/\/127[^\s]+/);if(m&&!ch.on2){ch.on2=1;go(+m[0].match(/:(\d+)\//)[1]).catch(e=>{console.error(e);ch.kill();process.exit(1)})}})
async function go(port){const pg=(await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type=='page'),ws=new WebSocket(pg.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r)
 let n=0;const w={};ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){w[d.id](d);delete w[d.id]}}
 const S=(method,params={})=>new Promise((r,j)=>{w[++n]=d=>d.error?j(new Error(JSON.stringify(d.error))):r(d.result);ws.send(JSON.stringify({id:n,method,params}))})
 const E=async x=>{const r=await S('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 await S('Emulation.setDeviceMetricsOverride',{width:1080,height:1920,deviceScaleFactor:1,mobile:false})
 await S('Page.enable');await S('Page.navigate',{url:pathToFileURL(path.resolve(__dirname,process.env.PAGE||'film.html')).href});await new Promise(r=>setTimeout(r,1500));await E('ready.then(()=>1)')
 console.log('fonts',await E("document.fonts.check('800 60px Gabarito')&&document.fonts.size"))
 const dur=await E('window.LENGTH||DUR'),ts=list||Array.from({length:Math.round(dur*30)},(_,i)=>i/30),lo=rg?+rg[1]-1:0,hi=rg?Math.min(+rg[2],ts.length):ts.length;fs.mkdirSync(out,{recursive:true})
 for(let i=lo;i<hi;i++){await E(`frame(${ts[i]})`);const r=await S('Page.captureScreenshot',{format:'jpeg',quality:list?80:96});fs.writeFileSync(path.join(out,String(i+1).padStart(4,'0')+'.jpg'),Buffer.from(r.data,'base64'))}
 console.log(hi-lo,'pictures');await S('Browser.close').catch(()=>{});setTimeout(()=>process.exit(0),500)}
