const CASES=[[12.5,'far',1],[12.36,'far',7],[12.41,'near',8],[12.72,'near',7],[12.85,'far',6]];
// 兵が柵・逆茂木をすり抜けていないかを数える
const g=window.__g; document.getElementById('start').hidden=true; g.eng.render=()=>g.troops.E.uCam.value.copy(g.camera.position);
const L=g.eng.r.getContext(), inst=()=>g.troops.U.tInst.value.image.data; const X0=-3317,Z0=159,fx=.2421,fz=.9703; const ak=(x,z)=>{const a=(x-X0)*-fz+(z-Z0)*fx; return [a,(x-X0)*fx+(z-Z0)*fz+a*a/360]};
const rd=()=>{const rt=g.troops.P2(),w=rt.width,h=rt.height,a=new Float32Array(w*h*4),e=new Float32Array(w*h*4),f=g.eng.r.properties.get(rt).__webglFramebuffer,o=L.getParameter(L.READ_FRAMEBUFFER_BINDING);L.bindFramebuffer(L.READ_FRAMEBUFFER,f);L.readBuffer(L.COLOR_ATTACHMENT0);L.readPixels(0,0,w,h,L.RGBA,L.FLOAT,a);L.readBuffer(L.COLOR_ATTACHMENT1);L.readPixels(0,0,w,h,L.RGBA,L.FLOAT,e);L.readBuffer(L.COLOR_ATTACHMENT0);L.bindFramebuffer(L.READ_FRAMEBUFFER,o);return [a,e]};
const out=[]; const U=window.__sim().units;
for(const [t,mode,sec] of CASES){
 await window.__seek(Math.round(t*1800)*2,false); g.setPlaying(true); g.play.autoCam=false; g.play.speed=60; g.controls.enableDamping=false; g.controls.maxDistance=1e5;
 const H=mode==='far'?170:4, D=mode==='far'?130:16; const place=()=>{const y=g.heightAt(X0,Z0); g.camera.position.set(X0-D*fx+20,y+H,Z0-D*fz); g.controls.target.set(X0+14*fx,y+1,Z0+14*fz); g.camera.lookAt(g.controls.target)};
 for(let i=0;i<50;i++){place();window.__loop();} let P=rd(); const g0=g.play.gameT; const R={mode,t,cross0:0,cross1:0,gate:0,jump:0,jumpMax:0,seen:0,inWall:0,ex:{}}; const N=sec*30; const rev=new Map();
 for(let k=0;k<N;k++){place();window.__loop();const [a,e]=rd(),[b]=P,I=inst();
  for(let i=0;i<a.length;i+=4){ if(!(e[i]>0)||e[i+1]<.3||!(P[1][i]>0)) continue; const x=a[i],z=a[i+2]; if(Math.abs(x-X0)>150||Math.abs(z-Z0)>150) continue; if(!k)R.seen++; const d=Math.hypot(x-b[i],z-b[i+2]); if(d>1.0){R.jump++; {const c=I[i/4*8+6],u=U[Math.floor(c/16)]?.id+':'+Math.floor(c)%16; (R.jb??={})[u]=(R.jb[u]||0)+1; const gi=I[i/4*8+4]; const q=(R.jc??={})[gi]??={n:0,f0:k,f1:k,s:new Set()}; q.n++; q.f1=k; q.s.add(i); q.d=[x-b[i],z-b[i+2]].map(v=>+v.toFixed(1)); q.p=[x|0,z|0];} R.jumpMax=Math.max(R.jumpMax,d);} 
   const [a1,k1]=ak(x,z),[a0,k0]=ak(b[i],b[i+2]); for(const [r,row,half] of [[0,0,88],[1,8.4,93]]) if((k0-row)*(k1-row)<0&&Math.abs(a1)<half){ const q=(a1-5.4)/45, gd=Math.abs(q-Math.round(q))*45; if(gd<4.6) R.gate++; else {R['cross'+r]++; const n=i/4,c=I[n*8+6],u=U[Math.floor(c/16)]?.id+':'+Math.floor(c)%16+(d>1?'J':''); R.ex[u]=(R.ex[u]||0)+1;} }
   let s=rev.get(i); if(!s) rev.set(i,s={x,z,dx:0,dz:0,r:0}); else {const ex=x-s.x,ez=z-s.z,l=Math.hypot(ex,ez); if(l>1.2){ if(s.dx*ex+s.dz*ez<0) s.r++; s.dx=ex/l;s.dz=ez/l;s.x=x;s.z=z;} } }
  P=[a,e]; } for(const q of Object.values(R.jc||{})) q.s=q.s.size;
 R.rate=Math.round((g.play.gameT-g0)/sec); R.osc=[...rev.values()].filter(s=>s.r>=3).length; R.all=rev.size; out.push(R); }
return out.map(r=>JSON.stringify(r)).join('\n');
