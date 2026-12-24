# p244（p226 の作り直し。既定は切、?vol=1 で入る）：霧・雲・硝煙の格子を、画面の縦 1080 の時と同じ細かさ（縦 540）で頭打ちにする。1080p 以下では何も変わらない。
# p226 は、網目で抜いた旗の奥で、升目の真ん中の一画素がいつも手前の旗に当たり、奥の霧が無い升目が並んで模様になった。
# 升目ごとに、いちばん手前（4x4 画素から）といちばん奥（8x8 画素から）の奥行きを、市松に割り当てる。どの画素の周り4点にも、手前と奥の両方が必ずある。標本は動かさないので、ちらつかない（標本をコマごとにずらす案は、格子は消えたがちらつきが3割増えた）
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
e=J('engine')
e.R("vw = Math.ceil(w / Q.volDiv), vh = Math.ceil(h / Q.volDiv), b =","vd = Math.max(Q.volDiv, !this.volCap ? 0 : h / (1080 / Q.volDiv)), vw = Math.ceil(w / vd), vh = Math.ceil(h / vd), b =")
e.R("vol: rt(vw, vh),","vol: rt(vw, vh), vz: vd > Q.volDiv ? rt(vw, vh, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }) : null,")
e.R("b.ao, b.vol, b.hdr,","b.ao, b.vol, ...(b.vz ? [b.vz] : []), b.hdr,")
i=e.t.index("const VOL_FS = "); j=e.t.index("const LIGHT_FS = "); v=e.t[i:j]
a="  float d=textureLod(tDepth,vUv,0.).r; vec3 P=worldPos(vUv,min(d,.999999)),dir=normalize(P-uCam); bool sky=d>=1.;"
assert v.count(a)==1; v=v.replace(a,a.replace("tDepth","tVD")).replace("uniform float uFrame,uTime,uThin;","uniform highp sampler2D tVD; uniform float uFrame,uTime,uThin;")
e.t=e.t[:i]+'''// 粗い格子の一升ぶん（4x4 画素）の奥行きから、手前の端と奥の端を市松に選ぶ
const VZ_FS = `uniform highp sampler2D tDepth;
void main(){ ivec2 c=ivec2(gl_FragCoord.xy),S=textureSize(tDepth,0),a=ivec2(vUv*vec2(S)); bool far=((c.x+c.y)&1)==1; int R=far?4:2; float r=far?0.:1.; // 奥は 8x8 から探す（ほとんど埋まった網目の、わずかな穴の奥も拾う）
  for(int y=-R;y<R;y++)for(int x=-R;x<R;x++){ float g=texelFetch(tDepth,clamp(a+ivec2(x,y),ivec2(0),S-1),0).r; r=far?max(r,g):min(r,g); }
  o=vec4(r); }`;

'''+v+e.t[j:]
k=e.t.index("vec4 upVol("); m=e.t.index("return s/w; }",k); u=e.t[k:m]; assert u.count("textureLod(tDepth,q,0.)")==1
u=u.replace("tDepth","tVD").replace("s+=textureLod(tVol,q,0.)*a;w+=a;}","s+=textureLod(tVol,q,0.)*a;w+=a;}\n  if(uRes.y>uVolRes.y*2.5&&w<8.) for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){ vec2 q=(i+vec2(x,y)+.5)/uVolRes,e=vec2(x,y)-f; float zz=1./max(1e-7,1.-textureLod(tVD,q,0.).r),r=abs(zz-z)/z; if(r>.12) continue; float a=8.*exp(-dot(e,e)*.6)/(.02+r); s+=textureLod(tVol,q,0.)*a; w+=a; } // 合う奥行きが周り4点に無い時だけ、4x4 まで探す\n")
e.t=e.t[:k]+u+e.t[m:]
e.R("uniform vec2 uRes,uVolRes; uniform float uFrame,uTime,uWet;","uniform highp sampler2D tVD; uniform vec2 uRes,uVolRes; uniform float uFrame,uTime,uWet;")
e.R("export const U = {","export const U = { tVD: { value: null },")
e.R("      light: new Pass(LIGHT_FS,","      vz: new Pass(VZ_FS, { tDepth: T() }),\n      light: new Pass(LIGHT_FS,")
e.R("  depthU = { value: null };","  volCap = /[?&]vol=1/.test(location.search); depthU = { value: null };")
e.R("p.vol.run(r, b.vol);","if (b.vz) { p.vz.u.tDepth.value = b.gb.depthTexture; p.vz.run(r, b.vz); } U.tVD.value = b.vz ? b.vz.texture : b.gb.depthTexture; p.vol.run(r, b.vol);")
e.save()
