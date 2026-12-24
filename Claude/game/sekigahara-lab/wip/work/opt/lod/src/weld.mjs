// 三角形ごとにばらばらの頂点を、値がまったく同じものどうしで一つにまとめ、番号で引く形に変える。
// 形も色も変わらない。頂点の計算（骨の動きなど）が使い回せるので、大軍を描くのが軽くなる。
import * as THREE from './three.mjs';
export function weld(g) {
  if (g.index) return g; const A = Object.entries(g.attributes).filter(([, a]) => !a.isInstancedBufferAttribute), n = A[0][1].count, bits = A.map(([, a]) => new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length)), size = A.map(([, a]) => a.itemSize); if (A.some(([, a]) => a.array.BYTES_PER_ELEMENT !== 4 || a.count !== n)) return g;
  let M = 1; while (M < n * 2) M *= 2; const tab = new Int32Array(M).fill(-1), from = [], ix = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    let h = 2166136261; for (let k = 0; k < bits.length; k++) for (let j = 0, s = size[k], b = bits[k]; j < s; j++) h = Math.imul(h ^ b[i * s + j], 16777619) ^ (h >>> 13); h = (h ^ (h >>> 15)) & (M - 1);
    for (;;) { const q = tab[h]; if (q < 0) { tab[h] = from.length; ix[i] = from.length; from.push(i); break; } const o = from[q]; let same = true; for (let k = 0; same && k < bits.length; k++) for (let j = 0, s = size[k], b = bits[k]; j < s; j++) if (b[o * s + j] !== b[i * s + j]) { same = false; break; } if (same) { ix[i] = q; break; } h = (h + 1) & (M - 1); } }
  A.forEach(([name, a]) => { const s = a.itemSize, o = new a.array.constructor(from.length * s); from.forEach((v, i) => { for (let j = 0; j < s; j++) o[i * s + j] = a.array[v * s + j]; }); g.setAttribute(name, new THREE.BufferAttribute(o, s, a.normalized)); });
  g.setIndex(new THREE.BufferAttribute(from.length < 65536 ? new Uint16Array(ix) : ix, 1)); g.userData.welded = [n, from.length]; return g;
}
