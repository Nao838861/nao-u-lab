// 見えない物の間引き。画に出ない物だけを省くので、絵は変わらない。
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
  const C = CULL; C.frame = (cam) => { const s = U.uSunDir.value; lx = s.x; ly = s.y; lz = s.z; cosl = Math.hypot(lx, lz); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm, cam.coordinateSystem, cam.reversedDepth); fr.planes.forEach((p, i) => { C.P[i * 4] = p.normal.x; C.P[i * 4 + 1] = p.normal.y; C.P[i * 4 + 2] = p.normal.z; C.P[i * 4 + 3] = p.constant; }); };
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
