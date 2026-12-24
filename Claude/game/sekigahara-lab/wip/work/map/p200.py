# 地図の端を広げる：南へ 2,650m 継ぎ足し、その外は実際の地形の遠景にする（data/outer.js, js/outer.js, tools/bake_outer.py）
import sys, os, shutil; S=sys.argv[1]; sys.path.insert(0,S)
from ed import *
P=os.path.join(S,'p200_files')
for r,_,fs in os.walk(P):
    for f in fs:
        s=os.path.join(r,f); d=os.path.relpath(s,P); os.makedirs(os.path.dirname(d) or '.',exist_ok=True); shutil.copyfile(s,d)
def nl(o,t): return t.replace('\n','\r\n') if '\r\n' in o.t else t
# ── index.html
h=F('site/index.html'); h.R('<script src="data/trees.js"></script>',nl(h,'<script src="data/trees.js"></script>\n<script src="data/outer.js"></script>')).save()
# ── main.js：外側の高さだけを outer.js に任せる。中の式は変えない
j=J('main')
j.R("import { makeWorld, rand } from './world.js';",nl(j,"import { makeWorld, rand } from './world.js';\nimport { makeOuter } from './outer.js';"))
j.R("function heightAt(x, z) {",nl(j,"const OUTER = makeOuter({ M, DEM }); // 地図の外側（data/outer.js）。原点と縮尺は今のまま\nfunction heightAt(x, z) {\n  if (Math.abs(x) > SX / 2 || Math.abs(z) > SY / 2) return OUTER.heightAt(x, z);"))
j.R("makeWorld({ renderer, scene, M, DEM, heightAt, ll2xz })","makeWorld({ renderer, scene, M, DEM, heightAt, ll2xz, outer: OUTER })")
j.save()
# ── engine.js：霧の計算に使う地面の高さも、外では鏡写しをやめて実際の地形にする
e=J('engine')
e.R("uTerrInfo: { value: v4() }, tCs","uTerrInfo: { value: v4() }, uTerrF: { value: null }, uTerrFI: { value: v4() }, tCs")
e.R("uniform sampler2D uTerr,uSmokeMap; uniform vec4 uTerrInfo,uFogP","uniform sampler2D uTerr,uTerrF,uSmokeMap; uniform vec4 uTerrInfo,uTerrFI,uFogP")
e.R("vec2 muv=1.-abs(1.-mod(uv,2.)); vec2 th=textureLod(uTerr,muv,0.).rg;","vec2 th=all(lessThan(abs(uv-.5),vec2(.5)))?textureLod(uTerr,uv,0.).rg:textureLod(uTerrF,(p.xz-uTerrFI.xy)/uTerrFI.zw,0.).rg;")
e.R("  return lit/float(taps);","  lit/=float(taps); if(c==3){ vec2 a=abs((uShM[3]*vec4(p,1.)).xy-.5); lit=mix(lit,1.,smoothstep(.462,.482,max(a.x,a.y))); } return lit; // 影の絵の端は、線で切らずに薄める")
e.R("    c+=alb*e.w;\n".replace('\n','\r\n' if '\r\n' in e.t else '\n'),"    c+=alb*e.w;\n    { float o_=max(abs(P.x)-uTerrInfo.x*.5,abs(P.z)-uTerrInfo.y*.5); if(o_>6000.) c=mix(c,skyCol(normalize(vec3(-V.x,.015,-V.z))),1.-exp(-(o_-6000.)/16000.)); } // 地図の外の平野は、遠いほど地平の空へ溶かす\n".replace('\n','\r\n' if '\r\n' in e.t else '\n'))
e.save()
# ── world.js
w=J('world')
w.R("export function makeWorld({ renderer, scene, M, DEM, heightAt, ll2xz }) {","export function makeWorld({ renderer, scene, M, DEM, heightAt, ll2xz, outer }) {")
w.R("new THREE.DataTexture(DEM, DW, DH, THREE.RedFormat, THREE.FloatType)","new THREE.DataTexture(outer.dem, DW, outer.rows, THREE.RedFormat, THREE.FloatType)")
w.R("U.uTerrInfo.value.set(SX, SY, DW, DH); }","U.uTerrInfo.value.set(SX, SY, DW, DH);\n    const o = outer.terrain((x, z) => low[Math.round((z / SY + .5) * (DH - 1)) * DW + Math.round((x / SX + .5) * (DW - 1))]); U.uTerrF.value = o.t; U.uTerrFI.value.copy(o.info); }".replace('\n','\r\n' if '\r\n' in w.t else '\n'))
w.R("  uniform sampler2D uDem; uniform vec4 uDemInfo;\n".replace('\n','\r\n' if '\r\n' in w.t else '\n'),"  uniform sampler2D uDem; uniform vec4 uDemInfo; // 今の地図の (列, 行, 幅, 奥行き)。南へ足した行は DEM_ROWS まで続く\n  ${outer.GLSL}\n".replace('\n','\r\n' if '\r\n' in w.t else '\n'))
w.R("vec2(0.),uDemInfo.xy-1.001); ivec2","vec2(0.),vec2(uDemInfo.x,DEM_ROWS)-1.001); ivec2")
w.R("  vec2 mapUV(vec2 p){return vec2(p.x/uDemInfo.z+.5,.5-p.y/uDemInfo.w);}"+('\r\n' if '\r\n' in w.t else '\n'),"")
# 地表
w.R("tGrain: { value: null }, uGlade","tGrain: { value: null }, tFar: { value: null }, uGlade")
w.R("uniform float uTime,uWet; uniform vec3 uCam;","uniform sampler2D tFar; uniform float uTime,uWet; uniform vec3 uCam;")
w.R("    if(uPart==0&&inH<uHole.z) discard; if(uPart==1&&inH<uHole.w) discard;","    bool out_=outMap(wPos.xz); if(uPart==0){ if(!out_&&inH<uHole.z) discard; } else if(out_||uPart==1&&inH<uHole.w) discard; // 近景の格子は地図の中だけ")
w.R("vec2 p=wPos.xz,uv=mapUV(p),m=1.-abs(1.-mod(uv,2.)); bool out_=any(greaterThan(abs(uv-.5),vec2(.5))); if(out_) uv=m;","vec2 p=wPos.xz,uv=mapUV(p);")
w.R("base=texture(tMap,uv).rgb,cov=texture(tMask,uv).rgb; float rough=.92,hgt=0.;","base=texture(tMap,uv).rgb,cov=texture(tMask,uv).rgb,gm0=N; float rough=.92,hgt=0.; vec2 fgx=dFdx(p),fgy=dFdy(p);\n    if(out_){ // 地図の外：遠景の色の絵。その外は傾きだけで森と原を分ける\n      vec2 fu=farUV(p),k=vec2(1.,-1.)/FAR_BOX.zw; vec4 f=textureGrad(tFar,clamp(fu,.002,.998),fgx*k,fgy*k); float e=smoothstep(.46,.495,max(abs(fu.x-.5),abs(fu.y-.5))),wd=smoothstep(.05,.13,1.-gm0.y+(tn(p/900.)-.5)*.03);\n      base=mix(f.rgb,mix(vec3(.22,.19,.09),vec3(.030,.044,.020),wd),e); cov=vec3(.15,mix(sat(f.a*2.-1.),wd,e),1.); }".replace('\n','\r\n' if '\r\n' in w.t else '\n'))
w.R("vec2 du=vec2(1.2/uDemInfo.z,0),dv=vec2(0,1.2/uDemInfo.w);","vec2 du=vec2(1.2/uDemInfo.z,0),dv=vec2(0,1.2/uDemInfo.w*MAP_S);")
w.R("float ws=texture(tWater,uv).r*24.-12.,wfw","float ws=out_?12.:texture(tWater,uv).r*24.-12.,wfw")
w.R("nat=mix(nat,f*.9,wood*.96); }","nat=mix(nat,f*.9,wood*.96); hgt+=wood*(1.-smoothstep(1.2,9.,fp))*(q-.5)*7.; }")
# 面
a=w.t.index("  // 地図の外：標高を鏡写しに続け"); b=w.t.index("  // 近景の2段格子"); w.t=w.t[:a]+"  // 地図の外：南への継ぎ足しと、実際の地形の遠景（outer.js）"+('\r\n' if '\r\n' in w.t else '\n')+"  for (const m of outer.meshes(geo, base)) scene.add(m);"+('\r\n' if '\r\n' in w.t else '\n')+w.t[b:]
w.R("any(greaterThan(abs(p),uDemInfo.zw*.499))) return;","abs(p.x)>uDemInfo.z*.499||p.y<-uDemInfo.w*.499||p.y>MAP_BOX.w-8.) return;")
# 木：今の地図の木は、これまでと同じ乱数・同じ順で作り、外側の木は別の乱数で後ろへ足す
w.R("let total = 0; const nz2","let total = 0; const kindOf = (forest, g, q) => forest ? (g > .62 ? (q < .34 ? 0 : q < .5 ? 1 : q < .85 ? 2 : 3) : q < .74 ? 0 : q < .93 ? 1 : q < .985 ? 2 : 3) : q < .5 ? 1 : 2, nz2")
w.R("k = forest ? (g > .62 ? (q < .34 ? 0 : q < .5 ? 1 : q < .85 ? 2 : 3) : q < .74 ? 0 : q < .93 ? 1 : q < .985 ? 2 : 3) : q < .5 ? 1 : 2;","k = kindOf(forest, g, q);")
w.R("    const h = Math.ceil(total * 2 / 2048), d =","""    // 外側の木。近い所は面で、その先は尾根だけ
    const E = outer.edge, G = outer.RIDGE, r2 = rand(1615), ox = -SX / 2 - G, oz = -SY / 2 - G, ow = SX + 2 * G, oh = outer.south + G - oz, CO = 480, mx = Math.ceil(ow / CO), mz = Math.ceil(oh / CO), [ch2, ch3] = [0, 1].map(() => Array.from({ length: mx * mz * 4 }, () => [])), put2 = (x, z, k, ch) => { ch[(Math.floor((z - oz) / oh * mz) * mx + Math.floor((x - ox) / ow * mx)) * 4 + k].push(x, z); total++; };
    for (let z = -SY / 2 - E; z < outer.south + E; z += step) for (let x = -SX / 2 - E; x < SX / 2 + E; x += step) { if (Math.abs(x + step / 2) < SX / 2 - step && Math.abs(z + step / 2) < SY / 2 - step) continue; const jx = x + r2() * step, jz = z + r2() * step, u = r2(), q = r2(); if (Math.abs(jx) < SX / 2 && Math.abs(jz) < SY / 2) continue; const forest = outer.wood(jx, jz) > 0; if (forest ? u >= .16 : u < .0007) put2(jx, jz, kindOf(forest, nz2(jx, jz), q), ch2); }
    for (let s = step * 2.2, z = oz; z < oz + oh - s; z += s) for (let x = ox; x < ox + ow - s; x += s) { const jx = x + r2() * s, jz = z + r2() * s, u = r2(), q = r2(); if (u < .75 * outer.ridge(jx, jz)) put2(jx, jz, q < .8 ? 0 : 1, ch3); }
    const h = Math.ceil(total * 2 / 2048), d =""".replace('\n','\r\n' if '\r\n' in w.t else '\n'))
w.R("    ch.forEach((l, c) => { if (!l.length) return;","    const place = (ch, rnd, nx, nz, x0, z0, wx, wz, out = 0) => ch.forEach((l, c) => { if (!l.length) return;")
w.R("const cx = (Math.floor(c / 4) % nx + .5) * SX / nx - SX / 2, cz = (Math.floor(c / 4 / nx) + .5) * SY / nz - SY / 2;","const cx = (Math.floor(c / 4) % nx + .5) * wx / nx + x0, cz = (Math.floor(c / 4 / nx) + .5) * wz / nz + z0;")
w.R("if (sh >= 0 && sh < 2 && d > 6000) continue;","if (sh >= 0 && (sh < 2 && d > 6000 || c.out && (c.out > 1 || inner(c, sh)))) continue;") # 外側の木だけ：尾根の木は影を落とさず、一つ細かい影の絵に入りきる塊は、粗い方には描かない
w.R("  W.lod = (view, cam, bias) => {","  const sp4 = new THREE.Vector4(), inner = (c, k) => { if (k < 1 || k > 2) return false; const f = U.uShInfo.value[k - 1]; sp4.set(c.c.x, c.c.y, c.c.z, 1).applyMatrix4(U.uShM.value[k - 1]); return Math.max(Math.abs(sp4.x - .5), Math.abs(sp4.y - .5)) + c.r / (2 * f.w) < .40; };\n  W.lod = (view, cam, bias) => {".replace('\n','\r\n' if '\r\n' in w.t else '\n'))
w.R("r: Math.hypot(SX / nx, SY / nz) / 2 + (y1 - y0) / 2 }); });","r: Math.hypot(wx / nx, wz / nz) / 2 + (y1 - y0) / 2, out }); });\n    place(ch, rnd, nx, nz, -SX / 2, -SY / 2, SX, SY); W.innerTrees = i; place(ch2, r2, mx, mz, ox, oz, ow, oh, 1); place(ch3, r2, mx, mz, ox, oz, ow, oh, 2);".replace('\n','\r\n' if '\r\n' in w.t else '\n'))
w.R("stack.push(...window.WARA);","stack.push(...window.WARA, ...outer.wara);")
# 読み込み
w.R("const [map, mask, lev, wat, gr, tim] = await Promise.all([load(window.GROUND_JPG, true), load(window.GROUND_MASK), load(window.GROUND_LEVEE), load(window.GROUND_WATER), load(window.GROUND_DETAIL","const [far, gr, tim] = await Promise.all([outer.load(renderer), load(window.GROUND_DETAIL")
w.R("W.treeImg = tim; Object.entries({ tMap: map, tMask: mask, tLevee: lev, tWater: wat, tGrain: gr }).forEach(([k, v]) => { TU[k].value = v; }); W.map = map;","W.treeImg = tim; const { mask, wat, ...maps } = far; Object.entries({ ...maps, tGrain: gr }).forEach(([k, v]) => { TU[k].value = v; });")
for q in ('mask','wat'): w.t=w.t.replace(q+'.image',q)
w.save()
# ── CLAUDE.md
c=F('CLAUDE.md')
c.t=c.t.replace("- 島津の退き口で地図の南端の外が映る。南へ約1.4km分の標高タイル（z14、y 6471 まで）は ../sekigahara/tools/_cache にある。"+('\r\n' if '\r\n' in c.t else '\n'),"") # 済んだ宿題を消す
c.R("## 確かめ方（この PC で動くもの）",nl(c,"""## 地図の端（outer.js / data/outer.js、2026-12-24）
- **原点の約束**：世界の (0,0) と縮尺は dem.js のまま。`SX, SY`・`HALF`・`uDemInfo`・`uTerrInfo`・硝煙の絵は「今までの地図」の幅を指し、変えない。戦況の計算はこの範囲だけを使う。
- **継ぎ足し**：標高の格子と地表の絵の行を、南へ 2,650m（標高 170 行、地表 1024 行）足した。細かさは中と同じ。地表の座標は必ず `mapUV()` で引き、地図の外かは `outMap()` で判定する。中の絵は元のファイルのまま GPU の上で一枚に写すので、画素は変わらない。
- **遠景**：その外は実際の山と平野（伊吹山、養老山地、濃尾平野）。色は 21km 四方の絵、標高は 47m〜1.5km の四段の輪で約 55km 先まで。鏡写しは無くした。霧は `uTerrF`。
- **木**：中の木は今までと同じ乱数・同じ順（`W.innerTrees` 本）で、外側の木は別の乱数で後ろへ足す。まわりは外へ行くほどまばらにし、その先は尾根だけに立てる。
- **焼き直し**：`SRC=<元の版の data> CACHE=<元の版の tools/_cache> python tools/bake_outer.py`（約3分。新しいタイルは取らない）。bake_ground.py を焼き直したら、続けて必ずこれも焼く。

## 確かめ方（この PC で動くもの）"""))
c.save()
print('p200 済')
