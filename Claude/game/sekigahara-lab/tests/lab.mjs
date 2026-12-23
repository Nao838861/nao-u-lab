import {open} from './lib.mjs';import fs from 'fs';
const o=await open('new','lab.html',1600,900);await o.p.waitForFunction('window.__ready',null,{timeout:60000});console.log(await o.p.evaluate('JSON.stringify(tris)'));
const J=JSON.parse(fs.readFileSync(process.argv[2]));for(const s of J){let cells=s.cells;if(s.duet){cells=s.t.map(t=>({m:[[s.g[0],s.duet+'A',t,0,-s.d/2,0],[s.g[1],s.duet+'B',t,0,s.d/2,3.14159]],cam:s.cam||[4.6,1.7,.3],at:[0,.95,.2]}))}else if(s.clip){cells=s.t.map(t=>({m:[[s.g,s.clip,t]],cam:s.cam||[3.6,1.5,2.6],at:s.at||[0,.95,.1]}))}
 fs.writeFileSync('l_'+s.name+'.jpg',Buffer.from((await o.p.evaluate(([c,n,f])=>window.sheet(c,n,f),[cells,s.cols||4,s.fov||30])).split(',')[1],'base64'))}await o.close();
