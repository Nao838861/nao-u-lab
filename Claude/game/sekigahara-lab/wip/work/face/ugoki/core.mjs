// 肖像の点と、頭の形を、ブラウザなしで照合する土台
import { register } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); register('./hook.mjs', import.meta.url);
export async function load(root) {
  const S = path.join(here, '..', root, 'site'); globalThis.fetch = async (u) => { const b = fs.readFileSync(path.join(S, u)); return { arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
  const imp = (f) => import(pathToFileURL(path.join(S, 'js', f)).href), { loadHeads } = await imp('heads.js'), K = await imp('kao.js'), H = await loadHeads(), src = fs.readFileSync(path.join(S, 'js/lords.js'), 'utf8');
  const { hypot, atan2, sqrt, max, min, PI, abs, floor } = Math, TAU = PI * 2, C0 = [0, 1.540, -.012]; const a = src.indexOf('function surfaceOf'), b = src.indexOf('const onSkin'), e = src.indexOf('\n', b), pre = 'const NA = 200, NE = 140;';
  const T = new Function('C0', 'TAU', 'PI', 'hypot', 'atan2', 'sqrt', 'max', 'min', 'abs', 'floor', 'mix', pre + '\n' + src.slice(a, e) + '\nreturn { surfaceOf, onFace, onSkin };')(C0, TAU, PI, hypot, atan2, sqrt, max, min, abs, floor, (a, b, t) => a + (b - a) * t);
  K.boneOf(H, 'ishida', T); const real = T.surfaceOf, k = H._kao, P = k.p, n = P.length / 3, ix = k.S.ix;
  // 目印になる頂点。曲げる前の座標で選ぶ
  const near = (x, y, z) => { let b = -1, d = 9; for (let i = 0; i < n; i++) { if (k.inn[i] > .5) continue; const q = z === undefined ? T.onFace(k.R0, x, y) : [x, y, z], e = hypot(P[i * 3] - q[0], P[i * 3 + 1] - q[1], P[i * 3 + 2] - q[2]); if (e < d) { d = e; b = i; } } return b; };
  let mx = 0; for (let i = 0; i < n; i++) mx = max(mx, -k.sm5[i * 3 + 1]); const lid = []; for (let i = 0; i < n; i++) if (-k.sm5[i * 3 + 1] > mx * .06 && P[i * 3] > 0 && P[i * 3 + 2] > .05) lid.push(i); lid.sort((a, b) => P[a * 3] - P[b * 3]);
  const reg = new Uint8Array(n); for (let i = 0; i < n; i++) { const x = abs(P[i * 3]), y = P[i * 3 + 1], z = P[i * 3 + 2], az = atan2(x, z + .012) * 180 / PI; reg[i] = y > 1.418 + max(0, .070 - z) * .35 && y < 1.60 && !(az > 74 && y > 1.488) && !(az > 98) && !(x > .0745 && y > 1.488 && z < .03) ? 1 : 0; }
  const E = new Map(); for (let t = 0; t < ix.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const u = ix[t + a], v = ix[t + b]; if (reg[u] && reg[v]) E.set(min(u, v) * 1e5 + max(u, v), [u, v]); } const edges = Int32Array.from([...E.values()].flat());
  T.surfaceOf = () => null; return { K, H, T, real, k, P, n, ix, near, lid, reg, edges, set: (id, o) => { K.FIT[id] = o; }, bone: (id) => K.boneOf(H, id, T) };
}
// カメラ：[yaw, pitch, roll(度), 縮尺(px/m), tx, ty]。距離 D の遠近
export const D0 = 1.5, PIV = [0, 1.50, .05];
export function proj(c, x, y, z, o = [0, 0]) { const r = Math.PI / 180, cy = Math.cos(c[0] * r), sy = Math.sin(c[0] * r), cp = Math.cos(c[1] * r), sp = Math.sin(c[1] * r), cr = Math.cos(c[2] * r), sr = Math.sin(c[2] * r); x -= PIV[0]; y -= PIV[1]; z -= PIV[2]; const X = x * cy - z * sy, Z0 = x * sy + z * cy, Y = y * cp - Z0 * sp, Z = y * sp + Z0 * cp, w = D0 / (D0 - Z) * c[3]; o[0] = c[4] + (X * cr + Y * sr) * w; o[1] = c[5] - (-X * sr + Y * cr) * w; o[2] = Z; return o; }
/** 中心 O から向き (ux,uy) へ伸ばした線が、顔の外の縁に当たる所までの長さ */
export function reach(px, edges, O, ux, uy) { let r = 0; for (let e = 0; e < edges.length; e += 2) { const a = edges[e] * 2, b = edges[e + 1] * 2, ax = px[a] - O[0], ay = px[a + 1] - O[1], bx = px[b] - O[0], by = px[b + 1] - O[1], sa = ax * uy - ay * ux, sb = bx * uy - by * ux; if (sa * sb > 0 || sa === sb) continue; const t = sa / (sa - sb), q = (ax + (bx - ax) * t) * ux + (ay + (by - ay) * t) * uy; if (q > r) r = q; } return r; }
export const marks = JSON.parse(fs.readFileSync(path.join(here, 'marks.json'), 'utf8'));
