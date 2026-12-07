// 合戦の一場面：隣国の街道口から攻め手が入り、街道で迎撃隊とぶつかり、支城（または本拠）の門前まで、同じ地形・同じ兵で通す。
// AI の侵攻路は街道網の最短路。プレイヤーは隊を選んで右クリックで命じる（経路はグリッドの A*）。橋と土橋の幅で列が細る。
// 勝敗・撤退・攻城の規則は未決。
import * as THREE from 'three';
import * as W from './world.js';
import * as K from './castles.js';
import { Army, Path } from './army.js';
import { fieldBattle, FIELD_PRESETS } from './fieldscenarios.js';
import { createLabArmy } from './labfield.js';
import { face } from './portraits.js';
import { findPath, narrowPoints, initNav } from './nav.js';

const $ = (id) => document.getElementById(id);
const GEO = W.GEO;
let PV; // province.js
let army = null, speed = 60, paused = false, autoCam = true, entry = 'mikawa', lines = [], unitLabels = [], lastEv = 0, clockT0 = 8 * 3600;
const picks = { shibata: true, sakuma: true, nobunaga: false };

// ───────── 街道網 ─────────
let G = null;
function buildGraph() {
  const nodes = [], adj = [];
  const add = (x, z, w, tag) => { nodes.push({ x, z, w, tag }); adj.push([]); return nodes.length - 1; };
  const link = (a, b) => { const d = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z); adj[a].push([b, d]); adj[b].push([a, d]); };
  const roadNodes = {};
  const inCastle = (x, z, pad = 10) => K.CASTLES.some((c) => c.rings.some((r) => {
    const ca = Math.cos(c.ang), sa = Math.sin(c.ang), dx = x - c.x, dz = z - c.z;
    const lx = dx * ca - dz * sa, lz = dx * sa + dz * ca - (r.oz || 0);
    return Math.abs(lx) < r.hx + r.moat + pad && Math.abs(lz) < r.hz + r.moat + pad;
  }));
  const blocked = (a, b) => {
    const A = nodes[a], B = nodes[b], d = Math.hypot(B.x - A.x, B.z - A.z);
    for (let t = 0; t <= d; t += 5) if (inCastle(A.x + (B.x - A.x) * t / d, A.z + (B.z - A.z) * t / d, 5)) return true;
    return false;
  };
  const bridgeNodes = (a, b) => {
    const d = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z), n = Math.max(1, Math.ceil(d / 18));
    let prev = a;
    for (let k = 1; k < n; k++) { const id = add(nodes[a].x + (nodes[b].x - nodes[a].x) * k / n, nodes[a].z + (nodes[b].z - nodes[a].z) * k / n, 5, 'link'); link(prev, id); prev = id; }
    link(prev, b);
  };
  // 城の敷地（堀の外縁まで）に入る道の節点は使わない
  for (const r of GEO.roads) {
    if (r.lane) continue;
    const ids = [];
    let prev = -1;
    for (let i = 0; i < r.pts.length; i++) {
      const seg = [];
      if (i > 0) {
        const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 18));
        for (let k = 1; k <= n; k++) seg.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
      } else seg.push(r.pts[0]);
      for (const [x, z] of seg) {
        if (inCastle(x, z)) { prev = -1; continue; }
        const id = add(x, z, r.w, r.id);
        if (prev >= 0) link(prev, id);
        ids.push(id); prev = id;
      }
    }
    roadNodes[r.id] = ids;
  }
  // 交わる道をつなぐ
  for (let a = 0; a < nodes.length; a++) for (let b = a + 1; b < nodes.length; b++) {
    if (nodes[a].tag === nodes[b].tag) continue;
    if (Math.abs(nodes[a].x - nodes[b].x) < 40 && Math.abs(nodes[a].z - nodes[b].z) < 40 && Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z) < 40 && !blocked(a, b)) link(a, b);
  }
  // 道の端は近くの別の道へつなぐ
  for (const [id, ids] of Object.entries(roadNodes)) for (const end of [ids[0], ids[ids.length - 1]]) {
    let best = -1, bd = 320;
    for (let k = 0; k < nodes.length; k++) { if (nodes[k].tag === id) continue; const d = Math.hypot(nodes[k].x - nodes[end].x, nodes[k].z - nodes[end].z); if (d < bd && !blocked(end, k)) { bd = d; best = k; } }
    if (best >= 0) bridgeNodes(end, best);
  }
  // 橋・渡しの幅
  for (const c of W.CROSSINGS) for (const id of roadNodes[c.road] || []) {
    const n = nodes[id];
    if (Math.hypot(n.x - c.x, n.z - c.z) < c.len / 2 + 2) n.w = c.kind === 'bridge' ? c.width : 4.5;
  }
  // 城の門：外 → 土橋 → 門 → 内
  const gates = {};
  for (const c of K.CASTLES) {
    const outerRing = c.rings.length - 1;
    const g = c.gates.find((q) => q.ring === outerRing && q.main) || c.gates.find((q) => q.ring === outerRing);
    const o = add(g.outer[0], g.outer[1], 6, 'gate'), b = add(g.bridge[0], g.bridge[1], g.width, 'gate'), gg = add(g.gate[0], g.gate[1], g.width, 'gate'), i = add(g.inner[0], g.inner[1], 6, 'gate');
    link(o, b); link(b, gg); link(gg, i);
    // 堀の外を巡る道。まわりの街道の端と門の外をこれにつなぐ
    const r = c.rings[outerRing], ex = r.hx + r.moat + 14, ez = r.hz + r.moat + 14, oz0 = r.oz || 0;
    const ringIds = [];
    const per = [[-ex, -ez], [ex, -ez], [ex, ez], [-ex, ez]];
    for (let q = 0; q < 4; q++) {
      const [ax, az] = per[q], [bx, bz] = per[(q + 1) % 4], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 15);
      for (let k = 0; k < n; k++) {
        const lx = ax + (bx - ax) * k / n, lz = az + (bz - az) * k / n + oz0;
        const ca = Math.cos(c.ang), sa = Math.sin(c.ang);
        ringIds.push(add(c.x + lx * ca + lz * sa, c.z - lx * sa + lz * ca, 6, 'ring'));
      }
    }
    for (let k = 0; k < ringIds.length; k++) link(ringIds[k], ringIds[(k + 1) % ringIds.length]);
    const nearRing = (id) => { let best = -1, bd = 1e9; for (const q of ringIds) { const d = Math.hypot(nodes[q].x - nodes[id].x, nodes[q].z - nodes[id].z); if (d < bd && !blocked(q, id)) { bd = d; best = q; } } return [best, bd]; };
    { const [q] = nearRing(o); if (q >= 0) link(o, q); }
    for (let k = 0; k < nodes.length; k++) {
      if (nodes[k].tag === 'gate' || nodes[k].tag === 'ring') continue;
      const [q, d] = nearRing(k);
      if (q >= 0 && d < 70) bridgeNodes(k, q);
    }
    gates[c.id] = { outer: o, inner: i, info: g, castle: c };
  }
  for (;;) {
    const comp = new Int32Array(nodes.length).fill(-1);
    let nc = 0;
    for (let i = 0; i < nodes.length; i++) if (comp[i] < 0) { const st = [i]; comp[i] = nc; while (st.length) { const u = st.pop(); for (const [v] of adj[u]) if (comp[v] < 0) { comp[v] = nc; st.push(v); } } nc++; }
    if (nc <= 1) break;
    let best = null, bd = 1e18;
    for (let i = 0; i < nodes.length; i++) if (comp[i] !== 0) continue; else for (let j = 0; j < nodes.length; j++) if (comp[j] !== 0) { const d = (nodes[i].x - nodes[j].x) ** 2 + (nodes[i].z - nodes[j].z) ** 2; if (d < bd && !blocked(i, j)) { bd = d; best = [i, j]; } }
    if (!best) break;
    bridgeNodes(best[0], best[1]);
  }
  G = { nodes, adj, roadNodes, gates };
}
function nearestNode(x, z) {
  let best = -1, bd = 1e18;
  G.nodes.forEach((n, i) => { if (n.tag === 'gate') return; const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = i; } });
  return best;
}
function route(a, b) {
  const N = G.nodes.length, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
  dist[a] = 0;
  const heap = [[0, a]];
  while (heap.length) {
    let mi = 0;
    for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[mi][0]) mi = i;
    const [d, u] = heap.splice(mi, 1)[0];
    if (done[u]) continue;
    done[u] = 1;
    if (u === b) break;
    for (const [v, w] of G.adj[u]) if (d + w < dist[v]) { dist[v] = d + w; prev[v] = u; heap.push([dist[v], v]); }
  }
  const out = [];
  for (let u = b; u >= 0; u = prev[u]) out.push(G.nodes[u]);
  return out.reverse().map((n) => ({ x: n.x, z: n.z, w: n.w }));
}
function smoothPts(pts) {
  // 角を少し丸める（列が折れ線で跳ねないように）
  return pts.map((p, i) => {
    if (i === 0 || i === pts.length - 1) return p;
    const a = pts[i - 1], b = pts[i + 1];
    return { x: p.x * .5 + (a.x + b.x) * .25, z: p.z * .5 + (a.z + b.z) * .25, w: p.w };
  });
}
function extendStart(pts, len) {
  const a = pts[0], b = pts[Math.min(3, pts.length - 1)], dx = a.x - b.x, dz = a.z - b.z, l = Math.hypot(dx, dz) || 1;
  return [{ x: a.x + dx / l * len, z: a.z + dz / l * len, w: a.w }, ...pts];
}

// ───────── 場面の定義 ─────────
const SCEN = {
  mikawa: { label: '三河口 → 那古野城', from: '三河・今川義元', target: 'nagoya', field: 'furuwatari', color: '#8f5bab',
    attack: [['朝比奈泰朝', 600, 1.05], ['松平元康', 520, 1.1], ['井伊直盛', 420, 1.0]],
    garrison: ['林秀貞', 260], text: '鎌倉街道を沓掛から入り、鳴海・熱田を経て那古野へ。天白川の板橋で列が細る。' },
  unuma: { label: '犬山口 → 犬山城', from: '美濃・斎藤義龍', target: 'inuyama', field: null, color: '#4f7fb8',
    attack: [['長井道利', 560, 1.0], ['日根野弘就', 460, 1.05]],
    garrison: ['織田信清', 300], text: '中山道の鵜沼から木曽川を渡ってすぐ犬山。清洲からの後詰は遠く、門前の攻防が先に始まる。' },
  mino: { label: '美濃口 → 清洲城', from: '美濃・斎藤義龍', target: 'kiyosu', field: 'okoshi', color: '#4f7fb8',
    attack: [['安藤守就', 560, 1.0], ['氏家直元', 500, 1.0], ['稲葉良通', 520, 1.05]],
    garrison: ['留守居', 320], text: '美濃路を起の渡しで木曽川を越え、本拠の清洲へ直に向かう。' },
  ise: { label: '伊勢口 → 清洲城', from: '伊勢・北畠具教', target: 'kiyosu', field: 'shobata', color: '#4f9a62',
    attack: [['長野具藤', 520, 0.95], ['服部友貞', 480, 1.0]],
    garrison: ['留守居', 320], text: '佐屋の渡しから津島を経て清洲へ。津島の湊町を抜ける。' },
};
const DEFENDERS = [
  { id: 'shibata', name: '柴田勝家', n: 460, q: 1.15 },
  { id: 'sakuma', name: '佐久間信盛', n: 380, q: 0.95 },
  { id: 'nobunaga', name: '織田信長', n: 620, q: 1.25 },
];
const ODA = '#d6ad2e';
let mode = 'defend'; // defend: 織田の隊を操作 / attack: 攻め手を操作 / watch: 両軍おまかせ
const MODES = { defend: '守り手（織田）を操作', attack: '攻め手を操作', watch: '観戦（両軍おまかせ）' };

function plan(key) {
  const sc = SCEN[key], e = GEO.entries.find((q) => q.id === key);
  const road = GEO.roads.find((r) => r.id === e.road), end = road.pts[road.pts.length - 1];
  const start = nearestNode(end[0], end[1]);
  const gt = G.gates[sc.target];
  const ap = extendStart(smoothPts(route(start, gt.outer)), 900);
  const attackPath = new Path(ap);
  let fieldPt;
  const f = sc.field && GEO.fields.find((q) => q.id === sc.field);
  if (f) fieldPt = { x: f.x, z: f.z, name: f.name };
  else if (key === 'ise') { const s = attackPath.len * 0.55, p = attackPath.at(s); fieldPt = { x: p.x, z: p.z, name: '勝幡の野' }; }
  const fieldS = fieldPt ? attackPath.nearest(fieldPt.x, fieldPt.z) : null;
  if (fieldPt) { const p = attackPath.at(fieldS); fieldPt.x = p.x; fieldPt.z = p.z; }
  const kg = G.gates.kiyosu;
  let defendPath, holdFace = null;
  if (fieldPt) {
    defendPath = new Path(smoothPts(route(kg.inner, nearestNode(fieldPt.x, fieldPt.z))));
    const up = attackPath.at(fieldS - 200);
    const dx = up.x - fieldPt.x, dz = up.z - fieldPt.z, l = Math.hypot(dx, dz) || 1;
    holdFace = { dx: dx / l, dz: dz / l };
  } else defendPath = new Path(smoothPts(route(kg.inner, gt.outer)));
  const fromNode = fieldPt ? nearestNode(fieldPt.x, fieldPt.z) : gt.outer;
  const retreat = new Path(smoothPts(route(fromNode, gt.inner)));
  return { sc, attackPath, fieldPt, fieldS, defendPath, holdFace, retreat, gate: gt };
}

// ───────── 経路の線 ─────────
function lineObj(pts3, color, dashed, opacity = 0.85) {
  const g = new THREE.BufferGeometry().setFromPoints(pts3);
  const m = new THREE.LineDashedMaterial({ color, dashSize: 30, gapSize: dashed ? 18 : 0.01, transparent: true, opacity, depthTest: false });
  const l = new THREE.Line(g, m);
  l.computeLineDistances();
  l.renderOrder = 6;
  return l;
}
function drawLine(path, color, dashed) {
  const pts = [];
  for (let s = 0; s <= path.len; s += 12) { const p = path.at(s); pts.push(new THREE.Vector3(p.x, W.heightAt(p.x, p.z) + 2.5, p.z)); }
  const l = lineObj(pts, color, dashed);
  W.scene.add(l);
  lines.push(l);
}
function clearLines() { for (const l of lines) { W.scene.remove(l); l.geometry.dispose(); } lines = []; }

// ───────── 開始・終了 ─────────
let current = null;
export function selectEntry(key, fly) {
  if (!G) buildGraph();
  if (army && key === entry) { render(); return; }
  entry = key;
  if (army) reset();
  current = plan(key);
  clearLines();
  drawLine(current.attackPath, 0xb23a24, true);
  if (mode === 'watch' || mode === 'attack') drawLine(current.defendPath, 0xd6ad2e, true);
  render();
  if (fly) {
    const p = current.attackPath.at(900);
    const q = current.fieldPt || { x: current.gate.info.outer[0], z: current.gate.info.outer[1] };
    const cx = (p.x + q.x) / 2, cz = (p.z + q.z) / 2, d = Math.hypot(p.x - q.x, p.z - q.z);
    W.setFollow(null);
    W.flyTo(W.view(cx, cz, Math.max(2600, d * 1.4), 0.95, 0.3), 2.4);
  }
}
function start() {
  if (!current) selectEntry(entry);
  if (army) reset();
  clearLines();
  const { sc, attackPath, fieldPt, defendPath, holdFace, retreat, gate } = current;
  army = new Army();
  army.repathTo = (u, t) => { const p = findPath(u.center.x, u.center.z, t.center.x, t.center.z); if (p) { const ch = u.chase; army.orderMove(u, p, null); u.chase = ch; u.repath = army.t + 8; } };
  army.slowGround = (x, z) => { const k = W.gridIndex(x, z); return k >= 0 && W.PASS_OF[W.GRID.data[k]] >= 2; };
  army.inBand = (x, z) => !!K.inBand(x, z);
  army.castles = K.CASTLES;
  army.retreatFor = (u) => {
    // 操作中の織田の隊は近い自分の城へ退く
    const cs = K.CASTLES.filter((c) => !c.taken).sort((a, b) => Math.hypot(a.x - u.center.x, a.z - u.center.z) - Math.hypot(b.x - u.center.x, b.z - u.center.z));
    for (const c of cs) { const g = c.gates.find((q) => q.ring === c.rings.length - 1 && q.main) || c.gates[0]; const p = findPath(u.center.x, u.center.z, g.inner[0], g.inner[1]); if (p) { u.enterCastle = c.name; u.innerPt = g.inner; return new Path(p); } }
    return null;
  };
  const playerAtt = mode === 'attack', playerDef = mode === 'defend';
  // 攻め手を操作するときは全隊が地図の内（入口の内側）に並んだところから
  let s0 = playerAtt ? 900 + sc.attack.reduce((a, q) => a + q[1] / 5 * 1.7 + 30, 0) + 40 : 880;
  const rev = (path) => new Path([...path.p].reverse());
  for (const [name, n, q] of sc.attack) {
    const u = army.addUnit({ name, side: 0, color: sc.color, n, quality: q, path: attackPath, s0, files: 8, gateInfo: playerAtt ? null : gate.info, castleName: gate.castle.name, ctrl: playerAtt ? 'player' : 'ai', mode: playerAtt ? 'hold' : 'march' });
    u.retreat = rev(attackPath);
    s0 -= n / 5 * 1.7 + 30;
  }
  const outerRing = gate.castle.rings.length - 1;
  const slots = gate.castle.wallSlots.filter((s) => s.ring === outerRing).sort((a, b) => Math.hypot(a.x - gate.info.outer[0], a.z - gate.info.outer[1]) - Math.hypot(b.x - gate.info.outer[0], b.z - gate.info.outer[1]));
  army.addUnit({ name: sc.garrison[0], side: 1, color: ODA, n: sc.garrison[1], quality: 1, mode: 'garrison', slots: slots.slice(0, sc.garrison[1]) });
  // 本丸にも少し
  if (gate.castle.rings.length > 1) {
    const inner = gate.castle.wallSlots.filter((s) => s.ring === 0);
    army.addUnit({ name: '本丸番', side: 1, color: ODA, n: 80, quality: 1, mode: 'garrison', slots: inner.filter((_, i) => i % 3 === 0).slice(0, 80) });
  }
  let ds = Math.min(defendPath.len - 10, DEFENDERS.filter((d) => picks[d.id]).reduce((a, d) => a + d.n / 5 * 1.7 + 30, 0) + 60);
  for (const d of DEFENDERS) {
    if (!picks[d.id]) continue;
    const u = army.addUnit({ name: d.name, side: 1, color: ODA, n: d.n, quality: d.q, path: defendPath, s0: ds, files: 8, pace: 1.08, ctrl: playerDef ? 'player' : 'ai', mode: playerDef ? 'hold' : 'march' });
    const idx = army.units.filter((q) => q.hold).length;
    if (fieldPt && !playerDef) u.hold = { s: defendPath.len - 4 - idx * 20, name: fieldPt.name, side: idx === 0 ? 0 : (idx % 2 ? 1 : -1) * (Math.ceil(idx / 2) * 75), ...holdFace };
    if (!playerDef) { u.retreat = retreat; u.enterCastle = gate.castle.name; u.innerPt = gate.info.inner; }
    ds -= d.n / 5 * 1.7 + 30;
  }
  const _face = army.lineFacing.bind(army);
  army.lineFacing = (u, sign) => {
    if (!(u.hold && u.hold.dx !== undefined)) return _face(u, sign);
    const p = u.path.at(u.s), rx = -u.hold.dz, rz = u.hold.dx;
    return { x: p.x + rx * u.hold.side, z: p.z + rz * u.hold.side, dx: u.hold.dx, dz: u.hold.dz };
  };
  army.build();
  army.log(`${sc.from}の軍勢 ${sc.attack.reduce((a, q) => a + q[1], 0).toLocaleString()}人が${GEO.entries.find((q) => q.id === entry).name}から尾張に入る`, attackPath.at(900));
  const defs = DEFENDERS.filter((d) => picks[d.id]);
  if (playerDef) army.log(`清洲の大手に${defs.map((d) => d.name).join('・')}が揃った。隊を選んで右クリックで命じる`, defendPath.at(0));
  else army.log(defs.length ? `清洲から${defs.map((d) => d.name).join('・')}が${fieldPt ? fieldPt.name + 'へ迎え撃ちに' : gate.castle.name + 'へ後詰に'}出る` : `迎撃は出さず、${gate.castle.name}に籠もる`, defendPath.at(0));
  lastEv = 0; paused = false; dockBuilt = 0;
  PV.setBattleDock(true);
  // 会敵までは長いので速く進め、敵が近づいたら自動で戦いの速さに落とす（autoSpeed）
  speed = FAST; Object.assign(AUTO, { near: false, prev: null, userSet: false, calm: 0, t: 0 });
  $('battle-bar').hidden = false;
  setSel([]);
  const p = playerDef ? defendPath.at(200) : attackPath.at(860);
  W.setFollow(null);
  W.flyTo(W.view(p.x, p.z, playerDef ? 700 : 520, 0.62, Math.atan2(p.dx, p.dz) + Math.PI + 0.6), 2.5);
  if (playerAtt || playerDef) setTimeout(() => setSel(army ? army.units.filter((u) => u.ctrl === 'player') : []), 2600);
  render();
}

// ───────── 野戦テスト ─────────
// 戦線実験室のエンジン（labcore.js・実験室の写し）をそのまま回す。状況を選ぶと、両軍が向き合った所からすぐ始まる。
// 「実験室の状況」は実験室と同じ人数・配置・初動の台本。「大きな隊」は国マップの規模（数百人の隊）を外から並べる。
const BLUE = '#4f7fb8', RED = '#c0503a';
const LAB = {
  // 実験室の状況（実験室と同じ）
  qualityEqual: { group: 'lab', name: '同数・同条件', text: '歩兵108対108。両方が攻める（実験室と同じ）', mode: 'qualityEqual' },
  quality: { group: 'lab', name: '同数・朱が精鋭', text: '朱だけ練度・士気・指揮が高い', mode: 'quality' },
  front: { group: 'lab', name: '全軍を正面へ', text: '三隊ずつ＋鉄砲＋予備。予備も正面へ', mode: 'front' },
  early: { group: 'lab', name: '後詰を早く出す', text: '朱の騎馬が右翼へ回り、蒼の後詰が早く出る', mode: 'early' },
  late: { group: 'lab', name: '後詰が遅れる', text: '同じ形で、蒼の後詰が崩れを見てから出る', mode: 'late' },
  wedge: { group: 'lab', name: '騎馬の楔形 vs 構えなし', text: '騎馬68が構えていない歩兵132へ', mode: 'wedge' },
  wedgeBrace: { group: 'lab', name: '騎馬の楔形 vs 構えあり', text: '同じ突撃を、止まって構えた列が受ける', mode: 'wedgeBrace' },
  wedgeFracture: { group: 'lab', name: '騎馬 vs 消耗した中央', text: '受ける列の中央だけ疲れて士気が低い', mode: 'wedgeFracture' },
  footCharge: { group: 'lab', name: '歩兵の突撃', text: '歩兵132が歩兵132へ駆け込む', mode: 'footCharge' },
  ...FIELD_PRESETS,
};
const LAB_PLACES = {
  oguchi: { name: '小口の野（原）', at: () => { const f = GEO.fields.find((q) => q.id === 'oguchi'); return [f.x, f.z]; } },
  furuwatari: { name: '古渡の野', at: () => { const f = GEO.fields.find((q) => q.id === 'furuwatari'); return [f.x, f.z]; } },
  paddy: { name: '清洲の南（田）', at: () => { const c = K.CASTLES.find((q) => q.id === 'kiyosu'); return [c.x + 250, c.z + 1300]; } },
};
let labPreset = 'qualityEqual', labPlace = 'oguchi', labScale = 1, labSeed = 13057;
function startLab(replaySpeed) {
  if (army) reset();
  clearLines();
  const P = LAB[labPreset], [cx, cz] = LAB_PLACES[labPlace].at();
  const playSide = mode === 'attack' ? 0 : mode === 'defend' ? 1 : -1;
  const big = !P.mode;
  const sim = big ? fieldBattle(P, labScale, labSeed) : undefined;
  const background = sim?.soldiers.length >= 3000 ? { preset: P, scale: labScale, seed: labSeed } : null;
  army = createLabArmy({ mode: P.mode, sim, background, cx, cz, colors: [BLUE, RED], playSide });
  army.lab.settings = { preset: labPreset, place: labPlace, scale: labScale, seed: labSeed };
  army.lab.compactLabels = playSide < 0 && P.orders === 'cannae';
  army.lab.sideNames = P.sideNames;
  army.lab.title = big && labScale !== 1 ? `${P.name}（兵数×${labScale}）` : P.name;
  army.log(`野戦テスト：${army.lab.title}（${LAB_PLACES[labPlace].name}）`, { x: cx, z: cz });
  lastEv = 0; paused = playSide === 0 && !!P.openingHint; dockBuilt = 0;
  PV.setBattleDock(true);
  const frontView = !!P.viewDistance;
  army.lab.frontView = frontView;
  speed = frontView ? (replaySpeed ?? 4) : 10;
  Object.assign(AUTO, { near: true, prev: null, userSet: true, calm: 0, t: 0 });
  $('battle-bar').hidden = false;
  setSel(paused ? [army.units[0]] : []);
  renderBar();
  W.cancelFly();
  W.setFollow(null);
  // 横長の画面では、長い結果表の横に両翼を収める。
  const viewZ = cz + (P.viewOffsetZ || 0) * Math.sqrt(labScale) * Math.max(0, Math.min(1, innerWidth / innerHeight - .8));
  const view = frontView ? W.view(cx, viewZ, P.viewDistance * Math.sqrt(labScale), 1.35, P.viewYaw ?? Math.PI / 2)
    : W.view(cx, cz + 30, big ? 420 : 220, .8, .2);
  W.jumpTo(view);
  showLabPanel(true);
  updateLabPanel();
}
// 結果の一覧（右上）：人数・死傷・逃げた割合・士気、会敵からの時間
let labEl, lastLabRows;
function showLabPanel(on) {
  if (!labEl) { labEl = document.createElement('div'); labEl.className = 'lab-panel paper ui'; $('province').appendChild(labEl); }
  labEl.hidden = !on;
  if (!on) return;
  labEl.classList.toggle('many-units', army.lab.compactLabels);
  lastLabRows = '';
  const settings = army.lab.settings;
  const compare = LAB[settings.preset].compare;
  const hint = paused && army.t === 0 ? LAB[settings.preset].openingHint : '';
  labEl.innerHTML = `<h4>野戦テスト <small></small></h4>${hint ? `<p data-opening-hint>${hint}</p>` : ''}
    <table class="unitlist"><thead><tr><th>隊</th><th>踏みとどまる</th><th>死傷</th><th title="逃げている人数／味方に向かうか、その場で休んでいる人数">逃走中／再集結中</th><th>離脱</th><th title="列に戻った延べ人数／その後ふたたび敵と接触した延べ人数">復帰／再交戦</th><th title="踏みとどまる兵の平均スタミナ">余力</th><th title="逃走・再集結中も含む、戦場に残る兵の平均士気">士気</th><th>踏ん張り</th><th>状態</th></tr></thead><tbody></tbody></table>
    <div class="row"><button class="pill" data-lab-again>もう一度</button>${compare ? `<button class="pill" data-lab-compare>${LAB[compare].name.split('・').at(-1)}と比較</button>` : ''}<button class="pill" data-lab-close>やめる</button></div>`;
  function replay(preset) {
    labPreset = preset; labPlace = settings.place; labScale = settings.scale; labSeed = settings.seed;
    startLab(army.lab.frontView ? speed : undefined);
  }
  labEl.querySelector('[data-lab-again]').onclick = () => replay(settings.preset);
  if (compare) labEl.querySelector('[data-lab-compare]').onclick = () => replay(compare);
  labEl.querySelector('[data-lab-close]').onclick = () => { showLabPanel(false); reset(); };
  labEl.querySelector('tbody').onclick = e => {
    const b = e.target.closest('[data-lab-target]');
    if (!b) return;
    if (!sel.length) { note2('先に自分の隊を選んでください'); return; }
    const target = army.units[Number(b.dataset.labTarget)];
    for (const u of sel) army.orderAttack(u, target);
    updateLabPanel();
  };
}
function updateLabPanel() {
  if (!labEl || labEl.hidden || !army) return;
  if (army.t > 0) labEl.querySelector('[data-opening-hint]')?.remove();
  const contactAt = army.lab.contactAt;
  const elapsed = Math.floor(army.t - contactAt);
  const since = contactAt === null ? '会敵前' : `会敵から ${Math.floor(elapsed / 60)}分${String(elapsed % 60).padStart(2, '0')}秒`;
  const planning = paused && army.t === 0 && mode === 'attack' && LAB[army.lab.settings.preset].openingHint;
  const reportOrder = LAB[army.lab.settings.preset].reportOrder;
  const rows = army.units.map((_, row) => {
    const i = reportOrder?.[row] ?? row;
    const u = army.units[i];
    const lost = u.dead + u.wounded, run = u.alive - u.steady - u.regrouping;
    const first = u.firstBreak;
    const broke = first ? `<small class="break-note">崩れ始め　${first.cause}・死傷${Math.round(first.lost / first.total * 100)}%</small>` : '';
    const pct = value => value == null ? '—' : Math.round(value * 100) + '%';
    let state = army.stateName(u);
    if (planning && u.ctrl === 'player') {
      const cmd = army.lab.sim.units[i].cmd;
      state = cmd.k === 'attack' ? '攻撃 → ' + army.units[cmd.target].name
        : ({ hold: '待機', brace: '構える', move: '移動', charge: '突撃' }[cmd.k] || state);
    }
    const name = planning && u.side === 1 ? `<button class="pill" data-lab-target="${i}" title="選択中の${army.lab.sideNames?.[0] ?? '蒼'}の隊に攻撃を命じる">${u.name}</button>` : u.name;
    const { stats: field, training } = army.lab.sim.units[i];
    return `<tr><td title="訓練度 ${Math.round(training * 100)}／100。高いほど動揺に耐え、退いた後に立て直しやすい"><span class="chip" style="background:${u.color}"></span>${name}${broke}</td><td class="n">${u.steady}</td><td class="n">${lost}</td><td class="n">${run}／${u.regrouping}</td><td class="n">${u.escaped}</td><td class="n">${u.rallied}／${u.reengaged}</td><td class="n">${pct(u.energy)}</td><td class="n">${pct(field.n ? field.m : null)}</td><td class="n">${pct(u.nerve)}</td><td class="st">${state}</td></tr>`;
  }).join('');
  const decision = army.lab.sim.stats().decision;
  const outcome = decision === null ? '' : decision < 0 ? '・双方退却' : `・${army.lab.sideNames?.[decision] ?? (decision ? '朱' : '蒼')}の勝利`;
  labEl.querySelector('h4 small').textContent = army.lab.title + '・' + since + outcome;
  if (rows !== lastLabRows) { labEl.querySelector('tbody').innerHTML = rows; lastLabRows = rows; }
}
function reset() {
  if (labEl) labEl.hidden = true;
  if (army) army.dispose();
  army = null;
  for (const L of unitLabels) if (L) W.removeLabel(L);
  unitLabels = [];
  setSel([]); clearPreview(); hideMenu();
  $('battle-bar').hidden = true; $('ticker').hidden = true; dockBuilt = 0;
  PV.setBattleDock(false);
  W.setFollow(null);
  render();
}
export function pause() { paused = true; renderBar(); }
function followUnit(u) {
  const battle = army;
  const view = W.view(u.center.x, u.center.z, 260, 0.6, 0.5);
  if (battle.lab) {
    W.cancelFly();
    W.jumpTo(view);
    return;
  }
  const f = () => { if (!u.alive) return null; const c = u.center; return { x: c.x, y: W.heightAt(c.x, c.z), z: c.z }; };
  W.flyTo(view, 1.4);
  setTimeout(() => { if (army === battle) W.setFollow(f); }, 1500);
}

// ───────── 選択 ─────────
let sel = [];
const rings = [];
function setSel(list) {
  sel = list.filter((u) => u && u.ctrl === 'player' && u.alive);
  if (W.controls) W.controls.enableRotate = sel.length === 0;
  unitLabels.forEach((L, i) => L && L.el.classList.toggle('sel', sel.includes(army?.units[i])));
  renderUnits();
}
function updateRings() {
  while (rings.length < sel.length) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 48), new THREE.MeshBasicMaterial({ color: 0xfff4c8, transparent: true, opacity: 0.85, depthTest: false }));
    m.rotation.x = -Math.PI / 2; m.renderOrder = 7;
    W.scene.add(m); rings.push(m);
  }
  rings.forEach((m, i) => {
    const u = sel[i];
    m.visible = !!u && u.alive > 0;
    if (!m.visible) return;
    const r = Math.max(10, Math.sqrt(u.alive) * 1.15 + 4);
    m.position.set(u.center.x, W.heightAt(u.center.x, u.center.z) + 1.2, u.center.z);
    m.scale.setScalar(r);
  });
}

// ───────── 入力 ─────────
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function groundAt(cx, cy) {
  const el = W.renderer.domElement, r = el.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, W.camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  let t = 0, step = Math.max(2, W.camera.position.distanceTo(W.controls.target) / 400);
  for (let i = 0; i < 4000; i++) {
    const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
    if (y < W.heightAt(x, z)) {
      let lo = t - step, hi = t;
      for (let k = 0; k < 18; k++) { const mid = (lo + hi) / 2; if (o.y + d.y * mid < W.heightAt(o.x + d.x * mid, o.z + d.z * mid)) hi = mid; else lo = mid; }
      return { x: o.x + d.x * hi, z: o.z + d.z * hi };
    }
    t += step;
    if (t > 90000) break;
  }
  return null;
}
function unitAt(cx, cy) {
  if (!army) return null;
  const el = W.renderer.domElement, r = el.getBoundingClientRect(), v = new THREE.Vector3();
  let best = null, bd = 44;
  for (const u of army.units) {
    if (!u.alive || u.state === 'safe') continue;
    v.set(u.center.x, W.heightAt(u.center.x, u.center.z) + 1, u.center.z).project(W.camera);
    if (v.z > 1) continue;
    const sx = (v.x + 1) / 2 * r.width + r.left, sy = (1 - v.y) / 2 * r.height + r.top;
    const d = Math.hypot(sx - cx, sy - cy);
    if (d < bd) { bd = d; best = u; }
  }
  return best;
}
let drag = null, stormMode = false, prevT = 0, boxEl = null;
function setupInput() {
  const view = $('view'), el = W.renderer.domElement;
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  view.addEventListener('pointerdown', (e) => {
    if (!army) return;
    hideMenu();
    if (e.button === 0 && (e.ctrlKey || e.metaKey)) {
      W.controls.enabled = false;
      drag = { kind: 'box', x: e.clientX, y: e.clientY };
      boxEl = document.createElement('div'); boxEl.className = 'selbox'; view.appendChild(boxEl);
    } else if (e.button === 2 && sel.length) {
      drag = { kind: 'right', x: e.clientX, y: e.clientY, g: groundAt(e.clientX, e.clientY) };
    } else if (e.button === 0) drag = { kind: 'left', x: e.clientX, y: e.clientY };
  }, { capture: true });
  addEventListener('pointermove', (e) => {
    if (!army) return;
    if (drag?.kind === 'box') {
      const x0 = Math.min(drag.x, e.clientX), y0 = Math.min(drag.y, e.clientY), r = view.getBoundingClientRect();
      Object.assign(boxEl.style, { left: x0 - r.left + 'px', top: y0 - r.top + 'px', width: Math.abs(e.clientX - drag.x) + 'px', height: Math.abs(e.clientY - drag.y) + 'px' });
      return;
    }
    if (drag?.kind === 'right' && drag.g && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 10) {
      const g2 = groundAt(e.clientX, e.clientY);
      if (g2) previewFacing(drag.g, g2);
      return;
    }
    if (sel.length && !drag && performance.now() - prevT > 160 && e.target === el) {
      prevT = performance.now();
      const g = groundAt(e.clientX, e.clientY);
      if (g) previewPath(g, e);
    }
  });
  addEventListener('pointerup', (e) => {
    if (!army || !drag) { drag = null; return; }
    const d = drag; drag = null;
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (d.kind === 'box') {
      W.controls.enabled = true;
      boxEl?.remove(); boxEl = null;
      const x0 = Math.min(d.x, e.clientX), x1 = Math.max(d.x, e.clientX), y0 = Math.min(d.y, e.clientY), y1 = Math.max(d.y, e.clientY);
      const r = W.renderer.domElement.getBoundingClientRect(), v = new THREE.Vector3();
      const got = army.units.filter((u) => {
        if (u.ctrl !== 'player' || !u.alive) return false;
        v.set(u.center.x, W.heightAt(u.center.x, u.center.z), u.center.z).project(W.camera);
        const sx = (v.x + 1) / 2 * r.width + r.left, sy = (1 - v.y) / 2 * r.height + r.top;
        return sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1;
      });
      setSel(e.shiftKey ? [...new Set([...sel, ...got])] : got);
      return;
    }
    if (d.kind === 'left' && moved < 5 && e.target === W.renderer.domElement) {
      const u = unitAt(e.clientX, e.clientY);
      if (u && u.ctrl === 'player') setSel(e.shiftKey ? (sel.includes(u) ? sel.filter((q) => q !== u) : [...sel, u]) : [u]);
      else if (u) PV.note(`${u.name}隊（${army.lab?.sideNames?.[u.side] ?? (u.side === 0 ? '攻め手' : '城方')}）${u.alive}人・${army.stateName(u)}`);
      else if (!e.shiftKey) setSel([]);
      return;
    }
    if (d.kind === 'right') {
      if (moved < 8) rightClick(e);
      else if (d.g) { const g2 = groundAt(e.clientX, e.clientY); if (g2) commandLine(d.g, g2); }
      clearPreview();
    }
  });
  addEventListener('keydown', (e) => {
    if (!army || e.target.tagName === 'INPUT') return;
    if (e.key === 'Escape') { stormMode = false; hideMenu(); clearPreview(); setSel([]); }
    if (e.key === 's' || e.key === 'S') { for (const u of sel) army.orderStop(u); note2('停止：その場で陣形を保つ'); }
    if (e.key === 'h' || e.key === 'H') toggleHold();
    if (e.key === 'b' || e.key === 'B') for (const u of sel) army.orderBrace(u);
    if (e.key === ' ') { paused = !paused; renderBar(); e.preventDefault(); }
  });
}
function note2(t) { PV.note(t); }
function toggleHold() {
  const on = !sel.every((u) => u.holdGround);
  for (const u of sel) u.holdGround = on;
  note2(on ? '持ち場維持：敵を追わず、向きだけ変えて迎え撃つ' : '持ち場維持を解いた');
  renderUnits();
}
function rightClick(e) {
  const u = unitAt(e.clientX, e.clientY);
  if (u && u.ctrl === 'player') { showMenu(u, e.clientX, e.clientY); return; }
  if (u && u.side !== sel[0].side) {
    let ok = 0;
    for (const s of sel) { const p = findPath(s.center.x, s.center.z, u.center.x, u.center.z); if (p && army.orderAttack(s, u, p)) ok++; }
    note2(ok ? `${u.name}隊を攻めよ（${ok}隊）` : '道が見つからない');
    return;
  }
  const g = groundAt(e.clientX, e.clientY);
  if (!g) return;
  if (stormMode) { commandStorm(g); stormMode = false; document.body.classList.remove('storming'); return; }
  commandMove(g, null);
}
// 複数の隊は行き先を横にずらす
function commandMove(g, face, width) {
  const cx = sel.reduce((a, u) => a + u.center.x, 0) / sel.length, cz = sel.reduce((a, u) => a + u.center.z, 0) / sel.length;
  let f = face;
  if (!f) { const dx = g.x - cx, dz = g.z - cz, l = Math.hypot(dx, dz) || 1; f = { dx: dx / l, dz: dz / l }; }
  const rx = -f.dz, rz = f.dx;
  const ws = sel.map((u) => width ? width / sel.length : Math.max(24, Math.sqrt(u.alive * 3.2) * 1.35));
  const total = ws.reduce((a, b) => a + b + 8, -8);
  let off = -total / 2, ok = 0, blocked = 0;
  for (let i = 0; i < sel.length; i++) {
    const u = sel[i], o = off + ws[i] / 2;
    off += ws[i] + 8;
    const tx = g.x + rx * o, tz = g.z + rz * o;
    const p = findPath(u.center.x, u.center.z, tx, tz);
    if (!p) { blocked++; continue; }
    if (army.orderMove(u, p, f, width ? Math.max(4, Math.round(ws[i] / 1.35)) : undefined)) ok++;
  }
  if (blocked) note2(`${blocked}隊は通れる道が見つからない（堀・土塁は「強襲」でのみ越えられる）`);
  else if (ok) note2(`移動${width ? '・横隊で布陣' : ''}（${ok}隊）`);
}
function commandLine(a, b) {
  // ドラッグ：A→B を前線の幅に、その垂線（今の位置から遠ざかる側）を向きにする
  const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
  const cx = sel.reduce((s, u) => s + u.center.x, 0) / sel.length, cz = sel.reduce((s, u) => s + u.center.z, 0) / sel.length;
  let f = { dx: dz / L, dz: -dx / L };
  const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
  if ((mx - cx) * f.dx + (mz - cz) * f.dz < 0) f = { dx: -f.dx, dz: -f.dz };
  commandMove({ x: mx, z: mz }, f, Math.max(20, L));
}
function commandStorm(g) {
  const band = K.inBand(g.x, g.z);
  if (!band) { note2('そこは堀・土塁ではない。越えたい堀・土塁を右クリック'); return; }
  const { c, b, lx, lz } = band;
  if (c.rings[b.ring].cliff) { note2(`${c.name}のこの曲輪は切岸で、強襲でも越えられない`); return; }
  const ox = b.hx + b.moat + 4, oz = b.hz + b.moat + 4;
  // 近い辺を選び、外の取り付き点と中の点を決める
  const sideX = (ox - Math.abs(lx)) < (oz - Math.abs(lz));
  const inL = sideX ? [Math.sign(lx) * (b.hx - 14), Math.max(-b.hz + 14, Math.min(b.hz - 14, lz))] : [Math.max(-b.hx + 14, Math.min(b.hx - 14, lx)), Math.sign(lz) * (b.hz - 14)];
  const outL = sideX ? [Math.sign(lx) * (ox + 10), inL[1]] : [inL[0], Math.sign(lz) * (oz + 10)];
  const [ix, iz] = K.localToWorld(c, inL[0], inL[1] + b.oz), [ax, az] = K.localToWorld(c, outL[0], outL[1] + b.oz);
  let ok = 0;
  for (const u of sel) {
    if (army.body(u) !== 'foot') { note2(`${u.name}隊は${army.body(u) === 'kiba' ? '騎馬' : '鉄砲'}が本隊のため強襲できない`); continue; }
    const p = findPath(u.center.x, u.center.z, ax, az);
    if (p && army.orderStorm(u, p, { x: ix, z: iz }, c)) ok++;
  }
  if (ok) note2(`${c.name}の堀・土塁へ強襲（${ok}隊）。越えるのは歩兵だけで、前から少しずつしか越えられない`);
}

// ───────── 右クリックの隊メニュー ─────────
function showMenu(u, x, y) {
  hideMenu();
  if (!sel.includes(u)) setSel([u]);
  const el = document.createElement('div');
  el.className = 'ctx paper'; el.id = 'ctx';
  const c = army.roles(u), body = { foot: '歩兵', kiba: '騎馬', teppo: '鉄砲' }[army.body(u)];
  const why = (role) => {
    if (u.parent) return '分離した組はさらに分けない';
    if (!c[role]) return 'この隊にいない';
    if (army.body(u) === role) return '本隊なので分けられない';
    if ((u.children || []).some((q) => q.role === role && q.alive)) return '分離済み';
    return '';
  };
  const item = (key, label, sub, dis) => `<button data-k="${key}" ${dis ? 'disabled' : ''}><strong>${label}</strong><small>${dis || sub}</small></button>`;
  el.innerHTML = `<div class="ctx-h">${u.name}<small>本隊：${body}・槍${c.foot} 鉄砲${c.teppo} 騎馬${c.kiba}</small></div>
    ${item('teppo', '鉄砲を分離', `${c.teppo}人を別の隊に（その場に留まる）`, why('teppo'))}
    ${item('kiba', '騎馬を分離', `${c.kiba}人を別の隊に（開けた所で速い）`, why('kiba'))}
    ${item('storm', '強襲…', '越える堀・土塁を右クリックで指定', army.body(u) !== 'foot' ? '歩兵が本隊の隊だけ' : '')}
    ${item('brace', '構える', '足を止めて槍を揃える。騎馬の突撃を受け止めやすい（B）', '')}
    ${item('hold', u.holdGround ? '持ち場維持を解く' : '持ち場維持', '敵を追わず、その場で迎え撃つ（H）', '')}
    ${item('stop', '停止', 'その場で陣形を保つ（S）', '')}`;
  document.body.appendChild(el);
  el.style.left = Math.min(x, innerWidth - 240) + 'px'; el.style.top = Math.min(y, innerHeight - 280) + 'px';
  el.querySelectorAll('button').forEach((b) => b.onclick = () => {
    const k = b.dataset.k;
    hideMenu();
    if (k === 'teppo' || k === 'kiba') { const v = army.split(u, k); if (v) { ensureLabels(); setSel([u, v]); } }
    if (k === 'storm') { stormMode = true; document.body.classList.add('storming'); note2('強襲：越える堀・土塁を右クリック（Escでやめる）'); }
    if (k === 'hold') toggleHold();
    if (k === 'brace') for (const q of sel) army.orderBrace(q);
    if (k === 'stop') for (const q of sel) army.orderStop(q);
  });
}
function hideMenu() { $('ctx')?.remove(); }

// ───────── 予定経路の表示 ─────────
let prevLine = null, prevTags = [];
function clearPreview() {
  if (prevLine) { W.scene.remove(prevLine); prevLine.geometry.dispose(); prevLine = null; }
  for (const L of prevTags) W.removeLabel(L);
  prevTags = [];
}
function previewPath(g) {
  clearPreview();
  const u = sel[0];
  if (!u || !u.alive) return;
  const tgt = unitAt(...lastMouse());
  let p;
  if (stormMode) {
    const band = K.inBand(g.x, g.z);
    prevTags.push(W.addLabel(band ? `強襲：${band.c.name}の堀・土塁` : '堀・土塁を指す', 'narrow', g.x, W.heightAt(g.x, g.z) + 6, g.z, { group: 'unit' }));
    return;
  }
  p = findPath(u.center.x, u.center.z, tgt && tgt.side !== u.side ? tgt.center.x : g.x, tgt && tgt.side !== u.side ? tgt.center.z : g.z);
  if (!p) { prevTags.push(W.addLabel('通れない', 'narrow bad', g.x, W.heightAt(g.x, g.z) + 6, g.z, { group: 'unit' })); return; }
  const pts = p.map((q) => new THREE.Vector3(q.x, W.heightAt(q.x, q.z) + 2, q.z));
  prevLine = lineObj(pts, tgt && tgt.side !== u.side ? 0xff6a4a : 0xfff4c8, false, 0.9);
  W.scene.add(prevLine);
  for (const n of narrowPoints(p)) prevTags.push(W.addLabel(`${n.label}：ここで列が細る（${n.files}列）`, 'narrow', n.x, W.heightAt(n.x, n.z) + 6, n.z, { group: 'unit' }));
}
let mouse = [0, 0];
addEventListener('pointermove', (e) => { mouse = [e.clientX, e.clientY]; });
const lastMouse = () => mouse;
function previewFacing(a, b) {
  clearPreview();
  const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
  const cx = sel.reduce((s, u) => s + u.center.x, 0) / sel.length, cz = sel.reduce((s, u) => s + u.center.z, 0) / sel.length;
  let f = { dx: dz / L, dz: -dx / L };
  const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
  if ((mx - cx) * f.dx + (mz - cz) * f.dz < 0) f = { dx: -f.dx, dz: -f.dz };
  const y = (x, z) => W.heightAt(x, z) + 2;
  const pts = [new THREE.Vector3(a.x, y(a.x, a.z), a.z), new THREE.Vector3(b.x, y(b.x, b.z), b.z), new THREE.Vector3(mx, y(mx, mz), mz), new THREE.Vector3(mx + f.dx * L * .35, y(mx, mz), mz + f.dz * L * .35)];
  prevLine = lineObj(pts, 0xfff4c8, false, 0.95);
  W.scene.add(prevLine);
  prevTags.push(W.addLabel(`前線の幅 ${Math.round(L)}m`, 'narrow', mx, y(mx, mz) + 6, mz, { group: 'unit' }));
}

// ───────── 毎フレーム ─────────
function ensureLabels() {
  if (!army) return;
  army.units.forEach((u, i) => {
    if (unitLabels[i]) return;
    const L = W.addLabel('', 'unit', 0, 0, 0, { group: 'unit', onClick: (e) => { if (u.ctrl === 'player') setSel(e.shiftKey ? [...sel, u] : [u]); else PV.note(`${u.name}隊 ${u.alive}人・${army.stateName(u)}`); } });
    L.el.addEventListener('dblclick', () => followUnit(u));
    L.el.addEventListener('contextmenu', (e) => { e.preventDefault(); if (u.ctrl === 'player') showMenu(u, e.clientX, e.clientY); else if (sel.length) { for (const s of sel) { const p = findPath(s.center.x, s.center.z, u.center.x, u.center.z); if (p) army.orderAttack(s, u, p); } note2(`${u.name}隊を攻めよ`); } });
    L.el.style.background = u.color;
    if (army.lab?.compactLabels) {
      L.el.classList.add('compact-unit');
      L.el.title = u.name;
    }
    if (u.ctrl === 'player') L.el.classList.add('mine');
    unitLabels[i] = L;
  });
}
// ───────── 速さの自動切り替え ─────────
// 敵味方の兵がおよそ NEAR m まで近づいたら ×BATTLE に落とし、画面中央に数秒だけ知らせる。
// 戦いが収まって FAR m 以上離れたら、自動で落とした場合に限り元の速さへ戻す（途中で自分で速さを変えたら戻さない）。
const FAST = 240, BATTLE = 10, NEAR = 380, FAR = 800;
const AUTO = { near: false, prev: null, userSet: false, calm: 0, t: 0 };
function enemyGap() {
  const m = army.men, live = army.units.filter((u) => u.alive > 0 && !['rout', 'gone', 'safe'].includes(u.state));
  const pts = live.map((u) => {
    const out = [], step = Math.max(1, Math.floor(u.men.length / 28));
    for (let i = 0; i < u.men.length; i += step) { const k = u.men[i]; if (m.alive[k]) out.push(k); }
    return out;
  });
  let best = Infinity;
  for (let a = 0; a < live.length; a++) for (let b = a + 1; b < live.length; b++) {
    if (live[a].side === live[b].side) continue;
    for (const i of pts[a]) for (const j of pts[b]) { const d = (m.x[i] - m.x[j]) ** 2 + (m.z[i] - m.z[j]) ** 2; if (d < best) best = d; }
  }
  return Math.sqrt(best);
}
let alertEl, alertTimer;
function alertBanner(title, sub) {
  if (!alertEl) { alertEl = document.createElement('div'); alertEl.className = 'war-alert ui'; $('province').appendChild(alertEl); }
  alertEl.innerHTML = `<b>${title}</b>${sub ? `<small>${sub}</small>` : ''}`;
  alertEl.classList.add('on');
  clearTimeout(alertTimer); alertTimer = setTimeout(() => alertEl.classList.remove('on'), 2600);
}
function autoSpeed(dt) {
  AUTO.t += dt;
  if (AUTO.t < 0.15) return;
  AUTO.t = 0;
  const gap = enemyGap(), fighting = army.units.some((u) => u.state === 'fight' && u.alive > 0);
  if (!AUTO.near && gap < NEAR) {
    AUTO.near = true; AUTO.userSet = false; AUTO.calm = 0;
    if (speed > BATTLE) { AUTO.prev = speed; speed = BATTLE; alertBanner('敵勢が近い', `およそ${Math.round(gap / 10) * 10}m ― 速さを ×${BATTLE} に落とした`); renderBar(); }
    else AUTO.prev = null;
  } else if (AUTO.near) {
    AUTO.calm = !fighting && gap > FAR ? AUTO.calm + 0.15 : 0;
    if (AUTO.calm > 2.5) {
      AUTO.near = false;
      if (AUTO.prev && !AUTO.userSet && speed === BATTLE) { speed = AUTO.prev; alertBanner('敵と離れた', `速さを ×${speed} に戻した`); renderBar(); }
      AUTO.prev = null;
    }
  }
}
function tick(dt) {
  if (!army) return;
  tick.lab = (tick.lab || 0) + dt;
  if (tick.lab > 0.5) { tick.lab = 0; updateLabPanel(); }
  if (!paused && !army.over) autoSpeed(dt);
  if (!paused && !army.over && army.lab) {
    // 6000人の計算中にもカメラと命令を受け付ける。実際に進んだ分だけ時計を送る。
    army.step(dt * speed, performance.now() + 12, dt);
  } else if (!paused && !army.over) {
    // 敵から離れた行軍中は1回の計算で2秒進め、1フレームの計算は4回まで（重い時はゲームの進みを遅らせ、画面は止めない）
    const maxStep = AUTO.near ? 0.5 : 2.0, g = dt * speed;
    const n = Math.min(4, Math.ceil(g / maxStep)), h = Math.min(maxStep, g / n);
    for (let i = 0; i < n; i++) army.step(h);
  }
  army.time = performance.now() / 1000;
  army.render();
  ensureLabels();
  army.units.forEach((u, i) => {
    const L = unitLabels[i];
    const c = u.center;
    // 接触線を俯瞰する比較盤面では名札を各隊の後ろに置く。
    const labelX = army.lab?.frontView ? c.x + (u.side ? 1 : -1) * 16 : c.x;
    L.p.set(labelX, W.heightAt(labelX, c.z) + 14, c.z);
    L.visible = u.alive > 0 && u.state !== 'safe';
    const html = army.lab?.compactLabels ? u.name.split('・').at(-1)
      : `<span class="officer-with-face">${face(u.name)}<span>${u.name}<small>${Math.round(u.alive * (1 - (u.routShare || 0)))}人・${army.stateName(u)}${u.holdGround ? '・持' : ''}</small></span></span><span class="bar"><i style="width:${Math.round(Math.max(0, Math.min(1, u.morale)) * 100)}%"></i></span>`;
    if (L.html !== html) { L.el.innerHTML = html; L.html = html; }
  });
  if (sel.some((u) => !u.alive || u.state === 'safe')) setSel(sel.filter((u) => u.alive && u.state !== 'safe'));
  updateRings();
  while (lastEv < army.events.length) {
    const e = army.events[lastEv++];
    renderTicker();
    if (!army.lab && autoCam && mode === 'watch' && e.at && lastEv > 2) { W.setFollow(null); W.flyTo(W.view(e.at.x, e.at.z, 380, 0.55, Math.atan2(camDir().x, camDir().z)), 2.2); }
  }
  const now = performance.now();
  if (Math.floor(army.t / 60) !== tick.lastMin) { tick.lastMin = Math.floor(army.t / 60); renderBar(); }
  if (!tick.lastUI || now - tick.lastUI > 500) { tick.lastUI = now; renderUnits(); }
}
function camDir() { const v = new THREE.Vector3().subVectors(W.camera.position, W.controls.target); return { x: v.x, z: v.z }; }

// ───────── パネル ─────────
function hhmm(t) { const s = clockT0 + t, h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return `${h}:${String(m).padStart(2, '0')}`; }
function renderBar() {
  const el = $('battle-bar');
  if (!army) return;
  const rates = army.lab?.frontView ? [1, 4, 10, 30, 60, 120, 240, 480] : [10, 30, 60, 120, 240, 480];
  el.innerHTML = `<span class="clock">${hhmm(army.t)}</span>
    <div class="row">${rates.map((v) => `<button class="pill ${v === speed && !paused ? 'on' : ''}" data-speed="${v}">×${v}</button>`).join('')}</div>
    <div class="row"><button class="pill ${paused ? 'on' : ''}" data-pause style="flex:1">${paused ? '▶ 再開' : '❚❚ 止める'}</button><button class="pill" data-open>記録</button></div>`;
  el.querySelectorAll('[data-speed]').forEach((b) => b.onclick = () => { speed = +b.dataset.speed; paused = false; if (AUTO.near) AUTO.userSet = true; renderBar(); });
  el.querySelector('[data-pause]').onclick = () => { paused = !paused; renderBar(); };
  el.querySelector('[data-open]').onclick = () => PV.showTab('war');
}
// 上の中央：最近の出来事
function renderTicker() {
  const el = $('ticker');
  if (!army) { el.hidden = true; return; }
  const ev = army.events.slice(-2).reverse();
  el.hidden = !ev.length;
  el.innerHTML = ev.map((e, i) => i ? `<small>${hhmm(e.t)} ${e.text}</small>` : `${hhmm(e.t)} ${e.text}`).join('');
}
// 下中央：自分の隊のカードと命令、敵の概況
let dockBuilt = 0;
function renderDock() {
  const el = $('dock-ctx');
  if (!army) return;
  const mine = army.units.filter((u) => u.ctrl === 'player');
  if (dockBuilt !== army.units.length) {
    dockBuilt = army.units.length;
    el.innerHTML = `${mine.length ? `<div class="cards" id="cards">${mine.map((u) => `<button class="ucard" data-u="${army.units.indexOf(u)}" style="--c:${u.color}"><b></b><small></small><span class="mb"><i></i></span><span class="tagb"></span></button>`).join('')}</div>
      <div class="cmdbar" id="cmdbar">
        ${army.orderFront ? '<label title="正面の歩兵と交戦中、余力のある兵が応じる。押し続けるとスタミナを消耗する">交戦方針 <select data-front-order><option value="normal">通常</option><option value="press">押し込む</option><option value="yield">耐えて後退</option></select></label>' : ''}
        <button data-c="stop">停止<small>S</small></button><button data-c="hold">持ち場<small>H</small></button><button data-c="brace">構える<small>B</small></button>
        <button data-c="storm">強襲…</button><button data-c="teppo">鉄砲を分離</button><button data-c="kiba">騎馬を分離</button></div>` : ''}
      <div class="enemy-chip" id="enemy-chip"></div>`;
    el.querySelectorAll('.ucard').forEach((b) => {
      const u = army.units[+b.dataset.u];
      b.onclick = (e) => setSel(e.shiftKey ? (sel.includes(u) ? sel.filter((q) => q !== u) : [...sel, u]) : [u]);
      b.ondblclick = () => followUnit(u);
      b.oncontextmenu = (e) => { e.preventDefault(); showMenu(u, e.clientX, e.clientY - 200); };
    });
    const frontOrder = el.querySelector('[data-front-order]');
    if (frontOrder) frontOrder.onchange = () => {
      for (const u of sel) army.orderFront(u, frontOrder.value);
    };
    el.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => {
      const c = b.dataset.c;
      if (!sel.length) { note2('先に隊を選ぶ（カードをクリック）'); return; }
      if (c === 'stop') for (const u of sel) army.orderStop(u);
      if (c === 'hold') toggleHold();
      if (c === 'brace') for (const u of sel) army.orderBrace(u);
      if (c === 'storm') { stormMode = true; document.body.classList.add('storming'); note2('強襲：越える堀・土塁を右クリック（Escでやめる）'); }
      if (c === 'teppo' || c === 'kiba') { const v = army.split(sel[0], c); if (v) { ensureLabels(); setSel([sel[0], v]); } else note2(`${sel[0].name}隊は${c === 'teppo' ? '鉄砲' : '騎馬'}を分けられない`); }
      renderDock();
    });
  }
  const B = { foot: '歩', kiba: '騎', teppo: '鉄' };
  el.querySelectorAll('.ucard').forEach((b) => {
    const u = army.units[+b.dataset.u];
    const steady = Math.round(u.alive * (1 - (u.routShare || 0)));
    b.querySelector('b').textContent = u.name;
    b.querySelector('small').textContent = `${steady}人・${army.stateName(u)}${u.holdGround ? '・持' : ''}`;
    b.querySelector('.mb i').style.width = Math.round(Math.max(0, Math.min(1, u.morale)) * 100) + '%';
    b.querySelector('.tagb').textContent = B[army.body(u)];
    b.classList.toggle('sel', sel.includes(u));
    b.classList.toggle('gone', !u.alive || u.state === 'gone' || u.state === 'safe');
  });
  const cb = $('cmdbar');
  if (cb) {
    const s0 = sel[0];
    const frontOrder = cb.querySelector('[data-front-order]');
    if (frontOrder) {
      const foot = sel.filter(army.canOrderFront);
      frontOrder.disabled = !foot.length;
      const orders = foot.map(u => army.lab.sim.units[army.units.indexOf(u)].cmd.frontOrder || 'normal');
      const value = new Set(orders).size > 1 ? '' : orders[0] || 'normal';
      const state = foot.map(u => army.units.indexOf(u)).join(',') + '/' + value;
      if (frontOrder.dataset.state !== state) {
        frontOrder.value = value;
        frontOrder.dataset.state = state;
      }
    }
    cb.querySelector('[data-c=teppo]').disabled = !s0 || !army.canSplit(s0, 'teppo');
    cb.querySelector('[data-c=kiba]').disabled = !s0 || !army.canSplit(s0, 'kiba');
    cb.querySelector('[data-c=storm]').disabled = !sel.some((u) => army.body(u) === 'foot');
    cb.querySelector('[data-c=hold]').classList.toggle('on', sel.length > 0 && sel.every((u) => u.holdGround));
    cb.querySelector('[data-c=brace]').classList.toggle('on', sel.length > 0 && sel.every((u) => u.brace));
  }
  const foes = army.units.filter((u) => u.ctrl !== 'player' && u.alive && u.state !== 'gone' && u.state !== 'safe');
  const side = (u) => army.lab?.sideNames?.[u.side] ?? (u.side === 0 ? '攻め手' : '城方');
  const groups = {};
  for (const u of foes) { const k = side(u); groups[k] = (groups[k] || 0) + Math.round(u.alive * (1 - (u.routShare || 0))); }
  const chip = $('enemy-chip');
  if (chip) chip.innerHTML = mode === 'watch' ? `<b>観戦中</b>${army.units.filter((u) => u.alive && u.state !== 'gone').length}隊` : Object.entries(groups).map(([k, n]) => `<span><b>${k}</b> ${n.toLocaleString()}人</span>`).join('') || '<b>敵なし</b>';
}
function renderUnits() {
  if (army) { renderDock(); renderTicker(); }
  const el = $('war-units');
  if (!el || !army) return;
  const B = { foot: '歩', kiba: '騎', teppo: '鉄' };
  const retreatCount = u => {
    if (!(u.routShare > .02)) return '';
    const regrouping = u.regrouping || 0;
    const fleeing = Math.round(u.routShare * u.alive) - regrouping;
    return `<small class="rt">${[fleeing && '逃' + fleeing, regrouping && '再集結' + regrouping].filter(Boolean).join('・')}</small>`;
  };
  el.innerHTML = army.units.map((u, i) => `<tr data-u="${i}" class="${u.ctrl === 'player' ? 'mine' : ''} ${sel.includes(u) ? 'sel' : ''}"><td><span class="chip" style="background:${u.color}"></span> ${face(u.name)}${u.name}${u.ctrl === 'player' ? ` <span class="body">${B[army.body(u)]}</span>` : ''}</td><td class="n" title="討死${u.dead || 0}・負傷${u.wounded || 0}">${u.alive}/${u.n0}${retreatCount(u)}</td><td class="st">${army.stateName(u)}${u.holdGround ? '・持' : ''}</td></tr>`).join('');
  el.querySelectorAll('tr.mine').forEach((tr) => tr.onclick = (e) => { const u = army.units[+tr.dataset.u]; setSel(e.shiftKey ? [...sel, u] : [u]); });
  el.querySelectorAll('tr').forEach((tr) => tr.ondblclick = () => followUnit(army.units[+tr.dataset.u]));
  const log = $('war-log');
  if (log) log.innerHTML = army.events.slice(-7).reverse().map((e, i) => `<li class="${i === 0 ? 'new' : ''}">${hhmm(e.t)} ${e.text}</li>`).join('');
}
function render() {
  const el = $('tab-war');
  const c = current;
  const labNames = LAB[labPreset].sideNames;
  const labMode = mode === 'watch' ? '観戦' : labNames && `${labNames[mode === 'attack' ? 0 : 1]}を操作`;
  el.innerHTML = `<div class="war-grid"><div><h3>どこから攻め込まれるか <small>入口で初動が変わる</small></h3>
    ${Object.entries(SCEN).map(([k, s]) => `<button class="entry-opt ${k === entry ? 'sel' : ''}" data-entry="${k}"><strong>${s.label}</strong><small>${s.from}・${s.attack.reduce((a, q) => a + q[1], 0).toLocaleString()}人。${s.text}</small></button>`).join('')}
    <h3>野戦テスト <small>状況を選ぶと、両軍が向き合った所からすぐ始まる</small></h3>
    <p class="note">大きな隊と時代別の野戦は、戦線実験室 V6 を基に死傷と士気の釣り合いを調整。実験室の1秒を国マップの4秒、1ピクセルを0.2mとして地図に置く。</p>
    <h4>実験室の状況 <small>実験室と同じ人数・配置・初動</small></h4>
    <div class="lab-opts">${Object.entries(LAB).filter(([, q]) => q.group === 'lab').map(([k, q]) => `<button class="entry-opt ${k === labPreset ? 'sel' : ''}" data-lab="${k}"><strong>${q.name}</strong><small>${q.text}</small></button>`).join('')}</div>
    <h4>大きな隊 <small>国マップの規模</small></h4>
    <div class="lab-opts">${Object.entries(LAB).filter(([, q]) => q.group === 'big').map(([k, q]) => `<button class="entry-opt ${k === labPreset ? 'sel' : ''}" data-lab="${k}"><strong>${q.name}</strong><small>${q.text}</small></button>`).join('')}</div>
    <h4>時代を模した野戦</h4>
    <div class="lab-opts">${Object.entries(LAB).filter(([, q]) => q.group === 'era').map(([k, q]) => `<button class="entry-opt ${k === labPreset ? 'sel' : ''}" data-lab="${k}"><strong>${q.name}</strong><small>${q.text}</small></button>`).join('')}</div>
    <div class="row">${Object.entries(LAB_PLACES).map(([k, q]) => `<button class="pill ${k === labPlace ? 'on' : ''}" data-place="${k}">${q.name}</button>`).join('')}</div>
    <div class="row">${[0.5, 1, 2].map((v) => `<button class="pill ${v === labScale ? 'on' : ''}" data-scale="${v}">大きな隊の兵数×${v}</button>`).join('')}</div>
    <button class="go" id="lab-start" style="width:100%">野戦テストを始める（${labNames ? labMode : '操作する側は右で選ぶ'}）</button>
    </div><div><h3>操作する側</h3>
    <div class="row">${Object.entries(MODES).map(([k, v]) => `<button class="pill ${k === mode ? 'on' : ''}" data-mode="${k}" ${army ? 'disabled' : ''}>${v}</button>`).join('')}</div>
    <h3>清洲から出す隊 <small>${mode === 'defend' ? '大手門の前に揃えて始める' : `おまかせ：${c && c.fieldPt ? c.fieldPt.name + 'で迎撃' : '後詰'}`}</small></h3>
    ${DEFENDERS.map((d) => `<label class="check"><input type="checkbox" data-pick="${d.id}" ${picks[d.id] ? 'checked' : ''} ${army ? 'disabled' : ''}> ${d.name}　${d.n}人</label>`).join('')}
    <div class="row" style="margin-top:8px">
      <button class="go" id="war-start" style="flex:1">${army ? 'もう一度始める' : '合戦を始める'}</button>
      ${army ? '<button class="go ghost" id="war-reset" style="width:auto;padding:9px 12px">やめる</button>' : ''}
    </div>
    ${army ? `<h3>隊 <small>行をクリックで選択・ダブルクリックで${army.lab ? '隊を表示' : '追う'}</small></h3><table class="unitlist" id="war-units"></table><h3>出来事</h3><ol class="log" id="war-log"></ol>` : ''}
    ${mode !== 'watch' ? `<h3>操作</h3><table class="keys">
      <tr><td>左クリック</td><td>隊を選ぶ（Shiftで追加、Ctrl＋ドラッグで範囲）</td></tr>
      <tr><td>右クリック（地面）</td><td>移動。道幅に合わせて列になり、着いたら横隊</td></tr>
      <tr><td>右ドラッグ</td><td>線を引いた幅と向きで布陣</td></tr>
      <tr><td>右クリック（敵）</td><td>その隊を攻める</td></tr>
      <tr><td>右クリック（味方）</td><td>鉄砲・騎馬の分離、強襲、持ち場維持、停止</td></tr>
      <tr><td>S / H / B / Space</td><td>停止 / 持ち場維持 / 構える / 一時停止</td></tr></table>
      <p class="note">選んでいる間は右ドラッグが命令になる（視点の回転は中ボタンドラッグ）。命令の前に予定の道と「ここで列が細る」所を地図に出す。</p>` : ''}
    <p class="note">兵は一人ずつ体力・士気・スタミナ・踏ん張りを持つ（戦線実験室 V6 の作り）。前列が倒れたり逃げたりすると同じ列の後ろが詰め、疲れた前列は後ろの元気な兵と入れ替わる。士気は周りの味方に伝わり、踏ん張りが尽きた兵から一人ずつ逃げ出す。攻める側の、戦っていない後列は厚みを保ったまま横へ広がって回り込む。騎馬の突撃は、構えた槍の列なら受け止め、崩れかけた列は乱れる。</p>
    <p class="note">兵は一人ずつ動くが、選ぶのも命じるのも隊単位。兵科は槍足軽・鉄砲・騎馬（弓は保留）。鉄砲は止まって向いてから撃つ。堀・土塁は普通の移動では越えず、「強襲」を命じた歩兵だけが前から少しずつ越える。本丸に寄せ手が入り城方がいなくなると城の支配が移る。</p>
    ${mode === 'watch' && !army?.lab ? `<label class="check"><input type="checkbox" id="war-auto" ${autoCam ? 'checked' : ''}>出来事の場所へ視点を寄せる</label>` : ''}
    <p class="note">未決のため作り込んでいないもの：出陣に命令枠を使うか、戦役の月またぎ、撤退・勝敗の規則、包囲と兵糧、支城を取った後の扱い、和議。戦闘の数式は見た目の確認用の仮置き。</p></div></div>`;
  const au = $('war-auto');
  if (au) au.onchange = (e) => { autoCam = e.target.checked; };
  el.querySelectorAll('[data-entry]').forEach((b) => b.onclick = () => selectEntry(b.dataset.entry, true));
  el.querySelectorAll('[data-mode]').forEach((b) => b.onclick = () => { mode = b.dataset.mode; const e = entry; current = null; entry = null; selectEntry(e, false); });
  el.querySelectorAll('[data-pick]').forEach((b) => b.onchange = () => { picks[b.dataset.pick] = b.checked; });
  $('war-start').onclick = () => { start(); PV.closeTab(); };
  el.querySelectorAll('[data-lab]').forEach((b) => b.onclick = () => { labPreset = b.dataset.lab; render(); });
  el.querySelectorAll('[data-place]').forEach((b) => b.onclick = () => { labPlace = b.dataset.place; render(); });
  el.querySelectorAll('[data-scale]').forEach((b) => b.onclick = () => { labScale = +b.dataset.scale; render(); });
  $('lab-start').onclick = () => { startLab(); PV.closeTab(); };
  const r = $('war-reset');
  if (r) r.onclick = () => reset();
  renderUnits();
}

export function initWar(province) {
  PV = province;
  initNav();
  setupInput();
  W.onFrame((dt) => tick(dt));
  PV.setMiniUnits(() => army ? army.units.filter((u) => u.alive && u.state !== 'gone' && u.state !== 'safe').map((u) => ({ x: u.center.x, z: u.center.z, color: u.color, r: u.ctrl === 'player' ? 3.5 : 3, sel: sel.includes(u) })) : []);
  PV.onTab('war', () => { if (!current) selectEntry(entry, false); else render(); });
  const q = new URLSearchParams(location.search);
  if (q.has('mode')) mode = q.get('mode');
  if (q.has('lab')) {
    labPreset = LAB[q.get('lab')] ? q.get('lab') : 'qualityEqual'; labPlace = q.get('place') || labPlace; labScale = +(q.get('scale') || 1);
    if (q.has('seed') && Number.isSafeInteger(Number(q.get('seed')))) labSeed = Number(q.get('seed')) >>> 0;
    startLab();
    setTimeout(() => PV.closeTab(), 0);
  }
  if (q.has('battle')) {
    selectEntry(q.get('entry') || 'mikawa', false);
    if (q.has('nobunaga')) picks.nobunaga = true;
    start();
    setTimeout(() => PV.closeTab(), 0);
    if (q.has('speed')) speed = +q.get('speed');
  }
}
export function debug() { return army; }
export const debugApi = { setSel: (l) => setSel(l), commandMove: (g, f, w) => commandMove(g, f, w), commandStorm: (g) => commandStorm(g), sel: () => sel, findPath };
