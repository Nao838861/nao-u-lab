# p242：骨の姿勢を、兵一人につき一度だけ計算する。これまでは頂点一つごとに、骨 1〜2 本ぶんの動きの読み出しと混ぜ合わせ・息や目配りの重ねを、今と一つ前のコマの二回ずつ計算していた。
# 描く前に、映る兵（いちばん細かい二つの段と寄りの兵・馬・毛並み）の 36 本 × 今と前のコマの姿勢を 32bit 浮動小数の表に書き、頂点は表から読むだけにする。式は同じ物を使う。T.setPal(false) で元の描き方
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
t=J('troops')
t.R("vec3 place(vec3 v,vec3 nr,vec4 s1,vec4 s2,float now,float seed,out vec3 n2){ int b0=int(bn.x+.5),b1=int(bn.y+.5); Alive al=alive(s1,s2,now,seed); vec4 q; vec3 p; bone(b0,s1,s2,now,seed,q,p); live(al,b0,q,p);",
"""bool gPrv=false;
#if LOD<2 && !defined(SHADOW) && defined(PAL)
#define UPAL
in float sl; uniform highp sampler2D tB0,tB1,tB2,tB3; // 骨の姿勢の表：向き・位置（今）、向き・位置（一つ前のコマ）
void palB(int b,out vec4 q,out vec3 p){ int s=int(sl); ivec2 c=ivec2((s%56)*${NB}+b,s/56); if(gPrv){ q=texelFetch(tB2,c,0); p=texelFetch(tB3,c,0).xyz; } else { q=texelFetch(tB0,c,0); p=texelFetch(tB1,c,0).xyz; } }
#endif
vec3 place(vec3 v,vec3 nr,vec4 s1,vec4 s2,float now,float seed,out vec3 n2){ int b0=int(bn.x+.5),b1=int(bn.y+.5); vec4 q; vec3 p;
  #ifdef UPAL
  palB(b0,q,p);
  #else
  Alive al=alive(s1,s2,now,seed); bone(b0,s1,s2,now,seed,q,p); live(al,b0,q,p);
  #endif
 """)
t.R("if(bn.z>.002){ bone(b1,s1,s2,now,seed,q,p); live(al,b1,q,p); r=mix(","""if(bn.z>.002){
  #ifdef UPAL
  palB(b1,q,p);
  #else
  bone(b1,s1,s2,now,seed,q,p); live(al,b1,q,p);
  #endif
  r=mix(""")
t.R("vec3 dn; vec3 lq=place(p,n,q1,q2,uActP,seed,dn)*S*bw;","vec3 dn; gPrv=true; vec3 lq=place(p,n,q1,q2,uActP,seed,dn)*S*bw; gPrv=false;")
t.R("uniforms: TU, defines: { LOD }, side","uniforms: TU, defines: LOD < 2 ? { LOD, PAL: 1 } : { LOD }, side")
t.R("defines: { LOD: 0, HERO: 1 }","defines: { LOD: 0, HERO: 1, PAL: 1 }")
t.R("defines: { LOD: 0, FUR: 1 }","defines: { LOD: 0, FUR: 1, PAL: 1 }")
t.R("tClip: { value: tex(K.data,","tB0: { value: null }, tB1: { value: null }, tB2: { value: null }, tB3: { value: null }, tClip: { value: tex(K.data,")
t.R("  let KIT = null, tick = 0;","""  // ── 骨の姿勢の表。横に 56 人、一人 36 画素。描く形ごとに、入れる行をあらかじめ取っておく ──
  const PAL = T.pal = { on: true, of: new Map(), rt: null, scene: new THREE.Scene(), n: 0, cap: 0 }, palQ = new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0]), 3), palCam = new THREE.Camera();
  PAL.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, side: THREE.DoubleSide, defines: { LOD: 0 }, uniforms: { ...TU, uPS: { value: new THREE.Vector2(1, 1) } }, vertexShader: `in float iid,sl; uniform sampler2D tInst,tP1,tP2,tQ1,tQ2; uniform vec2 uPS; flat out vec4 a1,a2,b1,b2; flat out float vs;
    void main(){ int id=int(iid),s=int(sl); ivec2 pi=ivec2(id%${PW},id/${PW}); a1=texelFetch(tP1,pi,0); a2=texelFetch(tP2,pi,0); b1=texelFetch(tQ1,pi,0); b2=texelFetch(tQ2,pi,0); vs=texelFetch(tInst,ivec2((id*2)%${IW}+1,(id*2)/${IW}),0).w; gl_Position=vec4((vec2(float(s%56)*${F1(NB)},float(s/56))+position.xy*vec2(${F1(NB)},1.))/uPS*2.-1.,0.,1.); if(a1.x<=0.) gl_Position=vec4(0,0,-9,1); }`,
    fragmentShader: `uniform float uAct,uActP; flat in vec4 a1,a2,b1,b2; flat in float vs; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
${CLIPGLSL}${TROOP_VS.slice(TROOP_VS.indexOf('vec4 qmul('), TROOP_VS.indexOf('bool gPrv='))}
    void main(){ int b=int(gl_FragCoord.x)%${NB}; vec4 q; vec3 p; bone(b,a1,a2,uAct,vs,q,p); live(alive(a1,a2,uAct,vs),b,q,p); o0=q; o1=vec4(p,1.); bone(b,b1,b2,uActP,vs,q,p); live(alive(b1,b2,uActP,vs),b,q,p); o2=q; o3=vec4(p,1.); }` });
T.setPal = (v) => { PAL.on = v; const A = PAL.alt ??= new Map([mats[0], mats[1], matH, matF].map((m) => { const c = m.clone(); c.uniforms = m.uniforms; c.userData = m.userData; delete c.defines.PAL; return [m, c]; })), B = v ? new Map([...A].map(([a, b]) => [b, a])) : A; scene.traverse((o) => { const q = o.isMesh && B.get(o.material); if (q) o.material = q; }); };
  const palette = () => { if (!PAL.on) return; const L = []; for (const h of [...HM, ...NEAR.values(), ...FUR]) if (h?.n) L.push([h.m, h.a, h.n]); for (const t of meshes) { const b = t.buf.main; if (b?.n && !(t.l > 1)) L.push([t.m, b.a, b.n]); }
    let grow = false; for (const [m, , n] of L) { let e = PAL.of.get(m); if (!e) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', palQ); e = { cap: 0, base: 0, pm: new THREE.Mesh(g, PAL.mat) }; e.pm.frustumCulled = false; PAL.scene.add(e.pm); PAL.of.set(m, e); } if (n > e.cap) { e.cap = Math.max(32, 2 ** Math.ceil(Math.log2(n))); grow = true; } }
    if (grow) { let o = 0; for (const [m, e] of PAL.of) { if (!m.parent) { PAL.scene.remove(e.pm); e.pm.geometry.dispose(); PAL.of.delete(m); continue; } if (e.sl?.count !== e.cap) e.sl = new THREE.InstancedBufferAttribute(new Float32Array(e.cap), 1); if (e.base !== o || !e.sl.array[1]) { for (let i = 0; i < e.cap; i++) e.sl.array[i] = o + i; e.sl.needsUpdate = true; } e.base = o; m.geometry.setAttribute('sl', e.sl); e.pm.geometry.setAttribute('sl', e.sl); o += e.cap; }
      const h = Math.ceil(o / 56); if (!(PAL.rt?.height >= h)) { PAL.rt?.dispose(); PAL.rt = new THREE.WebGLMultipleRenderTargets(${NB} * 56, h + 8, 4, { depthBuffer: false }); PAL.rt.texture.forEach((x, i) => { x.type = THREE.FloatType; x.format = THREE.RGBAFormat; x.minFilter = x.magFilter = THREE.NearestFilter; x.generateMipmaps = false; TU['tB' + i].value = x; }); PAL.mat.uniforms.uPS.value.set(${NB} * 56, h + 8); } PAL.cap = o; }
    for (const e of PAL.of.values()) e.pm.visible = false; PAL.n = 0; for (const [m, a, n] of L) { const { pm } = PAL.of.get(m), g = pm.geometry; g.setAttribute('iid', a); g._maxInstanceCount = undefined; g.instanceCount = n; pm.visible = true; PAL.n += n; }
    const r = eng.r, o = r.getRenderTarget(); r.setRenderTarget(PAL.rt); r.render(PAL.scene, palCam); r.setRenderTarget(o); };
  let KIT = null, tick = 0;""".replace('${NB} * 56','NB * 56'))
t.R("if (b.hi > b.lo) sendPart(b.a, b.lo, b.hi); } };","if (b.hi > b.lo) sendPart(b.a, b.lo, b.hi); } if (sh < 0) palette(); };")
t.save()
