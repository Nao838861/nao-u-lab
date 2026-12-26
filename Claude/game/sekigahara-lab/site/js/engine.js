// 描画エンジン：遅延シェーディング + 4段カスケード影 + GTAO + ボリューム霧・硝煙・雲 + TAA + ブルーム + 被写界深度
// すべて WebGL2 / three.js r187 の上に自前のパスとして組む。
import * as THREE from 'three';

export const PRESETS_Q = {
  light:  { name: '軽量', scale: 0.7, maxPR: 1,   shadow: 1024, taps: 4,  vol: 14, volDiv: 3, clouds: 0,  ao: 1, aoSteps: 3, grass: 0.12, lod: 0.45, contact: 0,  dof: 0,  treeStep: 13.5, hada: 0 },
  high:   { name: '高',   scale: 1.0, maxPR: 1,   shadow: 2048, taps: 8,  vol: 28, volDiv: 2, clouds: 14, ao: 1, aoSteps: 5, grass: 0.5,  lod: 0.8,  contact: 8,  dof: 24, treeStep: 10, hada: 11 },
  ultra:  { name: '最高', scale: 1.0, maxPR: 1.5, shadow: 4096, taps: 12, vol: 44, volDiv: 2, clouds: 24, ao: 2, aoSteps: 6, grass: 1,    lod: 1.2,  contact: 12, dof: 40, treeStep: 8, hada: 17 },
  insane: { name: '極',   scale: 1.4, maxPR: 2,   shadow: 4096, taps: 20, vol: 80, volDiv: 1, clouds: 40, ao: 3, aoSteps: 8, grass: 1,    lod: 2.2,  contact: 20, dof: 64, treeStep: 8, hada: 25 },
};

// ───────────────── 共有ユニフォーム ─────────────────
const v3 = () => new THREE.Vector3(), v4 = () => new THREE.Vector4(), m4 = () => new THREE.Matrix4();
export const U = {
  uVP: { value: m4() }, uPVP: { value: m4() }, uInvVP: { value: m4() }, uKusa: { value: 0 }, uCam: { value: v3() }, uPCam: { value: v3() },
  uTime: { value: 0 }, uFrame: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: v3() },
  uRes: { value: new THREE.Vector2(1, 1) }, uNearFar: { value: new THREE.Vector2(2, 60000) },
  uShM: { value: [m4(), m4(), m4(), m4()] }, uShInfo: { value: [v4(), v4(), v4(), v4()] },
  uSh0: { value: null }, uSh1: { value: null }, uSh2: { value: null }, uSh3: { value: null },
  uSky: { value: null }, uNoise: { value: null }, uTerr: { value: null }, uTerrInfo: { value: v4() }, uTerrF: { value: null }, uTerrFI: { value: v4() }, tCs: { value: null }, uCs: { value: v4() }, uSmokeMap: { value: null },
  uFogP: { value: new THREE.Vector4(0, 0, 25, 0) }, uCloud: { value: new THREE.Vector4(.5, .5, 0, 0) }, uPatch: { value: new THREE.Vector4(0, 0, 1, 0) }, uBank: { value: new THREE.Vector4(0, 0, 0, 0) }, uBankD: { value: new THREE.Vector4(1, 0, 0, 1) }, uWet: { value: 0 }, uCSh: { value: null }, uCNear: { value: new THREE.Vector4(0, 60, 420, 0) },
  uFilm: { value: v4() }, uTr: { value: v4() }, tTr: { value: null }, // 実写寄せ。uFilm：(色調, 光の柔らかさ, 汚れ, 空気)、uTr：踏み荒らした草の範囲 (x, z, 一辺m, はじめからの荒れ)
  uHada: { value: new THREE.Vector4(1, 1, 1, 1) }, uHada2: { value: new THREE.Vector4(1, 1, 1, 1.6) }, uHadaL: { value: 1 }, uHito: { value: new THREE.Vector4(.42, .85, 1, 1) }, // uHito：人ごとの (地の色, 色むらとしみ, しわの凹凸, 毛穴と艶)。地の色は、ゲームの色調が鮮やかさを足すぶん弱く入れる
  // 肌。uHada：(散乱, 透過, 鏡面, 部位の色)、uHada2：(毛穴と皺, 目, 散乱の幅の倍率, 人の大きさの倍率)
  uThin: { value: 1 }, uFill: { value: v4() }, uFillAt: { value: new THREE.Vector3() }, uFire: { value: Array.from({ length: 12 }, v4) }, uWind: { value: new THREE.Vector2(1, .3) },
};

// ───────────────── 深度の向き ─────────────────
// Reversed-Z：手前が 1、奥が 0。EXT_clip_control が無いブラウザでは従来の向き（手前 0、奥 1）のまま動く。向きに関わる式は、ここの RZ と ZGLSL だけに書く
export const RZ = {
  on: false,
  init(renderer) { RZ.on = !!renderer.capabilities.reversedDepthBuffer; },
  /** three が初めて描く時に付ける印を、先に付ける（描く前に行列を読むため） */
  cam(c) { if (c._reversedDepth !== RZ.on) { c._reversedDepth = RZ.on; c.updateProjectionMatrix(); } return c; },
  /** 影の行列で、クリップ座標の z を「手前 0、奥 1」に直す行 */
  get row() { return RZ.on ? [0, 0, -1, 1] : [0, 0, .5, .5]; },
  /** Vector3.project() の後の z が、カメラの後ろか far の外か */
  out: (cam, z) => cam.reversedDepth ? z < 0 || z > 1 : z < -1 || z > 1,
};
export const ZGLSL = `
#ifdef USE_REVERSED_DEPTH_BUFFER
#define Z_SKY(d) ((d)<=0.)
#define Z_NONE -1.
#define Z_GAP(a,b) ((a)-(b))
#define Z_INV(d) max(1e-7,(d))
#define Z_FAR 0.
#define Z_NEARER(a,b) ((b)>=(a)*.99)
#define Z_CAP(d) (d)
#define Z_NDC(uv,d) vec3((uv)*2.-1.,d)
#define Z_LIN(d,nf) ((nf).x*(nf).y/((nf).x+(d)*((nf).y-(nf).x)))
#define Z_RAY .25
#define Z_STD(d) (1.-(d))
#else
#define Z_SKY(d) ((d)>=1.)
#define Z_NONE 2.
#define Z_GAP(a,b) ((b)-(a))
#define Z_INV(d) max(1e-7,1.-(d))
#define Z_FAR .99999
#define Z_NEARER(a,b) ((b)<=(a)+5e-4)
#define Z_CAP(d) min(d,.999999)
#define Z_NDC(uv,d) (vec3(uv,d)*2.-1.)
#define Z_LIN(d,nf) ((nf).x*(nf).y/((nf).y-(d)*((nf).y-(nf).x)))
#define Z_RAY .5
#define Z_STD(d) (d)
#endif
`;
// Z_SKY：何も描かれていない所。Z_NONE：どの面より奥の値。Z_GAP(a,b)：b が a よりどれだけ奥か。Z_INV：近/距離 に比例する値。Z_FAR：空の動きを求める時の深度。Z_NEARER(a,b)：b が a より手前か、ほぼ同じ奥行き
// Z_CAP：従来の向きで、最も奥の割り算が壊れないための上限。Z_NDC：正規化座標。Z_LIN：視線方向の距離(m)。Z_RAY：視線の向きを求める時の z。Z_STD：手前 0、奥 1 に直した値（平行投影の影だけに使う）

export const GLSL = ZGLSL + `
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
#define PI 3.14159265
uniform vec4 uFilm,uHada,uHada2,uHito; uniform float uHadaL;
float sat(float x){return clamp(x,0.,1.);}
float hash12(vec2 p){vec3 h=fract(vec3(p.xyx)*.1031);h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
vec2 hash22(vec2 p){vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));h+=dot(h,h.yzx+33.33);return fract((h.xx+h.yz)*h.zy);}
float ign(vec2 p,float f){return fract(52.9829189*fract(dot(p+5.588238*mod(f,64.),vec2(.06711056,.00583715))));}
`;
// 大気：LUT は方位×仰角。地平線付近の解像度を上げるため仰角は平方根で割り付ける。
export const SKYGLSL = `
uniform sampler2D uSky; uniform vec3 uSunDir,uSunCol;
vec2 skyUV(vec3 d){float e=asin(clamp(d.y,-1.,1.))/(PI*.5);return vec2(atan(d.x,d.z)/(2.*PI)+.5,.5+.5*sign(e)*sqrt(abs(e)));}
vec3 skyCol(vec3 d){return textureLod(uSky,skyUV(d),0.).rgb;}
vec3 skyAmb(vec3 n){
  vec3 a=vec3(0);
  a+=skyCol(normalize(n+vec3(0,.6,0)))*1.; a+=skyCol(normalize(n+vec3(.9,.7,.2)));
  a+=skyCol(normalize(n+vec3(-.6,.7,.7))); a+=skyCol(normalize(n+vec3(-.3,.7,-.9)));
  vec3 g=vec3(.13,.115,.075)*(uSunCol*max(uSunDir.y,.05)*.32+a*.2);
  return mix(g,a*.25,sat(n.y*.5+.62));
}`;
export const SHADOWGLSL = `
uniform sampler2D uSh0,uSh1,uSh2,uSh3; uniform mat4 uShM[4]; uniform vec4 uShInfo[4];
float shRaw(int c,vec2 uv){float d=c==0?textureLod(uSh0,uv,0.).r:c==1?textureLod(uSh1,uv,0.).r:c==2?textureLod(uSh2,uv,0.).r:textureLod(uSh3,uv,0.).r;return Z_STD(d);}
int shCasD(vec3 p,out vec3 s,float k){
  for(int c=0;c<4;c++){ s=(uShM[c]*vec4(p,1.)).xyz; vec2 a=abs(s.xy-.5); if(max(a.x,a.y)<(c<3?k:.485)&&s.z<1.) return c; }
  return -1;
}
int shCascade(vec3 p,out vec3 s){ return shCasD(p,s,.485); }
float shadow1(vec3 p){vec3 s;int c=shCascade(p,s);if(c<0)return 1.;return step(s.z-.0006,shRaw(c,s.xy));}
// 遮蔽物までの距離から半影の幅を決める（PCSS）。乱数の向きは TAA が均す。
float shGap=0.; // 影を落とす物までの距離。葉の透け方に使う
float shadowPCSS(vec3 p,vec3 n,vec3 L,float rnd,int taps){
  vec3 s; int c=shCasD(p,s,.485-.06*rnd); if(c<0) return 1.; // 段の変わり目を点々と混ぜる
  float tx=uShInfo[c].x, range=uShInfo[c].y, size=uShInfo[c].z;
  float slope=1.-sat(dot(n,L)); s=(uShM[c]*vec4(p+n*tx*(.65+2.0*slope)+L*tx*.5,1.)).xyz;
  float bias=(tx*.7)/range, ang=rnd*6.2831853, block=0., nb=0.;
  float search=max(2.5,1.6/tx*.5)/size; search=min(search,14./size);
  for(int i=0;i<6;i++){float r=sqrt((float(i)+.5)/6.),a=float(i)*2.399963+ang;float d=shRaw(c,s.xy+vec2(cos(a),sin(a))*r*search);if(d<s.z-bias){block+=d;nb++;}}
  if(nb<.5) return 1.;
  float dist=(s.z-block/nb)*range; shGap=dist; float pen=clamp(dist*.015*(1.+uFilm.y*2.4)/tx,1.1,16.)/size, lit=0.;
  for(int i=0;i<taps;i++){float r=sqrt((float(i)+.5)/float(taps)),a=float(i)*2.399963+ang;lit+=step(s.z-bias*(1.+r*2.),shRaw(c,s.xy+vec2(cos(a),sin(a))*r*pen));}
  lit/=float(taps); if(c==3){ vec2 a=abs((uShM[3]*vec4(p,1.)).xy-.5); lit=mix(lit,1.,smoothstep(.462,.482,max(a.x,a.y))); } return lit; // 影の絵の端は、線で切らずに薄める
}`;
export const CLOUDGLSL = `
uniform sampler3D uNoise; uniform vec4 uCloud,uPatch; uniform vec2 uWind; uniform sampler2D uCSh;
float cloudDens(vec3 p,bool fine){ // p: ワールド座標(m)
  vec3 q=p; q.xz+=uWind*uCloud.z*14.;
  float h=sat((p.y-1500.)/1300.), shape=smoothstep(0.,.18,h)*smoothstep(1.,.35,h);
  vec4 big=textureLod(uNoise,vec3(q.x,q.y*1.4,q.z)/7800.,0.); float n=mix(big.r,big.a,uCloud.w)*(.68-.15*uCloud.w)+textureLod(uNoise,vec3(q.x,q.y*1.2,q.z)/2700.+.3,0.).g*(.32+.15*uCloud.w);
  float d=(n-(1.-uCloud.x))*shape;
  if(fine&&d>0.) d-=(1.-textureLod(uNoise,q/620.,0.).b)*.10;
  return sat(d*3.4);
}
float cloudShadow0(vec3 p,vec3 L){
  if(uCloud.y<=0.) return 1.;
  vec2 g=(p.xz+L.xz*((120.-p.y)/max(L.y,.12)))/40000.; float e=max(abs(g.x),abs(g.y)); // 高さ120mの面へ、日の向きに沿って降ろした位置
  return mix(1.,mix(textureLod(uCSh,g+.5,0.).r,.75,smoothstep(.46,.5,e)),uCloud.y);
}
// uPatch：雲の切れ間。(x, z, 半径, 強さ)。その中だけ日が当たり、外は雲の影に沈む
float cloudShadow(vec3 p,vec3 L){ float s=cloudShadow0(p,L); if(uPatch.w>0.){ float k=smoothstep(1.35,.75,length(p.xz-uPatch.xy)/uPatch.z); s=mix(s,mix(s*.5,1.,k),uPatch.w); } return s; }`;

// ───────────────── G バッファ用マテリアル ─────────────────
export const GOUT = `
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
in vec4 vCur,vPrv;
void gbuf(vec3 alb,vec3 n,float rough,float metal,float trans,float emis){
  o0=vec4(sqrt(clamp(alb,0.,1.)),metal); o1=vec4(n,rough);
  o2=vec4((vCur.xy/vCur.w-vPrv.xy/vPrv.w)*.5,trans,emis);
}`;
export const GVS = `
uniform mat4 uVP,uPVP; out vec4 vCur,vPrv;
void emit(vec3 w,vec3 pw){ gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); vCur=uVP*vec4(w,1.); vPrv=uPVP*vec4(pw,1.); }`;
/** 色と影の2枚組のマテリアルを作る。影側は同じ頂点処理で、アルファ抜きだけを行う。 */
export function gMaterial({ vs, fs, cut = '', uniforms = {}, defines = {}, side = THREE.FrontSide, shadowSide }) {
  const all = { ...U, ...uniforms };
  const make = (shadow) => new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: shadow ? (shadowSide ?? THREE.DoubleSide) : side, uniforms: all, defines: { ...defines, ...(shadow ? { SHADOW: 1 } : {}) },
    vertexShader: GLSL + GVS + vs,
    fragmentShader: shadow ? GLSL + 'in vec4 vCur,vPrv;\n' + cut + '\n#ifndef CUT\n#define CUT\n#endif\nout vec4 oo; void main(){ CUT oo=vec4(1.); }' : GLSL + GOUT + fs,
  });
  const m = make(false); m.userData.shadow = make(true);
  return m;
}

// ───────────────── 画面全体のパス ─────────────────
const fsGeo = new THREE.BufferGeometry();
fsGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const fsCam = new THREE.OrthographicCamera();
export class Pass {
  constructor(fs, uniforms = {}, opts = {}) {
    this.mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { ...U, ...uniforms }, defines: opts.defines || {},
      vertexShader: 'out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: GLSL + 'in vec2 vUv;\n' + (opts.mrt ? '' : 'layout(location=0) out vec4 o;\n') + fs, blending: opts.blending ?? THREE.NoBlending, transparent: !!opts.blending,
    });
    this.scene = new THREE.Scene(); const m = new THREE.Mesh(fsGeo, this.mat); m.frustumCulled = false; this.scene.add(m);
    this.u = this.mat.uniforms;
  }
  define(d) { if (Object.entries(d).some(([k, v]) => this.mat.defines[k] !== v)) { Object.assign(this.mat.defines, d); this.mat.needsUpdate = true; } }
  run(r, target) { r.setRenderTarget(target); r.render(this.scene, fsCam); }
}
export const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), {
  type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...o });

/** 繰り返す 3D ノイズ。R:低周波 G:中周波 B:細部（ウォーリー風） */
function makeNoise(n = 64) {
  const d = new Uint8Array(n * n * n * 4), rnd = (() => { let s = 77; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); })();
  const oct = (c) => { // c 分割の周期ノイズ
    const g = new Float32Array(c * c * c); for (let i = 0; i < g.length; i++) g[i] = rnd();
    const out = new Float32Array(n * n * n), ax = [];
    for (let i = 0; i < n; i++) { const f = i / n * c, a = Math.floor(f), t = f - a; ax.push([a % c, (a + 1) % c, t * t * t * (t * (t * 6 - 15) + 10)]); }
    let k = 0;
    for (let z = 0; z < n; z++) { const [z0, z1, tz] = ax[z]; for (let y = 0; y < n; y++) { const [y0, y1, ty] = ax[y];
      const a = (z0 * c + y0) * c, b = (z0 * c + y1) * c, e = (z1 * c + y0) * c, f = (z1 * c + y1) * c;
      for (let x = 0; x < n; x++) { const [x0, x1, tx] = ax[x], L = (q) => g[q + x0] + (g[q + x1] - g[q + x0]) * tx;
        const p = L(a), q = L(b), r = L(e), s = L(f), u = p + (q - p) * ty, v = r + (s - r) * ty; out[k++] = u + (v - u) * tz; } } }
    return out;
  };
  const worley = (c) => {
    const P = Array.from({ length: c * c * c }, () => [rnd(), rnd(), rnd()]), out = new Float32Array(n * n * n); let k = 0;
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const fx = x / n * c, fy = y / n * c, fz = z / n * c, ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz); let m = 9;
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) {
        const p = P[(((iz + a + c) % c) * c + (iy + b + c) % c) * c + (ix + e + c) % c], dx = ix + e + p[0] - fx, dy = iy + b + p[1] - fy, dz = iz + a + p[2] - fz, q = dx * dx + dy * dy + dz * dz; if (q < m) m = q; }
      out[k++] = 1 - Math.min(1, Math.sqrt(m)); }
    return out;
  };
  const a = oct(4), b = oct(8), c = oct(16), e = oct(32), w = worley(5), st = (x) => Math.max(0, Math.min(1, x));
  for (let i = 0; i < n * n * n; i++) {
    d[i * 4] = 255 * st(((a[i] * .52 + b[i] * .28 + c[i] * .14 + e[i] * .06) - .5) * 1.7 + .5);
    d[i * 4 + 1] = 255 * st(((b[i] * .5 + c[i] * .32 + e[i] * .18) - .5) * 1.6 + .5);
    d[i * 4 + 2] = 255 * st(w[i] * .75 + e[i] * .35);
    d[i * 4 + 3] = 255 * st((a[i] * .06 + b[i] * .56 + c[i] * .27 + e[i] * .11 - .5) * 1.8 + .5); // A：R から、いちばん大きい波を抜いた物。戦場を丸ごと覆う雲ができない
  }
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

const SKY_FS = `
uniform vec3 uSunDir; uniform float uHaze;
const float RG=6371.,RT=6431.;
vec3 bR=vec3(5.8e-3,13.5e-3,33.1e-3);
float hitT(vec3 o,vec3 d){float b=dot(o,d);return -b+sqrt(max(0.,b*b-dot(o,o)+RT*RT));}
vec3 opt(vec3 o,vec3 d){float L=hitT(o,d),s=L/7.;vec3 a=vec3(0);for(int i=0;i<7;i++){float h=length(o+d*(float(i)+.5)*s)-RG;a+=vec3(exp(-h/8.),exp(-h/1.2),max(0.,1.-abs(h-25.)/15.))*s;}return a;}
vec3 trans(vec3 a){return exp(-(bR*a.x+vec3(.0044)*uHaze*a.y+vec3(.00065,.00188,.000085)*a.z));}
void main(){
  float az=(vUv.x-.5)*2.*PI,e=(vUv.y-.5)*2.;e=sign(e)*e*e*PI*.5; e=max(e,-.004);
  vec3 d=vec3(sin(az)*cos(e),sin(e),cos(az)*cos(e)),p0=vec3(0,RG+.15,0);
  float L=hitT(p0,d),mu=dot(d,uSunDir),s,t=0.;vec3 acc=vec3(0),sum=vec3(0);
  const int N=20;
  float pr=.0597*(1.+mu*mu),g=.55,pm=.0796*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);
  for(int i=0;i<N;i++){float f0=float(i)/float(N),f1=float(i+1)/float(N);f0*=f0;f1*=f1;s=(f1-f0)*L;vec3 p=p0+d*((f0+f1)*.5*L);float h=length(p)-RG;
    vec3 de=vec3(exp(-h/8.),exp(-h/1.2),max(0.,1.-abs(h-25.)/15.))*s;acc+=de*.5;vec3 T=trans(acc+opt(p,uSunDir)),Tv=trans(acc);
    vec3 ms=(bR*de.x+vec3(.004)*uHaze*de.y)*.055*(.35+.65*sat(uSunDir.y*3.+.25))*vec3(.9,1.,1.12);
    sum+=T*(bR*de.x*pr+vec3(.004)*uHaze*de.y*pm)+Tv*ms*trans(opt(p,normalize(uSunDir+vec3(0,.12,0))));acc+=de*.5;}
  o=vec4(sum*24.,1.);
}`;

const POS = `
uniform mat4 uInvVP; uniform vec3 uCam; uniform sampler2D tDepth;
vec3 worldPos(vec2 uv,float d){vec4 p=uInvVP*vec4(Z_NDC(uv,d),1.);return p.xyz/p.w;}
`;

const AO_FS = POS + `
uniform sampler2D tG1; uniform vec2 uRes; uniform float uFrame; uniform float uPix;
void main(){
  float d=textureLod(tDepth,vUv,0.).r; if(Z_SKY(d)){o=vec4(1);return;}
  vec3 P=worldPos(vUv,d),N=normalize(textureLod(tG1,vUv,0.).xyz),V=normalize(uCam-P); float dist=length(uCam-P);
  float R=max(1.6,dist*.014), px=clamp(R/dist*uPix,6.,90.), rnd=ign(gl_FragCoord.xy,uFrame), r2=ign(gl_FragCoord.yx+31.,uFrame*1.7), sum=0.;
  for(int s=0;s<SLICES;s++){
    float a=(float(s)+rnd)*PI/float(SLICES); vec2 dir=vec2(cos(a),sin(a)); float h0=0.,h1=0.;
    for(int i=0;i<STEPS;i++){
      float t=(float(i)+.3+.7*r2)/float(STEPS); t*=t; vec2 of=dir*(1.5+t*px)/uRes;
      for(int k=0;k<2;k++){ vec2 q=vUv+(k==0?of:-of); if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)continue; float dq=textureLod(tDepth,q,0.).r; if(Z_SKY(dq))continue;
        vec3 D=worldPos(q,dq)-P; float l=length(D); float c=sat((dot(D,N)/max(l,1e-4)-.09))*sat(1.-l/R*.8); if(k==0)h0=max(h0,c);else h1=max(h1,c);} }
    sum+=1.-(h0*(2.-h0)+h1*(2.-h1))*.5*1.02;
  }
  o=vec4(vec3(pow(sat(sum/float(SLICES)),2.3)),1.);
}`;

// 雲の影の地図：地面の各点から日の方へ、雲の層(1500〜2800m)を16点で積分する。消散係数は空に描く雲と同じ .0068/m。
// 日が低い時の光路は鉛直の2倍で打ち切り、雲の中で何度も散って届く光を、弱い減衰の項で足す
const CSH_FS = "uniform vec3 uSunDir;" + CLOUDGLSL + `
void main(){ vec2 g=(vUv-.5)*40000.; float ly=max(uSunDir.y,.12),od=0.; vec2 k=uSunDir.xz/ly;
  for(int i=0;i<16;i++){ float y=1500.+(float(i)+.5)*81.25; od+=cloudDens(vec3(g.x+k.x*(y-120.),y,g.y+k.y*(y-120.)),true); }
  od*=.0068*81.25*min(1./ly,2.); o=vec4(max(exp(-od),.18*exp(-.25*od))); }`;
const VOL_FS = POS + SHADOWGLSL + CLOUDGLSL + SKYGLSL + `
uniform sampler2D uTerr,uTerrF,uSmokeMap; uniform vec4 uTerrInfo,uTerrFI,uFogP,uBank,uBankD; uniform float uFrame,uTime,uThin; // uBank：低く流れる霧の帯。(x, z, 厚さ, 濃さ)、uBankD：(向きx, 向きz, 始まり, なじませる幅)
// uFogP: x=霞の濃さ y=朝霧の濃さ z=朝霧の厚さ(m) w=霞の高さ
float hg(float mu,float g){return .0796*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);}
void main(){
  float d=textureLod(tDepth,vUv,0.).r; vec3 P=worldPos(vUv,Z_CAP(d)),dir=normalize(P-uCam); bool sky=Z_SKY(d);
  float tEnd=sky?26000.:length(P-uCam), tMax=min(tEnd,15000.), rnd=ign(gl_FragCoord.xy,uFrame), mu=dot(dir,uSunDir);
  float pm=hg(mu,.62)*.65+hg(mu,-.15)*.35; vec3 amb=skyAmb(vec3(0,1,0)), hor=skyCol(normalize(vec3(dir.x,.06,dir.z)));
  vec3 L=vec3(0); float T=1., t0=0.; // uThin：見下ろす高さの時に、硝煙と土煙をどれだけ残すか
  // 霧と硝煙は地表の薄い層にあるので、見下ろすときは歩数の7割をその区間に充てる
  int N=STEPS+(uBank.w>0.?56:0); /* 霧の帯がある間は刻みを増やし、縞を消す */ float low=clamp((uBank.w>0.?64.:100.)/max(-dir.y,.012),0.,tMax), ts=sky||tMax-low<tMax*.3?0.:tMax-low; int n1=ts>0.?int(float(N)*.28):0;
  // 見上げる視線は、足もとの土煙の層を抜けるまでを先に細かく刻む（粗いと空に網点が出る）
  if(sky&&dir.y>0.){ ts=min(clamp(34./max(dir.y,.03),20.,700.),tMax*.2); n1=int(float(N)*.34); }
  for(int i=0;i<N;i++){
    float f, t1; if(i<n1){ f=float(i+1)/float(n1); t1=ts*f; } else { f=float(i+1-n1)/float(N-n1); t1=ts+(tMax-ts)*(n1>0&&!sky?f:f*f*.93+f*.07); } float ds=t1-t0, t=t0+ds*rnd; t0=t1;
    vec3 p=uCam+dir*t; vec2 uv=p.xz/uTerrInfo.xy+.5; vec2 th=all(lessThan(abs(uv-.5),vec2(.5)))?textureLod(uTerr,uv,0.).rg:textureLod(uTerrF,(p.xz-uTerrFI.xy)/uTerrFI.zw,0.).rg;
    float hz=uFogP.x*exp(-max(p.y-60.,0.)/uFogP.w), mist=0., smo=0., dust=0., bank=0., lit=1.; if(uFilm.w>0.){ float y=max(p.y-th.g,0.); if(y<260.){ vec3 q=p; q.xz+=uWind*uTime*1.5; float n=textureLod(uNoise,q*vec3(1.,2.4,1.)/330.,0.).r*.65+textureLod(uNoise,q*vec3(1.,2.,1.)/88.+.6,0.).g*.35; hz+=uFilm.w*exp(-y/(16.+44.*n))*(.25+1.5*smoothstep(.30,.72,n))*smoothstep(4.,26.,t); } } // 地表に溜まる霞。濃淡を付け、空は隠さない
    if(uFogP.y>0.){ float y=p.y-th.g-4.; if(y<uFogP.z*4.){ vec3 q=p; q.xz+=uWind*uTime*2.2; float n=textureLod(uNoise,q*vec3(1.,2.6,1.)/760.,0.).r*.7+textureLod(uNoise,q*vec3(1.,2.,1.)/170.+.4,0.).g*.42;
        float top=uFogP.z*(.45+1.15*n); mist=uFogP.y*smoothstep(top,top*.25,y)*(.35+.95*n); }
      if(uBank.w>0.&&y<uBank.z*5.){ float s=dot(p.xz-uBank.xy,uBankD.xy),g=clamp((s-uBankD.z)/uBankD.w,0.,1.); if(g>0.){ vec2 e=vec2(s,dot(p.xz-uBank.xy,vec2(-uBankD.y,uBankD.x)))+uWind.yx*uTime*1.6; float b=textureLod(uNoise,vec3(e.x/620.,e.y/1700.,.31),0.).r*.66+textureLod(uNoise,vec3(e.x/210.,e.y/520.,.63),0.).r*.40,w=textureLod(uNoise,p*vec3(1.,1.6,1.)/140.+uTime*.004,0.).r,k=smoothstep(.36,.80,b),pt=textureLod(uNoise,vec3(e.x/260.,e.y/330.,.17),0.).g,h=uBank.z*(.55+1.1*k)*(.6+.8*w); bank=uBank.w*g*g*(.22+.85*k)*(.35+1.3*smoothstep(.25,.75,pt))*exp(-max(y+4.,0.)/h); mist+=bank; } } }
    if(all(lessThan(abs(uv-.5),vec2(.5)))){ vec4 s=textureLod(uSmokeMap,uv,0.); float y=p.y-th.r;
      if(s.r>.002&&y<90.){ float w=max(s.b/s.r,3.), k=(y-s.g/s.r)/w; vec3 q=p; q.xz+=uWind*uTime*1.1; float n=textureLod(uNoise,q/120.,0.).r*.62+textureLod(uNoise,q/37.+vec3(0,-uTime*.012,0),0.).r*.30+textureLod(uNoise,q/15.+vec3(0,-uTime*.03,0),0.).b*.26;
        float q2=exp(-k*k)*min(s.r,2.2), e=textureLod(uNoise,q/6.5+vec3(uTime*.02,-uTime*.05,0),0.).r; n+=(e-.5)*.22; float th2=.80-min(q2*.13,.26); smo=q2*smoothstep(th2,th2+.30,n)*.021*mix(.30,1.,smoothstep(6.,55.,t)); // 濃い所と抜けた所をはっきり分け、カメラのすぐ前では薄くする
        if(smo>1e-5){ float od=0.; for(int j=1;j<=2;j++){ float a=float(j)*float(j)*7.; vec3 q3=p+uSunDir*a; vec4 z=textureLod(uSmokeMap,q3.xz/uTerrInfo.xy+.5,0.); if(z.r>.002){ float w3=max(z.b/z.r,3.),k3=(q3.y-th.r-z.g/z.r)/w3; vec3 u=q3; u.xz+=uWind*uTime*1.1; od+=exp(-k3*k3)*min(z.r,2.2)*smoothstep(.34,.72,textureLod(uNoise,u/37.+vec3(0,-uTime*.012,0),0.).r)*a; } } lit=exp(-od*.085); } } // 日の側にある煙が、こちら側に影を落とす
      if(s.a>.002&&y<14.){ dust=(1.-exp(-s.a*1.15))*mix(.45,1.,smoothstep(4.,40.,t))*exp(-y*y/22.)*.022*textureLod(uNoise,p/21.+vec3(uTime*.02,0,0),0.).g; } }
    smo*=uThin; dust*=uThin; float sg=hz+mist+smo+dust; if(sg<1e-7) continue;
    float sh=shadow1(p)*cloudShadow0(p,uSunDir);
    vec3 col=(hz*vec3(.86,.93,1.)+(mist-bank)*vec3(.97,.985,1.)+bank*vec3(.70,.67,.60)+smo*mix(vec3(.52,.55,.60),vec3(.76,.74,.70),lit)+dust*vec3(.78,.62,.42))/sg;
    float dense=sat((smo+mist)*40.), sl=mix(1.,.16+.95*lit,smo/sg); float beer=mix(1.,.62,dense)*sl;
    vec3 S=col*(uSunCol*sh*pm*3.3*beer+mix(hor*.9,amb,.55)*.82*mix(1.,.62+.38*lit,smo/sg));
    float a=exp(-sg*ds); L+=T*S*(1.-a); T*=a; if(T<.004){T=0.;break;}
  }
  #if CLOUDS>0
  if(sky&&T>.01&&dir.y>.012){
    float a=(1500.-uCam.y)/dir.y,b=min((2800.-uCam.y)/dir.y,a+14000.),ds=(b-a)/float(CLOUDS),cT=1.; vec3 cL=vec3(0); float far=exp(-a/30000.);
    float ph=hg(mu,.72)*.6+hg(mu,-.2)*.45;
    for(int i=0;i<CLOUDS;i++){ vec3 p=uCam+dir*(a+(float(i)+rnd)*ds); float de=cloudDens(p,true); if(de<=0.)continue;
      float od=0.; for(int j=0;j<4;j++) od+=cloudDens(p+uSunDir*(60.+float(j)*float(j)*85.),false)*(60.+float(j)*85.);
      vec3 S=uSunCol*ph*2.4*(exp(-od*.011)+.28*exp(-od*.0028))*(1.-.6*exp(-de*7.))+mix(amb,hor,.35)*(.55+.5*sat((p.y-1500.)/1300.));
      float al=exp(-de*ds*.0068); cL+=cT*S*(1.-al); cT*=al; if(cT<.01)break; }
    cL=mix(hor*(1.-cT),cL,far); L+=T*cL; T*=cT;
  }
  #endif
  o=vec4(L,T);
}`;

const LIGHT_FS = POS + SHADOWGLSL + CLOUDGLSL + SKYGLSL + `
uniform vec4 uCNear;
uniform sampler2D tCs,uTerr; uniform vec4 uCs,uTerrInfo;
// 引いた画の兵の影。影の絵の一マスが兵より粗い所だけ、点で描いた影の絵で補う。兵の体には掛けず、足元の地面だけを暗くする
float crowdShade(vec3 P){ if(uCs.z<=0.) return 0.; vec2 q=(P.xz-uCs.xy)/uCs.z; float m=max(abs(q.x),abs(q.y)); if(m>.5) return 0.; vec3 s; int c=shCascade(P,s); float w=(c<0?1.:smoothstep(.45,1.,uShInfo[c].x))*smoothstep(.5,.46,m); if(w<=0.) return 0.;
  float g=textureLod(uTerr,P.xz/uTerrInfo.xy+.5,0.).r; return textureLod(tCs,q+.5,0.).r*w*smoothstep(2.4,.7,P.y-g); }
uniform sampler2D tG0,tG1,tG2,tAO,tVol; uniform vec2 uRes,uVolRes; uniform float uFrame,uTime,uWet; uniform mat4 uVP; uniform vec4 uFire[12],uFill; uniform vec3 uFillAt; uniform int uView; uniform float uAOon;
#ifdef HADA
layout(location=1) out vec4 oE; uniform vec2 uHadaP;
#endif
// 薄い肉を抜ける光：exp(-σtr t)。σtr は散乱と吸収の係数から出した実効の減衰（1/mm）
vec3 nuke(float t){ return exp(-vec3(.272,.732,1.465)*t); }
float ggx2(float nh,float nv,float nl,float ro){ float a=ro*ro,a2=a*a,q=nh*nh*(a2-1.)+1.,k=a*.5; return a2/(PI*q*q+1e-6)*.25/((nv*(1.-k)+k)*(nl*(1.-k)+k)+1e-4); }
// 映り込み：空・地平の山と人の帯・日の当たる地面。粗いほど境をぼかす
vec3 envAt(vec3 R,float ro){ vec3 up=skyAmb(vec3(0,1,0)),s=skyCol(normalize(vec3(R.x,max(R.y,0.)+.02,R.z))),gr=(uSunCol*max(uSunDir.y,0.)*.24+up*1.1)*vec3(.150,.128,.062),hz=(up*.55+uSunCol*.02)*vec3(.30,.31,.24); s=mix(s,skyAmb(normalize(R+vec3(0,.15,0)))*1.25,smoothstep(.15,.75,ro)); float w=.05+.75*ro; vec3 low=mix(hz,gr,smoothstep(.02,-.14-ro*.4,R.y)); return mix(low,s,smoothstep(.10-w,.10+w,R.y)); }
vec4 upVol(vec2 uv,float z){ // 奥行きの近い画素だけから霧を引き伸ばす
  vec2 f=uv*uVolRes-.5,i=floor(f);f-=i;vec4 s=vec4(0);float w=0.;
  for(int k=0;k<4;k++){vec2 g=vec2(k&1,k>>1),q=(i+g+.5)/uVolRes;float zz=1./Z_INV(textureLod(tDepth,q,0.).r);float a=((k&1)==1?f.x:1.-f.x)*((k>>1)==1?f.y:1.-f.y)/(.02+abs(zz-z)/z)+1e-5;s+=textureLod(tVol,q,0.)*a;w+=a;}
  return s/w; }
float contact(vec3 P,vec3 L,float rnd,float dist){
  #if CONTACT>0
  float len=clamp(dist*.028,.25,14.); for(int i=0;i<CONTACT;i++){ float t=len*(float(i)+rnd+.15)/float(CONTACT); vec4 c=uVP*vec4(P+L*t,1.); vec3 q=c.xyz/c.w*.5+.5; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)break;
    float d=textureLod(tDepth,q.xy,0.).r; float lz=length(worldPos(q.xy,d)-uCam), lq=length(P+L*t-uCam); if(lq>lz+dist*.0006+.01&&lq<lz+len*.45) return 1.-sat(1.4-t/len*.9); }
  #endif
  return 1.; }
void main(){
  float d=textureLod(tDepth,vUv,0.).r; vec3 P=worldPos(vUv,Z_CAP(d)),V=normalize(uCam-P); float fk=uHadaL*(.05+.95*smoothstep(.10,.42,uSunDir.y)); /* 日が低い時は、もともと暗いので補助光を残す */ vec3 c,spc=vec3(0),kE=vec3(0); float kZ=1000.;
  float z=1./Z_INV(d);
  if(Z_SKY(d)){ vec3 dir=-V; float mu=dot(dir,uSunDir); c=skyCol(dir); c+=uSunCol*(.0016/(1.0006-min(mu,1.)+.004)*.12+smoothstep(.99994,.99997,mu)*60.);
  } else {
    vec4 a=textureLod(tG0,vUv,0.),b=textureLod(tG1,vUv,0.),e=textureLod(tG2,vUv,0.); vec3 alb=a.rgb*a.rgb,N=normalize(b.xyz); int cls=int(b.w*.5); bool leaf=cls==1,skin=cls==2,uru=cls==3,silk=cls==4; /* 粗さに 2 刻みで種類を足して渡す：1 木の葉 2 肌 3 漆 4 絹と布 */ float ro=max(b.w-2.*float(cls),.04),me=skin?0.:a.a,thk=a.a*40.,tr=e.z,rnd=ign(gl_FragCoord.xy,uFrame),dist=length(uCam-P);
    bool water=me>.99&&cls==0; if(water)me=0.; float coat=uru?tr:0.; if(uru) tr=0.;
    float ao=mix(1.,textureLod(tAO,vUv,0.).r,uAOon); vec3 L=uSunDir,H=normalize(V+L); float nl=dot(N,L),nv=max(dot(N,V),.02);
    float sh=nl>0.||tr>0.?shadowPCSS(P,N,L,rnd,TAPS):0.; if(leaf&&sh<1.) sh=mix(.50*exp(-max(shGap,0.)*.42),1.,sh); /* 樹冠の内側へ漏れる光 */ float cT=1.; if(sh>.01){ { /* カメラが低い時は、手前だけ雲の影を薄くして、日なたと影の差を残す */ float w=cloudShadow(P,L); sh*=1.-(1.-w)*(1.-uCNear.x*(1.-smoothstep(uCNear.y,uCNear.z,dist))); } if(dist<900.) cT=contact(P+N*dist*.0008,L,rnd,dist); sh*=leaf?mix(1.,cT,.35):cT; }
    if(leaf) ao=mix(ao,1.,.40); float cs=water?0.:crowdShade(P); sh*=1.-.82*cs; ao*=1.-.34*cs; vec3 F0=mix(vec3(water?.02:skin?mix(.04,.028,uHada.z):.04),alb,me),dif=alb*(1.-me);
    float al=ro*ro,nh=sat(dot(N,H)),D=al*al/(PI*pow(nh*nh*(al*al-1.)+1.,2.)+1e-6),k=al*.5,G=1./(4.*(nv*(1.-k)+k)*(max(nl,0.)*(1.-k)+k)+1e-4); vec3 F=F0+(1.-F0)*pow(1.-sat(dot(H,V)),5.);
    float wrap=mix(max(nl,0.),sat((nl+.45)/1.45),tr*.7);
    float su=1.-.12*uFilm.y; vec3 fc=vec3(0);
    if(skin){ /* 肌：赤い光ほど奥まで回り込む。明暗の境と影の縁が赤くにじむ。脂の艶は二枚重ね */ float kS=0.;
      #ifdef HADA
      kS=uHada.x*smoothstep(3.,9.,uHadaP.x*6.*uHada2.z/dist);
      #endif
      vec3 w3=mix(vec3(.27,.14,.09),vec3(.12,.05,.035),kS),q=clamp((nl+w3)/(1.+w3),0.,1.); float s0=nl>-.05?sh:0.; vec3 s3=mix(vec3(max(s0,sh)),pow(vec3(max(max(s0,sh),1e-3)),mix(vec3(.76,.95,1.),vec3(.92,.99,1.),kS)),.85); c=dif/PI*uSunCol*q*q*(1.+w3)*s3*su; float a2=al*.42,D2=a2*a2/(PI*pow(nh*nh*(a2*a2-1.)+1.,2.)+1e-6); vec3 old=(min(D*G,30.)*.72+min(D2*G,30.)*.20)*F*.8,nw=(min(ggx2(nh,nv,max(nl,0.),min(ro*1.12,1.)),30.)*.80+min(ggx2(nh,nv,max(nl,0.),ro*.62),30.)*.20)*F; spc=mix(old,nw,uHada.z)*uSunCol*sh*max(nl,0.)*su; c+=spc;
      if(thk<22.&&nl<.35&&uHada.y>0.){ /* 透過：影を読む点を、光の側へ肉を抜けた先に置く */ float so=shadowPCSS(P+L*(thk*.001*uHada2.w+uShInfo[0].x*2.5),L,L,rnd,4); if(so>.01) c+=dif/PI*uSunCol*nuke(thk)*vec3(1.,.82,.7)*so*cloudShadow(P,L)*sat(.35-nl)/1.35*1.6*smoothstep(-.05,.55,dot(-V,L))*uHada.y*su; } }
    else { c=dif/PI*uSunCol*sh*wrap*su; c+=min(D*G,30.)*F*uSunCol*sh*max(nl,0.)*su*(leaf?.3:1.); }
    if(coat>0.){ float a2=.030,D2=a2*a2/(PI*pow(nh*nh*(a2*a2-1.)+1.,2.)+1e-6); float Fh=.045+.955*pow(1.-sat(dot(H,V)),5.); c+=min(D2*G,90.)*Fh*uSunCol*sh*max(nl,0.)*su*coat; fc=vec3((.045+.955*pow(1.-nv,5.))*coat); c*=1.-fc; } // 漆：色の層の上に、よく磨いた透明な層
    if(silk){ vec3 sheen=(dif*1.6+.012)*pow(1.-nv,2.6); c+=sheen*(uSunCol*sh*sat(nl*.7+.3)*.32); }
    c+=dif*tr*uSunCol*sh*(leaf?(pow(sat(dot(-V,L)),4.)*.62+.20*sat(-nl))*vec3(1.12,1.06,.62):(pow(sat(dot(-V,L)),5.)*.55+.12*sat(-nl))*vec3(1.15,1.05,.55));
    vec3 am=skyAmb(N)*1.4; am=mix(am,mix(vec3(dot(am,vec3(.25,.6,.15))),am,.60)*1.42,uFilm.y); vec3 aoc=mix(vec3(ao),1.-(1.-ao)*(1.-alb*.7),.6); if(skin) aoc=mix(aoc,pow(vec3(max(ao,.02)),vec3(.78,.96,1.04)),.7*uHada.w); /* くぼみは、まわりの肌で跳ね返った光で赤みへ */ if(skin) am*=mix(1.,1.02*(.70+.30*ao),fk); /* 補助光と空の光を抑え、日の当たる側との差を付ける */ c+=dif*am*aoc;
    vec3 R=reflect(-V,N),env; if(water){ R.y=abs(R.y)+.01; env=skyCol(normalize(R))*.6; }
    else { env=envAt(R,ro); if(coat>0.) c+=envAt(R,.12)*fc*mix(ao,1.,.25); } vec3 eb=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.); if(leaf) eb*=.35; vec3 es=env*eb*mix(ao*ao,1.,water?.8:0.)*(1.-ro*.75); c+=es; if(skin) spc+=es;
    for(int i=0;i<12;i++){ if(uFire[i].w<=0.)break; vec3 q=uFire[i].xyz-P; float r2=dot(q,q); if(r2<900.) c+=dif*vec3(1.,.42,.12)*uFire[i].w*(.3+.7*sat(dot(N,normalize(q))))/(1.+r2*.35)*smoothstep(900.,300.,r2); }
    if(uFill.w>0.){ vec3 q=normalize(uFillAt-P); float k=smoothstep(5.2,1.8,length(P-uFill.xyz)),w=sat((dot(N,q)+.35)/1.35); vec3 fl=mix(vec3(dot(uSunCol,vec3(.3,.6,.1))),uSunCol,.45)*uFill.w*k; vec3 fs=fl*F0*.05*pow(sat(dot(N,normalize(q+V))),24.)*(1.-ro); if(skin) spc+=fs; c+=dif/PI*fl*w*w*(.45+.55*ao)*(skin?mix(1.,.80*(.45+.55*ao),fk):1.)+fs; } // 寄りの武将に当てる柔らかい補助光
    c+=alb*e.w;
    if(skin){ kE=max(c-spc,0.)/max(alb,.002);
      #ifdef HADA
      kZ=dist-uHadaP.y;
      #endif
    }
    { float o_=max(abs(P.x)-uTerrInfo.x*.5,abs(P.z)-uTerrInfo.y*.5); if(o_>6000.) c=mix(c,skyCol(normalize(vec3(-V.x,.015,-V.z))),1.-exp(-(o_-6000.)/16000.)); } // 地図の外の平野は、遠いほど地平の空へ溶かす
    if(uView==1)c=alb*1.2; if(uView==2)c=(N*.5+.5)*.6; if(uView==3)c=vec3(ao)*.8; if(uView==4){vec3 s;int q=shCascade(P,s);c=(q==0?vec3(1,.3,.2):q==1?vec3(.3,1,.3):q==2?vec3(.3,.5,1):vec3(1,.9,.3))*(.1+.8*sh*max(nl,0.));} if(uView==6)c=vec3(ro,me,tr)*.8; if(uView==7)c=vec3(.5+e.xy*40.,.3)*.6;
  }
  vec4 v=upVol(vUv,z);
  if(uView==5) c=v.rgb*1.2; else if(uView==0) c=c*v.a+v.rgb;
  o=vec4(max(c,0.),1.);
  #ifdef HADA
  oE=vec4(min(kE*v.a,vec3(500.)),kZ);
  #endif
}`;

const TAA_FS = POS + `
uniform sampler2D tCol,tHist,tG2; uniform vec2 uRes; uniform mat4 uPVP; uniform float uReset,uAlpha;
vec3 yc(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0,-.5)),dot(c,vec3(-.25,.5,-.25)));}
vec3 rgb(vec3 c){return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);}
vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));} vec3 itm(vec3 c){return c/max(1e-4,1.-max(c.r,max(c.g,c.b)));}
vec3 hist(vec2 uv){ // カトマル・ロムの5点取り
  vec2 p=uv*uRes,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2; vec2 a=(c-1.)/uRes,b=(c+w2/w)/uRes,e=(c+2.)/uRes;
  vec4 r=vec4(textureLod(tHist,vec2(b.x,a.y),0.).rgb,1.)*(w.x*w0.y)+vec4(textureLod(tHist,vec2(a.x,b.y),0.).rgb,1.)*(w0.x*w.y)+vec4(textureLod(tHist,b,0.).rgb,1.)*(w.x*w.y)+vec4(textureLod(tHist,vec2(e.x,b.y),0.).rgb,1.)*(w3.x*w.y)+vec4(textureLod(tHist,vec2(b.x,e.y),0.).rgb,1.)*(w.x*w3.y);
  return max(r.rgb/r.a,0.); }
void main(){
  ivec2 I=ivec2(gl_FragCoord.xy); vec3 c=vec3(0),m1=vec3(0),m2=vec3(0); float dm=Z_NONE; ivec2 bi=I; ivec2 mx=ivec2(uRes)-1;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=clamp(I+ivec2(x,y),ivec2(0),mx);vec3 s=yc(tm(texelFetch(tCol,q,0).rgb));if(x==0&&y==0)c=s;m1+=s;m2+=s*s;float d=texelFetch(tDepth,q,0).r;if(Z_GAP(d,dm)>0.){dm=d;bi=q;}}
  m1/=9.;m2=sqrt(max(m2/9.-m1*m1,0.)); vec2 mo;
  if(Z_SKY(dm)){vec3 w=worldPos(vUv,Z_FAR);vec4 q=uPVP*vec4(w,1.);mo=vUv-(q.xy/q.w*.5+.5);}else mo=texelFetch(tG2,bi,0).xy;
  vec2 pu=vUv-mo; if(uReset>.5||pu.x<0.||pu.y<0.||pu.x>1.||pu.y>1.){o=vec4(itm(rgb(c)),1.);return;}
  vec3 h=yc(tm(hist(pu))); float g=1.25; vec3 lo=m1-m2*g,hi=m1+m2*g; vec3 ce=(lo+hi)*.5,ex=(hi-lo)*.5+1e-4,v=h-ce,a=abs(v/ex); float ma=max(a.x,max(a.y,a.z)); if(ma>1.)h=ce+v/ma;
  float sp=length(mo*uRes); o=vec4(itm(rgb(mix(h,c,mix(uAlpha,.22,sat(sp/24.))))),1.);
}`;

const DOF_FS = POS + `
uniform sampler2D tCol; uniform vec2 uRes; uniform float uFocus,uAper,uFrame;
float coc(float d){return clamp((1.-uFocus/max(d,.1))*uAper,-1.,1.)*uRes.y*.014;}
uniform vec2 uRayK,uNearFar; /* uRayK：(tan×縦横比, tan) */ float zz(vec2 q){float d=textureLod(tDepth,q,0.).r;vec2 a=(q*2.-1.)*uRayK;return Z_SKY(d)?20000.:sqrt(1.+dot(a,a))*Z_LIN(d,uNearFar);}
void main(){ vec3 c0=textureLod(tCol,vUv,0.).rgb; float d0=zz(vUv),r0=abs(coc(d0)); vec3 s=c0; float w=1.,rot=ign(gl_FragCoord.xy,uFrame)*6.28; float R=max(r0,uRes.y*.014*min(uAper,1.)*.8); if(uAper<.01){o=vec4(c0,1.);return;}
  for(int i=0;i<DOFN;i++){float r=sqrt((float(i)+.5)/float(DOFN))*R,a=float(i)*2.399963+rot;vec2 q=vUv+vec2(cos(a),sin(a))*r/uRes;float d=zz(q),k=abs(coc(d)); if(d>d0)k=min(k,r0*1.5); float m=smoothstep(r-.7,r+.7,k);vec3 c=textureLod(tCol,q,0.).rgb;m*=1.+min(dot(c,vec3(.33)),6.)*.12;s+=c*m;w+=m;}
  o=vec4(s/w,1.);}`;

// 動きぼけ：動きベクトルに沿って集める。周囲の最も速い動きも拾い、刀や馬の輪郭の外へも流す
const MB_FS = `uniform sampler2D tCol,tG2,tDepth; uniform vec2 uRes; uniform float uK,uFrame;
void main(){ vec2 v=textureLod(tG2,vUv,0.).xy; float m=dot(v,v),d0=textureLod(tDepth,vUv,0.).r,r=ign(gl_FragCoord.xy,uFrame); vec2 best=v;
  for(int i=0;i<8;i++){ float a=(float(i)+r)*.7854; vec2 q=vUv+vec2(cos(a),sin(a))*uRes.y*(i%2==0?.007:.016)/uRes; vec2 w=textureLod(tG2,q,0.).xy; float l=dot(w,w); if(l>m*1.4&&Z_NEARER(d0,textureLod(tDepth,q,0.).r)){m=l;best=w;} }
  vec2 s=best*uK; float L=length(s*uRes); s*=min(1.,uRes.y*.035/max(L,1e-3)); if(L<.8){o=textureLod(tCol,vUv,0.);return;} vec3 c=vec3(0);float w=0.; for(int i=0;i<MBN;i++){float t=(float(i)+r)/float(MBN)-.5;vec2 q=vUv+s*t;float k=1.-.3*abs(t)*2.;c+=min(textureLod(tCol,q,0.).rgb,vec3(60.))*k;w+=k;} o=vec4(c/w,1.); }`;
const DOWN_FS = `uniform sampler2D tCol; uniform vec2 uPx; uniform float uFirst;
void main(){vec3 s=vec3(0);float w=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 c=min(textureLod(tCol,vUv+vec2(x,y)*uPx*1.2,0.).rgb,vec3(200.));float k=(x==0?2.:1.)*(y==0?2.:1.);if(uFirst>.5)k/=1.+max(c.r,max(c.g,c.b));s+=c*k;w+=k;}o=vec4(s/w,1.);}`;
const UP_FS = `uniform sampler2D tCol,tHi; uniform vec2 uPx; void main(){vec3 s=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s+=textureLod(tCol,vUv+vec2(x,y)*uPx,0.).rgb*((x==0?2.:1.)*(y==0?2.:1.));o=vec4(textureLod(tHi,vUv,0.).rgb+s/16.*.92,1.);}`;
const EXPO_FS = `uniform sampler2D tCol,tPrev; uniform float uK,uBias; void main(){float s=0.,w=0.;for(int y=0;y<8;y++)for(int x=0;x<8;x++){vec2 q=(vec2(x,y)+.5)/8.;float k=1.-.6*length(q-.5);s+=log(max(dot(textureLod(tCol,q,0.).rgb,vec3(.21,.72,.07)),1e-3))*k;w+=k;}float e=clamp(.165/exp(s/w),.04,.55)*uBias,p=textureLod(tPrev,vec2(.5),0.).r;o=vec4(p<=0.?e:mix(p,e,uK));}`;
const FINAL_FS = `uniform sampler2D tCol,tBloom,tExp; uniform vec2 uRes; uniform float uFrame,uSharp,uBloomK,uRaw,uWarm;
vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;v=a/b;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
void main(){ vec2 p=1./uRes,q=vUv-.5; vec3 c=textureLod(tCol,vUv,0.).rgb;
  vec3 n=textureLod(tCol,vUv+vec2(0,p.y),0.).rgb,s=textureLod(tCol,vUv-vec2(0,p.y),0.).rgb,e=textureLod(tCol,vUv+vec2(p.x,0),0.).rgb,w=textureLod(tCol,vUv-vec2(p.x,0),0.).rgb;
  vec3 lo=min(c,min(min(n,s),min(e,w))),hi=max(c,max(max(n,s),max(e,w))); c=clamp(c+(c*4.-n-s-e-w)*uSharp*.25,lo*.85,hi*1.12);
  c=mix(c,textureLod(tBloom,vUv,0.).rgb/6.,uBloomK); float ex=uRaw>.5?1.:textureLod(tExp,vec2(.5),0.).r; c*=ex*1.75*(1.-dot(q,q)*.42);
  if(uFilm.x>0.){ // 映画の色調：色相と鮮やかさは保ち、日なたと日かげの明暗と色温度の差で見せる。暗い鎧がつぶれないよう底だけ持ち上げる
    vec3 bl=textureLod(tBloom,vUv,0.).rgb/6.*ex*1.75,f=c; float l=dot(f,vec3(.24,.68,.08));
    f+=vec3(.16,-.07,-.05)*max(0.,f.g-max(f.r,f.b)*.94); f=max(mix(vec3(l),f,1.10),0.);
    f*=mix(vec3(.90,.98,1.10),vec3(1.05,1.,.94),smoothstep(.03,.50,l)); f*=pow(max(l,1e-3)/.20,.09)*(1.+.55*exp(-l*16.)); f+=max(bl-.6,0.)*vec3(.10,.050,.020); c=mix(c,f,uFilm.x); }
  c=mix(vec3(dot(c,vec3(.21,.72,.07))),c,1.10); c=.18*pow(max(c,0.)/.18,vec3(mix(1.13,1.09,uFilm.x))); c*=mix(vec3(1),vec3(1.045,1.,.94),uWarm); c=aces(c); c=pow(c,vec3(1./2.2)); c+=(ign(gl_FragCoord.xy,uFrame)-.5)/255.*2.5;
  if(uFilm.x>0.){ vec2 g=floor(gl_FragCoord.xy*1080./uRes.y*1.0); float t=mod(uFrame,61.),a=hash12(g+t*17.13),b=hash12(g*1.7+t*31.7+9.),l=dot(c,vec3(.3,.6,.1)); c+=(a+b-1.)*.022*uFilm.x*(.35+.65*smoothstep(.0,.25,l)*smoothstep(1.,.55,l)); } /* 粒子 */ o=vec4(c,1.); }`;

// 肌の散乱：Burley の正規化拡散を一次元に射影した核で、画面の二方向へ順にぼかす。対象は肌の画素の拡散照明だけ（鏡面と地の色はぼかさない）
// 核の幅 d(mm) は、d'Eon・Luebke の六つのガウスの和と二乗平均の距離が等しくなる値（<r^2> = 14 d^2 = 2Σ w v）
export const HADA_D = [.444, .0987, .0595], HADA_R = 6;
export function hadaKernel(n) {
  const h = n >> 1, off = Array.from({ length: h + 1 }, (_, i) => HADA_R * (i / h) ** 2), M = (a, d) => { let s = 0; const K = 600, top = 40 * d; for (let i = 0; i < K; i++) { const u = (i + .5) / K, r = top * u * u, w = top * 2 * u / K; s += (Math.exp(-r / d) + Math.exp(-r / d / 3)) / (4 * d) * (2 / Math.PI) * Math.asin(Math.min(1, a / r)) * w; } return s; };
  const cum = off.map((o, i) => HADA_D.map((d) => M(i < h ? (o + off[i + 1]) / 2 : HADA_R * 1.12, d))), tot = cum[h], K = [new THREE.Vector4(...[0, 1, 2].map((c) => cum[0][c] / tot[c]), 0)];
  for (let i = 1; i <= h; i++) for (const s of [-1, 1]) K.push(new THREE.Vector4(...[0, 1, 2].map((c) => (cum[i][c] - cum[i - 1][c]) / 2 / tot[c]), off[i] * s)); return K; }
// 画面を 64×36 の升に分け、肌が写っている升だけを頂点側で残す。肌の外の画素は一度も塗らない
const TILE_VS = `uniform sampler2D tE; uniform vec2 uRes; void main(){ ivec2 g=ivec2(gl_InstanceID%64,gl_InstanceID/64); vec2 a=vec2(g)/vec2(64.,36.),s=1./vec2(64.,36.); bool on=false; for(int i=0;i<16&&!on;i++){ vec2 q=(a+s*(vec2(i&3,i>>2)+.5)/4.)*uRes; if(texelFetch(tE,ivec2(q),0).a<500.) on=true; } gl_Position=on?vec4((a+position.xy*s)*2.-1.,0.,1.):vec4(2.,2.,2.,1.); }`;
const HADA_FS = `uniform sampler2D tE,tE0,tG0,tG1; uniform vec4 uK[HN]; uniform vec2 uDir,uRes; uniform float uZ0,uLast;
void main(){ ivec2 I=ivec2(gl_FragCoord.xy),mx=ivec2(uRes)-1; vec4 c=texelFetch(tE,I,0); if(c.a>500.) discard; vec2 st=uDir/max(c.a+uZ0,.05); float sl=length(st); if(sl*6.<1.5){ if(uLast<.5){ o=c; return; } discard; } /* 奥の人の肌は、幅が画素に満たないので読まずに抜ける */ vec3 N=normalize(texelFetch(tG1,I,0).xyz),s=c.rgb*uK[0].rgb,w=uK[0].rgb; const vec3 iv=1./(3.*vec3(${HADA_D.join()})); float mm=1000./uHada2.w;
  for(int i=1;i<HN;i++){ float r=abs(uK[i].w); if(r*sl<.5){ s+=c.rgb*uK[i].rgb; w+=uK[i].rgb; continue; } ivec2 q=clamp(I+ivec2(floor(st*uK[i].w+.5)),ivec2(0),mx); vec4 e=texelFetch(tE,q,0); if(e.a>500.) continue; float dz=(e.a-c.a)*mm,ex=sqrt(r*r+dz*dz)-r; // 奥行きの差は「遠回り」として減衰に足す
    vec3 k=uK[i].rgb*exp(-ex*iv/uHada2.z); if(r>1.) k*=smoothstep(-.25,.55,dot(N,texelFetch(tG1,q,0).xyz)); /* 1mm より内側は向きが変わらないので読まない */ s+=e.rgb*k; w+=k; }
  s/=w; if(uLast<.5){ o=vec4(s,c.a); return; } vec3 al=texelFetch(tG0,I,0).rgb; o=vec4(max(al*al,.002)*(s-texelFetch(tE0,I,0).rgb)*uHada.x,0.); }`;

// 視錐の区間を球で囲み、影のカスケードをテクセル単位に固定する
export class Engine {
  constructor(renderer, scene, camera) {
    RZ.init(renderer); RZ.cam(camera); this.r = renderer; this.scene = scene; this.camera = camera; this.Q = { ...PRESETS_Q.ultra };
    renderer.autoClear = true; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
    U.uNoise.value = makeNoise(); this.fx = new THREE.Scene(); this.late = new THREE.Scene(); this.volU = { value: null }; this.splat = new THREE.Scene();
    this.sky = rt(256, 192); this.sky.texture.wrapS = THREE.RepeatWrapping; U.uSky.value = this.sky.texture; this.skyKey = '';
    const T = (v = null) => ({ value: v });
    this.p = {
      sky: new Pass(SKY_FS, { uHaze: T(1) }),
      ao: new Pass(AO_FS, { tDepth: T(), tG1: T(), uPix: T(800) }, { defines: { SLICES: 2, STEPS: 6 } }),
      csh: new Pass(CSH_FS), vol: new Pass(VOL_FS, { tDepth: T() }, { defines: { STEPS: 40, CLOUDS: 20 } }),
      light: new Pass(LIGHT_FS, { tDepth: T(), tG0: T(), tG1: T(), tG2: T(), tAO: T(), tVol: T(), uVolRes: T(new THREE.Vector2()), uView: T(0), uAOon: T(1) }, { defines: { TAPS: 12, CONTACT: 12 } }),
      lightS: new Pass(LIGHT_FS, { tDepth: T(), tG0: T(), tG1: T(), tG2: T(), tAO: T(), tVol: T(), uVolRes: T(new THREE.Vector2()), uView: T(0), uAOon: T(1), uHadaP: T(new THREE.Vector2()) }, { defines: { TAPS: 12, CONTACT: 12, HADA: 1 } }),
      hadaH: this.hadaPass(17, 0), hadaV: this.hadaPass(17, 1),
      taa: new Pass(TAA_FS, { tDepth: T(), tCol: T(), tHist: T(), tG2: T(), uReset: T(1), uAlpha: T(.08) }),
      dof: new Pass(DOF_FS, { tDepth: T(), tCol: T(), uFocus: T(100), uAper: T(0), uRayK: T(new THREE.Vector2()) }, { defines: { DOFN: 40 } }),
      mb: new Pass(MB_FS, { tDepth: T(), tCol: T(), tG2: T(), uK: T(1) }, { defines: { MBN: 11 } }),
      down: new Pass(DOWN_FS, { tCol: T(), uPx: T(new THREE.Vector2()), uFirst: T(0) }), up: new Pass(UP_FS, { tCol: T(), tHi: T(), uPx: T(new THREE.Vector2()) }),
      expo: new Pass(EXPO_FS, { tCol: T(), tPrev: T(), uK: T(1), uBias: T(1) }),
      final: new Pass(FINAL_FS, { tCol: T(), tBloom: T(), tExp: T(), uSharp: T(.55), uBloomK: T(.07), uRaw: T(0), uWarm: T(.5) }),
    };
    this.expo = [rt(1, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), rt(1, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })];
    this.fresh = 1; this.frame = 0; this.shCams = [0, 1, 2, 3].map(() => RZ.cam(new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1))); this.shR = [0, 0, 0, 0]; this.shStale = [1, 1, 1, 1];
    this.cshRT = rt(1024, 1024, { format: THREE.RedFormat }); this.cshRT.scissorTest = true; U.uCSh.value = this.cshRT.texture;
    this.smokeRT = rt(2048, 1306); this.smokeCam = new THREE.OrthographicCamera(); U.uSmokeMap.value = this.smokeRT.texture;
    this.focus = 200; this.aper = 0; this.view = 0; this.dofK = 0; this.onLod = () => {}; this.tris = 0; this.expBias = 1;
  }
  hadaPass(n, last) { const T = (v = null) => ({ value: v }), p = new Pass(HADA_FS, { tE: T(), tE0: T(), tG0: T(), tG1: T(), uK: T(hadaKernel(n)), uDir: T(new THREE.Vector2()), uZ0: T(0), uLast: T(last) }, { defines: { HN: n }, blending: last ? THREE.CustomBlending : undefined });
    if (last) Object.assign(p.mat, { blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }); p.mat.vertexShader = TILE_VS; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 64 * 36; p.scene.children[0].geometry = g; return p; }
  /** 肌の散乱を動かすか。いちばん近い作り込んだ人の、散乱の幅（6mm）が画面で 3 画素を超える時だけ */
  hadaOn(b, cam) { const n = this.Q.hada, z = this.skinZ ?? Infinity, S = U.uHada2.value.w, px = .001 * S * b.h / (2 * Math.tan(cam.fov * Math.PI / 360)), on = !!n && this.view === 0 && U.uHada.value.x > 0 && b === this.b && px * HADA_R * U.uHada2.value.z / z > 3; this.hadaPx = px; if (!on) return false;
    if (!b.mr) { const r = this.r, m = b.mr = new THREE.WebGLRenderTarget(b.w, b.h, { count: 2, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false }); m.textures[0] = b.hdr.texture; Object.assign(m.textures[1], { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); b.hs = rt(b.w, b.h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); r.setRenderTarget(b.hdr); r.setRenderTarget(m); }
    for (const k of ['hadaH', 'hadaV']) if (this.p[k].mat.defines.HN !== n) { this.p[k].define({ HN: n }); this.p[k].u.uK.value = hadaKernel(n); } return true; }
  hada(b) { const r = this.r, p = this.p, a = this.frame % 8 / 8 * Math.PI / 2, k = this.hadaPx * U.uHada2.value.z, c = Math.cos(a) * k, s = Math.sin(a) * k, z0 = p.lightS.u.uHadaP.value.y; // 二方向の組を毎コマ回し、十字の癖を時間方向の積算で消す
    const go = (P, src, x, y, out, clear) => { const u = P.u; u.tE.value = src; u.tE0.value = b.mr.textures[1]; u.tG0.value = b.gb.textures[0]; u.tG1.value = b.gb.textures[1]; u.uDir.value.set(x, y); u.uZ0.value = z0; r.setRenderTarget(out); r.autoClear = false; if (clear) { r.setClearColor(0, 1000); r.clear(true, false, false); } r.render(P.scene, fsCam); r.autoClear = true; };
    go(p.hadaH, b.mr.textures[1], c, s, b.hs, true); /* 前のコマの肌が残らないよう、肌以外の印で消してから書く */ go(p.hadaV, b.hs.texture, -s, c, b.hdr, false); r.setClearColor(0, 0); }
  setQuality(q) { const k = JSON.stringify([q, innerWidth, innerHeight, devicePixelRatio, this.pr]); if (k === this.qKey) { this.shStale = [1, 1, 1, 1]; this.fresh = 1; return; } /* 起動の初めに一度呼んである */ this.Q = { ...q }; this.makeShadows(); this.resize(); this.qKey = k; }
  makeShadows() {
    this.shRT?.forEach((t) => { t.depthTexture.dispose(); t.dispose(); }); const s = this.Q.shadow;
    this.shRT = [0, 1, 2, 3].map(() => { const t = new THREE.WebGLRenderTarget(s, s, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RedFormat, type: THREE.UnsignedByteType, generateMipmaps: false });
      t.depthTexture = new THREE.DepthTexture(s, s, THREE.UnsignedIntType); t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; return t; });
    this.shRT.forEach((t, i) => { U['uSh' + i].value = t.depthTexture; }); this.shStale = [1, 1, 1, 1];
  }
  makeGB(w, h) {
    const g = new THREE.WebGLRenderTarget(w, h, { count: 3, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    g.textures.forEach((t, i) => { t.type = i ? THREE.HalfFloatType : THREE.UnsignedByteType; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; });
    g.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType); g.depthTexture.minFilter = g.depthTexture.magFilter = THREE.NearestFilter; return g;
  }
  makeBufs(w, h) {
    const Q = this.Q, vw = Math.ceil(w / Q.volDiv), vh = Math.ceil(h / Q.volDiv), b = { w, h, gb: this.makeGB(w, h), ao: rt(w / 2, h / 2), vol: rt(vw, vh), smk: rt(vw, vh), hdr: rt(w, h), hist: [rt(w, h), rt(w, h)], dof: rt(w, h), mb: rt(w, h), mips: [], ups: [], hi: 0 };
    let mw = w, mh = h; for (let i = 0; i < 6; i++) { mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1); b.mips.push(rt(mw, mh)); if (i < 5) b.ups.push(rt(mw, mh)); } return b;
  }
  freeBufs(b) { if (!b) return; b.gb.depthTexture.dispose(); b.gb.dispose(); if (b.mr) { b.mr.dispose(); b.hs.dispose(); } [b.ao, b.vol, b.smk, b.hdr, ...b.hist, b.dof, b.mb, ...b.mips, ...b.ups].forEach((t) => t.dispose()); }
  resize(w = innerWidth, h = innerHeight) {
    this.qKey = null; const Q = this.Q; this.r.setPixelRatio(this.pr ?? Math.min(devicePixelRatio || 1, Q.maxPR)); this.r.setSize(w, h);
    const s = this.r.getDrawingBufferSize(new THREE.Vector2()), k = Q.scale; this.freeBufs(this.b); this.b = this.makeBufs(Math.round(s.x * k), Math.round(s.y * k)); this.fresh = 1;
    this.p.ao.define({ SLICES: Q.ao, STEPS: Q.aoSteps }); this.p.vol.define({ STEPS: Q.vol, CLOUDS: Q.clouds }); for (const k of ['light', 'lightS']) this.p[k].define({ TAPS: Q.taps, CONTACT: Q.contact }); this.p.dof.define({ DOFN: Math.max(8, Q.dof) });
  }
  updateSky(dir, haze) {
    const k = dir.toArray().map((x) => x.toFixed(3)).join() + haze.toFixed(2); if (k === this.skyKey) return; this.skyKey = k; this.p.sky.u.uHaze.value = haze; this.p.sky.run(this.r, this.sky);
    // 太陽の色は同じ大気の透過率から
    const RG = 6371, RT = 6431; let h0 = RG + .15, b = h0 * dir.y, L = -b + Math.sqrt(b * b - h0 * h0 + RT * RT), a = [0, 0, 0]; for (let i = 0; i < 24; i++) { const t = (i + .5) / 24 * L, h = Math.hypot(h0 + dir.y * t, Math.sqrt(1 - dir.y * dir.y) * t) - RG, s = L / 24; a[0] += Math.exp(-h / 8) * s; a[1] += Math.exp(-h / 1.2) * s; a[2] += Math.max(0, 1 - Math.abs(h - 25) / 15) * s; }
    const T = (r, o) => Math.exp(-(r * a[0] + .0044 * haze * a[1] + o * a[2])) * 24; U.uSunCol.value.set(T(.0058, .00065), T(.0135, .00188), T(.0331, .000085));
  }
  fitCascades(cam, d0) { this.cull?.frame(cam);
    const far = [3.2, 14, 70].map((k) => d0 * k), inv = m4().copy(cam.projectionMatrixInverse), L = U.uSunDir.value, dir = v3(), tan = Math.tan(cam.fov * Math.PI / 360), asp = cam.aspect; cam.getWorldDirection(dir);
    let a = d0 * .55; const S = this.Q.shadow, right = v3().crossVectors(Math.abs(L.y) > .95 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0), L).normalize(), up = v3().crossVectors(L, right);
    for (let c = 0; c < 4; c++) {
      const ctr = v3(); let R;
      if (c < 3) { const b = Math.min(far[c], 9000), k2 = tan * tan * (1 + asp * asp), m = Math.min(b, .5 * (a + b) * (1 + k2)); ctr.copy(cam.position).addScaledVector(dir, m); R = Math.hypot(b - m, b * Math.sqrt(k2)) * 1.03; R = Math.min(R, 6200); a = b * .92; } else { ctr.set(0, 200, 0); R = 6300; }
      R = Math.pow(2, Math.ceil(Math.log2(R) * 6) / 6);
      // The original already updates c2 every other frame and c3 once per 10. 
      // Leave their cadence alone; allow only c1 to reuse once, on c2's update frame.
      const mode=this.dotShadowRate??=(new URLSearchParams(location.search).get('shadowRate')==='alternate');
      const temporal=mode&&this.b.w>=3200&&this.view===0&&c===1&&!this.fresh;
      const every=temporal?2:[1,1,2,10][c], h=this.dotSh1??(this.dotSh1={x:NaN,y:0,z:0,dx:0,dy:0,dz:0,sx:0,sy:0,sz:0,r:0});
      const force=temporal && (!Number.isFinite(h.x) || h.r!==R ||
        (ctr.x-h.x)**2+(ctr.y-h.y)**2+(ctr.z-h.z)**2>(.045*R)**2 ||
        dir.x*h.dx+dir.y*h.dy+dir.z*h.dz<.99975 ||
        L.x*h.sx+L.y*h.sy+L.z*h.sz<.999998);
      if (!this.shStale[c] && !force && (this.frame + c) % every) continue;
      this.shStale[c]=0;
      if(c===1){h.x=ctr.x;h.y=ctr.y;h.z=ctr.z;h.dx=dir.x;h.dy=dir.y;h.dz=dir.z;h.sx=L.x;h.sy=L.y;h.sz=L.z;h.r=R;}
      const tx = 2 * R / S, x = Math.round(ctr.dot(right) / tx) * tx, y = Math.round(ctr.dot(up) / tx) * tx, z = ctr.dot(L), o = this.shCams[c], back = c < 3 ? 2600 + R : 7500;
      o.left = -R; o.right = R; o.top = R; o.bottom = -R; o.near = 0; o.far = back + R + 900; o.position.set(0, 0, 0).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(L, z + back); o.up.copy(up); o.lookAt(v3().copy(o.position).sub(L)); o.updateMatrixWorld(); o.updateProjectionMatrix();
      U.uShM.value[c].copy(new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, ...RZ.row, 0, 0, 0, 1)).multiply(o.projectionMatrix).multiply(o.matrixWorldInverse); U.uShInfo.value[c].set(tx, o.far, S, R); this.renderShadow(c);
    }
  }
  renderShadow(c) {
    const r = this.r, o = this.shCams[c], swap = []; if (this.cull) { this.cull.sh = this.cull.on && c < 2 && this.view === 0 && !(this.frame - this.insetAt < 4); this.cull.m = U.uShInfo.value[c].x * 24 + 1; } this.onLod('s' + c, o);
    this.scene.traverseVisible((m) => { if (!m.isMesh) return; const s = m.material.userData.shadow; if (!s || (m.userData.shMax ?? 9) < c) { swap.push([m, null]); return; } swap.push([m, m.material]); m.material = s; });
    for (const [m, x] of swap) if (!x) m.visible = false;
    r.setRenderTarget(this.shRT[c]); r.clear(); r.render(this.scene, o); for (const [m, x] of swap) if (x) m.material = x; else m.visible = true;
  }
  setCam(cam, w, h, jitter) {
    RZ.cam(cam); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); const P = cam.projectionMatrix; U.uVP.value.multiplyMatrices(P, cam.matrixWorldInverse); U.uInvVP.value.copy(U.uVP.value).invert(); U.uCam.value.copy(cam.position); U.uRes.value.set(w, h); U.uNearFar.value.set(cam.near, cam.far);
    if (jitter) { const i = this.frame % 16 + 1, H = (b) => { let f = 1, r = 0, n = i; while (n) { f /= b; r += f * (n % b); n = Math.floor(n / b); } return r - .5; }; P.elements[8] += H(2) * 2 / w; P.elements[9] += H(3) * 2 / h; U.uInvVP.value.multiplyMatrices(P, cam.matrixWorldInverse).invert(); }
  }
  // まだ画面に出ていない物の描画プログラムを、裏で先に翻訳しておく。初めて映った瞬間に1秒ほど止まるのを防ぐ
  // step 1＝画面全体のパス、2＝場面にある物（寄りだけで使う材 material.userData.near は除く）、3＝残り全部。すでに出した物は three が使い回す
  warm(step = 3, more = []) {
    const r = this.r, keep = r.getRenderTarget(), jobs = [], go = (rt, sc) => { r.setRenderTarget(rt); jobs.push(r.compileAsync(sc, this.camera).catch(() => {})); };
    // 近距離の発砲煙。合成板は下の this.fx に含まれる。
    if (step === 2 && this.plumes?.warmScene) go(this.b.smk, this.plumes.warmScene);
    for (const [rt, sc] of more) go(rt, sc); for (const k in this.p) if (step > 2 || !/^(lightS|hada|dof)/.test(k)) go(k === 'final' ? null : this.b.hdr, this.p[k].scene);
    if (step > 1) { const off = []; if (step < 3) this.scene.traverse((m) => { if (m.material?.userData?.near) { off.push([m, m.material]); m.material = null; } }); go(this.b.gb, this.scene); go(this.b.hdr, this.fx); go(this.b.hdr, this.late); go(this.smokeRT, this.splat);
      const swap = []; this.scene.traverse((m) => { const s = m.isMesh && m.material?.userData?.shadow; if (s) { swap.push([m, m.material]); m.material = s; } }); go(this.shRT[0], this.scene); for (const [m, x] of [...swap, ...off]) m.material = x; }
    r.setRenderTarget(keep); return Promise.all(jobs); }
  /** 雲の影の地図。雲も日もゆっくり動くので、1フレームに8分の1ずつ焼く。時刻が飛んだ時だけ全部を焼き直す */
  cloudMap(r) { const c = U.uCloud.value, L = U.uSunDir.value, k = this.cshAt ??= [1e9, 0, 0, 0, 0], all = Math.abs(c.z - k[0]) > 1 || Math.abs(c.x - k[1]) > .004 || Math.abs(L.x - k[2]) + Math.abs(L.y - k[3]) > .02;
    this.cshAt = [c.z, c.x, L.x, L.y, (k[4] + 1) % 8]; this.cshRT.scissor.set(0, all ? 0 : k[4] * 128, 1024, all ? 1024 : 128); this.p.csh.run(r, this.cshRT); }
  /** groundDist: 視界の中で最も近い地面までの距離のめやす */
  render(dt, groundDist, still) {
    const r = this.r, cam = this.camera, b = this.b, p = this.p, Q = this.Q; r.info.reset(); this.frame++; U.uFrame.value = this.frame;
    const nz = Math.max(.25, Math.min(60, groundDist * .12)); cam.near = RZ.on ? Math.min(this.lens ?? .25, nz) : nz; cam.far = 60000; // near はふだん .25 m で固定。Reversed-Z と D32F では、近くても遠くの精度が落ちない。lens は寄りの演出で、レンズの前を横切る槍や旗を切る距離の上限（カメラが低い時は短くして、写す相手を切らない）。従来の向きの時だけ、遠くの精度のために動かす
    U.uKusa.value = RZ.on ? Math.max(.25, Math.min(60, groundDist * .12)) : 0; // near を固定したので、レンズのすぐ前の草はここまで低くする
    this.setCam(cam, b.w, b.h, false); if (this.fresh) U.uPVP.value.copy(U.uVP.value);
    r.setClearColor(0, 0); this.updateSky(U.uSunDir.value, this.haze ?? 1); this.fitCascades(cam, Math.max(6, groundDist));
    this.cloudMap(r); r.setRenderTarget(this.smokeRT); r.clear(); r.autoClear = false; r.render(this.splat, this.smokeCam); r.autoClear = true;
    this.setCam(cam, b.w, b.h, this.view === 0 || this.view === 5); this.onLod('main', cam);
    r.setRenderTarget(b.gb); r.clear(); r.render(this.scene, cam); this.tris = r.info.render.triangles; this.calls = r.info.render.calls;
    this.shade(b, cam);
    // 時間方向の積算
    const h0 = b.hist[b.hi], h1 = b.hist[b.hi ^= 1]; let u = p.taa.u; u.tDepth.value = b.gb.depthTexture; u.tCol.value = b.hdr.texture; u.tHist.value = h0.texture; u.tG2.value = b.gb.textures[2]; u.uReset.value = this.fresh; u.uAlpha.value = still ? .045 : .085; p.taa.run(r, h1);
    let src = h1; if (Q.contact && this.blur !== false && dt > 0) { u = p.mb.u; u.tDepth.value = b.gb.depthTexture; u.tCol.value = src.texture; u.tG2.value = b.gb.textures[2]; u.uK.value = Math.min(1.1, .0105 / Math.max(dt, .004)); p.mb.run(r, b.mb); src = b.mb; }
    if (Q.dof && this.dofK > .01) { u = p.dof.u; u.tDepth.value = b.gb.depthTexture; u.tCol.value = src.texture; u.uFocus.value = this.focus; u.uAper.value = this.dofK; { const k = Math.tan(cam.fov * Math.PI / 360) / (cam.zoom || 1); u.uRayK.value.set(k * cam.aspect, k); } p.dof.run(r, b.dof); src = b.dof; }
    if (this.late.children.some((o) => o.visible)) { this.depthU.value = b.gb.depthTexture; this.volU.value = b.vol.texture; r.autoClear = false; r.setRenderTarget(src); r.render(this.late, cam); r.autoClear = true; } // ピントのぼけの後に重ねる物
    this.post(b, src, dt, null); this.fresh = 0; U.uPVP.value.copy(U.uVP.value); U.uPCam.value.copy(cam.position); cam.updateProjectionMatrix();
  }
  shade(b, cam) {
    const r = this.r, p = this.p; let u = p.ao.u; u.tDepth.value = b.gb.depthTexture; u.tG1.value = b.gb.textures[1]; u.uPix.value = b.h / (2 * Math.tan(cam.fov * Math.PI / 360)); p.ao.run(r, b.ao);
    p.vol.u.tDepth.value = b.gb.depthTexture; p.vol.run(r, b.vol);
    const sk = this.hadaOn(b, cam), pl = sk ? p.lightS : p.light; if (sk) pl.u.uHadaP.value.set(this.hadaPx, this.skinZ); u = pl.u; u.tDepth.value = b.gb.depthTexture; u.tG0.value = b.gb.textures[0]; u.tG1.value = b.gb.textures[1]; u.tG2.value = b.gb.textures[2]; u.tAO.value = b.ao.texture; u.tVol.value = b.vol.texture; u.uVolRes.value.set(b.vol.width, b.vol.height); u.uView.value = this.view; pl.run(r, sk ? b.mr : b.hdr); if (sk) this.hada(b); this.hadaRan = sk;
    if (this.view === 0) { this.depthU.value = b.gb.depthTexture; this.volU.value = b.vol.texture; this.plumes?.draw(r, b, cam); r.autoClear = false; r.setRenderTarget(b.hdr); r.render(this.fx, cam); r.autoClear = true; }
  }
  post(b, src, dt, out) {
    const r = this.r, p = this.p; let u = p.down.u, prev = src; b.mips.forEach((m, i) => { u.tCol.value = prev.texture; u.uPx.value.set(1 / prev.width, 1 / prev.height); u.uFirst.value = i ? 0 : 1; p.down.run(r, m); prev = m; });
    if (!out) { u = p.expo.u; u.tCol.value = b.mips[4].texture; u.tPrev.value = this.expo[1].texture; u.uK.value = this.fresh ? 1 : 1 - Math.exp(-dt * 1.6); u.uBias.value = this.expBias * (1 + .10 * U.uFilm.value.x); p.expo.run(r, this.expo[0]); this.expo.reverse(); }
    u = p.up.u; let low = b.mips[5]; for (let i = 4; i >= 0; i--) { u.tCol.value = low.texture; u.tHi.value = b.mips[i].texture; u.uPx.value.set(1 / low.width, 1 / low.height); p.up.run(r, b.ups[i]); low = b.ups[i]; }
    u = p.final.u; u.tCol.value = src.texture; u.tBloom.value = b.ups[0].texture; u.tExp.value = this.expo[1].texture; u.uRaw.value = this.view && this.view !== 5 ? 1 : 0; u.uBloomK.value = this.view ? 0 : .075; p.final.run(r, out);
  }
  /** 小窓用。影と硝煙は本画面のものを使い、2倍の解像度で一度だけ描く。 */
  renderInset(cam, w, h) {
    this.insetAt = this.frame; this.ib ??= this.makeBufs(w * 2, h * 2); const b = this.ib, keep = U.uPVP.value.clone(), v = this.view; this.view = 0; cam.near = 1; this.setCam(cam, b.w, b.h, false); U.uPVP.value.copy(U.uVP.value);
    this.onLod('main', cam); this.r.setRenderTarget(b.gb); this.r.clear(); this.r.render(this.scene, cam); this.shade(b, cam);
    this.r.setRenderTarget(null); const pr = this.r.getPixelRatio(); this.r.setViewport(0, 0, w / pr, h / pr); this.post(b, b.hdr, 0, null0); this.r.setViewport(0, 0, innerWidth, innerHeight); this.view = v; U.uPVP.value.copy(keep);
  }
  depthU = { value: null };
}
const null0 = null;
