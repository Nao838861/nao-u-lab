// 同じ頁の中で備えを出し入れし、描き終わりまでの時間を交互に比べる
document.getElementById('start').hidden=true; const g=window.__g, gl=g.eng.r.getContext(), px=new Uint8Array(4), F=g.world.fence.all[1], out=[];
let sb=0,se=0,sn=0,mx=0; const b0=Standoff.begin,e0=Standoff.end; Standoff.begin=(S)=>{const t=performance.now();b0(S);sb+=performance.now()-t}; Standoff.end=(S,d)=>{const t=performance.now();e0(S,d);const q=performance.now()-t;se+=q;mx=Math.max(mx,q);sn++};
const show0=F.show; const L=(lo,la,h)=>{const [x,z]=g.ll2xz(lo,la);return [x,g.heightAt(x,z)+h,z]}, P=(a,k,h)=>{const x=-3317+.2421*k-.9703*a,z=159+.9703*k+.2421*a;return [x,g.heightAt(x,z)+h,z]};
g.setPlaying(true); g.play.autoCam=false; g.controls.enableDamping=false; g.controls.maxDistance=1e5;
for(const [n,t,c,q] of [['盆地 9:42',9.7,L(136.4830,35.3620,130),L(136.4600,35.3650,60)],['備えの遠 12:24',12.4,P(150,-10,75),P(0,45,0)],['備えの近 12:24',12.4,P(22,16,3.2),P(0,2,.6)]]){
 await window.__seek(t*3600,false); g.play.speed=1; const A=[[],[]]; let last=-1; sb=se=sn=mx=0;
 for(let i=0;i<260;i++){ const on=(i>>2)&1; F.show=()=>{}; show0(!!on); g.camera.position.set(...c); g.controls.target.set(...q); g.camera.lookAt(g.controls.target); const s=performance.now(); window.__loop(); gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); const d=performance.now()-s; if(i>=40&&on===last) A[on].push(d); last=on; }
 const m=A.map(a=>{a.sort((x,y)=>x-y);return [a[a.length*.2|0],a[a.length>>1]]}); out.push(`${n} なし ${m[0].map(v=>v.toFixed(2))} あり ${m[1].map(v=>v.toFixed(2))} 差 ${(m[1][0]-m[0][0]).toFixed(2)} / ${(m[1][1]-m[0][1]).toFixed(2)}ms`); }
sb=se=sn=mx=0; await window.__seek(12.5*3600,false); out.push(`見せ方の計算 1刻み 平均 ${((sb+se)/Math.max(1,sn)).toFixed(3)}ms 最大 ${mx.toFixed(2)}ms（${sn}刻み、2秒ごと）`);
return out.join('\n')+'\n三角形 '+F.tris;
