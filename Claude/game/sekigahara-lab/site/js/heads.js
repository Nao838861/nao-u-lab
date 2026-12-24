// 寄り専用の頭と手。頭の土台は MakeHuman の基本人体と変形データ（CC0 1.0）を加工したもの。手は tools/head/make_hand.py で一から作った形で、柄用と、手綱・采配など細い物用の二つ。
import * as THREE from 'three';
async function loadHands(url = 'data/hands.bin') {
  const buf = await (await fetch(url)).arrayBuffer(), H = new Uint32Array(buf, 0, 8); let o = 32; const take = (T, n) => { const a = new T(buf, o, n); o += Math.ceil(a.byteLength / 4) * 4; return a; };
  return [0, 2, 4, 6].map((h) => { const n = H[h], p = take(Int16Array, n * 3), q = take(Int8Array, n * 3), c = take(Uint8Array, n * 3), a = take(Uint8Array, n * 2), ix = take(Uint16Array, H[h + 1]), g = new THREE.BufferGeometry(), F = (s, f) => { const r = new Float32Array(n * s); for (let i = 0; i < r.length; i++) r[i] = f(i, i % s, Math.floor(i / s)); return new THREE.BufferAttribute(r, s); };
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1)); g.setAttribute('position', F(3, (i) => p[i] / 16000)); g.setAttribute('normal', F(3, (i) => q[i] / 127)); g.setAttribute('color', F(3, (i) => (c[i] / 255) ** 2)); g.setAttribute('uv', F(2, () => 0)); g.setAttribute('a0', F(4, (i, k, j) => k === 3 ? a[j * 2] / 100 : 0)); g.setAttribute('bn', F(3, (i, k, j) => k === 0 ? 5 : k === 1 ? 4 : a[j * 2 + 1] / 255));
    for (let k = 0; k < 6; k++) g.setAttribute('m' + k, F(3, () => 0)); return g; });
}
// m0 老い m1 肉付き m2 骨ばり m3 平たさ m4 叫び m5 まばたき
export async function loadHeads(url = 'data/head.bin') {
  const buf = await (await fetch(url)).arrayBuffer(), H = new Uint32Array(buf, 0, 4); let o = 16; const take = (T, n) => { const a = new T(buf, o, n); o += Math.ceil(a.byteLength / 4) * 4; return a; };
  const part = (n, ni) => { const p = take(Int16Array, n * 3), q = take(Int8Array, n * 3), c = take(Uint8Array, n * 3), a = take(Uint8Array, n * 2), b = take(Uint8Array, n * 3), m = take(Int8Array, n * 18), ix = take(Uint16Array, ni), g = new THREE.BufferGeometry(), F = (s, f) => { const r = new Float32Array(n * s); for (let i = 0; i < r.length; i++) r[i] = f(i); return new THREE.BufferAttribute(r, s); };
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1)); g.setAttribute('position', F(3, (i) => p[i] / 16000)); g.setAttribute('normal', F(3, (i) => q[i] / 127)); g.setAttribute('color', F(3, (i) => (c[i] / 255) ** 2)); g.setAttribute('uv', F(2, () => 0)); g.setAttribute('a0', F(4, (i) => i % 4 === 2 ? a[(i >> 2) * 2] : i % 4 === 3 ? a[(i >> 2) * 2 + 1] / 100 : 0)); g.setAttribute('bn', F(3, (i) => i % 3 === 2 ? b[i] / 255 : b[i]));
    for (let k = 0; k < 6; k++) g.setAttribute('m' + k, F(3, (i) => m[Math.floor(i / 3) * 18 + k * 3 + i % 3] / 127 * .04)); return g; };
  const head = part(H[0], H[1]), hands = await loadHands(), mirror = (l) => { const r = l.clone(); const p = r.attributes.position, q = r.attributes.normal, b = r.attributes.bn, x = r.index; for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); q.setX(i, -q.getX(i)); b.setXY(i, 8, 7); } for (let i = 0; i < x.count; i += 3) { const t = x.getX(i); x.setX(i, x.getX(i + 1)); x.setX(i + 1, t); } return r; };
  return { head, handL: hands[0], handR: mirror(hands[0]), thinL: hands[1], thinR: mirror(hands[1]), gunL: hands[3], gunR: mirror(hands[2]) };
}
