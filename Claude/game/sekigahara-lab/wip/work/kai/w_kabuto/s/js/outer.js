// 地図の外側。data/outer.js（tools/bake_outer.py）を読み、今の地図の南へ 2,650m 継ぎ足し、その外へ実際の山と平野を続ける。
// 約束：世界の原点と縮尺は dem.js のまま（SX, SY は「今の地図」の幅）。継ぎ足しは格子の行を南へ増やすだけなので、中の計算と位置は一切変わらない。
import * as THREE from 'three';

const u16 = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return new Uint16Array(a.buffer); };
const pic = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('地表の絵を読めません')); i.src = u; }); // decode() は大きな絵を何枚も並べると失敗することがある

export function makeOuter({ M, DEM }) {
  const O = window.OUTER, DW = M.width, DH = M.height, SX = M.meters_x, SY = M.meters_y, gx = SX / (DW - 1), gz = SY / (DH - 1), H2 = DH + O.demRows, south = SY / 2 + O.demRows * gz;
  const dem = new Float32Array(DW * H2); dem.set(DEM); u16(O.dem).forEach((v, i) => { dem[DW * DH + i] = v / 10; });
  const rings = O.rings.map((r) => ({ ...r, dx: r.step * gx, dz: r.step * gz, x0: r.i0 * gx - SX / 2, z0: r.j0 * gz - SY / 2, h: Float32Array.from(u16(r.h), (v) => v / 10) }));
  const bil = (A, w, h, u, v) => { u = Math.min(Math.max(u, 0), w - 1.001); v = Math.min(Math.max(v, 0), h - 1.001); const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * w + i; return (A[o] * (1 - a) + A[o + 1] * a) * (1 - b) + (A[o + w] * (1 - a) + A[o + w + 1] * a) * b; };
  /** 今の地図の外の高さ。中は main.js の heightAt が今までどおり受け持つ */
  function heightAt(x, z) {
    if (Math.abs(x) <= SX / 2 && z >= -SY / 2 && z <= south) return bil(dem, DW, H2, (x + SX / 2) / gx, (z + SY / 2) / gz);
    for (const r of rings) { const u = (x - r.x0) / r.dx, v = (z - r.z0) / r.dz; if (u >= 0 && v >= 0 && u <= r.nx - 1 && v <= r.nz - 1) return bil(r.h, r.nx, r.nz, u, v); }
    const r = rings[rings.length - 1]; return bil(r.h, r.nx, r.nz, (x - r.x0) / r.dx, (z - r.z0) / r.dz);
  }
  // ───────── 面 ─────────
  const grid = (x0, z0, w, h, dx, dz, hAt, nAt) => { const P = new Float32Array(w * h * 3), N = new Float32Array(w * h * 3), I = [];
    for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o += 3) { P[o] = x0 + i * dx; P[o + 1] = hAt(i, j); P[o + 2] = z0 + j * dz; const n = nAt(i, j); N[o] = n[0]; N[o + 1] = n[1]; N[o + 2] = n[2]; }
    return { P, N, I, w, h }; };
  const nrm = (ax, az) => { const l = Math.hypot(ax, 1, az); return [ax / l, 1 / l, az / l]; };
  const mesh = (P, N, I, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P instanceof Float32Array ? P : new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N instanceof Float32Array ? N : new Float32Array(N), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1)); g.computeBoundingSphere(); g.boundingSphere.radius += 20; return new THREE.Mesh(g, mat); };
  function meshes(baseGeo, mat) {
    const L = [], eN = (i, j) => { const q = (a, b) => dem[Math.min(H2 - 1, Math.max(0, b)) * DW + Math.min(DW - 1, Math.max(0, a))]; return nrm((q(i - 1, j) - q(i + 1, j)) / gx / ((i > 0) + (i < DW - 1)), (q(i, j - 1) - q(i, j + 1)) / gz / ((j > 0) + (j < H2 - 1))); };
    // 今の面の南の端の一行だけ、向きを継ぎ足しとそろえる（端では片側の面しか数えられず、境に筋が出るため）
    const bn = baseGeo.attributes.normal; for (let i = 0; i < DW; i++) bn.setXYZ((DH - 1) * DW + i, ...eN(i, DH - 1));
    { const g = grid(-SX / 2, SY / 2, DW, O.demRows + 1, gx, gz, (i, j) => dem[(DH - 1 + j) * DW + i], (i, j) => eN(i, DH - 1 + j)); for (let j = 0; j < g.h - 1; j++) for (let i = 0; i < DW - 1; i++) { const a = j * DW + i; g.I.push(a, a + DW, a + 1, a + DW, a + DW + 1, a + 1); }
      const m = mesh(g.P, g.N, g.I, mat); m.userData.ext = true; L.push(m); }
    // 外の輪。内側の細かい輪の縁の点を全部使って扇形に張り、すき間を作らない
    rings.forEach((r, k) => { const q = rings[k - 1], hAt = (i, j) => r.h[j * r.nx + i], [i0, j0, i1, j1] = r.in, f = k ? r.step / q.step : r.step;
      const n = (i, j) => { const a = Math.max(0, i - 1), b = Math.min(r.nx - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(r.nz - 1, j + 1); return nrm((hAt(a, j) - hAt(b, j)) / ((b - a) * r.dx), (hAt(i, c) - hAt(i, d)) / ((d - c) * r.dz)); };
      // 内側の縁の点（細かい輪の番号で）
      const fine = k ? (a, b) => { const o = b * q.nx + a, A = [Math.max(0, a - 1), Math.min(q.nx - 1, a + 1), Math.max(0, b - 1), Math.min(q.nz - 1, b + 1)]; return [q.x0 + a * q.dx, q.h[o], q.z0 + b * q.dz, ...nrm((q.h[b * q.nx + A[0]] - q.h[b * q.nx + A[1]]) / ((A[1] - A[0]) * q.dx), (q.h[A[2] * q.nx + a] - q.h[A[3] * q.nx + a]) / ((A[3] - A[2]) * q.dz))]; }
        : (a, b) => [a * gx - SX / 2, dem[b * DW + a], b * gz - SY / 2, ...(b < DH && b > 0 && a > 0 && a < DW - 1 ? [bn.getX(b * DW + a), bn.getY(b * DW + a), bn.getZ(b * DW + a)] : eN(a, b))];
      // 東西南北の四つに分け、画面に入る物だけを描く
      for (const [a0, b0, a1, b1] of [[0, 0, r.nx - 1, j0], [0, j1, r.nx - 1, r.nz - 1], [0, j0, i0, j1], [i1, j0, r.nx - 1, j1]]) { const P = [], N = [], I = [], id = new Map(), v = (i, j) => { const key = j * r.nx + i; let o = id.get(key); if (o === undefined) { o = P.length / 3; id.set(key, o); const onEdge = i >= i0 && i <= i1 && j >= j0 && j <= j1; if (onEdge) { const e = fine((i - i0) * f, (j - j0) * f); P.push(e[0], e[1], e[2]); N.push(e[3], e[4], e[5]); } else { P.push(r.x0 + i * r.dx, hAt(i, j), r.z0 + j * r.dz); N.push(...n(i, j)); } } return o; };
        const fan = (A, B, a, b, c, d) => { let p = v(a, b), first = p; for (let s = 1; s <= f; s++) { let o; if (s === f) o = v(c, d); else { const e = fine((a - i0) * f + (c - a) * s, (b - j0) * f + (d - b) * s); o = P.length / 3; P.push(e[0], e[1], e[2]); N.push(e[3], e[4], e[5]); } I.push(A, p, o); p = o; } I.push(A, p, B); };
        for (let j = b0; j < b1; j++) for (let i = a0; i < a1; i++) { const inX = i >= i0 && i < i1, inZ = j >= j0 && j < j1; // 縁に接するますは扇形
          if (inX && j === j0 - 1) fan(v(i, j), v(i + 1, j), i, j0, i + 1, j0); else if (inX && j === j1) fan(v(i + 1, j + 1), v(i, j + 1), i + 1, j1, i, j1);
          else if (inZ && i === i0 - 1) fan(v(i, j + 1), v(i, j), i0, j + 1, i0, j); else if (inZ && i === i1) fan(v(i + 1, j), v(i + 1, j + 1), i1, j, i1, j + 1);
          else { const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); I.push(a, c, b, c, d, b); } }
        const m = mesh(P, N, I, mat); m.userData.shMax = -1; L.push(m); } });
    return L;
  }
  // ───────── 地表の絵 ─────────
  // 今の絵と継ぎ足しを、そのまま一枚の大きな絵へ写す（詰め直さないので、今の範囲の画素は変わらない）。川の絵は一色なので 1/4 の容量で足りる
  const join = (renderer, a, b, o = {}) => { const w = a.width, t = new THREE.FramebufferTexture(w, a.height + b.height); Object.assign(t, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, flipY: true, anisotropy: renderer.capabilities.getMaxAnisotropy() }, o); t.generateMipmaps = true; t.needsUpdate = true;
    renderer.initTexture(t); t.generateMipmaps = false; renderer.copyTextureToTexture(new THREE.Vector2(0, b.height), { image: a }, t); t.generateMipmaps = true; renderer.copyTextureToTexture(new THREE.Vector2(0, 0), { image: b }, t); return t; };
  const bits = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data, a = new Uint8Array(c.width * c.height); for (let i = 0; i < a.length; i++) a[i] = d[i * 4] > 127 ? 1 : 0; return { a, w: c.width, h: c.height }; };
  async function load(renderer) {
    const [map, mask, lev, wat, m2, k2, l2, w2, far, tr, ftr] = await Promise.all([window.GROUND_JPG, window.GROUND_MASK, window.GROUND_LEVEE, window.GROUND_WATER, O.jpg, O.mask, O.levee, O.water, O.far, O.trees, O.farTrees].map(pic));
    const tFar = new THREE.Texture(far); tFar.colorSpace = THREE.SRGBColorSpace; tFar.anisotropy = renderer.capabilities.getMaxAnisotropy(); tFar.needsUpdate = true; renderer.initTexture(tFar);
    X.near = bits(tr); X.far = bits(ftr); return { mask, wat, tFar, tMap: join(renderer, map, m2, { colorSpace: THREE.SRGBColorSpace }), tMask: join(renderer, mask, k2), tLevee: join(renderer, lev, l2), tWater: join(renderer, wat, w2, { format: THREE.RedFormat }) };
  }
  /** 外側の森か。継ぎ足しは 2.6m、その外は 10.4m の絵で決め、外へ行くほどまばらにして、木の終わりを線に見せない */
  const edge = 1000; function wood(x, z) {
    if (Math.abs(x) < SX / 2 && z < SY / 2 + O.rows * SY / 2571) { const { a, w, h } = X.near; return z < SY / 2 ? 0 : a[Math.min(h - 1, Math.floor((z - SY / 2) / SY * 2571)) * w + Math.min(w - 1, Math.floor((x / SX + .5) * w))]; }
    const [bx, bz, bw, bh] = O.farBox, { a, w, h } = X.far, i = Math.floor((x - bx) / bw * w), j = Math.floor((z - bz) / bh * h), d = Math.max(Math.abs(x) - SX / 2, -SY / 2 - z, z - south); return a[j * w + i] && d + 420 * Math.sin(x * .0061 + 2.1 * Math.sin(z * .0043)) * Math.sin(z * .0067 + 1.7 * Math.sin(x * .0051)) < edge * (.30 + .55 * frac(x * 12.9898 + z * 78.233)) ? 1 : 0;
  }
  /** その先の山は、尾根の木だけを立てて稜線をぎざぎざにする（面の木は地面の色で足りる） */
  const RIDGE = 3600; function ridge(x, z) {
    const [bx, bz, bw, bh] = O.farBox, { a, w, h } = X.far, d = Math.max(Math.abs(x) - SX / 2, -SY / 2 - z, z - south); if (d < edge * .35 || d > RIDGE || !a[Math.floor((z - bz) / bh * h) * w + Math.floor((x - bx) / bw * w)]) return 0;
    const y = heightAt(x, z), e = 110, m = Math.min(y * 2 - heightAt(x - e, z) - heightAt(x + e, z), 1e9), n = y * 2 - heightAt(x, z - e) - heightAt(x, z + e), p = y * 2 - heightAt(x - e, z - e) - heightAt(x + e, z + e), q = y * 2 - heightAt(x + e, z - e) - heightAt(x - e, z + e); return Math.min(1, Math.max(0, (Math.max(m, n, p, q) - 4) / 34)); // 尾根の立ち具合
  }
  const frac = (v) => { v = Math.sin(v) * 43758.5453; return v - Math.floor(v); };
  /** 霧の計算に渡す、外側の地面の高さと、低い所をならした高さ。境では今の地図の値へなじませる */
  function terrain(lowAt) {
    const r = rings[1], w = r.nx, h = r.nz, A = r.h, B = new Float32Array(w * h), pass = (S, D, f) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) D[j * w + i] = f((a, b) => S[Math.min(h - 1, Math.max(0, j + b)) * w + Math.min(w - 1, Math.max(0, i + a))]); };
    pass(A, B, (s) => { let m = 1e9; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) m = Math.min(m, s(a, b)); return m; });
    let P = B, Q = new Float32Array(w * h); for (let n = 0; n < 2; n++) { pass(P, Q, (s) => { let m = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) m += s(a, b); return m / 25; }); [P, Q] = [Q, P]; }
    const d = new Uint16Array(w * h * 4), F = THREE.DataUtils.toHalfFloat, low = (x, z) => bil(P, w, h, (x - r.x0) / r.dx, (z - r.z0) / r.dz);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i, x = r.x0 + i * r.dx, z = r.z0 + j * r.dz, cx = Math.min(SX / 2, Math.max(-SX / 2, x)), cz = Math.min(SY / 2, Math.max(-SY / 2, z)), e = Math.hypot(x - cx, z - cz); d[o * 4] = F(A[o]); d[o * 4 + 1] = F(P[o] + (lowAt(cx, cz) - low(cx, cz)) * Math.exp(-e / 450)); d[o * 4 + 3] = F(1); }
    const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    return { t, info: new THREE.Vector4(r.x0 - r.dx / 2, r.z0 - r.dz / 2, w * r.dx, h * r.dz) };
  }
  const s = 2571 / (2571 + O.rows), F = (v) => v.toFixed(8), [bx, bz, bw, bh] = O.farBox;
  const X = { dem, rows: H2, south, heightAt, meshes, load, wood, edge, ridge, RIDGE, terrain, wara: O.wara, uvS: s,
    // 地表の絵の座標（継ぎ足した分だけ縦に詰める）、遠景の色の座標、地図の範囲
    GLSL: `const float DEM_ROWS=${H2.toFixed(1)}; const float MAP_S=${F(s)}; const vec4 FAR_BOX=vec4(${[bx, bz, bw, bh].map((v) => v.toFixed(3)).join()}); const vec4 MAP_BOX=vec4(${[-SX / 2, -SY / 2, SX / 2, south].map((v) => v.toFixed(3)).join()});
  vec2 mapUV(vec2 p){ return vec2(p.x/uDemInfo.z+.5,1.-(p.y/uDemInfo.w+.5)*MAP_S); }
  vec2 farUV(vec2 p){ vec2 q=(p-FAR_BOX.xy)/FAR_BOX.zw; return vec2(q.x,1.-q.y); }
  bool outMap(vec2 p){ return any(lessThan(p,MAP_BOX.xy))||any(greaterThan(p,MAP_BOX.zw)); }` };
  return X;
}
