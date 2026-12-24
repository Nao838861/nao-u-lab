// 焼いた全クリップの関節を測る。node haka.mjs <motion.js> [出力json]
import path from 'node:path'; import {pathToFileURL} from 'node:url'; import fs from 'node:fs';
const [src,out]=process.argv.slice(2), M=await import(pathToFileURL(path.resolve(src))), {Q}=M, K=M.bake(), D=57.29578;
const J={ // 名前:[親,子,種類]
 L肘:[3,4],R肘:[6,7],L手首:[4,5],R手首:[7,8],L肩:[1,3],R肩:[1,6],L膝:[9,10],R膝:[12,13],L股:[0,9],R股:[0,12],L足首:[10,11],R足首:[13,14],腰胸:[0,1],首:[1,2],
 馬左前肩:[18,22],馬左前膝:[22,23],馬左前球:[23,24],馬右前膝:[25,26],馬左後股:[18,28],馬左後飛節:[28,29],馬左後球:[29,30],馬右後飛節:[31,32],馬首:[18,19],馬頭:[19,20]};
const conj=q=>[-q[0],-q[1],-q[2],q[3]]; const rot=(a,b)=>{let d=Q.mul(conj(a),b); if(d[3]<0)d=d.map(v=>-v); const s=Math.hypot(d[0],d[1],d[2]); const an=2*Math.atan2(s,d[3])*D; return s<1e-9?[0,0,0]:[d[0]/s*an,d[1]/s*an,d[2]/s*an];};
const pct=(a,p)=>{a=[...a].sort((x,y)=>x-y); return a.length?a[Math.min(a.length-1,Math.floor(a.length*p))]:0;};
const res=[];
for(const k in K.id){const [row,n,len,loop]=K.info[K.id[k]],dt=len/n,horse=/^h[A-Z]/.test(k)||K.data[(row*72+18*2+1)*4+1]!==M.REST[18][1]&&/horse|^h/.test(k);
 const q=(i,b)=>{const a=((row+i)*72+b*2)*4,v=[...K.data.subarray(a,a+4)],l=Math.hypot(...v);return v.map(x=>x/l)}, rec={};
 for(const [nm,[a,b]] of Object.entries(J)){ if(nm[0]==='馬'&&!horse) continue; const L=[]; for(let i=0;i<=n;i++)L.push(Q.mul(conj(q(i,a)),q(i,b))); const w=[]; for(let i=0;i<n;i++)w.push(rot(L[i],L[i+1]).map(v=>v/dt));
  const ac=[],sp=[]; const N=w.length; for(let i=loop?0:1;i<(loop?N:N-1);i++){const p=w[(i-1+N)%N],c=w[i],x=w[(i+1)%N]; ac.push(Math.hypot(...[0,1,2].map(j=>(x[j]-c[j])/dt))); const d=[0,1,2].map(j=>c[j]-(p[j]+x[j])/2); sp.push([Math.hypot(...d)*dt,i*dt]);}
  const m=sp.reduce((a,b)=>b[0]>a[0]?b:a,[0,0]); rec[nm]={wmax:+Math.max(...w.map(v=>Math.hypot(...v))).toFixed(0),a99:+pct(ac,.99).toFixed(0),tobi:+m[0].toFixed(2),t:+m[1].toFixed(2)}; }
 res.push({k,horse,len,n,err:+(M.stat[k]||0).toFixed(3),rec});}
if(out)fs.writeFileSync(out,JSON.stringify(res));
const all=[];for(const r of res)for(const j in r.rec)all.push([r.rec[j].a99/1000,r.k,j,r.rec[j].wmax,r.rec[j].tobi,r.rec[j].t]);
all.sort((a,b)=>b[0]-a[0]); console.log('角加速度の上位（千°/s²） clip 関節 最大角速度 1コマの跳び(°) 時刻'); for(const x of all.slice(0,45))console.log(x[0].toFixed(1).padStart(7),x[1].padEnd(9),x[2],x[3],x[4],x[5]);
const by={};for(const x of all)(by[x[2]]??=[]).push(x[0]); console.log('\n関節ごと 中央値/最大'); for(const j in by){const a=by[j].sort((p,q)=>p-q);console.log(j,a[a.length>>1].toFixed(1),a.at(-1).toFixed(1));}
console.log('\n手足が届かず切られた量 m'); console.log(res.filter(r=>r.err>.005).sort((a,b)=>b.err-a.err).slice(0,25).map(r=>r.k+':'+r.err).join('  '));
