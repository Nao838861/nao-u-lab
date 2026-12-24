# p240：描く解像度を下げ、時間方向の積算で画面の解像度へ戻す（TAAU）。既定は切。?taau=1 で縦 1620/2160（0.75 倍）、?taau=0.667 のように倍率も指定できる
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
e=J('engine')
e.R("  makeBufs(w, h) {","  makeBufs(w, h, W = w, H = h) { // w,h は描く大きさ、W,H は積算から後ろ（画面）の大きさ")
e.R("b = { w, h, gb: this.makeGB(w, h)","b = { w, h, W, H, gb: this.makeGB(w, h)")
e.R("hist: [rt(w, h), rt(w, h)], dof: rt(w, h), mb: rt(w, h),","hist: [rt(W, H), rt(W, H)], dof: rt(W, H), mb: rt(W, H),")
e.R("let mw = w, mh = h; for","let mw = W, mh = H; for")
e.R("this.freeBufs(this.b); this.b = this.makeBufs(Math.round(s.x * k), Math.round(s.y * k));","const W = Math.round(s.x * k), H = Math.round(s.y * k), q = this.taau > .4 && this.taau < 1 ? this.taau : 1; this.freeBufs(this.b); this.b = this.makeBufs(Math.round(W * q), Math.round(H * q), W, H); U.uLodB.value = q < 1 ? Math.log2(q) - .3 : 0; U.uDK.value = q;")
e.R("export const U = {","export const U = { uLodB: { value: 0 }, uDK: { value: 1 },")
e.R("const i = this.frame % 16 + 1, H =","const i = this.frame % (this.b.W > this.b.w ? 32 : 16) + 1, H =")
e.R("P.elements[8] += H(2) * 2 / w; P.elements[9] += H(3) * 2 / h;","P.elements[8] += H(2) * 2 / w; P.elements[9] += H(3) * 2 / h; this.jit.set(H(2), H(3));")
e.R("depthU = { value: null };","jit = new THREE.Vector2(); taau = 0; depthU = { value: null };")
e.R("      taa: new Pass(TAA_FS,","      taau: new Pass(TAAU_FS, { tDepth: T(), tCol: T(), tHist: T(), tG2: T(), uReset: T(1), uAlpha: T(.08), uIn: T(new THREE.Vector2()), uJit: T(this.jit) }),\n      taa: new Pass(TAA_FS,")
e.R("let u = p.taa.u; u.tDepth.value","const up = b.W > b.w, TA = up ? p.taau : p.taa; let u = TA.u; if (up) { u.uIn.value.set(b.w, b.h); U.uRes.value.set(b.W, b.H); } u.tDepth.value")
e.R("p.taa.run(r, h1);","TA.run(r, h1);")
i=e.t.index("const TAA_FS = "); e.t=e.t[:i]+r'''// 低い解像度で描いた画を、揺らしの位置を使って画面の格子へ積み上げる。履歴は画面の大きさで持つ
const TAAU_FS = POS + `
uniform sampler2D tCol,tHist,tG2; uniform vec2 uRes,uIn,uJit; uniform mat4 uPVP; uniform float uReset,uAlpha;
vec3 yc(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0,-.5)),dot(c,vec3(-.25,.5,-.25)));}
vec3 rgb(vec3 c){return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);}
vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));} vec3 itm(vec3 c){return c/max(1e-4,1.-max(c.r,max(c.g,c.b)));}
vec3 hist(vec2 uv){
  vec2 p=uv*uRes,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2; vec2 a=(c-1.)/uRes,b=(c+w2/w)/uRes,e=(c+2.)/uRes;
  vec4 r=vec4(textureLod(tHist,vec2(b.x,a.y),0.).rgb,1.)*(w.x*w0.y)+vec4(textureLod(tHist,vec2(a.x,b.y),0.).rgb,1.)*(w0.x*w.y)+vec4(textureLod(tHist,b,0.).rgb,1.)*(w.x*w.y)+vec4(textureLod(tHist,vec2(e.x,b.y),0.).rgb,1.)*(w3.x*w.y)+vec4(textureLod(tHist,vec2(b.x,e.y),0.).rgb,1.)*(w.x*w3.y);
  return max(r.rgb/r.a,0.); }
void main(){
  // 揺らし j のぶん、描いた絵の画素 i の中心は、揺らさない絵の i+.5+j にあたる
  vec2 q0=vUv*uIn-uJit; ivec2 I=ivec2(floor(q0)),bi=I,mx=ivec2(uIn)-1; float K=uRes.y/uIn.y,dm=2.,ws=0.,wn=0.; vec3 c=vec3(0),n0=vec3(0),m1=vec3(0),m2=vec3(0);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 q=clamp(I+ivec2(x,y),ivec2(0),mx); vec3 s=yc(tm(texelFetch(tCol,q,0).rgb)); vec2 e=vec2(I+ivec2(x,y))+.5-q0; float r2=dot(e,e),w=exp(-r2*4.),wo=exp(-r2*K*K*2.3); // w：この一枚から滑らかに補う重み、wo：画面の一画素の広さで見た近さ
    c+=s*w; ws+=w; wn=max(wn,wo); if(x==0&&y==0)n0=s; m1+=s; m2+=s*s; float d=texelFetch(tDepth,q,0).r; if(d<dm){dm=d;bi=q;} }
  c/=ws; m1/=9.; m2=sqrt(max(m2/9.-m1*m1,0.)); vec2 mo;
  if(dm>=1.){vec3 w=worldPos(vUv,.99999);vec4 q=uPVP*vec4(w,1.);mo=vUv-(q.xy/q.w*.5+.5);}else mo=texelFetch(tG2,bi,0).xy;
  vec2 pu=vUv-mo; if(uReset>.5||pu.x<0.||pu.y<0.||pu.x>1.||pu.y>1.){o=vec4(itm(rgb(c)),1.);return;}
  float near=dot(mo*uRes,mo*uRes); for(int k=0;k<8;k++){ vec2 e=vec2(k&1,(k>>1)&1)*2.-1.; vec2 t=texelFetch(tG2,clamp(I+ivec2(e*(k<4?4.:11.)),ivec2(0),mx),0).xy*uRes; near=max(near,dot(t,t)); } near=sat(sqrt(near)-.15); // 自分か近くが動いている所では、前のコマの色を狭く切って残像を防ぐ。止まっている所は広く残して細部を積み上げる
  vec3 h=yc(tm(hist(pu))); float g=mix(2.,1.25,near); vec3 lo=m1-m2*g,hi=m1+m2*g; vec3 ce=(lo+hi)*.5,ex=(hi-lo)*.5+1e-4,v=h-ce,a=abs(v/ex); float ma=max(a.x,max(a.y,a.z)); if(ma>1.)h=ce+v/ma;
  float sp=length(mo*uRes),mv=sat(sp/24.),al=mix(uAlpha*(mix(.04,.15,near)+1.75*wn),.22*(.45+.55*wn),mv); // 近くに落ちた標本ほど強く混ぜる
  vec3 cc=mix(c,n0,wn*wn); o=vec4(itm(rgb(mix(h,cc,al))),1.);
}`;
'''+e.t[i:]
# 描く解像度が下がったぶん、絵の細かさ（mip）と、式で描く細部（鎖・威糸・織り目）を薄める幅（画面微分）を元の画面の一画素に合わせる
e.R(": GLSL + GOUT + fs,",": GLSL + GOUT + LODB + fs,")
e.R("export function gMaterial(","const LODB = '\\nuniform float uLodB,uDK;\\nvec4 texB(highp sampler2D s,vec2 p){return texture(s,p,uLodB);} vec4 texB(highp sampler2D s,vec2 p,float b){return texture(s,p,b+uLodB);} vec4 texB(highp sampler3D s,vec3 p){return texture(s,p,uLodB);} vec4 texB(highp sampler3D s,vec3 p,float b){return texture(s,p,b+uLodB);}\\n#define texture texB\\n#define dFdx(v) (dFdx(v)*uDK)\\n#define dFdy(v) (dFdy(v)*uDK)\\n#define fwidth(v) (fwidth(v)*uDK)\\n';\nexport function gMaterial(")
e.R("keep = U.uPVP.value.clone(), v = this.view; this.view = 0;","keep = U.uPVP.value.clone(), v = this.view, lb = U.uLodB.value, dk = U.uDK.value; U.uLodB.value = 0; U.uDK.value = 1; this.view = 0;") # 小窓は等倍で描く
e.R("this.view = v; U.uPVP.value.copy(keep);","this.view = v; U.uLodB.value = lb; U.uDK.value = dk; U.uPVP.value.copy(keep);")
e.save()
m=J('main')
m.R("function setQuality(id, extra = {}) { quality = id;","{ const v = Number(new URLSearchParams(location.search).get('taau')); if (v > 0) eng.taau = v >= 1 ? .75 : v; } // 試し：描く解像度を下げて時間方向に積み上げる\nfunction setQuality(id, extra = {}) { quality = id;")
m.save()
