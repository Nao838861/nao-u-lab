// v3 の道（v2 と同じ場所。前半をゆっくりにした）。家康の先手の備（後の版でも合戦のあいだ動かない）の南の脇を、兵の目の高さで抜ける
import { heightAt } from './dem.mjs';
export const FPS = 30, T0 = 10.5 * 3600, RATE = 1;
//       秒    カメラ x,高さ,z        注視 x,高さ,z     画角（世界座標）
const K = [[0, [6, 70, -440], [-230, 10, -760], 42], [15, [-4, 67, -448], [-230, 10, -760], 42], [39, [-30, 58, -468], [-230, 8, -755], 42], [48, [-154, 4.0, -603], [-190, 2.2, -630], 40], [55, [-168, 3.2, -609], [-189, 2.0, -629], 38], [64, [-186, 2.6, -612], [-189, 2.0, -630], 38], [72, [-205, 2.4, -613], [-187, 2.1, -629], 38]];
const cr = (a, b, c, d, u, ta, tb, tc, td) => { const m1 = (c - a) / (tc - ta || 1), m2 = (d - b) / (td - tb || 1), h = tc - tb, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * b + (u3 - 2 * u2 + u) * h * m1 + (-2 * u3 + 3 * u2) * c + (u3 - u2) * h * m2; };
const yMen = (x, z) => { let s = 0; for (const [i, j] of [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]]) s += heightAt(x + i, z + j); return s / 5; };
export function at(f) {
  const t = Math.min(Math.max(f / FPS, 0), K.at(-1)[0]); let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++;
  const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], u = (t - b[0]) / (c[0] - b[0]), g = (p) => cr(p(a), p(b), p(c), p(d), u, a[0], b[0], c[0], d[0]);
  const [x, h, z] = [0, 1, 2].map((k) => g((q) => q[1][k])), [lx, lh, lz] = [0, 1, 2].map((k) => g((q) => q[2][k]));
  return { t: T0 + f / FPS * RATE, rate: RATE, p: [x, yMen(x, z) + h, z], l: [lx, yMen(lx, lz) + lh, lz], fov: g((q) => q[3]) };
}
