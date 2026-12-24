# p228（既定は切。?vol=1 で p226 と一緒に入る）：霧・雲・硝煙を前のコマと積み上げる（再投影）。そのぶん一コマの歩数を減らす。p226 の後に当てる。eng.volT=false で切れる
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
e=J('engine')
e.R("vol: rt(vw, vh),","vol: rt(vw, vh), vh: [rt(vw, vh), rt(vw, vh)], vi: 0,")
e.R("b.ao, b.vol, b.hdr,","b.ao, b.vol, ...b.vh, b.hdr,")
i=e.t.index("const LIGHT_FS = "); e.t=e.t[:i]+r'''// 霧の積み上げ。奥行きの近い画素だけで囲いを作り、前のコマの値をその中へ収めてから混ぜる（輪郭の向こうの霧を引きずらない）
const VOLT_FS = POS + `
uniform sampler2D tVol,tVH; uniform mat4 uPVP; uniform float uReset;
float zv(vec2 q){return 1./max(1e-7,1.-textureLod(tDepth,q,0.).r);}
void main(){ ivec2 S=textureSize(tVol,0),I=ivec2(gl_FragCoord.xy); vec2 px=1./vec2(S); vec4 c=texelFetch(tVol,I,0),lo=c,hi=c,m=vec4(0),m2=vec4(0); float z=zv(vUv),n=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 q=clamp(I+ivec2(x,y),ivec2(0),S-1); if(abs(zv((vec2(q)+.5)*px)-z)>z*.12) continue; vec4 s=texelFetch(tVol,q,0); lo=min(lo,s); hi=max(hi,s); m+=s; m2+=s*s; n++; }
  if(uReset>.5){ o=m/n; return; }
  float d=textureLod(tDepth,vUv,0.).r; vec3 P=worldPos(vUv,min(d,.999999)),v=P-uCam; float L=length(v); P=uCam+v/L*min(L,d>=1.?6000.:1500.); vec4 q=uPVP*vec4(P,1.); vec2 pu=q.xy/q.w*.5+.5; if(q.w<=0.||pu.x<0.||pu.y<0.||pu.x>1.||pu.y>1.){ o=m/n; return; }
  vec4 h=textureLod(tVH,pu,0.); m/=n; vec4 sd=sqrt(max(m2/n-m*m,0.)); h=clamp(h,max(lo,m-sd*1.6)-1e-4,min(hi,m+sd*1.6)+1e-4); o=mix(h,c,.14); }`;

'''+e.t[i:]
e.R("      light: new Pass(LIGHT_FS,","      volt: new Pass(VOLT_FS, { tDepth: T(), tVol: T(), tVH: T(), uReset: T(1) }),\n      light: new Pass(LIGHT_FS,")
e.R("p.vol.run(r, b.vol);","p.vol.run(r, b.vol); let vol = b.vol; if (this.volT && b === this.b) { const h0 = b.vh[b.vi]; vol = b.vh[b.vi ^= 1]; u = p.volt.u; u.tDepth.value = b.gb.depthTexture; u.tVol.value = b.vol.texture; u.tVH.value = h0.texture; u.uReset.value = this.fresh; p.volt.run(r, vol); }")
e.R("u.tVol.value = b.vol.texture; u.uVolRes","this.volNow = vol.texture; u.tVol.value = vol.texture; u.uVolRes")
e.R("this.volU.value = b.vol.texture;","this.volU.value = this.volNow;")
e.R("this.p.vol.define({ STEPS: Q.vol, CLOUDS: Q.clouds });","this.p.vol.define({ STEPS: this.volT ? Math.round(Q.vol * .6) : Q.vol, CLOUDS: this.volT ? Math.round(Q.clouds * .6) : Q.clouds });")
e.R("  depthU = { value: null };","  volT = /[?&]vol=1/.test(location.search); depthU = { value: null };")
e.save()
