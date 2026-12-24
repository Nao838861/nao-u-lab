// 場面ごとのカメラと、戦場の時計。t は場面の頭からの秒
const cl = (x) => Math.max(0, Math.min(1, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * x * (x * (6 * x - 15) + 10); };
// 点を時刻でつなぐ。高さと距離は対数で補間するので、寄る速さが一定に見える
const path = (K) => (t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1].t) i++; const a = K[i], b = K[i + 1], u = ss(a.t, b.t, t), L = (p, q) => p + (q - p) * u; const da = Math.log(a.d), D = Math.exp(L(da, Math.log(b.d))), w = Math.abs(b.d - a.d) < 1e-6 ? u : (a.d - D) / (a.d - b.d), W = (p, q) => p + (q - p) * w, tx = W(a.x, b.x), tz = W(a.z, b.z), el = L(a.el, b.el) * Math.PI / 180, az = L(a.az, b.az) * Math.PI / 180; return { p: [tx + Math.sin(az) * Math.cos(el) * D, 0, tz + Math.cos(az) * Math.cos(el) * D], t: [tx, tz], rise: Math.sin(el) * D, fov: L(a.fov, b.fov) }; };
const lerpT = (K) => (t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const [a, x] = K[i], [b, y] = K[i + 1]; return x + (y - x) * (t - a) / (b - a); };
const H = (h, m = 0, s = 0) => h * 3600 + m * 60 + s;
// 時計の速さ（戦場の秒 / 画面の秒）を点で決め、足し合わせる
const clock = (t0, K) => { const A = [t0]; const r = lerpT(K); for (let i = 0; i < 4000; i++) A.push(A[i] + r(Math.min((i + .5) / 30, K.at(-1)[0])) / 30); return (t) => { const x = Math.max(0, t * 30), i = Math.floor(x); return t < 0 ? t0 + t * K[0][1] : A[i] + (A[i + 1] - A[i]) * (x - i); }; };
const T1 = { T: (t) => H(10) + t * 20 };
const Zt = clock(H(10), [[0, 25], [9, 25], [12, 12], [18, 10], [21, 1.6], [40, 1.6]]);
const soft = (K) => { const f = lerpT(K); return (t) => { let s = 0; for (let i = -6; i <= 6; i++) s += f(t + i / 24); return s / 13; }; }; // 速さの変わり目を 0.5 秒でならす
const EYE = (k) => { const [az, d, el] = { A: [15, 12, 15], B: [75, 12, 15], C: [-45, 13, 17], D: [15, 11, 27], E: [-45, 11, 27], F: [75, 11, 27], G: [15, 11.5, 36], H: [-20, 11.5, 36] }[process.env.EYE ?? k]; return [{ t: 29.2, x: -2498.5, z: -133.5, d: d + 1.5, el, az, fov: 40 }, { t: 35, x: -2498.5, z: -133.5, d, el: el - 1, az: az - 5, fov: 40 }]; };
const G = [-2517, -118]; // 1章で寄る組（宇喜多の前備、槍、39人）
// 3章の時計：8:20 → 小西が崩れる 13:23:12 → 宇喜多の本隊が崩れる 13:39:54
export const SHOTS = {
  // 1章：全景から1人まで、切らずに寄る
  Z: { T: Zt, men: [G[0], G[1], 60, 17.5], ag: 24, cam: path([{ t: 0, x: -250, z: 100, d: 7600, el: 40, az: 4, fov: 40 }, { t: 9.5, x: -300, z: 100, d: 7000, el: 40, az: 4, fov: 40 }, { t: 12.8, x: -2660, z: -190, d: 1050, el: 44, az: 12, fov: 40 }, { t: 18.2, x: -2640, z: -180, d: 930, el: 44, az: 14, fov: 40 }, { t: 21.2, x: G[0], z: G[1], d: 74, el: 42, az: 16, fov: 40 }, { t: 26.4, x: G[0], z: G[1], d: 66, el: 40, az: 18, fov: 40 }, ...EYE('A')]) },
  // 3章：題の下の総崩れ
  Rt: { T: clock(H(13, 41, 30), [[0, 1.6], [40, 1.6]]), cam: path([{ t: 0, x: -2960, z: -262, d: 62, el: 15, az: 62, fov: 40 }, { t: 5, x: -2975, z: -266, d: 52, el: 13, az: 57, fov: 40 }]) },
  // 3章：前列が減る → 士気 → しきい値 → 伝わる → 総崩れ。時計は戻らない
  K: { T: soft([[-2, H(8, 0)], [0, H(8, 30)], [9, H(10, 50)], [17.5, H(13, 20)], [19.5, H(13, 22, 50)], [22, H(13, 23, 12)], [34, H(13, 25)], [37, H(13, 39, 20)], [38.5, H(13, 39, 54)], [45.5, H(13, 41, 50)], [60, H(13, 45)]]), cam: path([{ t: 0, x: -2560, z: -470, d: 960, el: 47, az: 48, fov: 40 }, { t: 8.6, x: -2540, z: -460, d: 900, el: 47, az: 47, fov: 40 }, { t: 11.2, x: -2650, z: -400, d: 1650, el: 48, az: 44, fov: 40 }, { t: 34, x: -2670, z: -410, d: 1580, el: 48, az: 42, fov: 40 }, { t: 37.5, x: -2760, z: -330, d: 1380, el: 47, az: 42, fov: 40 }, { t: 47, x: -2790, z: -330, d: 1300, el: 47, az: 41, fov: 40 }]) },
  I: { T: soft([[-2, H(14, 30, 30)], [0, H(14, 30, 48)], [12, H(14, 33)]]), cam: path([{ t: 0, x: -2600, z: -1260, d: 760, el: 40, az: 48, fov: 40 }, { t: 12, x: -2620, z: -1270, d: 660, el: 38, az: 44, fov: 40 }]) },
  // v2：崩れた瞬間の地上の寄り。追う側から、背を向けて退く兵を見る
  Kg: { T: clock(H(13, 23, +(process.env.S0 ?? 13)), [[0, 1.6], [40, 1.6]]), cam: path((([x, z, d, el, az]) => [{ t: 0, x, z, d: d + 4, el, az, fov: 40 }, { t: 3, x: x - 3, z: z - 3, d, el: el - 1, az: az - 4, fov: 40 }])((process.env.CAM ?? '-2360,-575,44,13,50').split(',').map(Number))) },
  Ug: { T: clock(H(13, 39, +(process.env.S0 ?? 56)), [[0, 1.6], [40, 1.6]]), cam: path((([x, z, d, el, az]) => [{ t: 0, x, z, d: d + 4, el, az, fov: 40 }, { t: 3, x: x - 3, z: z - 1, d, el: el - 1, az: az - 4, fov: 40 }])((process.env.CAM ?? '-2927,-250,44,13,75').split(',').map(Number))) },
  pr: { T: Zt, ag: 0, cam: path([{ t: 0, x: -2480, z: -120, d: 150, el: 45, az: 20, fov: 40 }, { t: 60, x: -2480, z: -120, d: 150, el: 45, az: 20, fov: 40 }]) },
  w1: { ...T1, cam: path([{ t: 0, x: -900, z: 150, d: 8200, el: 42, az: 10, fov: 40 }, { t: 9, x: -900, z: 150, d: 8200, el: 42, az: 10, fov: 40 }]) },
  w2: { ...T1, cam: path([{ t: 0, x: -2650, z: -250, d: 1500, el: 42, az: 20, fov: 40 }, { t: 9, x: -2650, z: -250, d: 1500, el: 42, az: 20, fov: 40 }]) },
  w3: { ...T1, cam: path([{ t: 0, x: -2560, z: -184, d: 90, el: 42, az: 20, fov: 40 }, { t: 9, x: -2560, z: -184, d: 90, el: 42, az: 20, fov: 40 }]) },
  w4: { T: (t) => H(13, 22, 40) + t * 60, cam: path([{ t: 0, x: -2600, z: -430, d: 1900, el: 45, az: 40, fov: 40 }, { t: 9, x: -2600, z: -430, d: 1900, el: 45, az: 40, fov: 40 }]) },
  w5: { T: (t) => H(8, 20) + t * 1900, cam: path([{ t: 0, x: -2560, z: -330, d: 700, el: 45, az: 40, fov: 40 }, { t: 9, x: -2560, z: -330, d: 700, el: 45, az: 40, fov: 40 }]) },
};
