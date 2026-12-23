// 寄り専用の頭と手。形の土台は MakeHuman の基本人体と変形データ（CC0 1.0）を加工したもの。
import * as THREE from 'three';
// m0 老い m1 肉付き m2 骨ばり m3 平たさ m4 叫び m5 まばたき
export async function loadHeads(url = 'data/head.bin') {
  const buf = await (await fetch(url)).arrayBuffer(), H = new Uint32Array(buf, 0, 4); let o = 16; const take = (T, n) => { const a = new T(buf, o, n); o += Math.ceil(a.byteLength / 4) * 4; return a; };
  const part = (n, ni) => { const p = take(Int16Array, n * 3), q = take(Int8Array, n * 3), c = take(Uint8Array, n * 3), a = take(Uint8Array, n * 2), b = take(Uint8Array, n * 3), m = take(Int8Array, n * 18), ix = take(Uint16Array, ni), g = new THREE.BufferGeometry(), F = (s, f) => { const r = new Float32Array(n * s); for (let i = 0; i < r.length; i++) r[i] = f(i); return new THREE.BufferAttribute(r, s); };
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1)); g.setAttribute('position', F(3, (i) => p[i] / 16000)); g.setAttribute('normal', F(3, (i) => q[i] / 127)); g.setAttribute('color', F(3, (i) => (c[i] / 255) ** 2)); g.setAttribute('uv', F(2, () => 0)); g.setAttribute('a0', F(4, (i) => i % 4 === 2 ? a[(i >> 2) * 2] : i % 4 === 3 ? a[(i >> 2) * 2 + 1] / 100 : 0)); g.setAttribute('bn', F(3, (i) => i % 3 === 2 ? b[i] / 255 : b[i]));
    for (let k = 0; k < 6; k++) g.setAttribute('m' + k, F(3, (i) => m[Math.floor(i / 3) * 18 + k * 3 + i % 3] / 127 * .04)); return g; };
  const head = part(H[0], H[1]), handL = part(H[2], H[3]), handR = handL.clone(); { const p = handR.attributes.position, q = handR.attributes.normal, b = handR.attributes.bn, x = handR.index; for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); q.setX(i, -q.getX(i)); b.setXY(i, 8, 8); } for (let i = 0; i < x.count; i += 3) { const t = x.getX(i); x.setX(i, x.getX(i + 1)); x.setX(i + 1, t); } }
  return { head, handL, handR };
}
