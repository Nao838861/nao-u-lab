// 握っている手の掌が、柄の軸からどれだけ離れているか（mm）。手首の曲がりの最大も
import path from 'node:path'; import {pathToFileURL} from 'node:url';
const M=await import(pathToFileURL(path.resolve(process.argv[2]))),{Q,V}=M,K=M.bake(),L=new Map(M.bake(1).list),R=[];
for(const k in K.id){const [row,n,len]=K.info[K.id[k]],c=L.get(k);const g=(i,b)=>{const a=((row+i)*72+b*2)*4,v=[...K.data.subarray(a,a+8)];return [v.slice(0,4),v.slice(4,7)]};
 for(const [nm,h,fa,F] of [['左',5,4,'fl'],['右',8,7,'fr']]){const D=[],B=[];for(let i=0;i<=n;i++){let p=c.f(len*i/n);if(c.horse)p=p[0];if(p[F]>.02||p.wy<-4)continue;const [q,e]=g(i,h),[w,wp]=g(i,c.kata?16:15),ax=Q.rot(w,[0,1,0]),pl=V.sub(e,V.mul(Q.rot(q,[0,1,0]),.075)),d=V.sub(pl,wp);D.push(V.len(V.sub(d,V.mul(ax,V.dot(d,ax))))*1000);const f=g(i,fa)[0];B.push(Math.acos(Math.max(-1,Math.min(1,V.dot(Q.rot(q,[0,1,0]),Q.rot(f,[0,1,0])))))*57.3);}
 if(D.length){D.sort((a,b)=>a-b);B.sort((a,b)=>a-b);R.push([k+nm,D[D.length>>1],D.at(-1),B[Math.floor(B.length*.95)],B.at(-1)]);}}}
const m=(j)=>R.map(r=>r[j]).sort((a,b)=>a-b); console.log('掌と柄の距離 中央',m(1)[R.length>>1].toFixed(1),' 最大の上位:',[...R].sort((a,b)=>b[2]-a[2]).slice(0,14).map(r=>r[0]+' '+r[2].toFixed(0)).join('  ')); console.log('手首の曲げ 95%の上位:',[...R].sort((a,b)=>b[3]-a[3]).slice(0,14).map(r=>r[0]+' '+r[3].toFixed(0)+'/'+r[4].toFixed(0)).join('  '));
