// 火縄銃の煙。近くの発砲を、どれも同じ立体の煙で描く。一発＝筒先の細い噴流と、その数m先にできるかたまり、火皿から真上へ立つ煙。
// かたまりの濃さは「煙の量 ÷ 体積」。膨らんだ分だけ薄くなる。半分の解像度に描き、奥行きを見て拡大する。TAA がざらつきを均す
import * as THREE from 'three';
import { T_FIRE } from './motion.js';
const MAX = 96, LIFE = 11, FAR = 130; // 発数の上限、寿命(秒)、これより遠い発砲は troops.js の板で描く
// 構えごとの筒先（前、上、仰角）。troops.js の muzzle() と同じ値
export function makePlumes({ eng, U, GLSL, heightAt, state, CL, agents }) {
  const GUN = new Map([['teppo', 1.29, 1.53, .015], ['zShot', 1.50, 1.0, .015], ['nShot', 1.50, 1.185, .03], ['uShot', 1.24, 1.70, .5], ['vShot', 1.44, 1.22, .45]].map(([k, f, u, e]) => [CL[k], [f, u, e]]));
  const P = { list: [], ids: new Set(), n: 0 }, g = new THREE.InstancedBufferGeometry(), box = new THREE.BoxGeometry(1, 1, 1); g.index = box.index; g.setAttribute('position', box.attributes.position);
  const at = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2 * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }, iP = at('iP'), iD = at('iD'); g.instanceCount = 0;
  const SM = `const vec3 WIND=vec3(.85,0.,.27);
    float R0(float t,float s,float pan){ return pan>.5?.09+.20*(1.-exp(-t*3.))+.21*sqrt(t):(.16+.50*(1.-exp(-t*7.))+(.34+.10*s)*sqrt(t)); }
    // かたまりの中心。勢いは空気に押されてすぐ死に、あとは風と、熱でわずかに昇る分だけ動く
    vec3 C0(vec3 m,vec3 d,float t,float s,float pan){ float w=t-(1.-exp(-t*1.1))/1.1; vec3 dr=WIND*w+vec3(sin(s*40.)*.10,.16+.10*s,cos(s*31.)*.10)*w; return pan>.5?m+vec3(0.,(1.05+.5*s)*(1.-exp(-t*1.9)),0.)-d*.10*(1.-exp(-t*3.))+dr:m+d*(2.1+1.5*s)*(1.-exp(-t*(5.5+2.*s)))+dr; }
  `;
  const uS = { uSR: { value: new THREE.Vector2() }, tDepth: eng.depthU, tVolT: eng.volU, uFwd: { value: new THREE.Vector3() }, uK: { value: 1 } };
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, ...uS },
    vertexShader: GLSL + SM + `in vec4 iP,iD; flat out vec3 c,m,d,lo,hi; flat out vec4 k; void main(){ float pan=step(1.5,iD.w),s=iD.w-2.*pan,t=iP.w; d=iD.xyz; m=iP.xyz; c=C0(m,d,t,s,pan); float R=R0(t,s,pan); k=vec4(t,R,s,pan); vec3 q=mix(m,c,smoothstep(.9,2.0,t)); vec3 e=vec3(1.62,1.50,1.62)*R; lo=min(c-e,q-.30); hi=max(c+e,q+.30); if(pan>.5) lo.y=min(lo.y,mix(m.y,c.y-e.y,smoothstep(1.5,3.5,t))); gl_Position=projectionMatrix*viewMatrix*vec4(mix(lo,hi,position+.5),1.); }`,
    fragmentShader: GLSL + SM + `flat in vec3 c,m,d,lo,hi; flat in vec4 k; out vec4 o; uniform sampler2D tDepth,tVolT; uniform sampler3D uNoise; uniform vec2 uSR,uNearFar; uniform vec3 uCam,uFwd,uSunCol,uSunDir; uniform mat4 uInvVP; uniform float uFrame,uK;
      // 模様は、かたまりと一緒に膨らむ座標で読む。止まった模様の上を煙が滑って見えないように
      vec3 roll(vec3 q){ vec3 ax=k.w>.5?vec3(0.,1.,0.):d; float x=dot(q,ax); vec3 r=q-ax*x; float l=max(length(r),1e-3),a=1.5*(1.-exp(-k.x*1.3))*smoothstep(1.5,.35,length(vec2(x,l-.55))); float X=cos(a)*x+sin(a)*(l-.55),L=.55+cos(a)*(l-.55)-sin(a)*x; return ax*X+r/l*L; }
      float dens(vec3 p,bool fine){ float t=k.x,R=k.y; vec3 q=(p-c)/R; q*=vec3(1.02,mix(.92,1.42,fract(k.z*7.3)),1.02); // 平たい煙と立つ煙
         float r=length(q),e=1.-r;
        // 噴流の名残り：筒先からかたまりへ延びる細い筋。すぐ薄れる（実写では筒先のすぐ前はほとんど空く）
        float jt=-2.; if(t<2.2){ vec3 b=c-m; float L=max(length(b),.05); vec3 bn=b/L; float x=dot(p-m,bn),u=x/L; float y=length(p-m-bn*x),w=(k.w>.5?.05:.035)+(k.w>.5?.10:.20)*smoothstep(0.,1.,u)*min(1.,.35+t); if(u>-.02&&u<1.){ float a=1.-y/w; jt=a>0.?a*smoothstep(-.02,.06,u)*(k.w>.5?1.:mix(.25,1.,smoothstep(.15,.9,u))):max(-2.,a); } }
        if(max(e,jt)<-.55) return 0.;
        vec3 u=roll(q)*(.30+.055*min(t,6.))+k.z*vec3(3.1,7.7,5.3); vec4 n=textureLod(uNoise,u*.62+vec3(0.,-t*.012,0.),0.);
        float s=e*1.30+(n.r-.5)*(1.15+.7*k.z)+(n.b-.5)*1.05-.10-.20*k.z-1.6*smoothstep(1.12,1.55,r); float j=jt*1.1+(n.r-.5)*1.8+(n.b-.5)*.9-.22;
        if(fine&&max(s,j)>-.30){ vec4 h=textureLod(uNoise,u*2.3+n.rgb*.22+vec3(t*.010),0.); float f=(h.b-.5)*.80+(h.g-.5)*.55; if(s<.75){ float h2=textureLod(uNoise,u*6.1+h.rgb*.15,0.).r; f+=(h2-.5)*.42; } s+=f*(1.-.6*clamp(s,0.,1.)); j+=f*1.2; }
        // 量は変わらない：濃さ＝量÷体積。縁ほど空気が混じる
        float M=(k.w>.5?.050:.95)*uK*mix(.40,1.55,fract(k.z*3.7)),V=R*R*R,soft=.22+.05*t; return smoothstep(0.,soft,s)*min(5.,M/V)*(.55+.45*smoothstep(0.,.9,s))+smoothstep(0.,.5,j)*(k.w>.5?2.2:1.5)*uK*exp(-t*2.4); }
      void main(){ vec2 uv=gl_FragCoord.xy/uSR; float z=texture(tDepth,uv).r; vec4 w=uInvVP*vec4(uv*2.-1.,.5,1.); vec3 rd=normalize(w.xyz/w.w-uCam); float ca=max(.05,dot(rd,uFwd)),zz=uNearFar.x*uNearFar.y/(uNearFar.y-z*(uNearFar.y-uNearFar.x));
        vec3 i0=(lo-uCam)/rd,i1=(hi-uCam)/rd,mn=min(i0,i1),mx=max(i0,i1); float s0=max(max(mn.x,mn.y),max(mn.z,.02)),s1=min(min(mx.x,mx.y),min(mx.z,zz/ca)); if(s1<=s0) discard;
        float R=k.y,t=k.x,fade=1.-smoothstep(${(LIFE * .55).toFixed(1)},${LIFE.toFixed(1)},t); int N=int(clamp((s1-s0)/(R*.075),10.,34.)); float ds=(s1-s0)/float(N),jit=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*mod(uFrame,64.),vec2(.06711056,.00583715))));
        float mu=dot(rd,uSunDir),ph=.62*(1.-.36)/pow(1.36-1.2*mu,1.5)+.55; vec3 up=vec3(.78,.94,1.18)*.27,dn=vec3(.52,.44,.30)*.20; vec3 col=vec3(0.); float T=1.,zc=0.,zw=1e-4;
        for(int i=0;i<34;i++){ if(i>=N) break; float x=s0+(float(i)+jit)*ds; vec3 p=uCam+rd*x; float D=dens(p,true)*fade; if(D<.004) continue;
          float od=0.,st=R*.13; vec3 lp=p; for(int j=0;j<4;j++){ lp+=uSunDir*st; od+=dens(lp,false)*st; st*=1.75; } od*=fade;
          // 直射は光路で弱まる。白い煙は中で何度も散らばるので、弱く減る項を足す（雲と同じ考え）
          float hs=clamp((p.y-c.y)/R*.5+.5,0.,1.),in_=1.-.45*clamp(D*R*.30,0.,1.); vec3 li=uSunCol*.150*ph*(.72*exp(-od*1.25)+.28*exp(-od*.24))+mix(dn,up,hs)*in_*(.62+.38*exp(-od*.35));
          li+=vec3(1.,.34,.07)*26.*exp(-t*15.)*exp(-dot(p-m-d*.5,p-m-d*.5)*.9); // 筒先の炎の照り返し
          float al=1.-exp(-D*ds*1.55); col+=T*al*li*vec3(.96,.95,.94); zc+=T*al*x; zw+=T*al; T*=1.-al; if(T<.015){ T=0.; break; } }
        float A=1.-T; if(A<.003) discard; float f=clamp(zc/zw*ca/max(zz,1.),0.,1.); vec4 v=texture(tVolT,uv); float Tf=pow(clamp(v.a,.001,1.),f); col=col*Tf+v.rgb*A*(1.-Tf)/max(.02,1.-v.a)*step(v.a,.985); o=vec4(col,A); }` });
  const mesh = new THREE.Mesh(g, mat), sc = new THREE.Scene(); mesh.frustumCulled = false; sc.add(mesh);
  // 最初の発砲で 100 ms ほど止まるのを防ぐ。r160 は compileAsync の後も、初めて使う時にリンクの結果を同期で問い合わせる。起動中に一度だけ済ませる（?warmPlume=0 で前の動き）
  if (new URLSearchParams(globalThis.location?.search || '').get('warmPlume') !== '0') { P.warmScene = sc; P.warmLocations = () => { eng.r.properties.get(mat).currentProgram?.getUniforms?.(); }; }
  // 仕上げに重ねる一枚。小さい絵の隣り合う4点を、奥行きの近さで重みを付けて混ぜる
  const cu = { tS: { value: null }, tDepth: eng.depthU, uSR: uS.uSR, uRes: U.uRes ?? { value: new THREE.Vector2() } }, quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: cu, vertexShader: 'out vec2 uv0; void main(){ uv0=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `precision highp float; in vec2 uv0; out vec4 o; uniform sampler2D tS,tDepth; uniform vec2 uSR; void main(){ vec2 f=uv0*uSR-.5,i=floor(f); f-=i; float z=1./max(1e-7,1.-textureLod(tDepth,uv0,0.).r); vec4 s=vec4(0.); float w=0.; for(int k=0;k<4;k++){ vec2 g=vec2(k&1,k>>1),q=(i+g+.5)/uSR; float zz=1./max(1e-7,1.-textureLod(tDepth,q,0.).r),a=((k&1)==1?f.x:1.-f.x)*((k>>1)==1?f.y:1.-f.y)/(.02+abs(zz-z)/z)+1e-5; s+=textureLod(tS,q,0.)*a; w+=a; } o=s/w; if(o.a<.002) discard; }` })); quad.frustumCulled = false; quad.renderOrder = -5; quad.visible = false; eng.fx.add(quad);
  P.clear = () => { P.list.length = 0; P.ids.clear(); P.n = 0; g.instanceCount = 0; quad.visible = false; };
  // 毎コマ：撃った兵を見つけて足し、齢を進め、奥から順に並べる。撃った兵の動きが遅回しの間は、煙も同じ遅さで進む
  P.step = (dt, cam) => { const e = cam.position, S = state.scale, L = P.list, by = new Map(L.map((p) => [p.id, p]));
    if (agents().count || agents().stage) for (const a of agents().all()) { const G = a.type === 1 && GUN.get(a.clip); if (!G) continue; const u = a.ct - T_FIRE, p = by.get(a.id); if (p && p.clip === a.clip && a.ct >= p.ct && a.ct - p.ct < .4) { p.adv = a.ct - p.ct; p.ct = a.ct; continue; }
      if (u < 0 || u > 1.2 || a.ex < .9 || a.veil || (p && p.t < 2.5) || Math.hypot(a.x - e.x, a.z - e.z) > FAR) continue; const s = Math.sin(a.yaw), c = Math.cos(a.yaw), l = 1 / Math.hypot(1, G[2]), r = (Math.sin(a.id * 12.9898 + a.ct) * 43758.5453 % 1 + 1) % 1;
      const q = { id: a.id, clip: a.clip, ct: a.ct, t: u, r, x: a.x + (s * G[0] - c * .07) * S, y: heightAt(a.x, a.z) + G[1] * S, z: a.z + (c * G[0] + s * .07) * S, dx: s * l, dy: G[2] * l, dz: c * l }; if (L.length >= MAX) { let o = 0; L.forEach((p, i) => { if (p.t > L[o].t) o = i; }); L.splice(o, 1); } L.push(q); }
    for (let i = L.length - 1; i >= 0; i--) { const p = L[i]; p.t += p.adv ?? dt; p.adv = undefined; if (p.t > LIFE) L.splice(i, 1); }
    P.ids.clear(); const V = []; for (const p of L) { if (p.t < 3.7) P.ids.add(p.id); const D = Math.hypot(p.x - e.x, p.z - e.z); if (D > FAR * 1.4) continue; V.push([p, 0, Math.hypot(p.x + p.dx * 2.6 + .85 * p.t - e.x, p.y - e.y, p.z + p.dz * 2.6 + .27 * p.t - e.z)]); if (p.t < 7 && D < 70) V.push([p, 1, D]); }
    V.sort((a, b) => b[2] - a[2]); V.forEach(([p, pan], i) => { const o = pan ? .8 * S : 0; iP.array.set([p.x - p.dx * o, p.y - p.dy * o + (pan ? .17 * S : 0), p.z - p.dz * o, p.t], i * 4); iD.array.set([p.dx, p.dy, p.dz, Math.min(.999, p.r) + pan * 2], i * 4); });
    P.n = g.instanceCount = V.length; g._maxInstanceCount = undefined; iP.needsUpdate = iD.needsUpdate = true; quad.visible = P.n > 0; };
  P.draw = (r, b, cam) => { if (!P.n) return; cam.getWorldDirection(uS.uFwd.value); uS.uSR.value.set(b.smk.width, b.smk.height); cu.tS.value = b.smk.texture; const c = r.getClearAlpha(); r.setRenderTarget(b.smk); r.setClearColor(0, 0); r.clear(); const ac = r.autoClear; r.autoClear = false; r.render(sc, cam); r.autoClear = ac; r.setClearAlpha(c); };
  P.k = uS.uK; eng.plumes = P; return P;
}
