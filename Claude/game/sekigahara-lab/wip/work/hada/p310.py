# p310：肌のシェーダー（拡散の散乱・透過・二重の鏡面・部位の色・目）。頭の形・髪・顔立ち・頂点色には触らない
import sys; sys.path.insert(0, sys.argv[1] if len(sys.argv) > 1 else 'D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai')
from ed import J
e = J('engine')
# ── 共有の定数。各項は 0〜1 で切れる ──
e.R("  uThin: { value: 1 },", """  uHada: { value: new THREE.Vector4(1, 1, 1, 1) }, uHada2: { value: new THREE.Vector4(1, 1, 1, 1.6) }, uHadaL: { value: 1 }, // 肌。uHada：(散乱, 透過, 鏡面, 部位の色)、uHada2：(毛穴と皺, 目, 散乱の幅の倍率, 人の大きさの倍率)
  uThin: { value: 1 },""")
e.R("uniform vec4 uFilm;\nfloat sat(", "uniform vec4 uFilm,uHada,uHada2; uniform float uHadaL;\nfloat sat(")
for k, n in (('light', 0), ('high', 11), ('ultra', 17), ('insane', 25)):
    a = {'light': "dof: 0,  treeStep: 13.5", 'high': "dof: 24, treeStep: 10", 'ultra': "dof: 40, treeStep: 8", 'insane': "dof: 64, treeStep: 8"}[k]; e.R(a + ' }', a + f', hada: {n} }}')
# ── 肌の散乱のパス ──
e.R("// 視錐の区間を球で囲み", r"""// 肌の散乱：Burley の正規化拡散を一次元に射影した核で、画面の二方向へ順にぼかす。対象は肌の画素の拡散照明だけ（鏡面と地の色はぼかさない）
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

// 視錐の区間を球で囲み""")
# ── 照明 ──
e.R("uniform int uView; uniform float uAOon;\n", """uniform int uView; uniform float uAOon;
#ifdef HADA
layout(location=1) out vec4 oE; uniform vec2 uHadaP;
#endif
// 薄い肉を抜ける光：exp(-σtr t)。σtr は散乱と吸収の係数から出した実効の減衰（1/mm）
vec3 nuke(float t){ return exp(-vec3(.272,.732,1.465)*t); }
float ggx2(float nh,float nv,float nl,float ro){ float a=ro*ro,a2=a*a,q=nh*nh*(a2-1.)+1.,k=a*.5; return a2/(PI*q*q+1e-6)*.25/((nv*(1.-k)+k)*(nl*(1.-k)+k)+1e-4); }
""")
e.R("void main(){\n  float d=textureLod(tDepth,vUv,0.).r; vec3 P=worldPos(vUv,min(d,.999999)),V=normalize(uCam-P); vec3 c;", "void main(){\n  float d=textureLod(tDepth,vUv,0.).r; vec3 P=worldPos(vUv,min(d,.999999)),V=normalize(uCam-P); float fk=uHadaL*(.05+.95*smoothstep(.10,.42,uSunDir.y)); /* 日が低い時は、もともと暗いので補助光を残す */ vec3 c,spc=vec3(0),kE=vec3(0); float kZ=1000.;")
e.R("me=a.a,tr=e.z,", "me=skin?0.:a.a,thk=a.a*40.,tr=e.z,")
e.R("vec3 F0=mix(vec3(water?.02:.04),alb,me)", "vec3 F0=mix(vec3(water?.02:skin?mix(.04,.028,uHada.z):.04),alb,me)")
e.R("""vec3 w3=vec3(.27,.14,.09),q=""", """float kS=0.;
      #ifdef HADA
      kS=uHada.x*smoothstep(3.,9.,uHadaP.x*6.*uHada2.z/dist);
      #endif
      vec3 w3=mix(vec3(.27,.14,.09),vec3(.12,.05,.035),kS),q=""")
e.R("vec3(.76,.95,1.)),.85); c=", "mix(vec3(.76,.95,1.),vec3(.92,.99,1.),kS)),.85); c=")
e.R("c+=(min(D*G,30.)*.72+min(D2*G,30.)*.20)*F*.8*uSunCol*sh*max(nl,0.)*su; }", """vec3 old=(min(D*G,30.)*.72+min(D2*G,30.)*.20)*F*.8,nw=(min(ggx2(nh,nv,max(nl,0.),min(ro*1.12,1.)),30.)*.80+min(ggx2(nh,nv,max(nl,0.),ro*.62),30.)*.20)*F; spc=mix(old,nw,uHada.z)*uSunCol*sh*max(nl,0.)*su; c+=spc;
      if(thk<22.&&nl<.35&&uHada.y>0.){ /* 透過：影を読む点を、光の側へ肉を抜けた先に置く */ float so=shadowPCSS(P+L*(thk*.001*uHada2.w+uShInfo[0].x*2.5),L,L,rnd,4); if(so>.01) c+=dif/PI*uSunCol*nuke(thk)*vec3(1.,.82,.7)*so*cloudShadow(P,L)*sat(.35-nl)/1.35*1.6*smoothstep(-.05,.55,dot(-V,L))*uHada.y*su; } }""")
e.R("aoc=mix(vec3(ao),1.-(1.-ao)*(1.-alb*.7),.6);", "aoc=mix(vec3(ao),1.-(1.-ao)*(1.-alb*.7),.6); if(skin) aoc=mix(aoc,pow(vec3(max(ao,.02)),vec3(.78,.96,1.04)),.7*uHada.w); /* くぼみは、まわりの肌で跳ね返った光で赤みへ */ if(skin) am*=mix(1.,1.02*(.70+.30*ao),fk); /* 補助光と空の光を抑え、日の当たる側との差を付ける */ vec3 c0=c;")
e.R("if(leaf) eb*=.35; c+=env*eb*mix(ao*ao,1.,water?.8:0.)*(1.-ro*.75);", "if(leaf) eb*=.35; vec3 es=env*eb*mix(ao*ao,1.,water?.8:0.)*(1.-ro*.75); c+=es; if(skin) spc+=es;")
e.R("c+=dif/PI*fl*w*w*(.45+.55*ao)+fl*F0*.05*pow(sat(dot(N,normalize(q+V))),24.)*(1.-ro); }", "vec3 fs=fl*F0*.05*pow(sat(dot(N,normalize(q+V))),24.)*(1.-ro); if(skin) spc+=fs; c+=dif/PI*fl*w*w*(.45+.55*ao)*(skin?mix(1.,.80*(.45+.55*ao),fk):1.)+fs; }")
e.R("    c+=alb*e.w;\n", "    c+=alb*e.w;\n    if(skin){ kE=max(c-spc,0.)/max(alb,.002);\n      #ifdef HADA\n      kZ=dist-uHadaP.y;\n      #endif\n    }\n")
e.R("  o=vec4(max(c,0.),1.);\n}`;\n\nconst TAA_FS", "  o=vec4(max(c,0.),1.);\n  #ifdef HADA\n  oE=vec4(min(kE*v.a,vec3(500.)),kZ);\n  #endif\n}`;\n\nconst TAA_FS")
e.t = e.t.replace(" vec3 c0=c;", "", 1)
# ── 仕組み ──
e.R("      taa: new Pass(TAA_FS,", """      lightS: new Pass(LIGHT_FS, { tDepth: T(), tG0: T(), tG1: T(), tG2: T(), tAO: T(), tVol: T(), uVolRes: T(new THREE.Vector2()), uView: T(0), uAOon: T(1), uHadaP: T(new THREE.Vector2()) }, { defines: { TAPS: 12, CONTACT: 12, HADA: 1 } }),
      hadaH: this.hadaPass(17, 0), hadaV: this.hadaPass(17, 1),
      taa: new Pass(TAA_FS,""")
e.R("  setQuality(q) {", """  hadaPass(n, last) { const T = (v = null) => ({ value: v }), p = new Pass(HADA_FS, { tE: T(), tE0: T(), tG0: T(), tG1: T(), uK: T(hadaKernel(n)), uDir: T(new THREE.Vector2()), uZ0: T(0), uLast: T(last) }, { defines: { HN: n }, blending: last ? THREE.CustomBlending : undefined });
    if (last) Object.assign(p.mat, { blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }); p.mat.vertexShader = TILE_VS; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 64 * 36; p.scene.children[0].geometry = g; return p; }
  /** 肌の散乱を動かすか。いちばん近い作り込んだ人の、散乱の幅（6mm）が画面で 3 画素を超える時だけ */
  hadaOn(b, cam) { const n = this.Q.hada, z = this.skinZ ?? Infinity, S = U.uHada2.value.w, px = .001 * S * b.h / (2 * Math.tan(cam.fov * Math.PI / 360)), on = !!n && this.view === 0 && U.uHada.value.x > 0 && b === this.b && px * HADA_R * U.uHada2.value.z / z > 3; this.hadaPx = px; if (!on) return false;
    if (!b.mr) { const r = this.r, m = b.mr = new THREE.WebGLMultipleRenderTargets(b.w, b.h, 2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false }); m.texture[0] = b.hdr.texture; Object.assign(m.texture[1], { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); b.hs = rt(b.w, b.h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); r.setRenderTarget(b.hdr); r.setRenderTarget(m); }
    for (const k of ['hadaH', 'hadaV']) if (this.p[k].mat.defines.HN !== n) { this.p[k].define({ HN: n }); this.p[k].u.uK.value = hadaKernel(n); } return true; }
  hada(b) { const r = this.r, p = this.p, a = this.frame % 8 / 8 * Math.PI / 2, k = this.hadaPx * U.uHada2.value.z, c = Math.cos(a) * k, s = Math.sin(a) * k, z0 = p.lightS.u.uHadaP.value.y; // 二方向の組を毎コマ回し、十字の癖を時間方向の積算で消す
    const go = (P, src, x, y, out, clear) => { const u = P.u; u.tE.value = src; u.tE0.value = b.mr.texture[1]; u.tG0.value = b.gb.texture[0]; u.tG1.value = b.gb.texture[1]; u.uDir.value.set(x, y); u.uZ0.value = z0; r.setRenderTarget(out); r.autoClear = false; if (clear) { r.setClearColor(0, 1000); r.clear(true, false, false); } r.render(P.scene, fsCam); r.autoClear = true; };
    go(p.hadaH, b.mr.texture[1], c, s, b.hs, true); /* 前のコマの肌が残らないよう、肌以外の印で消してから書く */ go(p.hadaV, b.hs.texture, -s, c, b.hdr, false); r.setClearColor(0, 0); }
  setQuality(q) {""")
e.R("[b.ao, b.vol, b.hdr, ...b.hist,", "if (b.mr) { b.mr.dispose(); b.hs.dispose(); } [b.ao, b.vol, b.hdr, ...b.hist,")
e.R("this.p.light.define({ TAPS: Q.taps, CONTACT: Q.contact });", "for (const k of ['light', 'lightS']) this.p[k].define({ TAPS: Q.taps, CONTACT: Q.contact });")
e.R("    u = p.light.u; u.tDepth.value", "    const sk = this.hadaOn(b, cam), pl = sk ? p.lightS : p.light; if (sk) pl.u.uHadaP.value.set(this.hadaPx, this.skinZ); u = pl.u; u.tDepth.value")
e.R("u.uView.value = this.view; p.light.run(r, b.hdr);", "u.uView.value = this.view; pl.run(r, sk ? b.mr : b.hdr); if (sk) this.hada(b); this.hadaRan = sk;")
e.save()

t = J('troops')
t.R("HS.add(id); if (w < 16) HF.set(id, w);", "HS.add(id); if (t !== 4) skinZ = Math.min(skinZ, Math.hypot(d, e0.y - heightAt(e0.x, e0.z) - 2.2)); if (w < 16) HF.set(id, w);")
t.R("    lodCorpses(view, sh, e, A);\n", "    lodCorpses(view, sh, e, A); let skinZ = Infinity; // いちばん近い、作り込んだ人までの距離。肌の散乱を動かすかを決める\n")
t.R("const k = T.prepKit(q.who), v = q.s", "skinZ = Math.min(skinZ, Math.hypot(q.x - e.x, sp.center.y - 3.5 - e.y, q.z - e.z)); const k = T.prepKit(q.who), v = q.s")
t.R("T.heroN = HS.size;\n", "T.heroN = HS.size; if (sh < 0) { eng.skinZ = Math.max(.4, skinZ - .5); U.uHada2.value.w = state.scale; }\n")
# ── 肌の質感（G バッファ） ──
t.R("void main(){ float cls=0.; float dq=ign(", """float hG(float a,float b,float c){ a=(a-b)/c; return exp(-a*a); }
// 毛穴：約1.2mm 間隔の升に一つずつ、ずらして置く。q は mm
float poreH(vec2 q){ q/=1.2; vec2 i=floor(q),f=q-i; float h=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),r=hash22(i+g+71.),d=g+.15+.7*r-f; h=max(h,smoothstep(.34,.04,length(d*vec2(1.25,.9)))*(.35+.65*fract(r.x*7.3))); } return h; }
void main(){ float cls=0.; float dq=ign(""")
t.R("n=bumpN(n,(po*.00034+wr*.00046+h*.0012)*(1.-sat(length(dFdx(vwp))/.0030)));", "wr=mix(wr,.5,uHada2.x); n=bumpN(n,((po*.00034+wr*.00046)*(1.-uHada2.x)+h*.0012*(1.-.30*uHada2.x))*(1.-sat(length(dFdx(vwp))/.0030)));")
a = "c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.86); c*=mix(vec3(.97,1.,1.02),vec3(1.10,.94,.92),smoothstep(.40,.75,h))*(.93+.14*wr); } }"
t.R('else if(gl>.225){ cls=2.; float g=texture(tGrain,vl.xy*17.+vl.z*9.).g,h=texture(tGrain,vl.xy*3.1+vm.x*5.).b;', 'else if(gl>.225){ cls=2.; float g=texture(tGrain,vl.xy*17.+vl.z*9.).g,h=texture(tGrain,(uHada2.x>.5?vec2(vl.y>1.40?atan(vl.x,vl.z+.03)*.098:vl.x+vl.z,vl.y):vl.xy)*3.1+vm.x*5.).b; /* 横顔で横すじに伸びないよう、頭は円筒に沿って貼る */')
t.R('(.90+.18*g)*(.90+.20*h); c=mix(c,c*vec3(.62,.52,.44),.45*', 'mix(1.,(.90+.18*g)*(.90+.20*h)*mix(1.,.985,uHada.w),1.-.75*uHada.w)*mix(1.,.98,uHada.w); c=mix(c,c*vec3(.62,.52,.44),(.45-.38*uHada.w)*')
t.R('vec3(.97,1.,1.02),vec3(1.10,.94,.92),smoothstep(.40,.75,h)', 'vec3(.97,1.,1.02),mix(vec3(1.10,.94,.92),vec3(.985,1.,1.01),uHada.w),smoothstep(.40,.75,h)')
a = a.replace('vec3(1.10,.94,.92)', 'mix(vec3(1.10,.94,.92),vec3(.985,1.,1.01),uHada.w)')
t.R(a, a[:-1] + r"""
      { // 部位ごとの艶・毛穴・色・厚み。vl は骨を動かす前の体の座標（m、実寸）
        float X=abs(vl.x),Y=vl.y,Z=vl.z,lp=max(length(dFdx(vl)),length(dFdy(vl)))*1000.; bool hd=Y>1.425&&length(vl-vec3(0.,1.54,-.01))<.155; float fr=hd?smoothstep(.02,.06,Z):0.,po=texture(tGrain,vl.xy*41.+vl.z*37.).r,lo=.5+.25*(sin(vl.x*83.+2.*sin(vl.y*61.)+vm.x*40.)+sin(vl.y*97.+vl.z*71.+1.7*sin(vl.x*53.))); /* 数cmのまだら */
        float nose=fr*hG(X,0.,.015)*smoothstep(1.492,1.500,Y)*smoothstep(1.552,1.530,Y),brow=fr*smoothstep(1.566,1.580,Y)*smoothstep(.064,.030,X),chin=fr*hG(X,0.,.018)*hG(Y,1.449,.011),cheek=fr*hG(X,.046,.018)*hG(Y,1.508,.017),lip,ear; if(lord){ lip=hd?sat(vu.x):0.; ear=hd?sat(-vu.x):0.; } else { lip=fr*step(1.466,Y)*step(Y,1.487)*smoothstep(.026,.021,X)*step(.075,Z); ear=hd?smoothstep(.0800,.0850,X)*smoothstep(1.482,1.492,Y)*smoothstep(1.578,1.568,Y):0.; } float eyeb=fr*hG(X,.031,.017)*hG(Y,1.5275,.0055);
        // 艶：額・鼻筋・顎の先は皮脂、頬は控えめ、唇は濡れ。汗は低い周波数の切れ間にだけ
        float oil=max(max(nose*.95,brow*.75),chin*.45)*(.55+.9*g),swt=(brow+nose*.6+cheek*.35)*smoothstep(.56,.72,lo); float r2=(hd?.60:.62)+.05*cheek-.17*oil-.12*swt-.18*lip+.10*(g-.5); ro=mix(ro,clamp(r2,.30,.80),uHada.z);
        // 毛穴と皮膚の溝。画素より細かくなったら、傾きのばらつきを粗さへ移す
        float pd=(hd?.35+.65*max(nose,cheek)+.2*brow:.35)*(1.-lip),pw=1.-smoothstep(.18,.55,lp); vec2 pq=hd?vec2(atan(vl.x,vl.z+.03)*98.,Y*1000.):vec2((X+Z)*900.,(Y+Z*.4)*1000.);
        if(pw*uHada2.x>.01){ float hh=-poreH(pq)*pd*.000078; hh+=(texture(tGrain,pq*vec2(.021,.034)).r-.5)*.00010+lip*sin(vl.x*3300.+2.*sin(vl.x*900.))*.000045; n=bumpN(n,hh*uHada2.x*pw*1.6); } ro=mix(ro,pow(pow(ro,4.)+.020*pd*(1.-pw),.25),uHada2.x);
        // 色：頬・鼻先・耳の血色、目の下、髭剃り跡、日焼け。明るさはほぼ変えず、色相だけを低い周波数で動かす
        float red=max(lord&&hd?sat(-vu.y)*.45:max(cheek*.75,fr*hG(X,0.,.016)*hG(Y,1.507,.013)*.85),ear*.9)*(.65+.7*lo),jaw=lord?(hd?sat(vu.y):0.):hd?smoothstep(1.502,1.480,Y-.02*smoothstep(.05,.075,X))*smoothstep(1.422,1.438,Y)*smoothstep(-.005,.012,Z)*(1.-lip):0.,tan1=(lord?.4:1.)*fr*smoothstep(1.500,1.560,Y)*(1.-eyeb);
        vec3 k=mix(vec3(1.),vec3(1.06,.92,.92),red*.6); k*=mix(vec3(1.),vec3(.88,.84,.92),eyeb*.55); k*=mix(vec3(1.),vec3(.86,.93,.99),jaw*.42); k*=mix(vec3(1.02,1.01,1.),vec3(.95,.90,.84),tan1*.6); k*=mix(vec3(1.03,.99,.97),vec3(.97,1.,1.02),lo); k*=lord?vec3(1.03,.93,.76):vec3(.96,.87,.74); c*=mix(vec3(1.),k,uHada.w);
        // 厚み(mm)。頭の三角形へ光線を飛ばして測った値（耳 4.5〜8、小鼻 4〜6）に合わせる。指は面の曲がりから
        float th=40.; if(ear>0.) th=mix(40.,mix(8.5,4.8,smoothstep(.083,.090,X)),smoothstep(.15,.7,ear)); float ala=fr*hG(X,.0145,.0065)*hG(Y,1.496,.006); th=min(th,mix(40.,11.,smoothstep(.25,.8,ala)));
        if(!hd){ vec3 vnn=normalize(vn); float cu=length(dFdx(vnn))/max(length(dFdx(vl))*1000.,1e-4); th=min(th,clamp(2./max(cu,.02),9.,40.)); } me=th/40.; } }""")
# ── 目：角膜のふくらみで映り込みを点に寄せ、上まぶたの柔らかい影と目頭・目尻の赤みを足す（馬の目は除く） ──
t.R("else if(gl>.42){ ro=.10; }", """else if(gl>.42){ ro=.10; if(uHada2.y>0.&&vl.y<1.60&&vl.y>1.50&&vl.z>.04){ vec2 q=vec2(abs(vl.x)-.0317,vl.y-1.545); float r=length(q); n=bumpN(n,uHada2.y*.0019*max(0.,1.-r*r/.0000436)*(1.-sat(length(dFdx(vwp))/.0025))); float up=smoothstep(-.0005,.0062,q.y); c*=mix(vec3(1.),vec3(.52,.46,.46),up*uHada2.y); c*=mix(vec3(1.),vec3(1.,.80,.76),smoothstep(.0065,.0125,abs(q.x))*uHada2.y); c*=mix(1.,.72,uHada2.y); ro=mix(.10,.075,uHada2.y); } }""")
t.save()
