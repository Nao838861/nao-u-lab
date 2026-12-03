// 移動命令の経路：40m グリッドの通行区分で A*、そのあと橋・渡し・城門の正確な通過点を差し込む。
// 道幅（列の横の人数）は経路の点ごとに持つ。グリッドは大まかな通行だけを決め、兵の座標はマスに縛られない。
import { GRID, KIND, SX, SZ, CROSSINGS, gridIndex, refreshGrid } from './world.js';
import { CASTLES } from './castles.js';

const COST = { [KIND.road]: 1, [KIND.paddy]: 1.7, [KIND.reed]: 2.2, [KIND.flat]: 2.4, [KIND.forest]: 2.0, [KIND.dry]: 1.25, [KIND.wild]: 1.3,
  [KIND.village]: 1.3, [KIND.town]: 1.2, [KIND.buke]: 1.3, [KIND.temple]: 1.4, [KIND.castle]: 1.1 };
const BLOCK = new Set([KIND.sea, KIND.river, KIND.moat, KIND.wall]);
const OPEN_W = 11, ROAD_W = 6;
let gateCells = new Map();

export function initNav() {
  // 橋と渡しの上は通れる
  for (const c of CROSSINGS) {
    const dx = Math.sin(c.dir), dz = Math.cos(c.dir);
    for (let s = -c.len / 2 - 20; s <= c.len / 2 + 20; s += GRID.cell / 3) {
      const k = gridIndex(c.x + dx * s, c.z + dz * s);
      if (k >= 0) GRID.data[k] = KIND.road;
    }
  }
  // 城門の外・土橋・門・内
  for (const c of CASTLES) for (const g of c.gates) {
    for (const p of [g.outer, g.bridge, g.gate, g.inner]) { const k = gridIndex(p[0], p[1]); if (k >= 0) { GRID.data[k] = KIND.road; gateCells.set(k, { c, g }); } }
  }
  refreshGrid();
}
const cellXZ = (k) => [(k % GRID.w + .5) * GRID.cell - SX / 2, (Math.floor(k / GRID.w) + .5) * GRID.cell - SZ / 2];
const passable = (k) => k >= 0 && !BLOCK.has(GRID.data[k]);

// 二分ヒープ
class Heap { constructor() { this.a = []; } push(k, p) { const a = this.a; a.push([p, k]); let i = a.length - 1; while (i) { const j = (i - 1) >> 1; if (a[j][0] <= a[i][0]) break; [a[i], a[j]] = [a[j], a[i]]; i = j; } }
  pop() { const a = this.a, top = a[0], last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[i], a[m]] = [a[m], a[i]]; i = m; } } return top[1]; }
  get size() { return this.a.length; } }

function nearestPassable(k) {
  if (passable(k)) return k;
  const W = GRID.w, i0 = k % W, j0 = Math.floor(k / W);
  for (let r = 1; r < 8; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    const q = (j0 + dj) * W + i0 + di;
    if (Math.max(Math.abs(di), Math.abs(dj)) === r && passable(q)) return q;
  }
  return -1;
}
function astar(a, b) {
  const W = GRID.w, H = GRID.h, N = W * H;
  const g = new Float32Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const bx = b % W, bz = Math.floor(b / W);
  const heap = new Heap();
  g[a] = 0; heap.push(a, 0);
  const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  let n = 0;
  while (heap.size) {
    const u = heap.pop();
    if (closed[u]) continue;
    closed[u] = 1;
    if (u === b || ++n > 120000) break;
    const ux = u % W, uz = Math.floor(u / W);
    for (const [dx, dz, l] of D) {
      const x = ux + dx, z = uz + dz;
      if (x < 0 || z < 0 || x >= W || z >= H) continue;
      const v = z * W + x;
      if (closed[v] || !passable(v)) continue;
      if (dx && dz && (!passable(uz * W + x) || !passable(z * W + ux))) continue; // 斜めに角を抜けない
      const c = g[u] + l * (COST[GRID.data[v]] || 1.3);
      if (c < g[v]) { g[v] = c; prev[v] = u; heap.push(v, c + Math.hypot(x - bx, z - bz) * 0.95); }
    }
  }
  if (prev[b] < 0 && a !== b) return null;
  const out = [];
  for (let u = b; u >= 0; u = prev[u]) out.push(u);
  return out.reverse();
}
function lineOK(ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / d, nz = (bx - ax) / d, w = GRID.cell * 0.35;
  for (let t = 0; t <= d; t += GRID.cell / 4) for (const o of [0, -w, w]) {
    const k = gridIndex(ax + (bx - ax) * t / d + nx * o, az + (bz - az) * t / d + nz * o);
    if (!passable(k) || gateCells.has(k)) return false;
  }
  return true;
}
const widthAt = (x, z) => { const k = gridIndex(x, z); return k >= 0 && GRID.data[k] === KIND.road ? ROAD_W : OPEN_W; };

// from → to の経路点 [{x,z,w,narrow?}]。通れなければ null
export function findPath(fx, fz, tx, tz) {
  const cl = (v, h) => Math.max(-h + 30, Math.min(h - 30, v));
  fx = cl(fx, SX / 2); fz = cl(fz, SZ / 2); tx = cl(tx, SX / 2); tz = cl(tz, SZ / 2);
  const a = nearestPassable(gridIndex(fx, fz)), b = nearestPassable(gridIndex(tx, tz));
  if (a < 0 || b < 0) return null;
  const cells = astar(a, b);
  if (!cells) return null;
  // 門のマスは正確な点の列に置き換える。それ以外は見通しで間引く。
  const raw = [];
  let lastGate = null;
  for (const k of cells) {
    const gc = gateCells.get(k);
    if (gc) {
      if (lastGate === gc.g) continue;
      lastGate = gc.g;
      const g = gc.g, prevPt = raw[raw.length - 1] || { x: fx, z: fz };
      const seq = [g.outer, g.bridge, g.gate, g.inner];
      const dOut = Math.hypot(prevPt.x - g.outer[0], prevPt.z - g.outer[1]), dIn = Math.hypot(prevPt.x - g.inner[0], prevPt.z - g.inner[1]);
      if (dIn < dOut) seq.reverse();
      seq.forEach((p, i) => raw.push({ x: p[0], z: p[1], w: i === 0 || i === 3 ? ROAD_W : g.width, gate: true, label: i === 1 || i === 2 ? `${gc.c.name}の${g.ring === 0 ? '内' : ''}門` : null }));
      continue;
    }
    lastGate = null;
    const [x, z] = cellXZ(k);
    raw.push({ x, z });
  }
  raw[0] = { x: fx, z: fz };
  raw.push({ x: tx, z: tz });
  const pts = [raw[0]];
  let i = 0;
  while (i < raw.length - 1) {
    let j = raw.length - 1;
    if (raw[i].gate) j = i + 1;
    else while (j > i + 1 && (raw[j].gate ? raw.slice(i + 1, j).some((p) => p.gate) || !lineOK(raw[i].x, raw[i].z, raw[j].x, raw[j].z) : !lineOK(raw[i].x, raw[i].z, raw[j].x, raw[j].z))) j--;
    pts.push(raw[j]);
    i = j;
  }
  // 細かく刻んで、橋・渡しの通過点を差し込み、道幅を付ける
  const out = [];
  for (let q = 0; q < pts.length; q++) {
    const p = pts[q];
    if (q > 0) {
      const a2 = pts[q - 1];
      if (!p.gate || !a2.gate) {
        // この区間で川を渡る橋
        const cross = CROSSINGS.map((c) => {
          const dx = p.x - a2.x, dz = p.z - a2.z, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((c.x - a2.x) * dx + (c.z - a2.z) * dz) / L));
          return { c, t, d: Math.hypot(a2.x + dx * t - c.x, a2.z + dz * t - c.z) };
        }).filter((q2) => q2.d < 34).sort((u, v) => u.t - v.t);
        const L = Math.hypot(p.x - a2.x, p.z - a2.z), n = Math.max(1, Math.ceil(L / 15));
        let lastT = 0;
        for (const { c, t } of cross) {
          for (let k = 1; k < n; k++) { const tt = k / n; if (tt > lastT && tt < t) out.push({ x: a2.x + (p.x - a2.x) * tt, z: a2.z + (p.z - a2.z) * tt, w: widthAt(a2.x + (p.x - a2.x) * tt, a2.z + (p.z - a2.z) * tt) }); }
          const dx = Math.sin(c.dir), dz = Math.cos(c.dir), sgn = Math.sign((p.x - a2.x) * dx + (p.z - a2.z) * dz) || 1;
          const w = c.kind === 'bridge' ? c.width : 4.5, name = c.kind === 'bridge' ? '板橋' : '渡し';
          out.push({ x: c.x - dx * sgn * (c.len / 2 + 6), z: c.z - dz * sgn * (c.len / 2 + 6), w: ROAD_W });
          out.push({ x: c.x - dx * sgn * (c.len / 2 - 1), z: c.z - dz * sgn * (c.len / 2 - 1), w, label: name });
          out.push({ x: c.x + dx * sgn * (c.len / 2 - 1), z: c.z + dz * sgn * (c.len / 2 - 1), w });
          out.push({ x: c.x + dx * sgn * (c.len / 2 + 6), z: c.z + dz * sgn * (c.len / 2 + 6), w: ROAD_W });
          lastT = t;
        }
        for (let k = 1; k < n; k++) { const tt = k / n; if (tt > lastT) out.push({ x: a2.x + (p.x - a2.x) * tt, z: a2.z + (p.z - a2.z) * tt, w: widthAt(a2.x + (p.x - a2.x) * tt, a2.z + (p.z - a2.z) * tt) }); }
      }
    }
    out.push({ ...p, w: p.w ?? widthAt(p.x, p.z) });
  }
  return out;
}
// 列が細くなる所（道幅が 5m 未満の区間の入口）
export function narrowPoints(pts) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], prev = pts[i - 1];
    if (p.w < 5 && (!prev || prev.w >= 5 || p.label)) out.push({ x: p.x, z: p.z, files: Math.max(1, Math.floor(p.w / 1.25)), label: p.label || '細道' });
  }
  // 同じ所の重複を除く
  return out.filter((q, i) => !out.slice(0, i).some((r) => Math.hypot(r.x - q.x, r.z - q.z) < 20));
}
