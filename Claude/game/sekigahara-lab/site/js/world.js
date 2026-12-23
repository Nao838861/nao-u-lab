// 地形・草・樹木・集落・柵・篝火。地表の色と区画は前作のデータ、質感と立体は新規。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, gMaterial, Pass, rt } from './engine.js';

export function rand(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export function makeWorld({ renderer, scene, M, DEM, heightAt, ll2xz }) {
  const DW = M.width, DH = M.height, SX = M.meters_x, SY = M.meters_y, W = {};
  const demTex = new THREE.DataTexture(DEM, DW, DH, THREE.RedFormat, THREE.FloatType); demTex.needsUpdate = true;
  // 低い所をならした高さ。朝霧はこの面からの高さで溜まる。
  { const blur = (src, r) => { let a = Float32Array.from(src); for (let pass = 0; pass < 2; pass++) { const b = new Float32Array(a.length);
      for (let y = 0; y < DH; y++) { let s = 0; for (let x = -r; x <= r; x++) s += a[y * DW + Math.min(DW - 1, Math.max(0, x))]; for (let x = 0; x < DW; x++) { b[y * DW + x] = s / (2 * r + 1); s += a[y * DW + Math.min(DW - 1, x + r + 1)] - a[y * DW + Math.max(0, x - r)]; } }
      const c = new Float32Array(a.length); for (let x = 0; x < DW; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[Math.min(DH - 1, Math.max(0, y)) * DW + x]; for (let y = 0; y < DH; y++) { c[y * DW + x] = s / (2 * r + 1); s += b[Math.min(DH - 1, y + r + 1) * DW + x] - b[Math.max(0, y - r) * DW + x]; } } a = c; } return a; };
    const lo = new Float32Array(DEM.length), R = 10, tmpA = new Float32Array(DEM.length); // 最小値フィルタを二方向に
    for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) { let m = 1e9; for (let k = -R; k <= R; k += 2) m = Math.min(m, DEM[y * DW + Math.min(DW - 1, Math.max(0, x + k))]); tmpA[y * DW + x] = m; }
    for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) { let m = 1e9; for (let k = -R; k <= R; k += 2) m = Math.min(m, tmpA[Math.min(DH - 1, Math.max(0, y + k)) * DW + x]); lo[y * DW + x] = m; }
    const low = blur(lo, 14), d = new Uint16Array(DW * DH * 4), H = THREE.DataUtils.toHalfFloat; for (let i = 0; i < DEM.length; i++) { d[i * 4] = H(DEM[i]); d[i * 4 + 1] = H(low[i]); d[i * 4 + 3] = H(1); }
    const t = new THREE.DataTexture(d, DW, DH, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.uTerr.value = t; U.uTerrInfo.value.set(SX, SY, DW, DH); }

  const loader = new THREE.TextureLoader(), an = renderer.capabilities.getMaxAnisotropy();
  const load = (src, srgb, rep) => new Promise((res, rej) => { const t = loader.load(src, () => res(t), undefined, rej); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = an; if (rep) t.wrapS = t.wrapT = rep; });
  const DEMGLSL = `
  uniform sampler2D uDem; uniform vec4 uDemInfo;
  float demH(vec2 p){ vec2 g=clamp((p/uDemInfo.zw+.5)*(uDemInfo.xy-1.),vec2(0.),uDemInfo.xy-1.001); ivec2 i=ivec2(floor(g)); vec2 f=fract(g);
    float a=texelFetch(uDem,i,0).r,b=texelFetch(uDem,i+ivec2(1,0),0).r,c=texelFetch(uDem,i+ivec2(0,1),0).r,d=texelFetch(uDem,i+ivec2(1,1),0).r; return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }`;
  // 畦の盛り上がりと川の掘り込み。兵の足元、草、近景の地形が同じ式を使う。
  const RELIEFGLSL = `
  uniform sampler2D tLevee,tWater,tMask,tMap,tGrain;
  vec2 mapUV(vec2 p){return vec2(p.x/uDemInfo.z+.5,.5-p.y/uDemInfo.w);}
  float leveeD(vec2 uv){vec3 f=abs(textureLod(tLevee,uv,0.).rgb*16.-8.);return min(min(f.r,f.g),f.b);}
  float relief(vec2 p){ vec2 uv=mapUV(p); float l=leveeD(uv),w=textureLod(tWater,uv,0.).r*24.-12.; return .34*smoothstep(1.25,.35,l)-1.15*smoothstep(1.6,-1.2,w); }`;
  W.DEMGLSL = DEMGLSL; W.RELIEFGLSL = RELIEFGLSL;
  const TU = W.TU = { uDem: { value: demTex }, uDemInfo: { value: new THREE.Vector4(DW, DH, SX, SY) }, tLevee: { value: null }, tWater: { value: null }, tMask: { value: null }, tMap: { value: null }, tGrain: { value: null } };

  // ───────── 地形 ─────────
  const TERR_FS = `
  in vec3 wPos; in vec3 wN; in float vFlat; ` + DEMGLSL + RELIEFGLSL + `
  uniform float uTime,uWet; uniform vec3 uCam; uniform vec4 uHole; uniform int uPart; uniform sampler3D uNoise;
  float th(vec2 p){return hash12(p);} float tn(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);return mix(mix(th(i),th(i+vec2(1,0)),u.x),mix(th(i+vec2(0,1)),th(i+1.),u.x),u.y);}
  float fbm(vec2 p){return tn(p)*.5+tn(p*2.03+17.)*.3+tn(p*4.01+31.)*.2;}
  void main(){
    vec2 rel=abs(wPos.xz-uHole.xy); float inH=max(rel.x,rel.y);
    if(uPart==0&&inH<uHole.z) discard; if(uPart==1&&inH<uHole.w) discard;
    vec2 p=wPos.xz,uv=mapUV(p),m=1.-abs(1.-mod(uv,2.)); bool out_=any(greaterThan(abs(uv-.5),vec2(.5))); if(out_) uv=m;
    float dist=length(wPos-uCam),fp=max(length(dFdx(p)),length(dFdy(p))); vec3 N=normalize(wN),base=texture(tMap,uv).rgb,cov=texture(tMask,uv).rgb; float rough=.92,hgt=0.;
    float grow=smoothstep(.17,.24,cov.r),land=smoothstep(.03,.12,cov.r),wood=cov.g*(1.-grow)*land,mead=(1.-cov.g)*(1.-grow)*land;
    vec2 bend=vec2(sin(p.y*.19+sin(p.x*.09)),cos(p.x*.23+p.y*.07));
    vec3 broad=texture(tGrain,mat2(.8,.6,-.6,.8)*p/17.).rgb,fine=texture(tGrain,(p+bend*.23)/2.1).rgb,micro=texture(tGrain,p*mat2(.6,-.8,.8,.6)/.63).rgb;
    float nearW=1.-smoothstep(260.,700.,dist),fld=smoothstep(.30,.79,cov.r+(fine.g-.5)*.18);
    vec3 alb=base; float m1=fbm(p/70.),m2=tn(p/260.+7.);
    { // 山と原：木冠・すすき・低木のむら
      vec3 nat=base*(1.+(m1-.5)*.34+(m2-.5)*.30); vec2 cp=p/4.2,ci=floor(cp),cf=fract(cp); float dm=9.;vec2 cid=ci,cr=vec2(0); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),r=g+vec2(th(ci+g),th(ci+g+19.1))*.8+.1-cf;float d=dot(r,r);if(d<dm){dm=d;cid=ci+g;cr=r;}}
      float R=.52+.26*th(cid+7.3),cd=sqrt(dm)/R,inC=1.-smoothstep(.78,1.02,cd),kind=th(cid+3.7),cfw=fp/2.1; vec3 tint=kind<.52?vec3(.80,.92,.80):kind<.86?vec3(1.02,1.06,.78):kind<.95?vec3(1.7,1.05,.46):vec3(1.9,.74,.42);
      vec3 cro=tint*mix(.42,1.05,inC)*(.9+.2*th(cid+11.)); cro=mix(cro,vec3(.95,.92,.80),smoothstep(.25,.9,cfw)); float grove=fbm(p/19.+3.),kou=smoothstep(.52,.72,fbm(p/140.+41.));
      vec3 gc=mix(vec3(.66,.74,.66),vec3(1.22,1.16,.95),smoothstep(.3,.7,grove))*mix(vec3(1),vec3(1.45,.98,.62),kou*.55); nat=mix(nat,mix(nat*cro*gc,vec3(.028,.042,.018)*(.6+.8*m1)*cro*gc,.72),wood*smoothstep(60.,260.,dist)); nat=mix(nat,mix(vec3(.075,.052,.030),vec3(.045,.058,.022),smoothstep(.42,.62,fbm(p/7.)))*(.5+1.1*fine.b),wood*(1.-smoothstep(60.,260.,dist)));
      if(wood>.4&&dist>160.){ vec2 k=cr/R; N=normalize(N+vec3(-k.x,0.,-k.y)*.55*inC*(1.-smoothstep(.3,1.,cfw))); }
      float gf=1.-smoothstep(.5,1.8,fp*2.),sus=mix(.18,smoothstep(.56,.66,fbm(p/11.+5.)+(m1-.5)*.3),1.-smoothstep(1.5,5.,fp*2.)),bush=mix(.06,smoothstep(.70,.80,fbm(p/3.2+11.)),gf);
      vec3 mc=nat*(1.+(fine.r-.5)*.8*nearW); mc=mix(mc,nat*vec3(1.5,1.36,1.02)*(.9+.25*fine.g),sus*.55); mc=mix(mc,nat*vec3(.5,.6,.42),bush*.7); nat=mix(nat,mc,mead); alb=mix(base,nat,1.-grow); }
    float a=cov.g*2.2-1.,ca=cos(a),sa=sin(a); vec2 plot=mat2(ca,-sa,sa,ca)*p+bend*.11; // 刈株の列
    float ffw=fp*2.,row=cos(plot.y*10.47)*(1.-smoothstep(.10,.34,ffw)); hgt+=fld*(row*.018+(broad.r-.5)*.05);
    float sf=mix(mix(fine.g,fine.b,.35),fine.b,wood); sf=mix(sf,fine.r,fld); hgt+=((sf-.5)*.055+(broad.g-.5)*.05+(micro.g-.5)*.016)*nearW;
    alb*=mix(1.,max(.22,1.+(sf-.5)*1.5+(broad.b-.5)*.7+(micro.r-.5)*.55+row*.12*fld),nearW); alb+=vec3(.05,.034,.012)*fld*nearW*smoothstep(.5,.75,micro.r);
    float dirt=1.-smoothstep(-.65,.65,cov.b*14.-4.+(fine.g-.5)*.95); vec3 track=vec3(.25,.175,.105)*max(.3,1.+(fine.g-.5)*1.2+(micro.g-.5)*.6); alb=mix(alb,track,dirt*land); hgt-=dirt*.05*smoothstep(.42,.6,broad.g)*nearW;
    // 前夜の雨。畦に囲まれた低い所と轍に水が残り、日が高くなると乾く
    float low=1.-smoothstep(.34,.56,broad.g*.55+fine.g*.25+tn(p/6.)*.35), pud=low*(fld*.95+dirt*.9)*uWet*(1.-smoothstep(900.,3200.,dist)*.6); pud=smoothstep(.36,.60,pud); float wet=uWet*(.35+.5*fld+.4*dirt)*(1.-wood*.6);
    // 畦
    vec3 LV=abs(texture(tLevee,uv).rgb*16.-8.); float ld=out_?9.:min(min(LV.r,LV.g),LV.b),fw=max(fp,1e-3),wB=max(1.,fw),body=(1.-smoothstep(wB-fw*.5,wB+fw*.5,ld))/wB; vec3 tuft=texture(tGrain,p/1.3).rgb; alb=mix(alb,vec3(.155,.146,.058)*(1.+(tuft.r-.5)*1.1*nearW),body*.92); pud*=1.-sat(body*1.6); wet*=1.-body*.5;
    vec2 du=vec2(1.2/uDemInfo.z,0),dv=vec2(0,1.2/uDemInfo.w);
    if(dist<1400.&&!out_){ vec2 gl=vec2(leveeD(uv+du)-leveeD(uv-du),-(leveeD(uv+dv)-leveeD(uv-dv))); float s=smoothstep(.3,.6,ld)*(1.-smoothstep(1.,1.35,ld)); N=normalize(N+vec3(gl.x,0,gl.y)*.36*s*(1.-smoothstep(.4,1.4,fw))); }
    // 川
    float ws=texture(tWater,uv).r*24.-12.,wfw=max(fp,1e-3),wetR=1.-smoothstep(-wfw*.5,wfw*.5,ws+.15),gw=max(1.5,wfw),grav=(1.-smoothstep(gw-wfw*.5,gw+wfw*.5,ws))*(1.5/gw); vec3 peb=texture(tGrain,p/.9).rgb; alb=mix(alb,vec3(.30,.27,.22)*(.5+peb.g),grav*.9); hgt+=grav*(peb.g-.5)*.12*nearW; wet=max(wet,1.-smoothstep(.2,2.4,ws));
    // 高さから法線
    if(dist<900.){ vec3 dx=dFdx(wPos),dy=dFdy(wPos),r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1),hx=dFdx(hgt),hy=dFdy(hgt); vec3 gr=sign(det)*(hx*r1+hy*r2); N=normalize(abs(det)*N-gr*(1.-smoothstep(200.,900.,dist))*clamp(1.,0.,1.)); if(any(isnan(N)))N=normalize(wN); }
    alb*=1.-wet*.38; rough=mix(rough,.55,wet*.8); float metal=0.; alb=mix(alb,alb*.55,pud); rough=mix(rough,.09,pud); N=normalize(mix(N,vec3(0,1,0),pud*.93));
    if(wetR>.01){ vec2 q=p*vec2(.9,.9); float t=uTime; vec3 r1=texture(uNoise,vec3(q/5.3+vec2(t*.05,t*.03),t*.09)).rgb,r2=texture(uNoise,vec3(q/1.7-vec2(t*.09,-t*.05),t*.13)).rgb; float wa=1.-.93*smoothstep(.06,.8,fp); vec3 wn=normalize(vec3(((r1.r-.5)*.22+(r2.g-.5)*.16)*wa,1.,((r1.g-.5)*.22+(r2.r-.5)*.16)*wa)); float dep=sat(-ws/2.6); alb=mix(alb,mix(vec3(.075,.072,.045),vec3(.016,.034,.036),dep),wetR); N=normalize(mix(N,wn,wetR)); rough=mix(rough,.07+.12*(1.-wa),wetR); metal=wetR>.5?1.:0.; }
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
  const base = terrMat(0, new THREE.Vector4()); W.terrain = new THREE.Mesh(geo, base); W.terrain.frustumCulled = false; scene.add(W.terrain);
  // 地図の外：標高を鏡写しに続け、山並みが途切れないようにする
  { const g = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const nx = 168, nz = 107, q = new THREE.PlaneGeometry(SX, SY, nx, nz); q.rotateX(-Math.PI / 2); const p = q.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setXYZ(i, x + a * SX, heightAt(a ? -x : x, b ? -z : z) - (Math.abs(Math.abs(x) - SX / 2) < 1 || Math.abs(Math.abs(z) - SY / 2) < 1 ? 0 : 0), z + b * SY); } q.computeVertexNormals(); q.deleteAttribute('uv'); g.push(q); }
    const m = new THREE.Mesh(mergeGeometries(g), base); m.frustumCulled = false; m.userData.shMax = -1; scene.add(m); }
  // 近景の2段格子
  const patches = [[1, 2.0, 360], [2, .42, 400]].map(([part, step, n]) => { const g = new THREE.PlaneGeometry(n, n, n, n); g.rotateX(-Math.PI / 2); g.deleteAttribute('uv'); g.deleteAttribute('normal'); const grid = new THREE.Vector4(0, 0, step, step * n / 2), m = new THREE.Mesh(g, terrMat(part, grid)); m.frustumCulled = false; m.userData.shMax = -1; scene.add(m); return { m, grid, step, n }; });

  // ───────── 草・刈株・すすき ─────────
  const blade = (n, h, w, lean, plume, seed) => { const P = [], K = [], r = rand(seed); for (let i = 0; i < n; i++) { const a = r() * 6.283, d = r() * (plume ? .42 : w * 2.4), x = Math.cos(a) * d, z = Math.sin(a) * d, b = r() * 6.283, l = lean * (.5 + r()), hh = h * (.6 + .6 * r()), cx = Math.cos(b), cz = Math.sin(b), s = plume ? 3 : 2; const at = (t, e) => { const q = l * t * t, ww = w * .16 * (1 - t * .85) * e; return [x + cx * q * h - cz * ww, hh * t * (1 - .25 * l * t), z + cz * q * h + cx * ww]; };
        for (let j = 0; j < s; j++) { const t0 = j / s, t1 = (j + 1) / s, A = at(t0, -1), B = at(t0, 1), C = at(t1, -1), D = at(t1, 1); if (j === s - 1) { P.push(...A, ...B, ...at(1, 0)); K.push(t0, 0, t0, 0, 1, 0); } else { P.push(...A, ...B, ...D, ...A, ...D, ...C); K.push(t0, 0, t0, 0, t1, 0, t0, 0, t1, 0, t1, 0); } }
        if (plume === 2 && i % 3 === 0) { const T = at(1, 0), k = .05; for (const q of [0, 1]) { const ux = q ? cx : -cz, uz = q ? cz : cx; P.push(T[0] - ux * k, T[1] - h * .02, T[2] - uz * k, T[0] + ux * k, T[1] - h * .02, T[2] + uz * k, T[0] + cx * h * .1, T[1] + h * .1, T[2] + cz * h * .1); K.push(1, 1, 1, 1, 1, 1); } }
        else if (plume && i % 3 === 0) { const T = at(1, 0); for (let q = 0; q < 6; q++) { const e = r() * 6.283, y0 = T[1] - h * (.02 + .12 * r()), L = h * (.10 + .10 * r()), dx = cx * .75 + Math.cos(e) * .55, dz = cz * .75 + Math.sin(e) * .55, k = .0034, x0 = T[0] - cx * (T[1] - y0) * .3, z0 = T[2] - cz * (T[1] - y0) * .3, x1 = x0 + dx * L * .55, z1 = z0 + dz * L * .55, y1 = y0 + L * .62, x2 = x0 + dx * L * 1.05, z2 = z0 + dz * L * 1.05, y2 = y0 + L * .55; P.push(x0 - dz * k, y0, z0 + dx * k, x0 + dz * k, y0, z0 - dx * k, x1, y1, z1, x1 - dz * k * 1.6, y1, z1 + dx * k * 1.6, x1 + dz * k * 1.6, y1, z1 - dx * k * 1.6, x2, y2, z2); for (let q2 = 0; q2 < 6; q2++) K.push(1, 1); } } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 2)); return g; };
  const GRASS_VS = DEMGLSL + RELIEFGLSL + `
  in vec2 k; out vec3 gc; out vec3 gn; out float gt; uniform vec4 uG; uniform vec3 uCam; uniform float uTime; uniform sampler3D uNoise; uniform vec2 uWind; uniform int uKind; uniform float uClearing;
  void main(){
    int n=int(uG.y); vec2 cell=floor(uCam.xz/uG.x)+vec2(float(gl_InstanceID%n),float(gl_InstanceID/n))-float(n/2); vec2 h=hash22(cell+float(uKind)*71.),h2=hash22(cell+13.7+float(uKind)*9.); vec2 p=(cell+h)*uG.x; float d=distance(p,uCam.xz),R=uG.x*float(n)*.5;
    gl_Position=vec4(0,0,-9,1); vCur=vPrv=vec4(1); gc=gn=vec3(0); gt=0.; if(d>R||d<uG.z||any(greaterThan(abs(p),uDemInfo.zw*.499))) return;
    vec2 uv=mapUV(p); vec3 cov=textureLod(tMask,uv,0.).rgb; float w=textureLod(tWater,uv,0.).r*24.-12.,l=leveeD(uv); if(w<.7||cov.r<.05) return; float fld=smoothstep(.45,.6,cov.r),road=smoothstep(.40,.26,cov.b); if(road>.4&&h2.x>.06) return;
    vec3 base=textureLod(tMap,uv,1.).rgb*1.15; float hh=1.,pl=0.,pat=texture(uNoise,vec3(p/95.,.3)).r; bool lev=l<1.05; vec3 tint=vec3(1.05,1.1,.72); float wood=cov.g*(1.-smoothstep(.17,.24,cov.r));
    if(uKind==1){ if(fld>.5&&!lev) return; float s=smoothstep(.5,.66,pat+(h2.y-.5)*.25); if(wood>.35)return; if(s<.1||lev) return; hh=.75+.65*h2.x; tint=vec3(1.5,1.3,.8); pl=1.; }
    else if(fld>.5&&!lev){ hh=.36+.22*h2.x; float a=cov.g*2.2-1.,ca=cos(a),sa=sin(a); vec2 q=mat2(ca,-sa,sa,ca)*p; q.y=(floor(q.y/.6)+.5)*.6; p=mix(p,transpose(mat2(ca,-sa,sa,ca))*q,.85); tint=mix(vec3(1.9,1.5,.72),vec3(1.2,1.25,.6),step(.8,h2.y)); if(l<1.3)return; }
    else if(lev){ hh=.7+.7*h2.x; base=vec3(.17,.17,.062); tint=mix(vec3(1.,1.12,.8),vec3(1.7,1.25,.6),h2.y*.7); }
    else if(wood>.5){ if(h2.x>.35+.6*pat)return; hh=.6+.9*h2.y*pat; tint=mix(vec3(.9,1.2,.55),vec3(1.5,1.2,.55),step(.8,h2.y)); base=vec3(.060,.082,.030); } else { hh=.55+.95*pat*h2.x+.25; tint=mix(vec3(1.05,1.12,.66),vec3(1.75,1.35,.7),h2.y); }
    float edge=1.-smoothstep(R*.72,R,d), near=uG.z>0.?smoothstep(uG.z,uG.z*1.35,d):1.; hh*=edge*near; if(uClearing>0.) hh*=mix(uKind==1?.12:.4,1.,smoothstep(uClearing*.55,uClearing,d)); float t=k.x,a=h2.y*6.283+h.x*9.,ca=cos(a),sa=sin(a),sc=uG.w; vec3 v=position*sc; v.y*=hh; v.xz*=mix(1.,.7,fld); v.xz=mat2(ca,sa,-sa,ca)*v.xz;
    vec2 wd=normalize(uWind); float g1=texture(uNoise,vec3((p-uWind*uTime*3.2)/46.,uTime*.03)).r-.32,g2=sin(uTime*3.4+h.x*9.+p.x*.7)*.12; float sw=(g1*.95+g2)*t*t*v.y*(fld>.5&&!lev?.08:.75); v.xz+=wd*sw; v.y-=abs(sw)*.25;
    float g0=demH(p)+relief(p); vec3 W0=vec3(p.x,g0,p.y)+v; gn=normalize(vec3(ca*.4+wd.x*sw*.5,1.1,sa*.4+wd.y*sw*.5)); gc=base*tint*(.45+.85*t)*(.8+.4*h.y); if(k.y>.5) gc=vec3(.36,.30,.19)*(.75+.4*h.x); gt=.35+.5*t; emit(W0,W0);
  }`;
  const clearing = { value: 0 }; W.clearing = clearing; // カメラの目の前の草を低くする半径
  const mkGrass = (g, cell, n, from, sc, kind, sh) => { const u = { value: new THREE.Vector4(cell, n, from, sc) }; const m = new THREE.Mesh(g, gMaterial({ vs: GRASS_VS, fs: 'in vec3 gc; in vec3 gn; in float gt; void main(){ gbuf(gc,normalize(gn),.72,0.,gt,0.); }', uniforms: { ...TU, uClearing: clearing, uG: u, uKind: { value: kind } }, side: THREE.DoubleSide })); m.frustumCulled = false; m.userData.shMax = sh; g.instanceCount = n * n; scene.add(m); return { m, u, cell, n, from, g }; };
  const grass = [ mkGrass(blade(6, .42, .10, .8, false, 3), .20, 260, 0, 1.25, 0, 0), mkGrass(blade(6, .5, .26, .8, false, 5), .62, 340, 19, 1.35, 0, 1), mkGrass(blade(5, .55, .75, .7, false, 6), 1.9, 380, 78, 1.35, 0, -1), mkGrass(blade(14, 1.5, .085, .8, true, 8), 1.25, 112, 0, 1.25, 1, 1), mkGrass(blade(7, 1.5, .15, .8, 2, 8), 1.25, 300, 44, 1.25, 1, 1) ];
  W.setGrass = (k) => { for (const o of grass) { const n = Math.max(24, Math.round(o.n * Math.sqrt(k))) & ~1; o.u.value.y = n; o.g.instanceCount = n * n; } };

  // ───────── 樹木 ─────────
  const leafTex = (() => { // 2x2: 杉の枝 / 松葉の房 / 広葉の房 / もみじの房
    const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S * 2; const x = cv.getContext('2d'), r = rand(9);
    const cell = (cx, cy, f) => { x.save(); x.translate(cx * S, cy * S); x.beginPath(); x.rect(4, 4, S - 8, S - 8); x.clip(); f(); x.restore(); }, g = (v) => { const q = Math.round(255 * v); return `rgb(${q},${q},${q})`; };
    cell(0, 0, () => { for (let i = 0; i < 130; i++) { const t = i / 130, side = i % 2 ? 1 : -1, bx = S * .5 + side * 3, by = S * (.985 - t * .92), L = S * .44 * Math.sin(Math.PI * Math.min(1, .16 + t * .92)) * (.7 + .4 * r()); x.strokeStyle = g(.32 + .5 * r()); x.lineWidth = 5 * (1 - t * .5); x.lineCap = 'round'; x.beginPath(); x.moveTo(bx, by); const ex = bx + side * L, ey = by - L * (.25 + .25 * r()); x.quadraticCurveTo(bx + side * L * .6, by + L * .02, ex, ey); x.stroke(); for (let k = 0; k < 7; k++) { const u = .25 + k * .11; x.lineWidth = 2.6; x.beginPath(); const qx = bx + side * L * u, qy = by - L * u * u * .4; x.moveTo(qx, qy); x.lineTo(qx + side * L * .10, qy - L * (.16 + .1 * r())); x.moveTo(qx, qy); x.lineTo(qx + side * L * .12, qy + L * .11); x.stroke(); } } x.strokeStyle = g(.18); x.lineWidth = 7; x.beginPath(); x.moveTo(S / 2, S); x.lineTo(S / 2, S * .1); x.stroke(); });
    cell(1, 0, () => { for (let c = 0; c < 15; c++) { const a = r() * 6.28, d = Math.sqrt(r()) * S * .33, px = S / 2 + Math.cos(a) * d, py = S / 2 + Math.sin(a) * d * .8, v = .35 + .55 * r(); for (let i = 0; i < 34; i++) { const b = r() * 6.28, L = S * (.10 + .05 * r()); x.strokeStyle = g(v * (.7 + .4 * r())); x.lineWidth = 2.4; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(b) * L, py + Math.sin(b) * L); x.stroke(); } } });
    for (const [cx, big] of [[0, 1], [1, 0]]) cell(cx, 1, () => { for (let i = 0; i < 170; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * S * .42, px = S / 2 + Math.cos(a) * d, py = S / 2 + Math.sin(a) * d, L = S * (big ? .044 : .036) * (.7 + .6 * r()), v = .3 + .7 * r(); x.save(); x.translate(px, py); x.rotate(r() * 6.28); x.fillStyle = g(v); x.beginPath(); if (big) { x.ellipse(0, 0, L, L * .55, 0, 0, 7); } else { for (let k = 0; k < 5; k++) { const b = (k - 2) * .72; x.moveTo(0, L * .3); x.lineTo(Math.sin(b - .22) * L * .6, -Math.cos(b - .22) * L * .6 + L * .3); x.lineTo(Math.sin(b) * L * 1.35, -Math.cos(b) * L * 1.35 + L * .3); x.lineTo(Math.sin(b + .22) * L * .6, -Math.cos(b + .22) * L * .6 + L * .3); } } x.fill(); x.strokeStyle = g(v * .6); x.lineWidth = 1.5; x.beginPath(); x.moveTo(-L, 0); x.lineTo(L, 0); x.stroke(); x.restore(); } });
    const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; return t; })();
  // 頂点：位置, 法線(樹冠の中心から外向き), uv, kind(0 幹 / 1 葉), 揺れ
  const TB = () => ({ p: [], n: [], u: [], a: [] }), tri = (B, vs) => { for (const [p, n, u, a] of vs) { B.p.push(...p); B.n.push(...n); B.u.push(...u); B.a.push(...a); } };
  const tube = (B, a, b, r0, r1, s = 7) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), at = (c, r, i) => { const n = new THREE.Vector3(Math.cos(i / s * 6.283), 0, Math.sin(i / s * 6.283)).applyQuaternion(q); return [[c[0] + n.x * r, c[1] + n.y * r, c[2] + n.z * r], n.toArray(), [i / s, c[1] * .3], [0, c[1] * .015]]; }; for (let i = 0; i < s; i++) { const A = at(a, r0, i), C = at(a, r0, i + 1), D = at(b, r1, i), E = at(b, r1, i + 1); tri(B, [A, D, C, C, D, E]); } };
  const card = (B, c, dir, up, w, h, cell, ctr, sway) => { const D = dir.clone().normalize(), Y = up.clone().normalize(), o = new THREE.Vector3(...c), pt = (s, t) => o.clone().addScaledVector(D, s * w).addScaledVector(Y, t * h), v = (s, t) => { const p = pt(s, t), n = p.clone().sub(ctr); n.y = n.y * .7 + 1; n.normalize(); return [p.toArray(), n.toArray(), [(cell[0] + .5 + s) * .5, 1 - (cell[1] + 1 - t) * .5], [1, sway]]; }; tri(B, [v(-.5, 0), v(.5, 0), v(.5, 1), v(-.5, 0), v(.5, 1), v(-.5, 1)]); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const sugi = (lod) => { const B = TB(), r = rand(21), H = 13; tube(B, [0, 0, 0], [0, H * .96, 0], .27, .05, lod ? 5 : 8); const rows = lod ? 9 : 20, per = lod ? 5 : 9; for (let i = 0; i < rows; i++) { const t = i / (rows - 1), y = 3.6 + t * (H - 4.0), R = ((1 - t) ** .75 * 1.75 + .34) * (.86 + .28 * Math.sin(i * 2.1) ** 2); for (let k = 0; k < per; k++) { const a = k / per * 6.283 + i * 1.9 + r() * .5, o = V(Math.cos(a), .30 + .6 * t, Math.sin(a)), L = R * (.8 + .4 * r()), sd = V(-Math.sin(a), (r() - .5) * .7, Math.cos(a)); o.y += (r() - .5) * .7; card(B, [Math.cos(a) * .05, y + (r() - .5) * .3, Math.sin(a) * .05], sd, o, L * (lod ? 1.4 : .82), L * 1.1, [0, 0], V(0, y - .8, 0), .05 + t * .10); } } for (let k = 0; k < 3; k++) card(B, [0, H - 1.5, 0], V(Math.cos(k * 1.05), 0, Math.sin(k * 1.05)), V(0, 1, 0), .9, 2.0, [0, 0], V(0, H - 3, 0), .16); return B; };
  const matsu = (lod) => { const B = TB(), r = rand(33), H = 10; let p = [0, 0, 0]; for (let i = 0; i < 5; i++) { const q = [Math.sin(i * 1.3) * .5 * i * .35, (i + 1) * H / 5.6, Math.cos(i * 1.7) * .35 * i * .3]; tube(B, p, q, .3 * (1 - i * .16), .3 * (1 - (i + 1) * .16), lod ? 5 : 8); p = q; } const N = lod ? 7 : 13; for (let i = 0; i < N; i++) { const t = i / (N - 1), y = H * (.45 + .55 * t), a = i * 2.4, R = (1 - t * .75) * 2.7, c = V(Math.cos(a) * R * (i === N - 1 ? 0 : 1), y, Math.sin(a) * R * (i === N - 1 ? 0 : 1)); if (!lod) tube(B, [Math.sin(t * 4) * .3, y - .7, 0], c.toArray(), .09, .04, 4); const n = lod ? 5 : 10; for (let k = 0; k < n; k++) { const b = r() * 6.28, f = V((r() - .5) * 2, (r() - .5) * .5, (r() - .5) * 2), w = lod ? 2.7 : 1.9; card(B, [c.x + f.x, c.y + f.y - w * .3, c.z + f.z], V(Math.cos(b), (r() - .5) * .3, Math.sin(b)), V((r() - .5) * 1.4, .8, (r() - .5) * 1.4), w, w * .85, [1, 0], V(c.x, c.y - .8, c.z), .12); } } return B; };
  const koyo = (lod, momiji) => { const B = TB(), r = rand(momiji ? 51 : 44), H = momiji ? 7 : 9.5; tube(B, [0, 0, 0], [.15, H * .42, .05], .28, .19, lod ? 5 : 8); const nb = 6; for (let i = 0; i < nb && !lod; i++) { const a = i / nb * 6.28 + r(), q = [Math.cos(a) * H * .24, H * (.62 + .2 * r()), Math.sin(a) * H * .24]; tube(B, [.15, H * .40, .05], q, .13, .04, 5); } const n = lod ? 34 : 125, ctr = V(0, H * .60, 0); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, a = i * 2.39996, q = Math.sqrt(1 - y * y), k = .72 + .32 * r(), bump = 1 + .16 * Math.sin(a * 3 + y * 5), c = V(Math.cos(a) * q * H * .37 * k * bump, ctr.y + y * H * .34 * k * bump, Math.sin(a) * q * H * .37 * k * bump), w = lod ? 3.1 : 1.9, b = r() * 6.28; card(B, [c.x, c.y - w * .45, c.z], V(Math.cos(b), (r() - .5) * .8, Math.sin(b)), V((r() - .5) * 1.5, .9, (r() - .5) * 1.5), w, w, [momiji ? 1 : 0, 1], V(0, ctr.y - 1, 0), .14); } return B; };
  // 遠景：葉札をやめ、凹凸のある錐・球で輪郭だけ残す
  const far = (kind, s = 6) => { const B = TB(), H = [13, 10, 9.5, 7][kind], ring = kind === 0 ? [[.3, 2.6], [1.95, 3.8], [1.6, 7], [.85, 10.6], [0, 13.6]] : kind === 1 ? [[.4, 4.2], [2.9, 5.6], [2.5, 7.8], [1.2, 9.6], [0, 10.6]] : [[.6, H * .27], [H * .34, H * .46], [H * .37, H * .68], [H * .22, H * .88], [0, H * .97]]; if (s < 6) ring.splice(kind ? 3 : 2, 1); const at = (i, k) => { const [r0, y] = ring[i], a = (k + i * .5) / s * 6.283, r = r0 * (1 + .16 * Math.sin(k % s * 2.7 + i * 1.9)), n = V(Math.cos(a), kind ? (y / H - .5) * 2.2 : .45, Math.sin(a)).normalize(); return [[Math.cos(a) * r, y, Math.sin(a) * r], n.toArray(), [k / s * 4, i], [2, y * .006]]; }; for (let i = 0; i < ring.length - 1; i++) for (let k = 0; k < s; k++) { const A = at(i, k), b = at(i, k + 1), c = at(i + 1, k), d = at(i + 1, k + 1); tri(B, i === ring.length - 2 ? [A, c, b] : [A, c, b, b, c, d]); } return B; };
  const toGeo = (B) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); g.setAttribute('ak', new THREE.Float32BufferAttribute(B.a, 2)); return g; };
  const TREE_VS = `
  in vec2 ak; in float iid; uniform sampler2D tTree; uniform float uTime; uniform vec2 uWind; uniform sampler3D uNoise; uniform vec3 uCam; out vec3 tn,tc,tl,tw; out vec2 tuv; flat out float tk;
  void main(){ int i=int(iid)*2; ivec2 q=ivec2(i%2048,i/2048); vec4 a=texelFetch(tTree,q,0),b=texelFetch(tTree,q+ivec2(1,0),0); float c=cos(b.x),s=sin(b.x); float fs=ak.x>1.5?1.+.45*smoothstep(500.,2600.,distance(uCam,a.xyz)):1.; vec3 v=position*vec3(a.w*fs,a.w*b.y,a.w*fs); v.xz=mat2(c,s,-s,c)*v.xz; vec3 n=normal; n.xz=mat2(c,s,-s,c)*n.xz;
    float g=texture(uNoise,vec3((a.xz-uWind*uTime*4.)/120.,.5)).r-.35; float ph=a.x*.7+position.y; v.xz+=normalize(uWind)*(g*1.4+sin(uTime*1.7+ph)*.22+sin(uTime*5.1+ph*3.+position.x*4.)*.05*step(.5,ak.x))*ak.y*a.w*1.5;
    float p=b.z; tc=vec3(mod(p,256.),mod(floor(p/256.),256.),floor(p/65536.))/255.; tc*=tc; tn=n; tuv=uv; tk=ak.x; tl=position; vec3 w=a.xyz+v; tw=w; emit(w,w); }`;
  const LEAFCUT = `in vec3 tn,tc,tl,tw; in vec2 tuv; flat in float tk; uniform sampler2D tLeaf,tGrain; uniform vec3 uCam; uniform vec2 uRes; uniform vec4 uVeil;\n`;
  W.veil = { value: new THREE.Vector4() }; // 寄りで、カメラと相手のあいだの枝葉を払う (相手の位置, 1で有効)
  const treeU = { uVeil: W.veil, tTree: { value: null }, tLeaf: { value: leafTex }, tGrain: TU.tGrain };
  const treeMat = gMaterial({ vs: TREE_VS, uniforms: treeU, side: THREE.DoubleSide, cut: LEAFCUT + '#define CUT if(tk>.5&&tk<1.5&&texture(tLeaf,tuv).a<.42) discard; if(tk>1.5&&texture(tGrain,tl.xy*.21+tl.zx*.17).b<.27) discard;\n',
    fs: LEAFCUT + `void main(){ vec3 n=normalize(tn); if(tk<.5){ float b=texture(tGrain,tuv*vec2(2.,.6)).g; gbuf(vec3(.115,.082,.058)*(.35+1.3*b),n,.95,0.,0.,0.); return; }
      if(uVeil.w>.5){ vec3 s=uVeil.xyz-uCam,e=tw-uCam; float k=clamp(dot(e,s)/dot(s,s),0.,1.); if(length(e-s*k)<mix(2.6,1.25,k)+.5*texture(tGrain,tl.xy*.3).b) discard; }
      if(tk<1.5){ vec4 t=texture(tLeaf,tuv); float lod=max(length(dFdx(tuv)),length(dFdy(tuv)))*1024.; if(t.a<mix(.45,.22,sat(log2(max(lod,1.))*.28))) discard; float g=t.r/max(t.a,.2); vec3 c=tc*(.42+1.05*g); float q=g*37.; gbuf(c,normalize(n+vec3(sin(q*3.1),.35*cos(q*2.3)+.15,cos(q*4.7))*.75),.58,0.,.7,0.); return; }
      float g=texture(tGrain,tl.xy*.33+tl.zx*.27).b,f=texture(tGrain,tl.xz*.9+tl.y*.5).r; if(g<.27)discard; n=normalize(n+(vec3(f,g,texture(tGrain,tl.zy*.6).r)-.5)*1.1); gbuf(tc*(.35+1.35*g)*(.75+.5*f),n,.8,0.,.45,0.); }` });
  W.treeObstacles = { filter(f) { const D = W.treeData, o = []; for (let i = 0; i < D.length; i += 8) if (D[i + 3]) { const t = { x: D[i], z: D[i + 2], base: D[i + 1], top: D[i + 1] + 12 * D[i + 3], r: 3 * D[i + 3] }; if (f(t)) o.push(t); } return o; } };
  // ───── 中景・遠景の木：精細な木を16方向×3仰角から撮り、色の濃淡・法線を持つ板にして立てる ─────
  const IA = 16, IE = [.04, .51, .98, 1.45], IR = 7.3, IY = 6.7, TILE = 160, impU = { ...treeU, tImpA: { value: null }, tImpB: { value: null } };
  function bakeTrees(r) {
    const w = IA * TILE, h = 16 * TILE, mk = () => { const t = new THREE.WebGLRenderTarget(w, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); t.texture.colorSpace = THREE.NoColorSpace; return t; }, T = [mk(), mk()], cam = new THREE.OrthographicCamera(-IR, IR, IR, -IR, .1, 60), sc = new THREE.Scene();
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { tLeaf: treeU.tLeaf, tGrain: treeU.tGrain, uMode: { value: 0 } }, vertexShader: 'in vec2 ak; out vec3 vn,vp; out vec2 vuv; flat out float k; void main(){ vn=normal; vp=position; vuv=uv; k=ak.x; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `precision highp float; in vec3 vn,vp; in vec2 vuv; flat in float k; uniform sampler2D tLeaf,tGrain; uniform int uMode; out vec4 o; void main(){ vec3 n=normalize(vn); float g=1.,leaf=0.; if(k>.5){ vec4 t=texture(tLeaf,vuv); if(t.a<.42) discard; g=.42+1.05*t.r/max(t.a,.2); leaf=1.; float q=(t.r/max(t.a,.2))*37.; n=normalize(n+vec3(sin(q*3.1),.35*cos(q*2.3)+.15,cos(q*4.7))*.55); } else g=.35+1.3*texture(tGrain,vuv*vec2(2.,.6)).g;
        float d=length(vp.xz),ao=k>.5?mix(.48,1.,smoothstep(.25,2.4,d+max(0.,vp.y-8.)*.35))*mix(.72,1.,smoothstep(2.,8.,vp.y)):.75; if(uMode==0) o=vec4(g*ao*.6,leaf,ao,1.); else o=vec4(n*.5+.5,1.); }` });
    const old = r.getRenderTarget(), ac = r.autoClear, cc = r.getClearColor(new THREE.Color()).clone(), ca = r.getClearAlpha(); r.autoClear = false; r.setClearColor(0, 0);
    T.forEach((t, md) => { m.uniforms.uMode.value = md; r.setRenderTarget(t); t.scissorTest = false; t.viewport.set(0, 0, w, h); r.clear(); });
    TK.forEach((f, k) => { const g = toGeo(f(0)); g.instanceCount = 1; const q = new THREE.Mesh(g, m); q.frustumCulled = false; sc.add(q); IE.forEach((el, e) => { for (let a = 0; a < IA; a++) { const y = a / IA * 6.283185; cam.position.set(Math.sin(y) * Math.cos(el) * 30, IY + Math.sin(el) * 30, Math.cos(y) * Math.cos(el) * 30); cam.lookAt(0, IY, 0); cam.updateMatrixWorld(); T.forEach((t, md) => { m.uniforms.uMode.value = md; t.viewport.set(a * TILE, (k * 4 + e) * TILE, TILE, TILE); t.scissor.copy(t.viewport); t.scissorTest = true; r.setRenderTarget(t); r.render(sc, cam); }); } }); sc.remove(q); g.dispose(); });
    T.forEach((t) => { t.viewport.set(0, 0, w, h); t.scissorTest = false; }); r.setRenderTarget(old); r.autoClear = ac; r.setClearColor(cc, ca); m.dispose(); impU.tImpA.value = T[0].texture; impU.tImpB.value = T[1].texture;
  }
  const IMPCUT = `in vec2 iuv; flat in vec4 ib; flat in vec3 itc; flat in vec2 irot; uniform sampler2D tImpA,tImpB,tGrain; vec4 impA(out vec2 uv,out float lod){  lod=clamp(log2(max(length(dFdx(iuv)),length(dFdy(iuv)))*${TILE}.),0.,4.5); vec2 q=clamp(iuv,vec2(.008),vec2(.992)); uv=(ib.xy+q)/vec2(${IA}.,16.); return textureLod(tImpA,uv,max(0.,lod-.5)); } bool impCut(float a,float lod){ return a<mix(.46,.20,clamp(lod*.35,0.,1.)); }\n`;
  const impMat = gMaterial({ uniforms: impU, side: THREE.DoubleSide, vs: `
  in float iid; uniform sampler2D tTree; uniform float uTime; uniform vec2 uWind; uniform sampler3D uNoise; uniform vec3 uCam,uSunDir; out vec2 iuv; flat out vec4 ib; flat out vec3 itc; flat out vec2 irot;
  void main(){ int i=int(iid)*2; ivec2 q=ivec2(i%2048,i/2048); vec4 a=texelFetch(tTree,q,0),b=texelFetch(tTree,q+ivec2(1,0),0); float c=cos(b.x),s=sin(b.x); vec3 ctr=a.xyz+vec3(0.,${IY.toFixed(2)}*a.w*b.y,0.);
    #ifdef SHADOW
    vec3 d=normalize(uSunDir);
    #else
    vec3 d=normalize(uCam-ctr);
    #endif
    vec3 L=vec3(c*d.x+s*d.z,d.y,c*d.z-s*d.x); // 木の向きへ戻す
    float h1=fract(sin(iid*12.9898)*43758.5453),h2=fract(h1*57.31),az=atan(L.x,L.z)/6.283185*${IA}.; float ai=mod(floor(az+h1*.7+.15),${IA}.),el=asin(clamp(L.y,-1.,1.)),ef=(el-.04)/.47; float ei=clamp(floor(ef+h2*.8+.1),0.,3.); float E=.04+.47*ei,y=ai/${IA}.*6.283185;
    vec3 D=vec3(sin(y)*cos(E),sin(E),cos(y)*cos(E)),R=vec3(cos(y),0.,-sin(y)),Y=cross(D,R); vec2 p=position.xy; vec3 v=(R*p.x+Y*p.y)*${IR.toFixed(2)}; v=vec3(v.x*a.w,v.y*a.w*b.y,v.z*a.w); v.xz=mat2(c,s,-s,c)*v.xz;
    float g=texture(uNoise,vec3((a.xz-uWind*uTime*4.)/120.,.5)).r-.35; v.xz+=normalize(uWind)*(g*1.4+sin(uTime*1.7+a.x*.7)*.22)*.10*a.w*(p.y+1.);
    float t=b.z; itc=vec3(mod(t,256.),mod(floor(t/256.),256.),floor(t/65536.))/255.; itc*=itc; iuv=p*.5+.5; ib=vec4(ai,b.w*4.+ei,h1,0.); irot=vec2(c,s); vec3 w=ctr+v; emit(w,w); }`,
    cut: IMPCUT + '#define CUT vec2 uv; float lod; if(impCut(impA(uv,lod).a,lod)) discard;\n',
    fs: IMPCUT + `void main(){ vec2 uv; float lod; vec4 A=impA(uv,lod); if(impCut(A.a,lod)) discard; float k=1./max(A.a,.05); vec3 n=textureLod(tImpB,uv,max(0.,lod-.5)).rgb*k*2.-1.; n.xz=mat2(irot.x,irot.y,-irot.y,irot.x)*n.xz; n=normalize(n+vec3(0.,.12,0.)); float g=A.r*k/.6,leaf=step(.5,A.g*k); gbuf(mix(vec3(.115,.082,.058)*g,itc*vec3(1.08,1.10,.80)*g*(.92+.16*ib.z),leaf),n,.96,0.,leaf*.22,0.); }` });
  const impQuad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); return g; };
  W.bakeTrees = bakeTrees;
  const TK = [sugi, matsu, (l) => koyo(l, false), (l) => koyo(l, true)];
  function buildTrees(img, step) {
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0); const px = ctx.getImageData(0, 0, cv.width, cv.height).data, rnd = rand(1600), CS = 160, nx = Math.ceil(SX / CS), nz = Math.ceil(SY / CS), ch = Array.from({ length: nx * nz * 4 }, () => []);
    let total = 0; const nz2 = (x, y) => { const s = Math.sin(x * .011 + Math.sin(y * .017) * 2) * Math.sin(y * .013 + Math.sin(x * .009) * 2.3); return s * .5 + .5 + Math.sin(x * .05) * Math.sin(y * .047) * .06; };
    for (let z = -SY / 2; z < SY / 2; z += step) for (let x = -SX / 2; x < SX / 2; x += step) { const jx = x + rnd() * step, jz = z + rnd() * step, ix = Math.floor((jx / SX + .5) * cv.width), iz = Math.floor((jz / SY + .5) * cv.height), o = (iz * cv.width + ix) * 4, R = px[o], G = px[o + 1], B = px[o + 2]; if (R === undefined || (B >= G * .93 && B > R * 1.14)) continue;
      const forest = G > R * 1.02 && G < 110 && R + G + B < 215, lone = !forest && rnd() < .0007; if ((!forest && !lone) || (forest && rnd() < .16)) continue; const g = nz2(jx, jz), q = rnd(), k = forest ? (g > .62 ? (q < .34 ? 0 : q < .5 ? 1 : q < .85 ? 2 : 3) : q < .74 ? 0 : q < .93 ? 1 : q < .985 ? 2 : 3) : q < .5 ? 1 : 2;
      ch[(Math.min(nz - 1, Math.floor((jz / SY + .5) * nz)) * nx + Math.min(nx - 1, Math.floor((jx / SX + .5) * nx))) * 4 + k].push(jx, jz); total++; }
    const h = Math.ceil(total * 2 / 2048), d = new Float32Array(2048 * h * 4), C = []; let i = 0; const pal = [[[30, 56, 32], [25, 47, 29], [44, 66, 34]], [[44, 74, 38], [38, 62, 36], [58, 80, 42]], [[66, 84, 37], [96, 96, 38], [122, 92, 36], [54, 76, 37]], [[138, 54, 28], [122, 38, 25], [140, 82, 32], [100, 78, 36]]];
    ch.forEach((l, c) => { if (!l.length) return; const k = c % 4, s0 = i; let y0 = 1e9, y1 = -1e9; for (let j = 0; j < l.length; j += 2) { const x = l[j], z = l[j + 1], y = heightAt(x, z) - .3, s = (.95 + rnd() * .75) * [1.12, .95, .95, .85][k], hs = .85 + rnd() * .4, a = pal[k][Math.floor(rnd() * pal[k].length)], t = .8 + rnd() * .45, e = (v) => Math.min(255, Math.round(Math.sqrt(((v / 255) ** 2.2) * t) * 255)); d.set([x, y, z, s, rnd() * 6.28, hs, e(a[0]) + e(a[1]) * 256 + e(a[2]) * 65536, k], i * 8); const H = [13, 10, 9.5, 7][k] * s * hs; y0 = Math.min(y0, y); y1 = Math.max(y1, y + H); i++; } const cx = (Math.floor(c / 4) % nx + .5) * SX / nx - SX / 2, cz = (Math.floor(c / 4 / nx) + .5) * SY / nz - SY / 2; C.push({ k, s: s0, n: i - s0, c: V(cx, (y0 + y1) / 2, cz), r: Math.hypot(SX / nx, SY / nz) / 2 + (y1 - y0) / 2 }); });
    treeU.tTree.value?.dispose(); const t = new THREE.DataTexture(d, 2048, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; treeU.tTree.value = t; W.treeData = d; W.chunks = C; W.treeCount = total;
    if (!W.treeMesh) { bakeTrees(renderer); W.treeMesh = []; TK.forEach((f, k) => [f(0), null].forEach((B, l) => { const m = new THREE.Mesh(B ? toGeo(B) : impQuad(), B ? treeMat : impMat); m.frustumCulled = false; scene.add(m); W.treeMesh.push({ m, k, l, buf: {} }); })); }
    for (const t2 of W.treeMesh) t2.buf = {};
  }
  // 視点ごとに、塊単位の視錐判定と距離で描く木の番号を詰め直す
  const fr = new THREE.Frustum(), bs = new THREE.Sphere(), pm = new THREE.Matrix4();
  W.lod = (view, cam, bias) => { if (!W.chunks) return; pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); const e = U.uCam.value, sh = view[0] === 's' ? +view[1] : -1, d0 = 62 + 34 * bias;
    for (const t of W.treeMesh) { const b = t.buf[view] ??= { a: new THREE.InstancedBufferAttribute(new Float32Array(1024), 1).setUsage(THREE.DynamicDrawUsage), n: 0 }; b.n = 0; }
    const put = (t, n) => { const b = t.buf[view]; if (b.n + n > b.a.count) { const a = new Float32Array(Math.max(b.a.count * 2, b.n + n)); a.set(b.a.array.subarray(0, b.n)); t.m.geometry.deleteAttribute('iid'); b.a = new THREE.InstancedBufferAttribute(a, 1).setUsage(THREE.DynamicDrawUsage); } return b; };
    const D = W.treeData; for (const c of W.chunks) { bs.center.copy(c.c); bs.radius = c.r; if (!fr.intersectsSphere(bs)) continue; const d = Math.max(0, c.c.distanceTo(e) - c.r); if (sh >= 0 && sh < 2 && d > 6000) continue; const T = W.treeMesh, k = c.k * 2;
      if (d > d0 || sh >= 1) { const b = put(T[k + 1], c.n), a = b.a.array; for (let i = 0; i < c.n; i++) a[b.n + i] = c.s + i; b.n += c.n; } else { const b0 = put(T[k], c.n), b1 = put(T[k + 1], c.n); for (let i = c.s; i < c.s + c.n; i++) { const q = Math.hypot(D[i * 8] - e.x, D[i * 8 + 1] - e.y, D[i * 8 + 2] - e.z), b = q < d0 ? b0 : b1; b.a.array[b.n++] = i; } } }
    for (const t of W.treeMesh) { const b = t.buf[view]; t.m.visible = b.n > 0; t.m.geometry.setAttribute('iid', b.a); t.m.geometry.instanceCount = b.n; t.m.geometry._maxInstanceCount = undefined; b.a.clearUpdateRanges(); b.a.addUpdateRange(0, b.n); b.a.needsUpdate = true; } };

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
  W.buildVillages = () => { const G = window.GEO, roads = Object.fromEntries(G.roads.map((r) => { const p = r.pts.map(([a, b]) => ll2xz(a, b)); let L = 0; return [r.name, p.slice(1).map(([x, z], i) => { const [ax, az] = p[i], dx = x - ax, dz = z - az, q = Math.hypot(dx, dz), s = L; L += q; return { ax, az, ux: dx / q, uz: dz / q, start: s, end: L }; })]; })), rnd = rand(42), H = [], fence = [], stack = [], pine = [];
    for (const v of G.villages) { const [vx, vz] = ll2xz(v.lon, v.lat), road = roads[v.along]; let ctr = 0, near = 1e9; for (const s of road || []) { const t = THREE.MathUtils.clamp((vx - s.ax) * s.ux + (vz - s.az) * s.uz, 0, s.end - s.start), d = Math.hypot(vx - s.ax - t * s.ux, vz - s.az - t * s.uz); if (d < near) { near = d; ctr = s.start + t; } }
      for (let i = 0; i < v.n; i++) { let x, z, a; if (road) { const q = THREE.MathUtils.clamp(ctr + (rnd() - .5) * 2 * v.r, 0, road[road.length - 1].end), s = road.find((k) => q <= k.end), of = (i % 2 ? 1 : -1) * (9 + rnd() * 11); x = s.ax + (q - s.start) * s.ux - of * s.uz; z = s.az + (q - s.start) * s.uz + of * s.ux; a = Math.atan2(s.ux, s.uz) + (i % 2 ? 0 : Math.PI); } else { const b = rnd() * 6.28, d = Math.sqrt(rnd()) * v.r; x = vx + Math.cos(b) * d; z = vz + Math.sin(b) * d; a = rnd() * 3.14; } H.push([x, z, a + Math.PI / 2, .9 + rnd() * .4, ['#8c7a58', '#7a6b50', '#9a8763', '#6f6550'][Math.floor(rnd() * 4)]]);
        const ca = Math.cos(a), sa = Math.sin(a); for (let k = -3; k <= 3; k++) fence.push([x + sa * k * 1.6 - ca * 6.5, z + ca * k * 1.6 + sa * 6.5, a + Math.PI / 2, 1]); if (rnd() < .6) stack.push([x + ca * 8 + rnd() * 3, z - sa * 8, rnd() * 6, 1 + rnd() * .4]); } }
    inst(house(), H); const fp = [0, 1].map((i) => sp(cyl(.035, .035, 1.7, 5), '#8f8a58', 0, .5 + i * .5, 0, { rz: Math.PI / 2 })); for (let i = 0; i < 5; i++) fp.push(sp(cyl(.03, .035, 1.35, 5), '#a39a63', -.7 + i * .35, .65, 0)); inst(mergeGeometries(fp), fence, 1);
    // 稲むら：刈田に積んだ藁
    const wara = mergeGeometries([sp(new THREE.LatheGeometry([[1.0, 0], [.98, .9], [1.12, 1.0], [.72, 1.7], [.30, 2.25], [.09, 2.6], [0, 2.75]].map(([a, b]) => new THREE.Vector2(a, b)), 9), '#a08a56', 0, 0, 0, { kind: 1 })]); const r2 = rand(7); let tries = 0; while (stack.length < 520 && tries++ < 60000) { const x = (r2() - .5) * SX * .96, z = (r2() - .5) * SY * .96, o = W.maskAt(x, z); if (o[0] > 190 && o[2] > 190) { const n = 1 + Math.floor(r2() * 4); for (let k = 0; k < n; k++) stack.push([x + k * 2.6, z + (r2() - .5), r2() * 6, .85 + r2() * .35]); } } inst(wara, stack, 2);
    // 笹尾山の二重の柵（竹矢来）
    const by = [sp(cyl(.05, .055, 3.6, 6), '#a99f62', 0, 1.7, 0, { rz: .62 }), sp(cyl(.05, .055, 3.6, 6), '#9a9258', .02, 1.7, .05, { rz: -.62 }), sp(cyl(.05, .055, 3.6, 6), '#b3a86c', .75, 1.7, 0, { rz: .62 }), sp(cyl(.05, .055, 3.6, 6), '#a0975c', .75, 1.7, .05, { rz: -.62 }), sp(cyl(.045, .045, 1.7, 5), '#8c8550', .35, .95, .08, { rz: Math.PI / 2 }), sp(cyl(.045, .045, 1.7, 5), '#8c8550', .35, 2.2, .08, { rz: Math.PI / 2 })], pal = []; const [ix, iz] = ll2xz(136.4604, 35.3706), f = 100 * Math.PI / 180, dx = Math.sin(f), dz = -Math.cos(f), tx = -dz, tz = dx; for (const [o, L] of [[70, 170], [120, 210]]) for (let s = -L; s < L; s += 1.5) { if (Math.abs((s + 400) % 90 - 45) < 7) continue; const b = o - s * s / 900; pal.push([ix + dx * b + tx * s, iz + dz * b + tz * s, Math.atan2(-tz, tx), 1.15]); } inst(mergeGeometries(by), pal, 1); };
  // 篝火：本陣ごとに2基。昼へ向けて火勢を落とす
  const FIRE_VS = `in vec4 iF; uniform vec3 uCam; uniform float uTime; out vec2 fu; flat out float fs; void main(){ vec3 r=normalize(cross(vec3(0,1,0),uCam-iF.xyz)); fu=position.xy; fs=iF.w; float s=1.5; gl_Position=projectionMatrix*viewMatrix*vec4(iF.xyz+r*position.x*s*.55+vec3(0,(position.y+.7)*s*.85,0),1.); }`;
  W.addFires = (fx, depthU) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); W.fireAttr = new THREE.InstancedBufferAttribute(new Float32Array(400), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iF', W.fireAttr); g.instanceCount = 0; W.fireGeo = g;
    W.uFireK = { value: 1 }; const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, tDepth: depthU, uK: W.uFireK }, vertexShader: `precision highp float;` + FIRE_VS, fragmentShader: `precision highp float; precision highp sampler3D; in vec2 fu; flat in float fs; uniform sampler3D uNoise; uniform sampler2D tDepth; uniform vec2 uRes; uniform float uTime,uK; out vec4 o; void main(){ float d=texture(tDepth,gl_FragCoord.xy/uRes).r; if(d<gl_FragCoord.z)discard; float y=fu.y*.5+.5; float n=texture(uNoise,vec3(fu.x*.16,y*.22-uTime*.55,fs+uTime*.12)).r,m=texture(uNoise,vec3(fu.x*.4,y*.4-uTime*1.1,fs)).g; float w=(1.-y)*(.25+.9*smoothstep(0.,.2,y)); float f=smoothstep(0.,.42,w*1.05-abs(fu.x+(n-.5)*y*1.4)+(m-.5)*.55*y-.08); o=vec4(mix(vec3(9.,1.5,.12),vec3(22.,11.,3.),f*f)*f*uK,1.); }` }); const q = new THREE.Mesh(g, m); q.frustumCulled = false; fx.add(q); };
  W.setFires = (list) => { W.fires = list; list.forEach((f, i) => W.fireAttr.array.set([f[0], f[1], f[2], i * .37], i * 4)); W.fireAttr.needsUpdate = true; W.fireGeo.instanceCount = list.length; };
  W.update = (cam, ground, k) => { for (const p of patches) { const s = p.step * 4; p.grid.x = Math.round(cam.x / s) * s; p.grid.y = Math.round(cam.z / s) * s; } const [a, b] = patches, h = cam.y - ground; a.m.visible = h < 420; b.m.visible = h < 90; hole.value.set(b.grid.x, b.grid.y, a.m.visible ? a.grid.w * .74 : -1, b.m.visible ? b.grid.w * .74 : -1); if (a.m.visible) hole.value.set(b.m.visible ? b.grid.x : a.grid.x, b.m.visible ? b.grid.y : a.grid.y, hole.value.z, hole.value.w); grass.forEach((g, i) => { g.m.visible = h < [40, 130, 420, 70, 220][i]; });
    const F = (W.fires || []).map((f) => [f, (f[0] - cam.x) ** 2 + (f[2] - cam.z) ** 2]).sort((x, y) => x[1] - y[1]).slice(0, 12), t = U.uTime.value; for (let i = 0; i < 12; i++) { const f = F[i]?.[0]; if (f) U.uFire.value[i].set(f[0], f[1] + .9, f[2], k * 9 * (.8 + .25 * Math.sin(t * 9 + i * 7) * Math.sin(t * 5.3 + i))); else U.uFire.value[i].w = 0; } W.uFireK.value = k; };
  W.load = (async (note) => { const [map, mask, lev, wat, gr] = await Promise.all([load(window.GROUND_JPG, true), load(window.GROUND_MASK), load(window.GROUND_LEVEE), load(window.GROUND_WATER), load(window.GROUND_DETAIL, false, THREE.RepeatWrapping)]); Object.entries({ tMap: map, tMask: mask, tLevee: lev, tWater: wat, tGrain: gr }).forEach(([k, v]) => { TU[k].value = v; }); W.map = map;
    const c = document.createElement('canvas'), w = c.width = mask.image.width >> 1, h = c.height = mask.image.height >> 1, x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(mask.image, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; W.maskAt = (px, pz) => { const i = (Math.min(h - 1, Math.max(0, Math.floor((pz / SY + .5) * h))) * w + Math.min(w - 1, Math.max(0, Math.floor((px / SX + .5) * w)))) * 4; return [d[i], d[i + 1], d[i + 2]]; }; });
  W.buildTrees = (step) => { if (W.step === step) return; W.step = step; buildTrees(W.map.image, step); };
  return W;
}
