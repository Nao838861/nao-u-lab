import {open} from './lib.mjs';
const o=await open('new','?q=high',960,540),p=o.p;p.on('pageerror',e=>console.log('PAGEERR',e.message));p.on('console',m=>{const t=m.text();if(/ERROR/.test(t))console.log(t.slice(0,900))});
await p.evaluate(()=>{window.__manual=1});await p.waitForFunction('window.__ready',null,{timeout:200000});
await p.evaluate(async()=>{await window.__seek(Math.round(8.6*1800)*2,false);window.__dt=1/30;const g=window.__g;g.setPlaying(true);window.__loop()});
let n=0;for(const id of (process.argv[2]||'ii,ishida,ieyasu,honda,kuroda,fukushima,otani,kobayakawa,shimazu,ukita,sakon,hosokawa').split(',')){const r=await p.evaluate(id=>{const g=window.__g;document.body.classList.add('closetalk');const ok=window.__lead(id);for(let i=0;i<4;i++)window.__loop();return id+' '+ok+' '+g.eng.r.getContext().getError()},id);console.log(r);await p.screenshot({path:`c_${n++}.png`,timeout:200000})}
await o.close();
