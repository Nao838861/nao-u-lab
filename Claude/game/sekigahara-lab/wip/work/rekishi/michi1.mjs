// 粗い一本（v1）の道。A を基準に、東 x・高さ・南 z（m）。秒ごとの節を Catmull-Rom で結ぶ
import { heightAt } from './dem.mjs';
export const A = [-2600, -330], FPS = 30, T0 = 10.5 * 3600 + 10, RATE = 2;
//          秒   カメラ              注視点            画角
const K = [[0, [310, 80, 190], [-60, 0, -60], 40], [5, [180, 38, 105], [-30, 0, -30], 40], [9, [72, 9, 38], [-10, 2, -5], 42], [16, [28, 5.6, 10], [-20, 1.6, -12], 42], [24, [15, 4.6, -10], [-25, 1.7, -28], 40], [32, [6, 3.4, -22], [-30, 1.7, -36], 36], [41, [-2, 2.5, -30], [-30, 1.6, -40], 32]];
const cr = (a, b, c, d, u, ta, tb, tc, td) => { const m1 = (c - a) / (tc - ta || 1), m2 = (d - b) / (td - tb || 1), h = tc - tb, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * b + (u3 - 2 * u2 + u) * h * m1 + (-2 * u3 + 3 * u2) * c + (u3 - u2) * h * m2; };
const yMen = (x, z) => { let s = 0; for (const [i, j] of [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]]) s += heightAt(x + i, z + j); return s / 5; };
export function at(f) {
  const t = Math.min(Math.max(f / FPS, 0), K.at(-1)[0]); let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++;
  const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], u = (t - b[0]) / (c[0] - b[0]), g = (p) => cr(p(a), p(b), p(c), p(d), u, a[0], b[0], c[0], d[0]);
  const P = [0, 1, 2].map((k) => g((q) => q[1][k])), L = [0, 1, 2].map((k) => g((q) => q[2][k])), x = A[0] + P[0], z = A[1] + P[2], lx = A[0] + L[0], lz = A[1] + L[2];
  return { t: T0 + f / FPS * RATE, rate: RATE, p: [x, yMen(x, z) + P[1], z], l: [lx, yMen(lx, lz) + L[1], lz], fov: g((q) => q[3]) };
}
