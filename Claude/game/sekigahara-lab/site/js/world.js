import { staticTerrainRows } from './static_terrain_rows.js';
// 地形・草・樹木・集落・柵・篝火。地表の色と区画は前作のデータ、質感と立体は新規。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { weld } from './weld.js';
import { makeFence } from './fence.js';
import { WORKSGLSL, makeWorks, joinFences } from './works.js';
import { PLAN, felled as cutHere, clearingMap } from './clearing.js';
import { U, gMaterial, Pass, rt, ZGLSL } from './engine.js';
import { makeTrees } from './trees.js';
import { makeCull } from './cull.js';
import { makeTerrainStripCull } from './terrain_strip_cull.js';

const sendPart = (a, lo, hi, w = 1) => { const u = a.updateRanges[0]; if (u) { lo = Math.min(lo, u.start / w); hi = Math.max(hi, (u.start + u.count) / w); } a.clearUpdateRanges(); a.addUpdateRange(lo * w, (hi - lo) * w); a.needsUpdate = true; }; // まだ送っていない分があれば合わせて送る
export function rand(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export function makeWorld({ renderer, scene, M, DEM, heightAt, ll2xz, outer }) {
  const DW = M.width, DH = M.height, SX = M.meters_x, SY = M.meters_y, W = {};
  const demTex = new THREE.DataTexture(outer.dem, DW, outer.rows, THREE.RedFormat, THREE.FloatType); demTex.needsUpdate = true;
  // 低い所をならした高さ。朝霧はこの面からの高さで溜まる。
  { const blur = (src, r) => { let a = Float32Array.from(src); for (let pass = 0; pass < 2; pass++) { const b = new Float32Array(a.length);
      for (let y = 0; y < DH; y++) { let s = 0; for (let x = -r; x <= r; x++) s += a[y * DW + Math.min(DW - 1, Math.max(0, x))]; for (let x = 0; x < DW; x++) { b[y * DW + x] = s / (2 * r + 1); s += a[y * DW + Math.min(DW - 1, x + r + 1)] - a[y * DW + Math.max(0, x - r)]; } }
      const c = new Float32Array(a.length); for (let x = 0; x < DW; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[Math.min(DH - 1, Math.max(0, y)) * DW + x]; for (let y = 0; y < DH; y++) { c[y * DW + x] = s / (2 * r + 1); s += b[Math.min(DH - 1, y + r + 1) * DW + x] - b[Math.max(0, y - r) * DW + x]; } } a = c; } return a; };
    const lo = new Float32Array(DEM.length), R = 10, tmpA = new Float32Array(DEM.length); // 最小値フィルタを二方向に
    for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) { let m = 1e9; for (let k = -R; k <= R; k += 2) m = Math.min(m, DEM[y * DW + Math.min(DW - 1, Math.max(0, x + k))]); tmpA[y * DW + x] = m; }
    for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) { let m = 1e9; for (let k = -R; k <= R; k += 2) m = Math.min(m, tmpA[Math.min(DH - 1, Math.max(0, y + k)) * DW + x]); lo[y * DW + x] = m; }
    const low = blur(lo, 14), d = new Uint16Array(DW * DH * 4), H = THREE.DataUtils.toHalfFloat; for (let i = 0; i < DEM.length; i++) { d[i * 4] = H(DEM[i]); d[i * 4 + 1] = H(low[i]); d[i * 4 + 3] = H(1); }
    const t = new THREE.DataTexture(d, DW, DH, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.uTerr.value = t; U.uTerrInfo.value.set(SX, SY, DW, DH);
    const o = outer.terrain((x, z) => low[Math.round((z / SY + .5) * (DH - 1)) * DW + Math.round((x / SX + .5) * (DW - 1))]); U.uTerrF.value = o.t; U.uTerrFI.value.copy(o.info); }

  const loader = new THREE.TextureLoader(), an = renderer.capabilities.getMaxAnisotropy();
  const load = (src, srgb, rep) => new Promise((res, rej) => { const t = loader.load(src, () => res(t), undefined, rej); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = an; if (rep) t.wrapS = t.wrapT = rep; });
  const DEMGLSL = `
  uniform sampler2D uDem; uniform vec4 uDemInfo; // 今の地図の (列, 行, 幅, 奥行き)。南へ足した行は DEM_ROWS まで続く
  ${outer.GLSL}
  float demH(vec2 p){ vec2 g=clamp((p/uDemInfo.zw+.5)*(uDemInfo.xy-1.),vec2(0.),vec2(uDemInfo.x,DEM_ROWS)-1.001); ivec2 i=ivec2(floor(g)); vec2 f=fract(g);
    float a=texelFetch(uDem,i,0).r,b=texelFetch(uDem,i+ivec2(1,0),0).r,c=texelFetch(uDem,i+ivec2(0,1),0).r,d=texelFetch(uDem,i+ivec2(1,1),0).r; return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }`;
  // 畦の盛り上がりと川の掘り込み。兵の足元、草、近景の地形が同じ式を使う。
  const RELIEFGLSL = `
  uniform sampler2D tLevee,tWater,tMask,tMap,tGrain;
  float leveeD(vec2 uv){vec3 f=abs(textureLod(tLevee,uv,0.).rgb*16.-8.);return min(min(f.r,f.g),f.b);}
  uniform vec4 uGlade[4]; // 予告編で木を払った道筋 (x, z, 半径, 1で有効)。地面も森から草原に変える
  uniform sampler2D tClear; // 本編で木を払った所
  float glade(vec2 p){ float g=textureLod(tClear,p/uDemInfo.zw+.5,0.).r; if(uGlade[0].w<.5) return g; for(int i=0;i<3;i++){ vec4 a=uGlade[i],b=uGlade[i+1]; if(b.w<.5) break; vec2 e=b.xy-a.xy; float t=clamp(dot(p-a.xy,e)/dot(e,e),0.,1.); g=max(g,1.-smoothstep(.78,1.08,length(p-a.xy-e*t)/mix(a.z,b.z,t))); } return g; }
  ${WORKSGLSL}
  float relief(vec2 p){ float bare,wk=wkH(p,bare); vec2 uv=mapUV(p); float l=leveeD(uv),w=textureLod(tWater,uv,0.).r*24.-12.; return .34*smoothstep(1.25,.35,l)-1.15*smoothstep(1.6,-1.2,w)+wk; }
  float reliefM(vec2 p,float y,float v,float S){ vec2 e=vec2(sin(y),cos(y))*mix(.45,1.15,smoothstep(2.,8.,v))*S; return .25*relief(p)+.19*(relief(p+e)+relief(p-e))+.125*(relief(p+2.*e)+relief(p-2.*e))+.06*(relief(p+3.*e)+relief(p-3.*e)); }`;
  W.DEMGLSL = DEMGLSL; W.RELIEFGLSL = RELIEFGLSL;
  const TU = W.TU = { uDem: { value: demTex }, uDemInfo: { value: new THREE.Vector4(DW, DH, SX, SY) }, tLevee: { value: null }, tWater: { value: null }, tMask: { value: null }, tMap: { value: null }, tGrain: { value: null }, tFar: { value: null }, uGlade: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, tClear: { value: null }, uMz: { value: new THREE.Vector4() }, uMw: { value: new THREE.Vector4() } };

  // ───────── 地形 ─────────
  const TRAMPGLSL = `uniform vec4 uTr; uniform sampler2D tTr;
  vec2 tramp(vec2 p){ if(uTr.z<=0.) return vec2(0); vec2 u=(p-uTr.xy)/uTr.z+.5,e=abs(u-.5); float f=smoothstep(.5,.40,max(e.x,e.y)),n=textureLod(uNoise,vec3(p/27.,.71),0.).r*.62+textureLod(uNoise,vec3(p/7.3,.23),0.).r*.38; vec2 t=textureLod(tTr,u,0.).rg; float b=uTr.w*smoothstep(.37,.55,n); return max(t,vec2(b*.95,b))*f; }`; // 踏まれた草と、のぞいた土
  const TERR_FS = `
  in vec3 wPos; in vec3 wN; in float vFlat; ` + DEMGLSL + RELIEFGLSL + `
  uniform sampler2D tFar; uniform float uTime,uWet; uniform vec3 uCam; uniform vec4 uHole; uniform int uPart; uniform sampler3D uNoise; ` + TRAMPGLSL + `
  float th(vec2 p){return hash12(p);} float tn(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);return mix(mix(th(i),th(i+vec2(1,0)),u.x),mix(th(i+vec2(0,1)),th(i+1.),u.x),u.y);}
  float fbm(vec2 p){return tn(p)*.5+tn(p*2.03+17.)*.3+tn(p*4.01+31.)*.2;}
  // 1画素の大きさ px から模様の周期を決め、隣り合う2段を混ぜる。平均して無地になる前に、次の大きさへ渡す
  vec3 octave(vec2 q,vec2 gx,vec2 gy,float px){ float l=max(log2(px*330./17.),-1.),k=floor(l),f=smoothstep(.15,.85,l-k); vec3 o[2]; for(int i=0;i<2;i++){ float e=k+float(i),s=1./(17.*exp2(e)),a=e*2.4+1.; mat2 r=mat2(cos(a),-sin(a),sin(a),cos(a))*s; o[i]=textureGrad(tGrain,r*q+e*.37,r*gx,r*gy).rgb-.5; } return mix(o[0],o[1],f)/sqrt(f*f+(1.-f)*(1.-f)); }
  void main(){
    vec2 rel=abs(wPos.xz-uHole.xy); float inH=max(rel.x,rel.y);
    bool out_=outMap(wPos.xz); if(uPart==0){ if(!out_&&inH<uHole.z) discard; } else if(out_||uPart==1&&inH<uHole.w) discard; // 近景の格子は地図の中だけ
    vec2 p=wPos.xz,uv=mapUV(p);
    float dist=length(wPos-uCam),fp=max(length(dFdx(p)),length(dFdy(p))); vec3 N=normalize(wN),base=texture(tMap,uv).rgb,cov=texture(tMask,uv).rgb,gm0=N; float rough=.92,hgt=0.; vec2 fgx=dFdx(p),fgy=dFdy(p);
    if(out_){ // 地図の外：遠景の色の絵。その外は傾きだけで森と原を分ける
      vec2 fu=farUV(p),k=vec2(1.,-1.)/FAR_BOX.zw; vec4 f=textureGrad(tFar,clamp(fu,.002,.998),fgx*k,fgy*k); float e=smoothstep(.46,.495,max(abs(fu.x-.5),abs(fu.y-.5))),wd=smoothstep(.05,.13,1.-gm0.y+(tn(p/900.)-.5)*.03);
      base=mix(f.rgb,mix(vec3(.22,.19,.09),vec3(.030,.044,.020),wd),e); cov=vec3(.15,mix(sat(f.a*2.-1.),wd,e),1.); }
    float grow=smoothstep(.17,.24,cov.r),land=smoothstep(.03,.12,cov.r),wood=cov.g*(1.-grow)*land,mead=(1.-cov.g)*(1.-grow)*land; float gd=glade(p)*wood; if(gd>0.){ wood-=gd; mead+=gd; base=mix(base,vec3(.150,.138,.058)*(.78+.5*fbm(p/23.))*mix(vec3(1),vec3(.62,.78,.62),smoothstep(.45,.7,fbm(p/61.+9.))),gd); base=mix(base,vec3(.235,.185,.115)*(.8+.4*fbm(p/6.)),.85*textureLod(tClear,p/uDemInfo.zw+.5,0.).g); }
    vec2 bend=vec2(sin(p.y*.19+sin(p.x*.09)),cos(p.x*.23+p.y*.07));
    vec3 broad=texture(tGrain,mat2(.8,.6,-.6,.8)*p/17.).rgb,fine=texture(tGrain,(p+bend*.23)/2.1).rgb,micro=texture(tGrain,p*mat2(.6,-.8,.8,.6)/.63).rgb;
    float nearW=1.-smoothstep(260.,700.,dist),fld=smoothstep(.30,.79,cov.r+(fine.g-.5)*.18);
    vec3 vd=normalize(uCam-wPos); float paddy=0.; vec3 alb=base; float m1=fbm(p/70.),m2=tn(p/260.+7.);
    { // 山と原：木冠・すすき・低木のむら
      vec3 nat=base*(1.+(m1-.5)*.34+(m2-.5)*.30); if(wood>.004){ float grove=fbm(p/19.+3.),kou=smoothstep(.52,.72,fbm(p/140.+41.)); vec3 gc=mix(vec3(.66,.74,.66),vec3(1.22,1.16,.95),smoothstep(.3,.7,grove))*mix(vec3(1),vec3(1.45,.98,.62),kou*.55);
        if(out_){ // 地図の外には木を立てないので、樹冠の粒と谷ごとの濃淡、まばらな色づきを地面に描く
          float cw=1.-smoothstep(1.2,5.,fp),q=fbm(p/6.1),r=fbm(p/33.+11.); vec3 f=vec3(.034,.043,.019)*mix(1.,.35+1.3*q,cw)*(.55+.9*r); f=mix(f,vec3(.080,.060,.026)*(.6+.8*r),smoothstep(.52,.78,fbm(p/15.+7.)*.6+fbm(p/210.+3.)*.4)*.55); nat=mix(nat,f*.9,wood*.96); hgt+=wood*(1.-smoothstep(1.2,9.,fp))*(q-.5)*7.; }
        else { vec3 far_=mix(nat*vec3(.62,.66,.52)*gc,vec3(.036,.042,.019)*(.6+.8*m1)*gc,.78); { float cw=1.-smoothstep(.7,2.6,fp),q=fbm(p/3.1+5.),l=fbm(p/9.+23.); far_*=mix(1.,.62+.76*q,cw); far_=mix(far_,vec3(.072,.050,.028)*(.5+1.*q),smoothstep(.50,.72,l)*.55); } nat=mix(nat,far_,wood*smoothstep(60.,260.,dist)); nat=mix(nat,mix(vec3(.075,.052,.030),vec3(.045,.058,.022),smoothstep(.42,.62,fbm(p/7.)))*(.5+1.1*fine.b),wood*(1.-smoothstep(60.,260.,dist))); } }
      float farG=smoothstep(140.,480.,dist); vec2 gq=p+(vec2(tn(p/3.7),tn(p.yx/3.1+9.))-.5)*7.*farG; gq=mix(gq,mat2(.8,.6,-.6,.8)*gq,farG); float gm=sqrt(fp*max(min(length(dFdx(p)),length(dFdy(p))),fp*.08)),gf=1.-smoothstep(.45,1.5,gm),s0=smoothstep(.56-.10*farG,.66+.12*farG,fbm(gq/11.+5.)+(m1-.5)*.3),b0=smoothstep(.70-.08*farG,.80+.04*farG,fbm(gq/3.2+11.)),sf0=1.-smoothstep(1.6,5.5,gm),sus=mix(.18,s0,sf0),bush=mix(.06,b0,gf); hgt+=mead*(s0*sf0*.75+b0*gf*.8)*smoothstep(120.,420.,dist)*.55;
      vec3 mc=nat*(1.+(fine.r-.5)*.8*nearW); mc=mix(mc,nat*vec3(1.5,1.36,1.02)*(.9+.25*fine.g),sus*mix(.55,.38,farG)); mc=mix(mc,nat*vec3(.5,.6,.42),bush*.7); nat=mix(nat,mc,mead); alb=mix(base,nat,1.-grow); }
    float gmF=sqrt(fp*min(length(dFdx(p)),length(dFdy(p)))),a=cov.g*2.2-1.,ca=cos(a),sa=sin(a); vec2 plot=mat2(ca,-sa,sa,ca)*p+bend*.11; // 刈株の列
    float ffw=max(fp*2.,fwidth(plot.y)),row=cos(plot.y*10.47)*(1.-smoothstep(.10,.34,ffw)); hgt+=fld*(row*.018+(broad.r-.5)*.05);
    float along=abs(dot(normalize(vd.xz+1e-4),vec2(ca,-sa))); alb*=mix(1.,mix(.80,1.20,along*along)*(1.+(tn(plot*vec2(.05,.9))-.5)*.30*(1.-smoothstep(.5,1.6,gmF))*smoothstep(60.,200.,dist)),fld*smoothstep(.2,.6,length(vd.xz))); paddy=fld*(1.-smoothstep(.030,.055,abs(cov.r-.5325)))*smoothstep(1.2,2.2,out_?9.:leveeD(uv)); float sf=mix(mix(fine.g,fine.b,.35),fine.b,wood); sf=mix(sf,fine.r,fld); hgt+=((sf-.5)*.055+(broad.g-.5)*.05+(micro.g-.5)*.016)*nearW;
    alb*=mix(1.,max(.22,1.+(sf-.5)*1.5+(broad.b-.5)*.7+(micro.r-.5)*.55+row*.12*fld),nearW); alb+=vec3(.05,.034,.012)*fld*nearW*smoothstep(.5,.75,micro.r);
    float oW=smoothstep(45.,130.,dist)*mix(1.,.45,smoothstep(350.,1500.,dist)); if(oW>0.&&land>.01){ vec2 gx=dFdx(p),gy=dFdy(p); mat2 rm=mat2(ca,-sa,sa,ca); vec2 st=vec2(.34,1.); float px=max(gmF,.02);
      vec3 om=octave(p+bend*.6,gx,gy,px),of=fld>.02?octave(rm*p*st,rm*gx*st,rm*gy*st,px*.75):vec3(0); // 田は刈株の列に沿って引き伸ばす
      float open=mead+wood*.35, dry=smoothstep(.02,.20,om.g+om.b*.4)*open, dk=smoothstep(.04,.22,-om.r-om.b*.35)*open;
      alb*=mix(1.,max(.35,1.+om.r*.75*open+of.r*.55*fld+of.b*.2*fld),oW); alb=mix(alb,alb*vec3(1.42,1.24,.88),dry*.42*oW); alb=mix(alb,alb*vec3(.50,.60,.46),dk*.42*oW);
      hgt+=(om.r*open*1.5+of.r*fld*.9)*px*.55*oW; }
    vec2 tr=dist<220.?tramp(p):vec2(0); float mudk=smoothstep(.30,.78,tr.y+(fine.g-.5)*.55+(micro.g-.5)*.25)*(1.-wood*.5); float dirt=max(1.-smoothstep(-.65,.65,cov.b*14.-4.+(fine.g-.5)*.95),mudk*.92); vec3 track=vec3(.25,.175,.105)*max(.3,1.+(fine.g-.5)*1.2+(micro.g-.5)*.6); alb=mix(alb,track,dirt*land); hgt-=dirt*.05*smoothstep(.42,.6,broad.g)*nearW; hgt-=tr.y*.045*nearW; alb=mix(alb,vec3(.115,.082,.050)*(.55+.6*fine.g+.4*micro.r),mudk*.8);
    // 前夜の雨。畦に囲まれた低い所と轍に水が残り、日が高くなると乾く
    float low=1.-smoothstep(.34,.56,broad.g*.55+fine.g*.25+tn(p/6.)*.35), pud=low*(fld*.95+dirt*.9)*uWet; pud=smoothstep(.36,.60,pud)*(1.-smoothstep(120.,420.,dist)); paddy*=smoothstep(.40,.56,.62+(tn(p/9.)-.5)*.5+(fine.g-.5)*.4); float wet=uWet*(.35+.5*fld+.4*dirt)*(1.-wood*.6);
    // 畦
    vec3 LV=abs(texture(tLevee,uv).rgb*16.-8.); float ld=out_?9.:min(min(LV.r,LV.g),LV.b); vec2 lg=vec2(dFdx(ld),dFdy(ld)); float fw=clamp(length(lg)*1.1,1e-3,fp), fa=max(fw/max(fp,1e-3),.02), cot=length(vd.xz)/max(vd.y,.03), wR=1.+.30*min(cot,14.)*min(fa*cot*.5+.15,1.)*smoothstep(120.,500.,dist), wB=max(wR,fw), body=(1.-smoothstep(wB-fw*.5,wB+fw*.5,ld))*wR/wB; vec3 tuft=texture(tGrain,p/1.3).rgb; alb=mix(alb,vec3(.155,.146,.058)*(1.+(tuft.r-.5)*1.1*nearW),body*.92); pud*=1.-sat(body*1.6); paddy*=1.-sat(body*1.6); wet*=1.-body*.5; wet=max(wet,mudk*.75); pud=max(pud,smoothstep(.62,.80,broad.g*.5+fine.g*.5)*mudk*.7);
    vec2 du=vec2(1.2/uDemInfo.z,0),dv=vec2(0,1.2/uDemInfo.w*MAP_S);
    if(dist<3200.&&!out_){ vec2 gl=vec2(leveeD(uv+du)-leveeD(uv-du),-(leveeD(uv+dv)-leveeD(uv-dv))); float s=smoothstep(.3,.6,ld)*(1.-smoothstep(1.,1.35,ld)); N=normalize(N+vec3(gl.x,0,gl.y)*mix(.36,.7,smoothstep(200.,900.,dist))*s*(1.-smoothstep(.7,2.6,fw))); }
    // 川
    float ws=out_?12.:texture(tWater,uv).r*24.-12.,wfw=max(fp,1e-3),wetR=1.-smoothstep(-wfw*.5,wfw*.5,ws+.15),gw=max(1.5,wfw),grav=(1.-smoothstep(gw-wfw*.5,gw+wfw*.5,ws))*(1.5/gw); vec3 peb=texture(tGrain,p/.9).rgb; alb=mix(alb,vec3(.30,.27,.22)*(.5+peb.g),grav*.9); hgt+=grav*(peb.g-.5)*.12*nearW; wet=max(wet,1.-smoothstep(.2,2.4,ws));
    // 高さから法線
    if(dist<3000.){ vec3 dx=dFdx(wPos),dy=dFdy(wPos),r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1),hx=dFdx(hgt),hy=dFdy(hgt); vec3 gr=sign(det)*(hx*r1+hy*r2); N=normalize(abs(det)*N-gr*mix(1.,.6,smoothstep(200.,900.,dist))*(1.-smoothstep(1800.,3000.,dist))); if(any(isnan(N)))N=normalize(wN); }
    if(uMw.w>.5){ float s,s2,h=wkH(p,s); if(s>0.){ float e=max(.14,fp*.6); vec2 q=vec2(wkH(p+vec2(e,0),s2)-h,wkH(p+vec2(0,e),s2)-h)/e; float n=fine.g*.6+micro.r*.4; float t2=tn(p/2.7)*.6+tn(p/.9)*.4; s*=smoothstep(.22,.62,s+(n-.5)*.5+(t2-.5)*.9); N=normalize(N-vec3(q.x,0.,q.y)*s*(1.-smoothstep(.9,3.5,fp))); alb=mix(alb,mix(vec3(.150,.104,.062),vec3(.062,.045,.031),smoothstep(.10,-.70,h))*(.5+.6*n+.5*t2),s*.95); pud*=1.-s; paddy*=1.-s; } } // 空堀と掻き上げの土
    pud=max(pud,paddy*.9); alb*=1.-wet*.38; rough=mix(rough,.55,wet*.8); float metal=0.; alb=mix(alb,alb*.55,pud); rough=mix(rough,.09,pud); N=normalize(mix(N,vec3(0,1,0),pud*.93));
    if(wetR>.01){ vec2 q=p*vec2(.9,.9); float t=uTime; vec3 r1=textureLod(uNoise,vec3(q/5.3+vec2(t*.05,t*.03),t*.09),0.).rgb,r2=textureLod(uNoise,vec3(q/1.7-vec2(t*.09,-t*.05),t*.13),0.).rgb; float wa=1.-.93*smoothstep(.06,.8,fp); vec3 wn=normalize(vec3(((r1.r-.5)*.22+(r2.g-.5)*.16)*wa,1.,((r1.g-.5)*.22+(r2.r-.5)*.16)*wa)); float dep=sat(-ws/2.6); alb=mix(alb,mix(vec3(.075,.072,.045),vec3(.016,.034,.036),dep),wetR); N=normalize(mix(N,wn,wetR)); rough=mix(rough,.07+.12*(1.-wa),wetR); metal=wetR>.5?1.:0.; }
    alb*=1.18; gbuf(alb,N,rough,metal,wood*.15+mead*.12,0.);
  }`;
  const TERR_VS = DEMGLSL + RELIEFGLSL + `
  out vec3 wPos; out vec3 wN; out float vFlat; uniform vec4 uGrid; uniform int uPart;
  void main(){
    if(uPart==0){ wPos=(modelMatrix*vec4(position,1.)).xyz; wN=normal; vFlat=0.;
    #ifdef SHADOW
    wPos.y-=.9;
    #endif
    }
    else { vec2 p=position.xz*uGrid.z+uGrid.xy; float e=uGrid.w, r=max(abs(position.x),abs(position.z))*uGrid.z; float k=1.-smoothstep(e*.80,e*.96,r); float d=relief(p)*k; wPos=vec3(p.x,demH(p)+d,p.y);
      float s=uDemInfo.z/(uDemInfo.x-1.); wN=normalize(vec3(demH(p-vec2(s,0))-demH(p+vec2(s,0)),2.*s,demH(p-vec2(0,s))-demH(p+vec2(0,s)))); vFlat=0.; }
    emit(wPos,wPos);
  }`;
  const hole = { value: new THREE.Vector4(0, 0, -1, -1) }, terrMat = (part, grid) => gMaterial({ vs: TERR_VS, fs: TERR_FS, uniforms: { ...TU, uHole: hole, uPart: { value: part }, uGrid: { value: grid } }, cut: '#define CUT\n', shadowSide: THREE.DoubleSide });
  const geo = new THREE.PlaneGeometry(SX, SY, DW - 1, DH - 1); geo.rotateX(-Math.PI / 2); { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, DEM[i]); geo.computeVertexNormals(); geo.deleteAttribute('uv'); }
  const base = terrMat(0, new THREE.Vector4()); W.terrain = new THREE.Mesh(geo, base); W.terrain.frustumCulled = false; W.terrain.renderOrder = 1; scene.add(W.terrain);
  // 地図の外：南への継ぎ足しと、実際の地形の遠景（outer.js）
  const staticRows=[staticTerrainRows(geo,DW)]; W.staticRows=new URLSearchParams(location.search).get('terrainRows')==='1'; W.terrainRowGeos=[geo];
  for (const m of outer.meshes(geo, base)) { if(m.userData.ext){staticRows.push(staticTerrainRows(m.geometry,DW));W.terrainRowGeos.push(m.geometry);} m.renderOrder = 1; scene.add(m); }
  // 近景の2段格子
  const patches = [[1, 2.0, 360], [2, .42, 400]].map(([part, step, n]) => { const g = new THREE.PlaneGeometry(n, n, n, n); g.rotateX(-Math.PI / 2); g.deleteAttribute('uv'); g.deleteAttribute('normal'); const grid = new THREE.Vector4(0, 0, step, step * n / 2), m = new THREE.Mesh(g, terrMat(part, grid)); m.renderOrder = 1; m.frustumCulled = false; m.userData.shMax = -1; scene.add(m); return { m, grid, step, n }; });

  // ───────── 草・刈株・すすき ─────────
  const blade = (n, h, w, lean, plume, seed) => { const P = [], K = [], r = rand(seed); for (let i = 0; i < n; i++) { const a = r() * 6.283, d = r() * (plume ? .42 : w * 2.4), x = Math.cos(a) * d, z = Math.sin(a) * d, b = r() * 6.283, l = lean * (.5 + r()), hh = h * (.6 + .6 * r()), cx = Math.cos(b), cz = Math.sin(b), s = plume ? 3 : 2; const at = (t, e) => { const q = l * t * t, ww = w * .16 * (1 - t * .85) * e; return [x + cx * q * h - cz * ww, hh * t * (1 - .25 * l * t), z + cz * q * h + cx * ww]; };
        for (let j = 0; j < s; j++) { const t0 = j / s, t1 = (j + 1) / s, A = at(t0, -1), B = at(t0, 1), C = at(t1, -1), D = at(t1, 1); if (j === s - 1) { P.push(...A, ...B, ...at(1, 0)); K.push(t0, 0, t0, 0, 1, 0); } else { P.push(...A, ...B, ...D, ...A, ...D, ...C); K.push(t0, 0, t0, 0, t1, 0, t0, 0, t1, 0, t1, 0); } }
        if (plume === 2 && i % 3 === 0) { const T = at(1, 0), k = .05; for (const q of [0, 1]) { const ux = q ? cx : -cz, uz = q ? cz : cx; P.push(T[0] - ux * k, T[1] - h * .02, T[2] - uz * k, T[0] + ux * k, T[1] - h * .02, T[2] + uz * k, T[0] + cx * h * .1, T[1] + h * .1, T[2] + cz * h * .1); K.push(1, 1, 1, 1, 1, 1); } }
        else if (plume && i % 3 === 0) { const T = at(1, 0); for (let q = 0; q < 6; q++) { const e = r() * 6.283, y0 = T[1] - h * (.02 + .12 * r()), L = h * (.10 + .10 * r()), dx = cx * .75 + Math.cos(e) * .55, dz = cz * .75 + Math.sin(e) * .55, k = .0034, x0 = T[0] - cx * (T[1] - y0) * .3, z0 = T[2] - cz * (T[1] - y0) * .3, x1 = x0 + dx * L * .55, z1 = z0 + dz * L * .55, y1 = y0 + L * .62, x2 = x0 + dx * L * 1.05, z2 = z0 + dz * L * 1.05, y2 = y0 + L * .55; P.push(x0 - dz * k, y0, z0 + dx * k, x0 + dz * k, y0, z0 - dx * k, x1, y1, z1, x1 - dz * k * 1.6, y1, z1 + dx * k * 1.6, x1 + dz * k * 1.6, y1, z1 - dx * k * 1.6, x2, y2, z2); for (let q2 = 0; q2 < 6; q2++) K.push(1, 1); } } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 2)); return weld(g); };
  const GRASS_VS = DEMGLSL + RELIEFGLSL + `
  in vec2 k; in vec2 blk; uniform float uGB; out vec3 gc; out vec3 gn; out float gt; uniform vec4 uG; uniform vec3 uCam; uniform float uTime; uniform sampler3D uNoise; uniform vec2 uWind; uniform int uKind; uniform float uClearing,uKusa; ` + TRAMPGLSL + `
  void main(){
    int n=int(uG.y); int gb=int(uGB),li=gl_InstanceID%(gb*gb); vec2 ci=blk+vec2(float(li%gb),float(li/gb)),cell=floor(uCam.xz/uG.x)+ci-float(n/2); vec2 h=hash22(cell+float(uKind)*71.),h2=hash22(cell+13.7+float(uKind)*9.); vec2 p=(cell+h)*uG.x; float d=distance(p,uCam.xz),R=uG.x*float(n)*.5;
    gl_Position=vec4(0,0,-9,1); vCur=vPrv=vec4(1); gc=gn=vec3(0); gt=0.; if(ci.x>=uG.y||ci.y>=uG.y||d>R||d<uG.z||abs(p.x)>uDemInfo.z*.499||p.y<-uDemInfo.w*.499||p.y>MAP_BOX.w-8.) return;
    vec2 uv=mapUV(p); vec3 cov=textureLod(tMask,uv,0.).rgb; float w=textureLod(tWater,uv,0.).r*24.-12.,l=leveeD(uv); if(w<.7||cov.r<.05) return; { float bare; wkH(p,bare); if(bare>.30&&h2.y>.10) return; } float fld=smoothstep(.45,.6,cov.r),road=smoothstep(.40,.26,cov.b); if(road>.4&&h2.x>.06) return;
    vec3 base=textureLod(tMap,uv,1.).rgb*1.15; float hh=1.,pl=0.,pat=textureLod(uNoise,vec3(p/95.,.3),0.).r; bool lev=l<1.05; vec3 tint=vec3(1.05,1.1,.72); float wood=cov.g*(1.-smoothstep(.17,.24,cov.r)); if(wood>.3){ float gd=glade(p); wood*=1.-gd; base=mix(base,vec3(.150,.138,.058)*.95,gd); }
    if(uKind==1){ if(fld>.5&&!lev) return; float s=smoothstep(.5,.66,pat+(h2.y-.5)*.25); if(wood>.35)return; if(s<.1||lev) return; hh=.75+.65*h2.x; tint=vec3(1.5,1.3,.8); pl=1.; }
    else if(fld>.5&&!lev){ hh=.36+.22*h2.x; float a=cov.g*2.2-1.,ca=cos(a),sa=sin(a); vec2 q=mat2(ca,-sa,sa,ca)*p; q.y=(floor(q.y/.6)+.5)*.6; p=mix(p,transpose(mat2(ca,-sa,sa,ca))*q,.85); tint=mix(vec3(1.9,1.5,.72),vec3(1.2,1.25,.6),step(.8,h2.y)); if(l<1.3)return; }
    else if(lev){ hh=.7+.7*h2.x; base=vec3(.17,.17,.062); tint=mix(vec3(1.,1.12,.8),vec3(1.7,1.25,.6),h2.y*.7); }
    else if(wood>.5){ if(h2.x>.35+.6*pat)return; hh=.6+.9*h2.y*pat; tint=mix(vec3(.9,1.2,.55),vec3(1.5,1.2,.55),step(.8,h2.y)); base=vec3(.060,.082,.030); } else { hh=.55+.95*pat*h2.x+.25; tint=mix(vec3(1.05,1.12,.66),vec3(1.75,1.35,.7),h2.y); }
    float edge=1.-smoothstep(R*.72,R,d), near=uG.z>0.?smoothstep(uG.z,uG.z*1.35,d):1.; hh*=edge*near; if(uClearing>0.) hh*=mix(uKind==1?.12:.4,1.,smoothstep(uClearing*.55,uClearing,d)); if(d<uKusa*1.2) hh*=smoothstep(uKusa*.9,uKusa*1.2,length(vec2(d,uCam.y-demH(p)))); vec2 tr=d<90.?tramp(p):vec2(0); float flat_=tr.x*(.75+.5*h.x); hh*=1.-min(.84,flat_*.86); float t=k.x,a=h2.y*6.283+h.x*9.,ca=cos(a),sa=sin(a),sc=uG.w; vec3 v=position*sc; v.y*=hh; v.xz*=mix(1.,.7,fld); v.xz=mat2(ca,sa,-sa,ca)*v.xz;
    vec2 wd=normalize(uWind); float g1=textureLod(uNoise,vec3((p-uWind*uTime*3.2)/46.,uTime*.03),0.).r-.32,g2=sin(uTime*3.4+h.x*9.+p.x*.7)*.12; float sw=(g1*.95+g2)*t*t*v.y*(fld>.5&&!lev?.08:.75); v.xz+=wd*sw*(1.-min(1.,flat_)); v.y-=abs(sw)*.25; if(flat_>.05){ float q=h.y*6.283; v.xz+=vec2(cos(q),sin(q))*t*min(1.,flat_)*.30*sc; }
    float g0=demH(p)+relief(p); vec3 W0=vec3(p.x,g0,p.y)+v; gn=normalize(vec3(ca*.4+wd.x*sw*.5,1.1,sa*.4+wd.y*sw*.5)); gc=base*tint*(.45+.85*t)*(.8+.4*h.y); if(k.y>.5) gc=vec3(.36,.30,.19)*(.75+.4*h.x); gt=.35+.5*t; gc=mix(gc,vec3(.105,.078,.046)*(.55+.7*h.y),min(.8,tr.y*.75)); gc*=1.-.12*uFilm.z*h2.x; emit(W0,W0);
  }`;
  const clearing = { value: 0 }; W.clearing = clearing; // カメラの目の前の草を低くする半径
  const mkGrass = (g, cell, n, from, sc, kind, sh) => { const u = { value: new THREE.Vector4(cell, n, from, sc) }; const m = new THREE.Mesh(g, gMaterial({ vs: GRASS_VS, fs: 'in vec3 gc; in vec3 gn; in float gt; void main(){ gbuf(gc,normalize(gn),.72,0.,gt,0.); }', uniforms: { ...TU, uClearing: clearing, uG: u, uGB: { value: cell < 1 ? 16 : 8 }, uKind: { value: kind } }, side: THREE.DoubleSide })); m.renderOrder = .5; m.frustumCulled = false; m.userData.shMax = sh; g.instanceCount = 0; scene.add(m); return { m, u, cell, n, from, g, sh, GB: cell < 1 ? 16 : 8, H: kind ? 5 : 3.5, buf: {} }; };
  const grass = [ mkGrass(blade(6, .42, .10, .8, false, 3), .20, 260, 0, 1.25, 0, 0), mkGrass(blade(6, .5, .26, .8, false, 5), .62, 340, 19, 1.35, 0, 1), mkGrass(blade(5, .55, .75, .7, false, 6), 1.9, 380, 78, 1.35, 0, -1), mkGrass(blade(14, 1.5, .085, .8, true, 8), 1.25, 112, 0, 1.25, 1, 1), mkGrass(blade(7, 1.5, .15, .8, 2, 8), 1.25, 300, 44, 1.25, 1, 1), mkGrass(blade(4, 1.45, .42, .8, false, 11), 3.1, 340, 128, 1.3, 1, -1) ]; // 最後は遠くの株。187m から先の原を無地にしない
  let gK = 1, gF = 1; W.setGrass = (k) => { gK = k; for (const o of grass) { const n = Math.max(24, Math.round(o.n * Math.sqrt(k) * gF)) & ~1; o.u.value.y = n; o.u.value.z = o.from * gF; } };
  const CU = W.cull = makeCull({ DEM: outer.dem, DW, DH, rows: outer.rows, SX, SY }), gfr = new THREE.Frustum(), gpm = new THREE.Matrix4();
  const terrainStripCull = makeTerrainStripCull(outer.dem, DW, DH, outer.rows, SX, SY);
  W.lodGrass = (view, cam) => { const sh = view[0] === 's' ? +view[1] : -1; gpm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); gfr.setFromProjectionMatrix(gpm, cam.coordinateSystem, cam.reversedDepth); for(const select of staticRows)select(gfr,W.staticRows); if (sh < 0) for (const p of patches) if (p.m.visible) terrainStripCull(p, gfr); for (const o of grass) if (o.on === false) o.m.visible = false; else if (sh < 0 || o.sh >= sh) CU.grass(o, view, gfr, sh >= 0 && CU.sh, CU.m); };
  // 低く速く飛ぶカットのあいだだけ、細かい草を遠くまで出し、切り替わりの境を目の届かない所へ送る
  W.grassFar = (f) => { if (f !== gF) { gF = f; W.setGrass(gK); } };

  // ───────── 樹木 ─────────
  // 形・葉の絵・材質・遠くの板は trees.js。ここは場所と本数、距離による描き分けだけを受け持つ
  const { treeU, treeMat, impMat, impQuad, bakeTrees, toGeo, KINDS: TK, lodBand } = makeTrees({ W, TU, rand, gl: renderer.getContext() }), V = (x, y, z) => new THREE.Vector3(x, y, z);
  // 予告編の間だけ、道筋 [[x, z, 半径], ...] の木を間引く。keep=残す割合。null で元に戻す。近景・遠景・影が同じ表を読むので、まとめて消える
  let felled = null; W.glade = (path, keep = .10) => { TU.uGlade.value.forEach((v, i) => { const q = path?.[i]; q ? v.set(q[0], q[1], q[2], 1) : v.set(0, 0, 0, 0); }); const D = W.treeData; if (felled) for (const [i, w] of felled) if (felled.D === D) D[i] = w; const had = felled; felled = null; if (path) { felled = []; felled.D = D; for (let i = 0; i < D.length; i += 8) { if (!D[i + 3]) continue; const x = D[i], z = D[i + 2]; let q = 9; for (let k = 0; k < path.length - 1; k++) { const [ax, az, ar] = path[k], [bx, bz, br] = path[k + 1], ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); q = Math.min(q, Math.hypot(x - ax - ex * t, z - az - ez * t) / (ar + (br - ar) * t)); } const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1; if (h > keep + (1 - keep) * Math.max(0, Math.min(1, (q - .75) / .35))) { felled.push([i + 3, D[i + 3]]); D[i + 3] = 0; } } } if (felled || had) treeU.tTree.value.needsUpdate = true; return felled?.length ?? 0; };
  W.treeObstacles = { filter(f) { const D = W.treeData, o = []; for (let i = 0; i < D.length; i += 8) if (D[i + 3]) { const t = { x: D[i], z: D[i + 2], base: D[i + 1], top: D[i + 1] + 12 * D[i + 3], r: 3 * D[i + 3] }; if (f(t)) o.push(t); } return o; } };
  function buildTrees(img, step) {
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0); const px = ctx.getImageData(0, 0, cv.width, cv.height).data, rnd = rand(1600), CS = 160, nx = Math.ceil(SX / CS), nz = Math.ceil(SY / CS), ch = Array.from({ length: nx * nz * 4 }, () => []);
    let total = 0; const kindOf = (forest, g, q) => forest ? (g > .62 ? (q < .34 ? 0 : q < .5 ? 1 : q < .85 ? 2 : 3) : q < .74 ? 0 : q < .93 ? 1 : q < .985 ? 2 : 3) : q < .5 ? 1 : 2, nz2 = (x, y) => { const s = Math.sin(x * .011 + Math.sin(y * .017) * 2) * Math.sin(y * .013 + Math.sin(x * .009) * 2.3); return s * .5 + .5 + Math.sin(x * .05) * Math.sin(y * .047) * .06; };
    for (let z = -SY / 2; z < SY / 2; z += step) for (let x = -SX / 2; x < SX / 2; x += step) { const jx = x + rnd() * step, jz = z + rnd() * step, ix = Math.floor((jx / SX + .5) * cv.width), iz = Math.floor((jz / SY + .5) * cv.height), o = (iz * cv.width + ix) * 4, R = px[o], G = px[o + 1], B = px[o + 2]; if (R === undefined || (B >= G * .93 && B > R * 1.14)) continue;
      const forest = G > R * 1.02 && G < 110 && R + G + B < 215, lone = !forest && rnd() < .0007; if ((!forest && !lone) || (forest && rnd() < .16)) continue; const g = nz2(jx, jz), q = rnd(), k = kindOf(forest, g, q);
      ch[(Math.min(nz - 1, Math.floor((jz / SY + .5) * nz)) * nx + Math.min(nx - 1, Math.floor((jx / SX + .5) * nx))) * 4 + k].push(jx, jz); total++; }
    // 外側の木。近い所は面で、その先は尾根だけ
    const E = outer.edge, G = outer.RIDGE, r2 = rand(1615), ox = -SX / 2 - G, oz = -SY / 2 - G, ow = SX + 2 * G, oh = outer.south + G - oz, CO = 480, mx = Math.ceil(ow / CO), mz = Math.ceil(oh / CO), [ch2, ch3] = [0, 1].map(() => Array.from({ length: mx * mz * 4 }, () => [])), put2 = (x, z, k, ch) => { ch[(Math.floor((z - oz) / oh * mz) * mx + Math.floor((x - ox) / ow * mx)) * 4 + k].push(x, z); total++; };
    for (let z = -SY / 2 - E; z < outer.south + E; z += step) for (let x = -SX / 2 - E; x < SX / 2 + E; x += step) { if (Math.abs(x + step / 2) < SX / 2 - step && Math.abs(z + step / 2) < SY / 2 - step) continue; const jx = x + r2() * step, jz = z + r2() * step, u = r2(), q = r2(); if (Math.abs(jx) < SX / 2 && Math.abs(jz) < SY / 2) continue; const forest = outer.wood(jx, jz) > 0; if (forest ? u >= .16 : u < .0007) put2(jx, jz, kindOf(forest, nz2(jx, jz), q), ch2); }
    for (let s = step * 2.2, z = oz; z < oz + oh - s; z += s) for (let x = ox; x < ox + ow - s; x += s) { const jx = x + r2() * s, jz = z + r2() * s, u = r2(), q = r2(); if (u < .75 * outer.ridge(jx, jz)) put2(jx, jz, q < .8 ? 0 : 1, ch3); }
    const h = Math.ceil(total * 2 / 2048), d = new Float32Array(2048 * h * 4), C = []; let i = 0;
    // 旧暦9月15日の里山。緑から黄褐色・赤茶へ並べ、尾根や林ごとにまとまって色づかせる（一本ずつ勝手に選ぶと、鮮やかな点が散って見える）
    const pal = [[[57, 70, 43], [51, 65, 41], [65, 75, 44], [74, 74, 46]], [[65, 81, 46], [60, 76, 47], [78, 87, 50]], [[71, 85, 45], [81, 89, 48], [92, 91, 53], [104, 92, 57], [104, 83, 55], [97, 73, 51]], [[78, 84, 47], [95, 80, 51], [107, 76, 52], [107, 66, 49], [97, 58, 46]]];
    const ripe = (x, z, y) => { const n = Math.sin(x * .0131 + Math.sin(z * .0093) * 1.7) * Math.sin(z * .0117 + Math.sin(x * .0079 + 2.) * 1.9), f = Math.sin(x * .041 + 1.3 * Math.sin(z * .033)) * Math.sin(z * .037 + 4.); return .44 + .26 * n + .12 * f + Math.max(-.08, Math.min(.16, (y - 200) / 1200)); };
    const place = (ch, rnd, nx, nz, x0, z0, wx, wz, out = 0) => ch.forEach((l, c) => { if (!l.length) return; const k = c % 4, s0 = i; let y0 = 1e9, y1 = -1e9; for (let j = 0; j < l.length; j += 2) { const x = l[j], z = l[j + 1], y = heightAt(x, z) - .3, s = (.95 + rnd() * .75) * [1.12, .95, .95, .85][k], hs = .85 + rnd() * .4, u = rnd(), v = Math.max(0, Math.min(.999, k < 2 ? u : .72 * ripe(x, z, y) + .42 * u - .05)) * (pal[k].length - 1), a = pal[k][Math.floor(v)].map((p, j) => p + (pal[k][Math.ceil(v)][j] - p) * (v % 1)), t = .74 + rnd() * .56, e = (v) => Math.min(255, Math.round(Math.sqrt(((v / 255) ** 2.2) * t) * 255)); d.set([x, y, z, s, rnd() * 6.28, hs, e(a[0]) + e(a[1]) * 256 + e(a[2]) * 65536, k], i * 8); if (cutHere(W.cut, x, z)) { d.fill(0, i * 8, i * 8 + 8); continue; } /* 乱数は使い切ってから抜く。残る木の姿と並びは変わらない */ const H = [13, 10, 9.5, 7][k] * s * hs; y0 = Math.min(y0, y); y1 = Math.max(y1, y + H); i++; } if (i === s0) return; const cx = (Math.floor(c / 4) % nx + .5) * wx / nx + x0, cz = (Math.floor(c / 4 / nx) + .5) * wz / nz + z0; C.push({ k, s: s0, n: i - s0, c: V(cx, (y0 + y1) / 2, cz), r: Math.hypot(wx / nx, wz / nz) / 2 + (y1 - y0) / 2, out }); });
    place(ch, rnd, nx, nz, -SX / 2, -SY / 2, SX, SY); W.innerTrees = i; place(ch2, r2, mx, mz, ox, oz, ow, oh, 1); place(ch3, r2, mx, mz, ox, oz, ow, oh, 2);
    treeU.tTree.value?.dispose(); const t = new THREE.DataTexture(d, 2048, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; treeU.tTree.value = t; W.treeData = d; W.chunks = C; W.treeCount = i;
    if (!W.treeMesh) { bakeTrees(renderer); W.treeMesh = []; TK.forEach((f, k) => [f(), null].forEach((B, l) => { const m = new THREE.Mesh(B ? toGeo(B) : impQuad(), B ? treeMat : impMat); m.frustumCulled = false; scene.add(m); W.treeMesh.push({ m, k, l, buf: {} }); })); }
    for (const t2 of W.treeMesh) t2.buf = {};
  }
  // 視点ごとに、塊単位の視錐判定と距離で描く木の番号を詰め直す
  const fastTreeIDs = new URLSearchParams(location.search).get('dotTreeIDs') !== '0';
  const fr = new THREE.Frustum(), bs = new THREE.Sphere(), pm = new THREE.Matrix4();
  // Consecutive chunk IDs are spatially coherent. Cull only entire runs
  // whose enclosing AABB is outside a plane. Original tests decide all edges.
  const useTreeRuns = new URLSearchParams(location.search).get('dotTreeRuns') !== '0';
  const runSize = 16;
  let treeRuns, indexedChunks;
  function treeRunBounds(chunks) {
    const runs = new Float64Array(Math.ceil(chunks.length / runSize) * 6);
    for (let first = 0, j = 0; first < chunks.length; first += runSize, j += 6) {
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
      const end = Math.min(first + runSize, chunks.length);
      for (let i = first; i < end; i++) {
        const { c, r } = chunks[i];
        x0 = Math.min(x0, c.x - r); y0 = Math.min(y0, c.y - r); z0 = Math.min(z0, c.z - r);
        x1 = Math.max(x1, c.x + r); y1 = Math.max(y1, c.y + r); z1 = Math.max(z1, c.z + r);
      }
      runs[j] = (x1 + x0) * .5; runs[j+1] = (y1 + y0) * .5; runs[j+2] = (z1 + z0) * .5;
      runs[j+3] = (x1 - x0) * .5 + .01;
      runs[j+4] = (y1 - y0) * .5 + .01;
      runs[j+5] = (z1 - z0) * .5 + .01;
    }
    return runs;
  }
  function classifyRun(b, j, planes) {
    let inside = 1;
    for (let i = 0; i < 6; i++) {
      const p = planes[i], n = p.normal;
      const d = n.x*b[j] + n.y*b[j+1] + n.z*b[j+2] + p.constant;
      const r = Math.abs(n.x)*b[j+3] + Math.abs(n.y)*b[j+4] + Math.abs(n.z)*b[j+5];
      if (d < -r) return -1;
      if (d <= r) inside = 0;
    }
    return inside;
  }
  const sp4 = new THREE.Vector4(), inner = (c, k) => { if (k < 1 || k > 2) return false; const f = U.uShInfo.value[k - 1]; sp4.set(c.c.x, c.c.y, c.c.z, 1).applyMatrix4(U.uShM.value[k - 1]); return Math.max(Math.abs(sp4.x - .5), Math.abs(sp4.y - .5)) + c.r / (2 * f.w) < .40; };
  W.lod = (view, cam, bias) => { W.lodGrass(view, cam); W.bambooMain?.update(view,cam); if (!W.chunks) return; const cull = view[0] === 's' && CU.sh; pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm, cam.coordinateSystem, cam.reversedDepth); const e = U.uCam.value, sh = view[0] === 's' ? +view[1] : -1, d0 = (62 + 34 * bias) * (sh < 0 ? 1 : .6), d1 = sh < 0 ? d0 + lodBand : d0; if (sh < 0) treeU.uLodD.value = d0; // d0〜d1 では近い木と板を重ね、点々と入れ替える
    for (const t of W.treeMesh) { const b = t.buf[view] ??= { a: new THREE.InstancedBufferAttribute(new Float32Array(1024), 1).setUsage(THREE.DynamicDrawUsage), n: 0 }; b.lastCount = b.n; b.n = 0; b.lo = 1e9; b.hi = 0; }
    const set = (b, v) => { const i = b.n++, a = b.a.array; if (a[i] !== v) { a[i] = v; if (i < b.lo) b.lo = i; if (i >= b.hi) b.hi = i + 1; } };
    const put = (t, n) => { const b = t.buf[view]; if (b.n + n > b.a.count) { const a = new Float32Array(Math.max(b.a.count * 2, b.n + n)); a.set(b.a.array.subarray(0, b.n)); t.m.geometry.deleteAttribute('iid'); b.lastCount = b.n; b.a = new THREE.InstancedBufferAttribute(a, 1).setUsage(THREE.DynamicDrawUsage); } return b; };
    const D = W.treeData, chunks = W.chunks;
    if (useTreeRuns && indexedChunks !== chunks) {
      treeRuns = treeRunBounds(chunks);
      indexedChunks = chunks;
    }
    let inside = 0;
    for (let ci = 0; ci < chunks.length; ++ci) {
      if (useTreeRuns && ci % runSize === 0) {
        inside = classifyRun(treeRuns, ci / runSize * 6, fr.planes);
        if (inside < 0) { ci += runSize - 1; continue; }
      }
      const c = chunks[ci];
      if (!inside) {
        bs.center.copy(c.c); bs.radius = c.r;
        if (!fr.intersectsSphere(bs)) continue;
      }
      if ((cull && !CU.casts(c.c.x, c.c.y, c.c.z, c.r, c.c.y + c.r, CU.m))) continue; const d = Math.max(0, c.c.distanceTo(e) - c.r); if (sh >= 0 && (sh < 2 && d > 6000 || c.out && (c.out > 1 || inner(c, sh)))) continue; const T = W.treeMesh, k = c.k * 2;
      if (fastTreeIDs && (d > d1 || sh >= 1)) {
        const b = put(T[k + 1], c.n), a = b.a.array;
        const first = b.n, end = first + c.n, offset = c.s - first;
        // Within last frame's live prefix, IDs are strictly increasing integers:
        // chunks are placed in order and neither LOD repeats an ID in one list.
        // Matching contiguous endpoints therefore proves every interior value.
        // Beyond the prefix (or Float32's integer range) check actual contents.
        if (end > b.lastCount || c.s + c.n > 16777216 ||
            a[first] !== c.s || a[end - 1] !== c.s + c.n - 1) {
          let lo = first, hi = end;
          while (lo < hi && a[lo] === lo + offset) ++lo;
          while (hi > lo && a[hi - 1] === hi - 1 + offset) --hi;
          if (lo < hi) {
            if (lo < b.lo) b.lo = lo;
            if (hi > b.hi) b.hi = hi;
            for (let j = lo; j < hi; ++j) a[j] = j + offset;
          }
        }
        b.n = end;
      } else if (d > d1 || sh >= 1) { const b = put(T[k + 1], c.n), a = b.a.array, o = b.n; if (a[o] !== c.s || a[o + c.n - 1] !== c.s + c.n - 1 || b.hi > o || b.run?.get(o) !== c) { for (let i = 0; i < c.n; i++) set(b, c.s + i); (b.run ??= new Map()).set(o, c); } else b.n += c.n; } else { const b0 = put(T[k], c.n), b1 = put(T[k + 1], c.n); for (let i = c.s; i < c.s + c.n; i++) { const q = Math.hypot(D[i * 8] - e.x, D[i * 8 + 1] - e.y, D[i * 8 + 2] - e.z); if (q < d1) set(b0, i); if (q >= d0) set(b1, i); } } }
    for (const t of W.treeMesh) { const b = t.buf[view]; t.m.visible = b.n > 0; t.m.geometry.setAttribute('iid', b.a); t.m.geometry.instanceCount = b.n; t.m.geometry._maxInstanceCount = undefined; if (b.hi > b.lo) sendPart(b.a, b.lo, b.hi); } };

  // ───────── 汎用の固定物（家・柵・陣幕・遺体・馬印の一部） ─────────
  const STATIC_VS = `
  in vec3 color; in float armor; in float kind; out vec3 sc,sn,sp; flat out float sk; uniform float uTime; 
  void main(){ mat4 m=modelMatrix; 
    #ifdef USE_INSTANCING
    m=m*instanceMatrix; 
    #endif
    sc=color; 
    #ifdef USE_INSTANCING_COLOR
    sc*=mix(vec3(1.),instanceColor,armor); 
    #endif
    vec3 p=position; sk=kind; if(kind>2.5&&kind<3.5) p+=normal*sin(uTime*2.1+position.x*1.3+position.z*1.1+position.y*2.)*.05*fract(position.y*7.77); 
    sp=(m*vec4(p,1.)).xyz; sn=normalize(mat3(m)*normal); emit(sp,sp); }`;
  W.staticMat = gMaterial({ vs: STATIC_VS, uniforms: { tGrain: TU.tGrain }, side: THREE.DoubleSide, cut: '#define CUT\n', fs: `in vec3 sc,sn,sp; flat in float sk; uniform sampler2D tGrain; uniform vec3 uCam; void main(){ vec3 n=normalize(sn); if(!gl_FrontFacing)n=-n; vec3 c=sc; float ro=.85,tr=0.; vec2 q=abs(n.y)>.75?sp.xz:abs(n.x)>abs(n.z)?sp.zy:sp.xy;
    if(sk>.5&&sk<1.5){ float g=texture(tGrain,q*vec2(1.3,.35)).r,h=texture(tGrain,q*vec2(3.1,.5)+.3).b; c*=.45+1.1*g*h*1.8; n=normalize(n+vec3(g-.5,h-.5,g-h)*.7); ro=.95; } else if(sk>1.5&&sk<2.5){ float g=texture(tGrain,q*vec2(2.2,.22)).g; c*=.55+.9*g; ro=.8; } else if(sk>2.5&&sk<3.5){ tr=.5; c*=.93+.14*texture(tGrain,q*2.).g; } gbuf(c,n,ro,0.,tr,0.); }` });
  const sp = (g, color, x = 0, y = 0, z = 0, o = {}) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); if (o.rx) g.rotateX(o.rx); if (o.ry) g.rotateY(o.ry); if (o.rz) g.rotateZ(o.rz); g.translate(x, y, z); const n = g.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3), b = new Float32Array(n).fill(o.arm || 0), k = new Float32Array(n).fill(o.kind || 0); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('armor', new THREE.BufferAttribute(b, 1)); g.setAttribute('kind', new THREE.BufferAttribute(k, 1)); return g; };
  W.sp = sp; const box = (a, b, c) => new THREE.BoxGeometry(a, b, c), cyl = (a, b, h, s = 6) => new THREE.CylinderGeometry(a, b, h, s);
  const quads = (list) => { const P = []; for (const q of list) for (const i of q.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) P.push(...q[i]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; };
  function house() { // 寄棟の茅葺き：軒の厚みと棟の押さえまで
    const E = 5.4, F = 4.0, e = 1.8, y0 = 2.45, y1 = 5.9, th = .42, P = []; const o = [[-E, y0, F], [E, y0, F], [E, y0, -F], [-E, y0, -F]], r = [[-e, y1, 0], [e, y1, 0]], up = o.map(([x, y, z]) => [x, y + th, z]), mid = o.map(([x, y, z]) => [x * .56, y0 + 1.75, z * .52]);
    const face = (a, b, c, d) => P.push([a, b, d, c].filter(Boolean)); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; P.push([o[i], o[j], up[j], up[i]]); P.push([up[i], up[j], mid[j], mid[i]]); } P.push([mid[0], mid[1], r[1], r[0]], [mid[1], mid[2], r[1]], [mid[2], mid[3], r[0], r[1]], [mid[3], mid[0], r[0]], [o[3], o[2], o[1], o[0]]);
    const g = [sp(quads(P), '#ffffff', 0, 0, 0, { arm: 1, kind: 1 }), sp(cyl(.26, .26, 4.2, 7), '#4a3b26', 0, y1 + .08, 0, { rz: Math.PI / 2, kind: 1 })]; for (let i = -3; i <= 3; i++) g.push(sp(box(.10, .26, .74), '#3a2d1e', i * .55, y1 + .12, 0, { kind: 2 }));
    g.push(sp(box(8, .3, 5.4), '#4b4238', 0, .15, 0), sp(box(7.7, 2.3, 5.0), '#8b7552', 0, 1.4, 0, { kind: 2 }), sp(box(3.0, 1.7, .06), '#c9bda0', -1.6, 1.35, 2.54), sp(box(1.5, 1.8, .07), '#17110c', 1.9, 1.35, 2.54), sp(box(8.2, .10, 1.0), '#5c4631', 0, .55, 2.95, { kind: 2 })); for (let i = 0; i < 5; i++) for (const z of [2.55, -2.55]) g.push(sp(box(.17, 2.5, .17), '#392a1c', -3.85 + i * 1.92, 1.3, z, { kind: 2 })); for (let i = 0; i < 6; i++) g.push(sp(box(.03, 1.7, .03), '#5a4630', -3 + i * .55, 1.35, 2.6)); return mergeGeometries(g); }
  const inst = (g, list, shMax = 3) => { const m = new THREE.InstancedMesh(g, W.staticMat, list.length), d = new THREE.Object3D(), c = new THREE.Color(); list.forEach(([x, z, a, s = 1, col = '#ffffff', y = 0, rx = 0, sy = s], i) => { d.position.set(x, heightAt(x, z) + y, z); d.rotation.set(rx, a, 0, 'YXZ'); d.scale.set(s, sy, s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, c.set(col)); }); m.frustumCulled = false; m.userData.shMax = shMax; scene.add(m); return m; }; W.inst = inst;
  // LOD of the fence in the color pass, using a conservative world-per-pixel
  // lower bound for the entire panel collection. Keep all axes, lengths, ropes.
  const bambooMainLOD=(mesh,parts)=>{
    const mode=new URLSearchParams(location.search).get('dotBambooMainLOD');if(mode!=='1'&&mode!=='4')return mesh;
    const defs=[[.046,3.6,0,1.7,0,.62],[.05,3.6,.02,1.7,.09,-.62],[.048,3.6,.75,1.7,0,.6],[.045,3.6,.75,1.7,.09,-.64],[.042,1.7,.35,.95,.15,Math.PI/2],[.042,1.7,.35,2.2,.15,Math.PI/2]];
    const average=part=>{const p=part.attributes.position,c=part.attributes.color,a=new THREE.Vector3(),b=new THREE.Vector3(),d=new THREE.Vector3(),sum=new THREE.Vector3();let total=0;
      for(let i=0;i<p.count;i+=3){a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1).sub(a);d.fromBufferAttribute(p,i+2).sub(a);const w=b.cross(d).length();total+=w;for(let k=i;k<i+3;k++)sum.addScaledVector(a.fromBufferAttribute(c,k),w/3);}
      return sum.divideScalar(Math.max(total,1e-8));};
    const mid=segments=>weld(mergeGeometries([...defs.map(([r,L,x,y,z,rz],i)=>{
      // Preserve projected average stem diameter when reducing seven facets to four.
      const sc=segments===4?1.07:1,g=sp(new THREE.LatheGeometry([[r*1.2,-L/2],[r*.97,-L/2+.03],[r*.97,L/2-.03],[r*1.2,L/2],[r*.55,L/2]].map(([a,b])=>new THREE.Vector2(a*sc,b)),segments),'#fff',x,y,z,{rz});
      const color=average(parts[i]),c=g.attributes.color;for(let j=0;j<c.count;j++)c.setXYZ(j,color.x,color.y,color.z);return g;
    }),...parts.slice(6)]));
    const full=mesh.geometry, midGeo=mid(7),farGeo=mode==='4'?mid(4):midGeo,sphere=mesh.boundingSphere;
    W.bambooMain={update(view,cam){
      if(view[0]==='s'){mesh.geometry=full;return;}
      const t=Math.tan(cam.fov*Math.PI/360),cosD=1/Math.sqrt(1+t*t*(1+cam.aspect*cam.aspect));
      const dx=sphere.center.x-cam.position.x,dz=sphere.center.z-cam.position.z;
      const safePx=2*t*Math.max(0,Math.hypot(dx,dz)-sphere.radius)*cosD/Math.max(1,U.uRes.value.y);
      mesh.geometry=safePx>=.18?farGeo:safePx>=.10?midGeo:full;
    },mesh,full,midGeo,farGeo};
    return mesh;
  };
  // Sasao palisade: weld identical attribute tuples without changing triangle order.
  // fence.pose rotates each panel about its own base; translation rises at most 0.10 m.
  // Enclose all possible rotated vertices, independently of the current camera/cascade.
  const makeBambooMesh = (parts, list) => {
    const g = weld(mergeGeometries(parts)), mesh = inst(g, list, 1);
    const roots = new THREE.Box3(), v = new THREE.Vector3(), m = new THREE.Matrix4();
    const pos = g.attributes.position; let reach = 0, scale = 0;
    for (let i = 0; i < pos.count; ++i) reach = Math.max(reach, v.fromBufferAttribute(pos, i).length());
    for (let i = 0; i < mesh.count; ++i) {
      mesh.getMatrixAt(i, m); roots.expandByPoint(v.setFromMatrixPosition(m));
      scale = Math.max(scale, m.getMaxScaleOnAxis());
    }
    mesh.boundingSphere = roots.getBoundingSphere(new THREE.Sphere());
    mesh.boundingSphere.radius += reach * scale + .12; // fall lift + 2 cm rounding margin
    mesh.frustumCulled = true; return mesh;
  };
  W.buildVillages = () => { const G = window.GEO, roads = Object.fromEntries(G.roads.map((r) => { const p = r.pts.map(([a, b]) => ll2xz(a, b)); let L = 0; return [r.name, p.slice(1).map(([x, z], i) => { const [ax, az] = p[i], dx = x - ax, dz = z - az, q = Math.hypot(dx, dz), s = L; L += q; return { ax, az, ux: dx / q, uz: dz / q, start: s, end: L }; })]; })), rnd = rand(42), H = [], fence = [], stack = [], pine = [];
    for (const v of G.villages) { const [vx, vz] = ll2xz(v.lon, v.lat), road = roads[v.along]; let ctr = 0, near = 1e9; for (const s of road || []) { const t = THREE.MathUtils.clamp((vx - s.ax) * s.ux + (vz - s.az) * s.uz, 0, s.end - s.start), d = Math.hypot(vx - s.ax - t * s.ux, vz - s.az - t * s.uz); if (d < near) { near = d; ctr = s.start + t; } }
      for (let i = 0; i < v.n; i++) { let x, z, a; if (road) { const q = THREE.MathUtils.clamp(ctr + (rnd() - .5) * 2 * v.r, 0, road[road.length - 1].end), s = road.find((k) => q <= k.end), of = (i % 2 ? 1 : -1) * (9 + rnd() * 11); x = s.ax + (q - s.start) * s.ux - of * s.uz; z = s.az + (q - s.start) * s.uz + of * s.ux; a = Math.atan2(s.ux, s.uz) + (i % 2 ? 0 : Math.PI); } else { const b = rnd() * 6.28, d = Math.sqrt(rnd()) * v.r; x = vx + Math.cos(b) * d; z = vz + Math.sin(b) * d; a = rnd() * 3.14; } H.push([x, z, a + Math.PI / 2, .9 + rnd() * .4, ['#8c7a58', '#7a6b50', '#9a8763', '#6f6550'][Math.floor(rnd() * 4)]]);
        const ca = Math.cos(a), sa = Math.sin(a); for (let k = -3; k <= 3; k++) fence.push([x + sa * k * 1.6 - ca * 6.5, z + ca * k * 1.6 + sa * 6.5, a + Math.PI / 2, 1]); if (rnd() < .6) stack.push([x + ca * 8 + rnd() * 3, z - sa * 8, rnd() * 6, 1 + rnd() * .4]); } }
    inst(house(), H); const fp = [0, 1].map((i) => sp(cyl(.035, .035, 1.7, 5), '#8f8a58', 0, .5 + i * .5, 0, { rz: Math.PI / 2 })); for (let i = 0; i < 5; i++) fp.push(sp(cyl(.03, .035, 1.35, 5), '#a39a63', -.7 + i * .35, .65, 0)); inst(mergeGeometries(fp), fence, 1);
    // 稲むら：刈田に積んだ藁
    const wara = mergeGeometries([sp(new THREE.LatheGeometry([[1.0, 0], [.98, .9], [1.12, 1.0], [.72, 1.7], [.30, 2.25], [.09, 2.6], [0, 2.75]].map(([a, b]) => new THREE.Vector2(a, b)), 9), '#a08a56', 0, 0, 0, { kind: 1 })]); stack.push(...window.WARA, ...outer.wara); inst(wara, stack, 2);
    // 笹尾山の二重の柵（竹矢来）
    const rb = rand(31), bam = (r, L, col, x, y, z, rz) => { const pt = [], n = Math.round(L / .36), nd = []; for (let i = 0; i <= n; i++) { const h = -L / 2 + L * i / n; nd.push(h); if (i) pt.push([r * .97, h - .03]); pt.push([r * 1.2, h]); if (i < n) pt.push([r * .97, h + .03]); } pt.push([r * .55, L / 2]); let g = new THREE.LatheGeometry(pt.map(([a, b]) => new THREE.Vector2(a, b)), 7); g = g.toNonIndexed(); const P = g.attributes.position, ys = Array.from({ length: P.count }, (_, i) => P.getY(i)), xs = Array.from({ length: P.count }, (_, i) => Math.atan2(P.getX(i), P.getZ(i))), tone = nd.map(() => .86 + rb() * .26), q = sp(g, col, x, y, z, { rz }), C = q.attributes.color; ys.forEach((h, i) => { const u = (h + L / 2) / L * n, k = Math.min(n - 1, Math.max(0, Math.floor(u))), f = Math.abs(u - Math.round(u)), m = tone[k] * (f < .04 ? .62 : f < .1 ? 1.12 : 1) * (.93 + .12 * Math.sin(xs[i] * 2 + k)); C.setXYZ(i, C.getX(i) * m, C.getY(i) * m, C.getZ(i) * m * (.94 + .1 * Math.sin(k * 2.3))); }); return q; }; // 節のある青みの抜けた竹
    const by = [bam(.046, 3.6, '#8f8a60', 0, 1.7, 0, .62), bam(.05, 3.6, '#7f7b54', .02, 1.7, .09, -.62), bam(.048, 3.6, '#968e68', .75, 1.7, 0, .6), bam(.045, 3.6, '#85805a', .75, 1.7, .09, -.64), bam(.042, 1.7, '#77734e', .35, .95, .15, Math.PI / 2), bam(.042, 1.7, '#7a7450', .35, 2.2, .15, Math.PI / 2), ...[[-.0, 1.72], [.75, 1.72], [.37, 1.2], [.37, 2.24]].map(([x, y]) => sp(new THREE.TorusGeometry(.082, .016, 4, 7), '#4a3d2a', x, y, .07, { ry: Math.PI / 2 }))], pal = []; const [ix, iz] = ll2xz(136.4604, 35.3706), f = 100 * Math.PI / 180, dx = Math.sin(f), dz = -Math.cos(f), tx = -dz, tz = dx; for (const [o, L] of [[70, 170], [120, 210]]) for (let s = -L; s < L; s += 1.5) { if (Math.abs((s + 400) % 90 - 45) < 7) continue; const b = o - s * s / 900; (W.palisade ??= []).push([ix + dx * b + tx * s, iz + dz * b + tz * s, heightAt(ix + dx * b + tx * s, iz + dz * b + tz * s)]); pal.push([ix + dx * b + tx * s, iz + dz * b + tz * s, Math.atan2(-tz, tx), 1.15]); } W.fence = joinFences(makeFence({ ix, iz, dx, dz, tx, tz, pal, mesh: bambooMainLOD(makeBambooMesh(by, pal),by), panels: [...W.palisade], heightAt, T: THREE }), makeWorks({ W, inst, sp, bam, cyl, heightAt, rand })); };
  // 篝火：本陣ごとに2基。昼へ向けて火勢を落とす
  const FIRE_VS = `in vec4 iF; uniform vec3 uCam; uniform float uTime; out vec2 fu; flat out float fs; void main(){ vec3 r=normalize(cross(vec3(0,1,0),uCam-iF.xyz)); fu=position.xy; fs=iF.w; float s=1.5; gl_Position=projectionMatrix*viewMatrix*vec4(iF.xyz+r*position.x*s*.55+vec3(0,(position.y+.7)*s*.85,0),1.); }`;
  W.addFires = (fx, depthU) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); W.fireAttr = new THREE.InstancedBufferAttribute(new Float32Array(400), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iF', W.fireAttr); g.instanceCount = 0; W.fireGeo = g;
    W.uFireK = { value: 1 }; const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, tDepth: depthU, uK: W.uFireK }, vertexShader: `precision highp float;` + FIRE_VS, fragmentShader: ZGLSL + `precision highp float; precision highp sampler3D; in vec2 fu; flat in float fs; uniform sampler3D uNoise; uniform sampler2D tDepth; uniform vec2 uRes; uniform float uTime,uK; out vec4 o; void main(){ float d=texture(tDepth,gl_FragCoord.xy/uRes).r; if(Z_GAP(d,gl_FragCoord.z)>0.)discard; float y=fu.y*.5+.5; float n=textureLod(uNoise,vec3(fu.x*.16,y*.22-uTime*.55,fs+uTime*.12),0.).r,m=textureLod(uNoise,vec3(fu.x*.4,y*.4-uTime*1.1,fs),0.).g; float w=(1.-y)*(.25+.9*smoothstep(0.,.2,y)); float f=smoothstep(0.,.42,w*1.05-abs(fu.x+(n-.5)*y*1.4)+(m-.5)*.55*y-.08); o=vec4(mix(vec3(9.,1.5,.12),vec3(22.,11.,3.),f*f)*f*uK,1.); }` }); const q = new THREE.Mesh(g, m); q.frustumCulled = false; fx.add(q); };
  W.setFires = (list) => { W.fires = list; list.forEach((f, i) => W.fireAttr.array.set([f[0], f[1], f[2], i * .37], i * 4)); W.fireAttr.needsUpdate = true; W.fireGeo.instanceCount = list.length; };
  W.update = (cam, ground, k) => { for (const p of patches) { const s = p.step * 4; p.grid.x = Math.round(cam.x / s) * s; p.grid.y = Math.round(cam.z / s) * s; } const [a, b] = patches, h = cam.y - ground; a.m.visible = h < 420; b.m.visible = h < 90; hole.value.set(b.grid.x, b.grid.y, a.m.visible ? a.grid.w * .74 : -1, b.m.visible ? b.grid.w * .74 : -1); if (a.m.visible) hole.value.set(b.m.visible ? b.grid.x : a.grid.x, b.m.visible ? b.grid.y : a.grid.y, hole.value.z, hole.value.w); grass.forEach((g, i) => { g.on = g.m.visible = h < [40, 130, 420, 70, 220][i] * (gF > 1 ? 4 : 1); });
    const F = (W.fires || []).map((f) => [f, (f[0] - cam.x) ** 2 + (f[2] - cam.z) ** 2]).sort((x, y) => x[1] - y[1]).slice(0, 12), t = U.uTime.value; for (let i = 0; i < 12; i++) { const f = F[i]?.[0]; if (f) U.uFire.value[i].set(f[0], f[1] + .9, f[2], k * 9 * (.8 + .25 * Math.sin(t * 9 + i * 7) * Math.sin(t * 5.3 + i))); else U.uFire.value[i].w = 0; } W.uFireK.value = k; };
  W.load = (async (note) => { const [far, gr, tim] = await Promise.all([outer.load(renderer), load(window.GROUND_DETAIL, false, THREE.RepeatWrapping), (async () => { const i = new Image(); i.src = window.GROUND_TREES; await i.decode(); return i; })()]); W.treeImg = tim; const { mask, wat, ...maps } = far; Object.entries({ ...maps, tGrain: gr }).forEach(([k, v]) => { TU[k].value = v; });
    const c = document.createElement('canvas'), w = c.width = mask.width >> 1, h = c.height = mask.height >> 1, x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(mask, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; W.maskAt = (px, pz) => { const i = (Math.min(h - 1, Math.max(0, Math.floor((pz / SY + .5) * h))) * w + Math.min(w - 1, Math.max(0, Math.floor((px / SX + .5) * w)))) * 4; return [d[i], d[i + 1], d[i + 2]]; };
    { const c2 = document.createElement('canvas'), iw = c2.width = wat.width >> 1, ih = c2.height = wat.height >> 1, y = c2.getContext('2d', { willReadFrequently: true }); y.drawImage(wat, 0, 0, iw, ih); const e = y.getImageData(0, 0, iw, ih).data, a = new Uint8Array(iw * ih); for (let i = 0; i < a.length; i++) a[i] = e[i * 4]; W.waterAt = (px, pz) => a[Math.min(ih - 1, Math.max(0, Math.floor((pz / SY + .5) * ih))) * iw + Math.min(iw - 1, Math.max(0, Math.floor((px / SX + .5) * iw)))] / 255 * 24 - 12; } }); // 川の岸までの距離。水の中は負
  W.buildTrees = (step) => { if (W.step === step) return; if (W.cut === undefined) { W.clear(PLAN, step); return; } W.step = step; buildTrees(W.treeImg, step); };
  // 木を払う案を切り替えて建て直す。予告編の間は 'A'（森のまま）
  const cutTex = {}; W.clear = (name = PLAN, step = W.step) => { if (W.cut === name && W.step === step) return; W.cut = name; W.step = step; if (!cutTex[name]) { const w = name === 'A' ? 1 : 1044, h = name === 'A' ? 1 : 666, t = cutTex[name] = new THREE.DataTexture(clearingMap(name, SX, SY, w, h), w, h, THREE.RGFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; } TU.tClear.value = cutTex[name]; buildTrees(W.treeImg, step); };
  return W;
}
