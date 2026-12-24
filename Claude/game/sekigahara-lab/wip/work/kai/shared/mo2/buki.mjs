import path from 'node:path'; import {pathToFileURL} from 'node:url';
const M=await import(pathToFileURL(path.resolve(process.argv[2]))),{Q,V}=M,K=M.bake(1),L=new Map(K.list);
for(const [k,ts] of [['d8A',[3.0,3.27]],['d3A',[2.6,2.8]],['d1A',[.4,.57]]]){const c=L.get(k);console.log(k);for(let t=ts[0];t<=ts[1]+.001;t+=1/30){const p=c.f(t);const b=Q.rot(M._lab.weaponQ(p.wd,p.we,p.wr,p.wt),[0,1,0]);console.log(t.toFixed(2),'wd',p.wd.toFixed(0),'we',p.we.toFixed(0),'wr',p.wr.toFixed(0),'wt',p.wt.toFixed(0),'刃の先',b.map(v=>v.toFixed(2)).join(','),'高さ',p.wy.toFixed(2));}}
