// 膝の曲がりを1周期ぶん並べる
import path from 'node:path'; import {pathToFileURL} from 'node:url';
const M=await import(pathToFileURL(path.resolve(process.argv[2]))),{V}=M,K=M.bake();
for(const k of process.argv.slice(3)){const [row,n,len]=K.info[K.id[k]];for(const b of [22,25,28,31]){const o=[];for(let i=0;i<n;i++){const P=q=>{const a=((row+i)*72+q*2+1)*4;return [0,1,2].map(t=>K.data[a+t]);};const u=V.norm(V.sub(P(b+1),P(b))),w=V.norm(V.sub(P(b+2),P(b+1)));o.push(Math.round(Math.acos(Math.min(1,V.dot(u,w)))*57.3));}console.log(k,b,o.join(' '));}}
