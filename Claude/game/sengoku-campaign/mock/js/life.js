// 村と荒野の暮らし（演出）：村の家と鎮守・お堂、田植えの人、開墾の最前線の人足、野道・一里塚・地蔵・ため池、市と門前の人出。
// どれも数値には効かない。開発度・商業が上がると村の家と人が増え、最前線が外へ動く。
import * as THREE from 'three';
import { part, box, gable, hip, MAT, SHAPES, rand, mergeGeometries, stretchY } from './shapes.js';
import * as W from './world.js';
import * as K from './castles.js';

const dummy = new THREE.Object3D(), col = new THREE.Color();
function mesh(geo, cap, mat = MAT) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, cap));
  m.castShadow = m.receiveShadow = true;
  m.count = 0;
  W.scene.add(m);
  return m;
}
// list: [x, z, ry, scale, color?, dy?]
function fill(m, list) {
  const n = Math.min(list.length, m.instanceMatrix.count);
  for (let i = 0; i < n; i++) {
    const [x, z, ry, s = 1, c, dy = 0] = list[i];
    dummy.position.set(x, W.heightAt(x, z) - 0.15 + dy, z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
    if (c) m.setColorAt(i, col.set(c));
  }
  m.count = n;
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.computeBoundingSphere();
}

// ───────── 形 ─────────
const RED = '#a23a24';
const GEO_L = {
  // 村の鎮守（小さな社と鳥居）
  hokora: stretchY(mergeGeometries([
    part(box(3.4, 0.5, 3.4), '#8f8a80', 0, 0, 0.25, 0),
    part(box(1.8, 1.5, 1.4), '#6a5038', 0, 0, 1.2, 0),
    part(gable(2.6, 1.0, 2.2), '#5a4a36', 0, 0, 1.95, 0, 0, Math.PI / 2),
    ...[-1, 1].map((sx) => part(new THREE.CylinderGeometry(.12, .14, 2.4, 6), RED, 0, sx * 0.95, 1.2, 5)),
    part(box(2.7, .18, .26), '#2a2420', 0, 0, 2.45, 5), part(box(2.2, .14, .2), RED, 0, 0, 2.05, 5),
  ]), 2.0, 1.6, 1.4, 0.5),
  // 村のお堂（茅葺き）
  odo: stretchY(mergeGeometries([
    part(box(7, 0.6, 6), '#8f8a80', 0, 0, 0.3, 0),
    part(box(5.6, 2.8, 4.6), '#6a5038', 0, 0, 1.9, 0),
    part(hip(8, 3.0, 7, 2.0), '#8a7350', 0, 0, 3.2, 0),
  ]), 3.2, 1.8, 1.4),
  // 道ばたの地蔵（赤い前掛け）
  jizo: mergeGeometries([
    part(box(.7, .3, .6), '#8f8a80', 0, 0, .15, 0),
    part(new THREE.CylinderGeometry(.17, .22, .65, 7), '#a29e94', 0, 0, .62, 0),
    part(new THREE.SphereGeometry(.17, 7, 5), '#a29e94', 0, 0, 1.05, 0),
    part(box(.34, .2, .06), '#b03a2a', 0, 0, .78, .17),
    part(box(1.1, .08, .9), '#5a4a36', 0, 0, 1.45, 0), ...[-1, 1].map((s) => part(box(.08, 1.3, .08), '#5a4a36', 0, s * .45, .75, -.35)),
  ]),
  // 一里塚（塚の盛り土）
  tsuka: (() => { const g = new THREE.SphereGeometry(4.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.45, 1); return part(g, '#6c7444', 0, 0, 0, 0); })(),
  // 鍬を持った人
  hoe: mergeGeometries([SHAPES.person, part(box(.06, .06, 1.4), '#6a5238', 0, .3, 1.0, .35, -0.7)]),
};
const pondMat = new THREE.MeshLambertMaterial({ color: new THREE.Color('#33494c'), emissive: new THREE.Color('#0d1416') });
const bankMat = new THREE.MeshLambertMaterial({ color: new THREE.Color('#6d6a4c') });

// ───────── 村 ─────────
const VILL = [];
let nokaM, barnM, folkM, plantM, workM, crowdM;
const CLOTHES = ['#4b5466', '#5a4a3a', '#6b6255', '#3e4a52', '#7a6a50', '#55604a'];
function villageCells(v) {
  const out = [], R = 300, c = W.GRID.cell;
  for (let z = v.z - R; z <= v.z + R; z += c) for (let x = v.x - R; x <= v.x + R; x += c) {
    const i = W.gridIndex(x, z);
    if (i < 0 || W.GRID.order[i] >= 255) continue;
    const d = Math.hypot(x - v.x, z - v.z);
    if (d > R) continue;
    out.push({ i, x: (Math.floor((x + W.SX / 2) / c) + .5) * c - W.SX / 2, z: (Math.floor((z + W.SZ / 2) / c) + .5) * c - W.SZ / 2, d, o: W.GRID.order[i] });
  }
  out.sort((a, b) => a.d - b.d);
  return out;
}
function buildVillages(skip) {
  let cap = 0;
  for (const v of W.GEO.villages) {
    if (skip(v.x, v.z)) continue;
    const r = rand(v.seed), nMax = Math.round(v.n * 2.6), houses = [];
    for (let i = 0; i < nMax; i++) {
      const k = i / nMax, a = r() * 6.28, d = 6 + r() * v.r * (0.7 + 1.1 * k);
      const x = v.x + Math.cos(a) * d, z = v.z + Math.sin(a) * d;
      if (W.riverDist(x, z) < 12) continue;
      houses.push({ x, z, ry: r() * 3.14, s: .9 + r() * .25, c: ['#8a7350', '#7a6648', '#94805a', '#6f5e44'][Math.floor(r() * 4)],
        barn: r() < .5 ? [x + 9 * Math.cos(a + 1), z + 9 * Math.sin(a + 1), r() * 3.14] : null });
    }
    // 屋敷林
    for (let i = 0; i < 16; i++) {
      const a = r() * 6.28, d = v.r * (0.7 + r() * .5);
      W.EXTRA_TREES.push([v.x + Math.cos(a) * d, v.z + Math.sin(a) * d, r() < .45 ? 'c' : 'b', 0.9 + r() * .3]);
    }
    const V = { ...v, houses, cells: villageCells(v), r: v.r, rnd: r };
    VILL.push(V);
    cap += houses.length;
  }
  nokaM = mesh(SHAPES.noka, cap); barnM = mesh(SHAPES.barn, cap);
  folkM = mesh(SHAPES.person, cap); plantM = mesh(SHAPES.person, VILL.length * 14);
}
// 村の周りの田が増えるほど家と人が増える。田植えの列は村に近い田に出る
function updateVillages(dev) {
  const lim = dev * 255, nk = [], bn = [], folk = [], plant = [];
  for (const V of VILL) {
    const dvl = V.cells.filter((c) => c.o < lim);
    const frac = V.cells.length ? dvl.length / V.cells.length : 0.5;
    const n = Math.max(3, Math.round(V.houses.length * (0.32 + 0.68 * Math.min(1, frac * 1.4))));
    const r = rand(V.seed + 7);
    for (let i = 0; i < Math.min(n, V.houses.length); i++) {
      const h = V.houses[i];
      nk.push([h.x, h.z, h.ry, h.s, h.c]);
      if (h.barn) bn.push([h.barn[0], h.barn[1], h.barn[2], 1, h.c]);
      if (r() < .45) folk.push([h.x + (r() - .5) * 14, h.z + (r() - .5) * 14, r() * 6.28, 1, CLOTHES[Math.floor(r() * CLOTHES.length)]]);
    }
    // 田植え：近い田に横一列（旧暦五月）
    const groups = dvl.length ? 1 + (dvl.length > 25 ? 1 : 0) : 0;
    for (let gI = 0; gI < groups; gI++) {
      const c = dvl[Math.floor(r() * Math.min(dvl.length, 14))];
      const ax = r() < .5, n2 = 5 + Math.floor(r() * 3);
      for (let k = 0; k < n2; k++) {
        const o = (k - n2 / 2) * 1.3;
        plant.push([c.x + (ax ? o : (r() - .5) * 8), c.z + (ax ? (r() - .5) * 8 : o), ax ? 0 : Math.PI / 2, 1, ['#d8d2c0', '#c9c1a8', '#5a6a7a'][k % 3], -0.35]);
      }
    }
  }
  fill(nokaM, nk); fill(barnM, bn); fill(folkM, folk); fill(plantM, plant);
}

// ───────── 鎮守・お堂・地蔵 ─────────
function buildShrines() {
  const hk = [], od = [], jz = [];
  for (const V of VILL) {
    const r = rand(V.seed + 31);
    if (r() < 0.62) {
      const a = r() * 6.28, d = V.r * 0.95 + 12, x = V.x + Math.cos(a) * d, z = V.z + Math.sin(a) * d;
      if (W.riverDist(x, z) > 14) {
        hk.push([x, z, Math.atan2(V.x - x, V.z - z), 1]);
        // 小さな鎮守の森
        for (let i = 0; i < 12 + r() * 8; i++) { const b = r() * 6.28, e = 5 + r() * 13; W.EXTRA_TREES.push([x + Math.cos(b) * e - Math.sin(a) * 4, z + Math.sin(b) * e + Math.cos(a) * 4, r() < .55 ? 'c' : 'b', 1.05 + r() * .3]); }
      }
    }
    if (r() < 0.22) {
      const a = r() * 6.28, d = V.r * 0.6 + 8, x = V.x + Math.cos(a) * d, z = V.z + Math.sin(a) * d;
      if (W.riverDist(x, z) > 14) {
        od.push([x, z, r() * 6.28, 1]);
        for (let i = 0; i < 5; i++) { const b = r() * 6.28, e = 7 + r() * 6; W.EXTRA_TREES.push([x + Math.cos(b) * e, z + Math.sin(b) * e, 'b', 1.1]); }
      }
    }
    // 村の入口（いちばん近い街道の側）に地蔵
    const near = nearestRoadPoint(V.x, V.z);
    if (near.d < 900) {
      const dx = near.x - V.x, dz = near.z - V.z, l = Math.hypot(dx, dz) || 1, d = V.r + 8;
      jz.push([V.x + dx / l * d + dz / l * 3, V.z + dz / l * d - dx / l * 3, Math.atan2(dx, dz), 1]);
    }
  }
  fill(mesh(GEO_L.hokora, hk.length), hk);
  fill(mesh(GEO_L.odo, od.length), od);
  return jz;
}
function nearestRoadPoint(x, z) {
  let best = { d: 1e9, x, z };
  for (const r of W.GEO.roads) {
    const s = W.segDist(x, z, r.pts);
    if (s.d < best.d) { const [ax, az] = r.pts[s.i], [bx, bz] = r.pts[s.i + 1]; best = { d: s.d, x: ax + (bx - ax) * s.t, z: az + (bz - az) * s.t }; }
  }
  return best;
}

// ───────── 野道・一里塚・ため池 ─────────
function buildPaths(jz) {
  const paths = [], seen = new Set(), r = rand(9);
  const bend = (ax, az, bx, bz) => {
    const pts = [[ax, az]], n = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az) / 120));
    for (let k = 1; k < n; k++) { const t = k / n; pts.push([ax + (bx - ax) * t + (r() - .5) * 26, az + (bz - az) * t + (r() - .5) * 26]); }
    pts.push([bx, bz]);
    return pts;
  };
  for (const V of VILL) {
    let best = null, bd = 1100;
    for (const U of VILL) { if (U === V) continue; const d = Math.hypot(U.x - V.x, U.z - V.z); if (d < bd) { bd = d; best = U; } }
    if (best) { const key = [V.seed, best.seed].sort().join(); if (!seen.has(key)) { seen.add(key); paths.push({ w: 2.2, pts: bend(V.x, V.z, best.x, best.z) }); } }
    const rp = nearestRoadPoint(V.x, V.z);
    if (rp.d < 800 && rp.d > V.r) paths.push({ w: 2.4, pts: bend(V.x, V.z, rp.x, rp.z) });
  }
  W.buildRoads(paths, { base: '#a08d68', rut: '#8d7a58', mid: '#a8966f', verge: '#94906a', edge: 1.0, alpha: 0.8, minPx: 0.6 });
  // 一里塚：主な街道に約1.6km（実寸の一里を縮めた間隔）ごと、両側に塚と木
  const ts = [];
  for (const road of W.GEO.roads) {
    if (road.lane || road.w < 5) continue;
    let acc = 800;
    for (let i = 1; i < road.pts.length; i++) {
      const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i], L = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < L; s += 10) {
        acc += 10;
        if (acc < 1570) continue;
        const x = ax + (bx - ax) * s / L, z = az + (bz - az) * s / L;
        if (W.riverDist(x, z) < 30 || K.CASTLES.some((c) => Math.hypot(x - c.x, z - c.z) < 700)) continue;
        acc = 0;
        const nx = -(bz - az) / L, nz = (bx - ax) / L;
        for (const sd of [-1, 1]) {
          const px = x + nx * sd * (road.w / 2 + 8), pz = z + nz * sd * (road.w / 2 + 8);
          ts.push([px, pz, 0, 1]);
          W.EXTRA_TREES.push([px, pz, 'b', 1.5]);
        }
      }
    }
  }
  fill(mesh(GEO_L.tsuka, ts.length), ts);
  // 地蔵：村の入口と、野道が街道に出る所
  fill(mesh(GEO_L.jizo, jz.length), jz);
  // ため池：台地の草山に近い村のいくつか
  const disc = [], ring = [];
  for (const V of VILL) {
    const r2 = rand(V.seed + 53);
    if (r2() > 0.45) continue;
    const up = V.cells.find((c) => W.GRID.wild[c.i] === 2 && c.d > V.r + 40);
    if (!up || W.riverDist(up.x, up.z) < 60) continue;
    const R = 16 + r2() * 20, x = up.x + (r2() - .5) * 20, z = up.z + (r2() - .5) * 20;
    disc.push({ x, z, R, y: W.heightAt(x, z) + 0.35, a: r2() * 3 });
    W.clearTrees(x, z, R + 6);
  }
  const g = new THREE.CircleGeometry(1, 28); g.rotateX(-Math.PI / 2);
  const gr = new THREE.RingGeometry(1, 1.22, 28); gr.rotateX(-Math.PI / 2);
  const pm = new THREE.InstancedMesh(g, pondMat, Math.max(1, disc.length)), bm = new THREE.InstancedMesh(gr, bankMat, Math.max(1, disc.length));
  disc.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(0, p.a, 0); dummy.scale.set(p.R, 1, p.R * 0.7); dummy.updateMatrix();
    pm.setMatrixAt(i, dummy.matrix);
    dummy.position.y = p.y + 0.25; dummy.updateMatrix(); bm.setMatrixAt(i, dummy.matrix);
  });
  pm.count = bm.count = disc.length;
  pm.receiveShadow = bm.receiveShadow = true;
  W.scene.add(pm, bm);
}

// ───────── 開墾の最前線の人足 ─────────
function updateWorkers(dev) {
  const lim = dev * 255, list = [], G = W.GRID, c = G.cell;
  for (let i = 0; i < G.order.length; i++) {
    const o = G.order[i];
    if (o < lim || o >= lim + 3.5 || o >= 255) continue;
    const h = ((i * 2654435761) >>> 0) / 4294967296;
    if (h > 0.35) continue;
    const r = rand(i * 7 + 3), x0 = (i % G.w + .5) * c - W.SX / 2, z0 = (Math.floor(i / G.w) + .5) * c - W.SZ / 2;
    const n = 2 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) list.push([x0 + (r() - .5) * 28, z0 + (r() - .5) * 28, r() * 6.28, 1, CLOTHES[Math.floor(r() * CLOTHES.length)]]);
    if (list.length > 2400) break;
  }
  fill(workM, list);
}

// ───────── 市と門前の人出 ─────────
function updateCrowds() {
  const sh = K.STATE.shogyo, list = [], r = rand(77);
  const k = Math.max(0, Math.min(1, (sh - 0.3) / 0.6));
  const ring = (x, z, R, n) => { for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * R; list.push([x + Math.cos(a) * d, z + Math.sin(a) * d, r() * 6.28, 1, CLOTHES[Math.floor(r() * CLOTHES.length)]]); } };
  const m = K.STREETS.market;
  if (m) ring(m.x, m.z, 46, Math.round(160 * k));
  for (const q of K.SACRED) {
    const fx = Math.sin(q.ang), fz = Math.cos(q.ang), f = q.kind === 'temple' ? 50 : 34 * (q.size || 1);
    ring(q.x + fx * f, q.z + fz * f, 14, Math.round((q.max / 6) * (0.3 + k)));
  }
  // 町家の前の往来
  for (const l of K.shownLots('machiya')) {
    if (r() > 0.18) continue;
    const off = 8 + r() * 3;
    list.push([l.x + l.face[0] * off + (r() - .5) * 4, l.z + l.face[1] * off + (r() - .5) * 4, r() * 6.28, 1, CLOTHES[Math.floor(r() * CLOTHES.length)]]);
  }
  fill(crowdM, list);
}

export function buildLife(skip) {
  buildVillages(skip);
  const jz = buildShrines();
  buildPaths(jz);
  workM = mesh(GEO_L.hoe, 2600);
  crowdM = mesh(SHAPES.person, 3200);
  W.devHooks.push((v) => { updateVillages(v); updateWorkers(v); });
  K.stateHooks.push(updateCrowds);
  updateVillages(W.devU.value); updateWorkers(W.devU.value); updateCrowds();
}
