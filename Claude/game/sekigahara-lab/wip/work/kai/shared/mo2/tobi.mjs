// 手首の跳びを、前腕の軸まわりのねじれ／手の世界での回り／前腕の向きに分ける
import path from 'node:path'; import {pathToFileURL} from 'node:url';
const M=await import(pathToFileURL(path.resolve(process.argv[2]))), {Q,V}=M, K=M.bake(1), D=57.29578, lim=+(process.argv[3]||25);
const conj=q=>[-q[0],-q[1],-q[2],q[3]], ang=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3])))*D;
const L=new Map(K.list); let tot=0,cl=new Set();
for(const k in K.id){const [row,n,len]=K.info[K.id[k]],dt=len/n; const q=(i,b)=>{const a=((row+i)*72+b*2)*4,v=[...K.data.subarray(a,a+4)],l=Math.hypot(...v);return v.map(x=>x/l)}, c=L.get(k);
 for(const [nm,fa,ha] of [['左',4,5],['右',7,8]]){let out=[];for(let i=0;i<n;i++){const h=ang(q(i,ha),q(i+1,ha)),f=ang(q(i,fa),q(i+1,fa)); const ax=b=>Q.rot(b,[0,1,0]),A=ax(q(i,fa)),A2=ax(q(i+1,fa)),sw=Math.acos(Math.min(1,V.dot(A,A2)))*D; const w=ang(q(i,k.startsWith('kata')||c.kata?16:15),q(i+1,c.kata?16:15)); const r=ang(Q.mul(conj(q(i,fa)),q(i,ha)),Q.mul(conj(q(i+1,fa)),q(i+1,ha))); if(r/dt/30>lim){let p=c.f(i*dt);if(c.horse)p=p[0]; out.push(`${(i*dt).toFixed(2)}s 相対${r.toFixed(0)} 手${h.toFixed(0)} 前腕${f.toFixed(0)}(向き${sw.toFixed(0)}) 武器${w.toFixed(0)} 離${(nm=='左'?p.fl:p.fr).toFixed(2)}`);}}
  if(out.length){tot+=out.length;cl.add(k);console.log(k,nm,out.length+'コマ |',out.slice(0,4).join(' | '));}}}
console.log('合計',tot,'コマ',cl.size,'クリップ');
