# p221：近くの兵と馬の骨を、一人につき一度だけ計算して絵に書いておき、頂点はそれを読む（画は同じ。丸めの差だけ）
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
t=J('troops')
a=t.t.index("vec4 qmul(vec4 a,vec4 b){"); b=t.t.index("vec3 place(vec3 v,vec3 nr,"); al=t.t[a:b]
t.t=t.t[:a]+"${ALIVEGLSL}\n"+t.t[b:]
t.R("const TROOP_VS = `","const ALIVEGLSL = `"+al+"`;\nconst TROOP_VS = `")
t.R("vec3 place(vec3 v,vec3 nr,vec4 s1,vec4 s2,float now,float seed,out vec3 n2){ int b0=int(bn.x+.5),b1=int(bn.y+.5); Alive al=alive(s1,s2,now,seed); vec4 q; vec3 p; bone(b0,s1,s2,now,seed,q,p); live(al,b0,q,p); vec3 r=",
"""#if LOD<2
uniform sampler2D tSlot,tBQ,tBP,tCQ,tCP; int gSlot=0; bool gPrev=false; // 先に計算した骨（T.palette）。gSlot は置き場所、gPrev は前のコマ
void pal(int b,out vec4 q,out vec3 p){ ivec2 i=ivec2((gSlot%16)*${NB}+b,gSlot/16); if(gPrev){ q=texelFetch(tCQ,i,0); p=texelFetch(tCP,i,0).xyz; } else { q=texelFetch(tBQ,i,0); p=texelFetch(tBP,i,0).xyz; } }
#endif
vec3 place(vec3 v,vec3 nr,vec4 s1,vec4 s2,float now,float seed,out vec3 n2){ int b0=int(bn.x+.5),b1=int(bn.y+.5); vec4 q; vec3 p;
  #if LOD<2
  pal(b0,q,p);
  #else
  bone(b0,s1,s2,now,seed,q,p);
  #endif
  vec3 r=""")
t.R("if(bn.z>.002){ bone(b1,s1,s2,now,seed,q,p); live(al,b1,q,p);","if(bn.z>.002){ pal(b1,q,p);")
t.R("if(p1.x<=0.) return;\n  ivec2 ii=","if(p1.x<=0.) return;\n  #if LOD<2\n  gSlot=int(texelFetch(tSlot,pi,0).r+.5)-1;\n  #endif\n  ivec2 ii=" ) if "if(p1.x<=0.) return;\n  ivec2 ii=" in t.t else t.R("if(p1.x<=0.) return;\r\n  ivec2 ii=","if(p1.x<=0.) return;\r\n  #if LOD<2\r\n  gSlot=int(texelFetch(tSlot,pi,0).r+.5)-1;\r\n  #endif\r\n  ivec2 ii=")
t.R("vec3 dn; vec3 lq=place(p,n,q1,q2,uActP,seed,dn)*S*bw;","vec3 dn; gPrev=true; vec3 lq=place(p,n,q1,q2,uActP,seed,dn)*S*bw; gPrev=false;")
t.R("uAct: { value: 0 }, uActP: { value: 0 },","uAct: { value: 0 }, uActP: { value: 0 }, tSlot: { value: null }, tBQ: { value: null }, tBP: { value: null }, tCQ: { value: null }, tCP: { value: null },")
# 置き場所の割り当てと計算
t.R("  T.lod = (view, cam, bias) => {","""  // 近い段（LOD 0・1、寄り、毛並み）で描く者の骨を、描く直前に一人につき一度だけ計算する。頂点ごとに動きの台帳を読み直さずに済む。
  // 一コマの中で影と本描画が同じ置き場所を使い回す。置き場所が足りなくなったら倍に広げて取り直す
  const PALW = 16 * NB; let PALN = 0, palRT = null; const palGrow = (n) => { palRT?.dispose(); PALN = Math.max(4096, 2 ** Math.ceil(Math.log2(n))); palRT = new THREE.WebGLMultipleRenderTargets(PALW, PALN / 16, 4, { depthBuffer: false }); palRT.texture.forEach((x) => { x.type = THREE.FloatType; x.format = THREE.RGBAFormat; x.minFilter = x.magFilter = THREE.NearestFilter; x.generateMipmaps = false; }); [TU.tBQ.value, TU.tBP.value, TU.tCQ.value, TU.tCP.value] = palRT.texture; palU.uRows.value = PALN / 16; };
  let slotRT = null, stamp = null, palF = 1, palN = 0, palK = 0; const palBuf = [], palU = { uBase: { value: 0 }, uSize: { value: new THREE.Vector2() }, uRows: { value: 1 } }, palGeo = new THREE.InstancedBufferGeometry(), ptGeo = new THREE.InstancedBufferGeometry(), palCam = new THREE.Camera(), palScene = new THREE.Scene(), ptScene = new THREE.Scene();
  palGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NB * 3), 3)); /* 骨ひとつが点ひとつ */ ptGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  { const uni = { ...U, ...TU, ...palU }; for (const k of ['tSlot', 'tBQ', 'tBP', 'tCQ', 'tCP']) delete uni[k]; const o = { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NoBlending, uniforms: uni, defines: { LOD: 0 } };
    const m = new THREE.Points(palGeo, new THREE.ShaderMaterial({ ...o, vertexShader: GLSL + `in float iid; uniform sampler2D tInst,tP1,tP2,tQ1,tQ2; uniform int uBase; uniform float uRows,uAct,uActP; flat out vec4 o0,o1,o2,o3;\n` + CLIPGLSL + ALIVEGLSL + `void main(){ int id=int(iid),s=uBase+gl_InstanceID,b=gl_VertexID; ivec2 i=ivec2(id%${PW},id/${PW}); vec4 a1=texelFetch(tP1,i,0),a2=texelFetch(tP2,i,0),b1=texelFetch(tQ1,i,0),b2=texelFetch(tQ2,i,0); float sd=texelFetch(tInst,ivec2((id*2)%${IW}+1,(id*2)/${IW}),0).w; gl_PointSize=1.; gl_Position=vec4((vec2(float((s%16)*${NB}+b),float(s/16))+.5)/vec2(${PALW}.,uRows)*2.-1.,0.,1.);
      vec4 q; vec3 p; Alive al=alive(a1,a2,uAct,sd); bone(b,a1,a2,uAct,sd,q,p); live(al,b,q,p); o0=q; o1=vec4(p,1.); if(b1.x>0.){ al=alive(b1,b2,uActP,sd); bone(b,b1,b2,uActP,sd,q,p); live(al,b,q,p); } o2=q; o3=vec4(p,1.); }`,
      fragmentShader: GLSL + `flat in vec4 o0,o1,o2,o3; layout(location=0) out vec4 c0; layout(location=1) out vec4 c1; layout(location=2) out vec4 c2; layout(location=3) out vec4 c3; void main(){ c0=o0; c1=o1; c2=o2; c3=o3; }` })); m.frustumCulled = false; palScene.add(m);
    const pt = new THREE.Points(ptGeo, new THREE.ShaderMaterial({ ...o, vertexShader: GLSL + `in float iid; uniform int uBase; uniform vec2 uSize; flat out float v; void main(){ int id=int(iid),s=uBase+gl_InstanceID; v=float(s+1); gl_PointSize=1.; gl_Position=vec4((vec2(float(id%${PW}),float(id/${PW}))+.5)/uSize*2.-1.,0.,1.); }`, fragmentShader: GLSL + 'flat in float v; out vec4 o; void main(){ o=vec4(v); }' })); pt.frustumCulled = false; ptScene.add(pt); }
  T.palReset = () => { palF++; palN = 0; palK = 0; };
  T.palette = (sh, again) => { const h = P2[0].height; if (!slotRT || slotRT.height !== h) { slotRT?.dispose(); slotRT = new THREE.WebGLRenderTarget(PW, h, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false }); TU.tSlot.value = slotRT.texture; palU.uSize.value.set(PW, h); stamp = new Int32Array(PW * h); }
    let B = palBuf[palK] ??= new THREE.InstancedBufferAttribute(new Float32Array(2048), 1).setUsage(THREE.DynamicDrawUsage), A = B.array, n = 0;
    const add = (a, m) => { for (let i = 0; i < m; i++) { const id = a[i] | 0; if (stamp[id] === palF) continue; stamp[id] = palF; if (n >= A.length) { const N = new Float32Array(A.length * 2); N.set(A); A = N; } A[n++] = id; } };
    for (const t of meshes) if ((t.l ?? 1) < 2) { const b = t.buf[sh.view]; if (b?.n) add(b.a.array, b.n); } if (sh.main) for (const h of [...HM, ...NEAR.values()]) if (h?.n) add(h.a.array, h.n);
    if (!n) return; if (palN + n > PALN) { palGrow((palN + n) * 1.25); T.palReset(); if (!again) return T.palette(sh, true); } if (A !== B.array) B = palBuf[palK] = new THREE.InstancedBufferAttribute(A, 1).setUsage(THREE.DynamicDrawUsage); palK++; B.clearUpdateRanges(); B.addUpdateRange(0, n); B.needsUpdate = true;
    const r = eng.r, o = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; palU.uBase.value = palN; for (const g of [ptGeo, palGeo]) { g.setAttribute('iid', B); g._maxInstanceCount = undefined; } ptGeo.instanceCount = n; palGeo.instanceCount = n;
    r.setRenderTarget(slotRT); r.render(ptScene, palCam); r.setRenderTarget(palRT); r.render(palScene, palCam); palN += n; r.autoClear = ac; r.setRenderTarget(o); };
  T.lod = (view, cam, bias) => {""")
i=t.t.index("if (sh < 0) T.seen = seen; for (const t of meshes) {"); j=t.t.index("b.a.needsUpdate = true; } };",i); k=j+len("b.a.needsUpdate = true; }"); t.t=t.t[:k]+" T.palette({ view, main: sh < 0 });"+t.t[k:]
t.R("T.runPose = (r, dt = 0, rate = 0) => { const u = pose.u;","T.runPose = (r, dt = 0, rate = 0) => { T.palReset(); const u = pose.u;")
t.save()
