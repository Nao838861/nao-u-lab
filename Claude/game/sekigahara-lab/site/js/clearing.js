// 本編で木を払う所。A：森のまま、B：戦場と小早川の下山路を控えめに払う（本編）、N1：B に南宮山の道を足した案（未採用）。予告編の間は A に戻す
// 帯 = { p: [[x, z, 半径], ...], keep: 帯の中に残す木立の割合 }。縁は揺らぎで崩し、残す木は塊で残す
export const PLAN = 'N1';
const B = [
  { keep: .24, p: [[-2830, -640, 60], [-2850, -430, 95], [-2920, -290, 120], [-3010, -240, 95]] }, // 宇喜多の後ろの林
  { keep: .20, p: [[-2960, -70, 80], [-2890, 30, 85], [-2790, 95, 60]] }, // 藤川台の南の木立（小川・戸田・平塚）
  { keep: .22, p: [[-3330, -70, 80], [-3310, 110, 105], [-3210, 40, 105], [-3110, -110, 100]] }, // 大谷の陣の前
  { keep: .30, p: [[-2990, 1430, 120], [-3040, 1180, 175], [-3130, 900, 165], [-3190, 620, 165], [-3290, 380, 160], [-3340, 180, 120]] }, // 松尾山を下りる道
];
// 南宮山：毛利の陣 → 尾根の一本道 → 道をふさぐ吉川の陣 → 麓。両側は森のまま残す
const road = (r, k) => [
  { keep: k, p: [[1470, 960, 125 * r], [1560, 860, 120 * r], [1700, 830, 120 * r], [1720, 960, 110 * r], [1690, 1120, 125 * r]] }, // 毛利の陣
  { keep: .02, p: [[1560, 850, 62 * r], [1500, 650, 56 * r], [1340, 510, 52 * r], [1280, 360, 48 * r], [1275, 230, 42 * r], [1325, 110, 46 * r]] }, // 尾根の道
  { keep: k, p: [[1305, 40, 62 * r], [1350, 15, 80 * r], [1400, -5, 62 * r]] }, // 吉川の陣（道をふさぐ）
  { keep: .02, p: [[1340, -60, 48 * r], [1262, -190, 44 * r], [1230, -380, 50 * r], [1190, -560, 54 * r], [1090, -760, 66 * r]] }, // 麓まで
];
const N1 = [...B, ...road(1, .12)];
const PLANS = { A: null, B, N1 };
const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
const fb = (x, y) => vn(x, y) * .55 + vn(x * 2.1 + 9, y * 2.1 + 4) * .3 + vn(x * 4.3 + 31, y * 4.3 + 17) * .15;
// 区間ごとの [最小 x, 最大 x, 最小 z, 最大 z] と、計画全体の外接の箱
const BOX = {}; for (const n in PLANS) if (PLANS[n]) { const S = PLANS[n].map(({ p }) => p.slice(1).map((b, k) => { const a = p[k], r = Math.max(a[2], b[2]) * 1.7 + 1e-6; return [Math.min(a[0], b[0]) - r, Math.max(a[0], b[0]) + r, Math.min(a[1], b[1]) - r, Math.max(a[1], b[1]) + r]; })), F = S.flat(); BOX[n] = { S, x0: Math.min(...F.map((q) => q[0])), x1: Math.max(...F.map((q) => q[1])), z0: Math.min(...F.map((q) => q[2])), z1: Math.max(...F.map((q) => q[3])) }; }
/** その場所の木がどれだけ払われているか（0 = 森のまま、1 = 草地） */
export function cleared(name, x, z) {
  const L = PLANS[name]; if (!L) return 0; const A = BOX[name]; if (x < A.x0 || x > A.x1 || z < A.z0 || z > A.z1) return 0; let best = 0, w = null;
  for (let i = 0; i < L.length; i++) for (let k = 0, { p, keep } = L[i], S = A.S[i]; k < p.length - 1; k++) { const X = S[k]; if (x < X[0] || x > X[1] || z < X[2] || z > X[3]) continue;
    const [ax, az, ar] = p[k], [bx, bz, br] = p[k + 1], ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))), r = ar + (br - ar) * t, d = Math.hypot(x - ax - ex * t, z - az - ez * t); if (d > r * 1.7) continue;
    w ??= [fb(x / 95 + 3, z / 95), fb(x / 52 + 40, z / 52 + 11)]; // 縁の揺らぎと、残す木立の塊
    const q = d / (r * (.62 + .76 * w[0])), e = 1 - ss(.80, 1.18, q); best = Math.max(best, e * ss(keep * .55 + .22 - .06, keep * .55 + .22 + .06, w[1])); }
  return best;
}
/** 一本ずつの判定。縁では木がまばらに減っていく */
export const felled = (name, x, z) => { const c = cleared(name, x, z); return c > 0 && c > .12 + .76 * h2(x * .37, z * .53); };
// 人が踏み固めた道。毛利の陣から吉川の陣を通って麓まで
const TRAIL = [[1690, 1020], [1600, 890], [1540, 760], [1490, 640], [1400, 560], [1325, 480], [1285, 370], [1270, 260], [1292, 170], [1330, 95], [1348, 20], [1345, -60], [1290, -140], [1250, -230], [1235, -380], [1195, -540], [1140, -660], [1080, -780]];
function trail(x, z) { let m = 1e9; for (let k = 0; k < TRAIL.length - 1; k++) { const [ax, az] = TRAIL[k], [bx, bz] = TRAIL[k + 1], ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); m = Math.min(m, Math.hypot(x - ax - ex * t, z - az - ez * t)); } return m; }
/** 地面と草に渡す一枚。r：払った所（森の色から草地へ）、g：踏み固めた道 */
export function clearingMap(name, SX, SY, W, H) {
  const d = new Uint8Array(W * H * 2), road = name[0] === 'N';
  if (PLANS[name]) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = ((i + .5) / W - .5) * SX, z = ((j + .5) / H - .5) * SY, o = (j * W + i) * 2; d[o] = Math.round(cleared(name, x, z) * 255);
    if (road && x > 900 && x < 1900 && z > -900 && z < 1150) d[o + 1] = Math.round(255 * (1 - ss(5, 15, trail(x + (fb(x / 40, z / 40) - .5) * 26, z + (fb(x / 40 + 7, z / 40) - .5) * 26))));
  }
  return d;
}
