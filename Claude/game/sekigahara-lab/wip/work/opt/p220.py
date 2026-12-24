# p220：見えない草と、影が画面へ届かない物を省く（画は同じ）
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
import io
io.open('site/js/cull.js','w',encoding='utf-8',newline='').write('''// 見えない物の間引き。画に出ない物だけを省くので、絵は変わらない。
// ・影の段の絵に描く物のうち、影が画面の中へ届かない物を省く（日の側へ伸ばした視錐で調べる）
// ・草を升目の塊に分け、視錐・草の届く輪・影の届く範囲の外にある塊を省く
import * as THREE from 'three';
import { U } from './engine.js';
export const CULL = { on: true, sh: false, P: new Float64Array(24), n: 0, m: 0 };
// DEM は南へ継ぎ足した行（rows）まで。DH と SY は元の地図の行数と奥行き
export function makeCull({ DEM, DW, DH, rows, SX, SY }) {
  // 周り R マスの標高の最小と最大
  const slide = (R) => { const lo = new Float32Array(DEM.length), hi = new Float32Array(DEM.length), a = new Float32Array(DEM.length), b = new Float32Array(DEM.length);
    for (let y = 0; y < rows; y++) for (let x = 0; x < DW; x++) { let p = 1e9, q = -1e9; for (let k = Math.max(0, x - R), e = Math.min(DW - 1, x + R); k <= e; k++) { const v = DEM[y * DW + k]; if (v < p) p = v; if (v > q) q = v; } a[y * DW + x] = p; b[y * DW + x] = q; }
    for (let x = 0; x < DW; x++) for (let y = 0; y < rows; y++) { let p = 1e9, q = -1e9; for (let k = Math.max(0, y - R), e = Math.min(rows - 1, y + R); k <= e; k++) { const v = a[k * DW + x], w = b[k * DW + x]; if (v < p) p = v; if (w > q) q = w; } lo[y * DW + x] = p; hi[y * DW + x] = q; }
    return [lo, hi]; };
  const D = SX / (DW - 1), Rs = [3, 14], L = Rs.map(slide), at = (x, z) => { const i = Math.round((x / SX + .5) * (DW - 1)), j = Math.round((z / SY + .5) * (DH - 1)); return (j < 0 ? 0 : j >= rows ? rows - 1 : j) * DW + (i < 0 ? 0 : i >= DW ? DW - 1 : i); };
  // 毎コマ、影を描く前に。cam は揺らしを掛ける前の画面のカメラ
  const pm = new THREE.Matrix4(), fr = new THREE.Frustum(); let lx = 0, ly = 1, lz = 0, cosl = 0;
  const C = CULL; C.frame = (cam) => { const s = U.uSunDir.value; lx = s.x; ly = s.y; lz = s.z; cosl = Math.hypot(lx, lz); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); fr.planes.forEach((p, i) => { C.P[i * 4] = p.normal.x; C.P[i * 4 + 1] = p.normal.y; C.P[i * 4 + 2] = p.normal.z; C.P[i * 4 + 3] = p.constant; }); };
  // 中心 (x,y,z)・半径 r の物の影が、画面に映る所へ届くか。top は物の上端の高さ、m は影をぼかす幅の余裕
  const X1 = SX / 2 - 15 * D, Z0 = -SY / 2 + 15 * D, Z1 = -SY / 2 + (rows - 16) * D; // 標高の分かる範囲の縁では、外の低い土地へ影が伸びうるので省かない
  C.casts = (x, y, z, r, top, m) => { if (x < -X1 || x > X1 || z < Z0 || z > Z1) return true; let t = 1e9; if (ly > .02) { for (let k = 0; k < 2; k++) { const q = (top - L[k][0][at(x, z)] + 7) / ly; if (q * cosl + r < (Rs[k] - 1) * D) { t = q; break; } } } const P = C.P, R = r + m;
    for (let i = 0; i < 24; i += 4) { const a = P[i] * lx + P[i + 1] * ly + P[i + 2] * lz; if (P[i] * x + P[i + 1] * y + P[i + 2] * z + P[i + 3] + (a < 0 ? -a * t : 0) < -R) return false; } return true; };
  // 草。GB 四方の塊ごとに、番号の代わりに塊の角の升目を渡す
  const bs = new THREE.Sphere();
  C.grass = (o, view, fru, sh, m) => { const n = o.u.value.y, c = o.u.value.x, from = o.u.value.z, GB = o.GB, N = Math.ceil(n / GB), R = c * n * .5, cx = U.uCam.value.x, cz = U.uCam.value.z, bx = Math.floor(cx / c) - n / 2, bz = Math.floor(cz / c) - n / 2;
    const b = o.buf[view] ??= { a: null, n: 0 }; if (!b.a || b.a.count < N * N) b.a = new THREE.InstancedBufferAttribute(new Float32Array(N * N * 2), 2, false, GB * GB).setUsage(THREE.DynamicDrawUsage);
    const A = b.a.array, W = GB * c, H = o.H, r0 = W * .7072 + 3.2; let k = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (bx + i * GB) * c + W / 2, z = (bz + j * GB) * c + W / 2, d = Math.hypot(x - cx, z - cz); if (C.on) { if (d - r0 > R || d + r0 < from) continue; const q = at(x, z), y0 = L[0][0][q] - 5, y1 = L[0][1][q] + H + 3, y = (y0 + y1) / 2; bs.center.set(x, y, z); bs.radius = Math.hypot(r0, (y1 - y0) / 2); if (!fru.intersectsSphere(bs) || (sh && !C.casts(x, y, z, bs.radius, y1, m))) continue; } A[k * 2] = i * GB; A[k * 2 + 1] = j * GB; k++; }
    const g = o.g; g.setAttribute('blk', b.a); g._maxInstanceCount = undefined; g.instanceCount = k * GB * GB; o.m.visible = k > 0; b.a.clearUpdateRanges(); b.a.addUpdateRange(0, k * 2); b.a.needsUpdate = true; };
  return C;
}
''')
e=J('engine')
e.R("  fitCascades(cam, d0) {\n" if "  fitCascades(cam, d0) {\n" in e.t else "  fitCascades(cam, d0) {\r\n", ("  fitCascades(cam, d0) { this.cull?.frame(cam);\n" if "  fitCascades(cam, d0) {\n" in e.t else "  fitCascades(cam, d0) { this.cull?.frame(cam);\r\n"))
e.R("const r = this.r, o = this.shCams[c], swap = []; this.onLod('s' + c, o);","const r = this.r, o = this.shCams[c], swap = []; if (this.cull) { this.cull.sh = this.cull.on && c < 2 && this.view === 0 && !(this.frame - this.insetAt < 4); this.cull.m = U.uShInfo.value[c].x * 24 + 1; } this.onLod('s' + c, o);") # 段0・1 は毎コマ描き直すので、その時の画面だけで決めてよい
e.R("this.ib ??= this.makeBufs(w * 2, h * 2);","this.insetAt = this.frame; this.ib ??= this.makeBufs(w * 2, h * 2);").save()
w=J('world')
w.R("import { makeTrees } from './trees.js';","import { makeTrees } from './trees.js';\nimport { makeCull } from './cull.js';")
w.R("vec2 cell=floor(uCam.xz/uG.x)+vec2(float(gl_InstanceID%n),float(gl_InstanceID/n))-float(n/2);","int gb=int(uGB),li=gl_InstanceID%(gb*gb); vec2 ci=blk+vec2(float(li%gb),float(li/gb)),cell=floor(uCam.xz/uG.x)+ci-float(n/2);")
w.R("gc=gn=vec3(0); gt=0.; if(d>R||","gc=gn=vec3(0); gt=0.; if(ci.x>=uG.y||ci.y>=uG.y||d>R||")
w.R("  in vec2 k; out vec3 gc;","  in vec2 k; in vec2 blk; uniform float uGB; out vec3 gc;")
w.R("uClearing: clearing, uG: u, uKind: { value: kind } }","uClearing: clearing, uG: u, uGB: { value: cell < 1 ? 16 : 8 }, uKind: { value: kind } }")
w.R("g.instanceCount = n * n; scene.add(m); return { m, u, cell, n, from, g }; };","g.instanceCount = 0; scene.add(m); return { m, u, cell, n, from, g, sh, GB: cell < 1 ? 16 : 8, H: kind ? 5 : 3.5, buf: {} }; };")
w.R("o.u.value.z = o.from * gF; o.g.instanceCount = n * n; } };","o.u.value.z = o.from * gF; } };\n  const CU = W.cull = makeCull({ DEM: outer.dem, DW, DH, rows: outer.rows, SX, SY }), gfr = new THREE.Frustum(), gpm = new THREE.Matrix4();\n  W.lodGrass = (view, cam) => { const sh = view[0] === 's' ? +view[1] : -1; gpm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); gfr.setFromProjectionMatrix(gpm); for (const o of grass) if (o.on === false) o.m.visible = false; else if (sh < 0 || o.sh >= sh) CU.grass(o, view, gfr, sh >= 0 && CU.sh, CU.m); };")
w.R("grass.forEach((g, i) => { g.m.visible = h <","grass.forEach((g, i) => { g.on = g.m.visible = h <")
w.R("  W.lod = (view, cam, bias) => { if (!W.chunks) return;","  W.lod = (view, cam, bias) => { W.lodGrass(view, cam); if (!W.chunks) return; const cull = view[0] === 's' && CU.sh;")
w.R("bs.radius = c.r; if (!fr.intersectsSphere(bs)) continue;","bs.radius = c.r; if (!fr.intersectsSphere(bs) || (cull && !CU.casts(c.c.x, c.c.y, c.c.z, c.r, c.c.y + c.r, CU.m))) continue;").save()
m=J('main')
m.R("eng.onLod = (view, cam) => { world.lod","eng.cull = world.cull; eng.onLod = (view, cam) => { world.lod").save()
t=J('troops')
t.R("import { weld } from './weld.js';","import { weld } from './weld.js';\nimport { CULL } from './cull.js';")
t.R("    lodCorpses(view, sh, e, A);","    const cs = sh >= 0 && CULL.sh, vis = () => fr.intersectsSphere(sp) && (!cs || CULL.casts(sp.center.x, sp.center.y, sp.center.z, sp.radius, sp.center.y + sp.radius + 3, CULL.m)); lodCorpses(view, sh, e, A);")
t.R("sp.center.set(a.x, h + 2.4, a.z); sp.radius = 6.5; if (!fr.intersectsSphere(sp)) continue;","sp.center.set(a.x, h + 2.4, a.z); sp.radius = 6.5; if (!vis()) continue;")
t.R("sp.radius = rv ? 75 : 46; if (!fr.intersectsSphere(sp)) continue;","sp.radius = rv ? 75 : 46; if (!vis()) continue;")
t.R("sp.radius = CELL * .72 + (c.y1 - c.y0) / 2 + 3; if (!fr.intersectsSphere(sp)) continue;","sp.radius = CELL * .72 + (c.y1 - c.y0) / 2 + 3; if (!fr.intersectsSphere(sp) || (sh >= 0 && CULL.sh && !CULL.casts(sp.center.x, sp.center.y, sp.center.z, sp.radius, c.y1 + 3, CULL.m))) continue;")
t.save()
