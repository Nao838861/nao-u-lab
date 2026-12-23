import {open} from './lib.mjs';import fs from 'fs';
const o=await open('new','?q=light',480,270),p=o.p;p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.evaluate(()=>{window.__manual=1});await p.waitForFunction('window.__ready',null,{timeout:200000});
await p.screenshot({path:'e_start.png'});
await p.evaluate(()=>document.getElementById('pvSaveStart').click());await p.waitForFunction('window.__pv');await p.waitForTimeout(500);await p.setViewportSize({width:1100,height:640});await p.screenshot({path:'e_ask.png'});
console.time('exp');const b=await p.evaluate(async()=>{const b=await window.__pv.save({w:480,h:270,fps:10,q:'light',from:54.6,to:58.4,warm:3});const a=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)});console.timeEnd('exp');fs.writeFileSync('e.mp4',Buffer.from(b,'base64'));await p.waitForTimeout(1500);await p.screenshot({path:'e_done.png'});
// 上映（描画だけ止めて、実時間で流れるか）
console.log(await p.evaluate(()=>{const g=window.__g;g.eng.render=()=>g.troops.E.uCam.value.copy(g.camera.position);delete window.__manual;window.__loop();window.__pv.play();return document.getElementById('pvBox').textContent}));
for(let i=0;i<13;i++){await p.waitForTimeout(6000);console.log(await p.evaluate(()=>{const P=window.__pv;return [performance.now()/1000|0,P.T.toFixed(1),P.state,P.sec,P.ready,P.cur?.k??P.cur?.card].join(' ')}))}
await p.evaluate(()=>window.__pv.leave());await p.waitForTimeout(4000);console.log('leave',await p.evaluate(()=>document.body.className+'|'+document.getElementById('clock').textContent+'|'+document.getElementById('start').hidden+'|'+innerWidth+'x'+window.__g.eng.r.domElement.width));await p.screenshot({path:'e_back.png'});await o.close();
