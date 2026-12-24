// 骨の位置を書き出す：node bou.mjs motion.js clip枚数 出力 clip...
import path from 'node:path'; import {pathToFileURL} from 'node:url'; import fs from 'node:fs';
const [src,N,out,...cl]=process.argv.slice(2),M=await import(pathToFileURL(path.resolve(src))),K=M.bake(),o={};
for(const k of cl){const [row,n,len]=K.info[K.id[k]],F=[];for(let j=0;j<+N;j++){const f=j/+N*n,i=Math.floor(f),u=f-i,b=[];for(let q=0;q<36;q++){const a=((row+i)*72+q*2+1)*4,c=a+288;b.push([0,1,2].map(t=>K.data[a+t]*(1-u)+K.data[c+t]*u));
 }const rot=(q0)=>{const a=((row+i)*72+q0*2)*4,v=[0,1,2,3].map(t=>K.data[a+t]);return v;};F.push({b,q:[24,27,30,33].map(rot)});}o[k]={len,F};}
fs.writeFileSync(out,JSON.stringify(o));
