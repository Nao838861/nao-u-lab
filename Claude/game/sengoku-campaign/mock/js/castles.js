// 城・城下・寺社。1560年ごろの尾張の城は土塁と堀が主で、石垣と瓦葺きの天守はまだない。
// 曲輪・堀・土塁・門・町割りは土地利用の格子にも書き込み、合戦では堀と土塁を通れない所として使う。
import * as THREE from 'three';
import { part, box, gable, hip, taper, MAT, SHAPES, PLASTER, WOODD, rand, clamp, mergeGeometries, FLAG_GEO, FLAG_MAT, stretchY } from './shapes.js';
import { scene, heightAt, flattenPad, GEO, META, SX, SZ, riverDist, segDist, gridFillRect, gridSet, gridIndex, GRID, KIND, clearTrees, EXTRA_TREES, refreshGrid, renderer, setDevelopment, setFlood } from './world.js';
// 開墾（0〜1）から地表の開発度へ。永禄三年（0.35）で耕せる土地のおよそ半分が田
// 開墾の段階 → 開墾できるマス（耕地＋葦原・原）のうち田畑になっている割合。
// 永禄三年（0.35）は城・町・村の足元だけ（開墾できる土地の5%）。開墾を始めると目に見えて広がり、
// 五年（0.72）で耕地の約2/3、十年（1.0）で葦原・原の多くまで田になる
export const devOf = (k) => k <= 0.35 ? 0.05 * k / 0.35 : k <= 0.72 ? 0.05 + (k - 0.35) / 0.37 * 0.5 : Math.min(0.97, 0.55 + (k - 0.72) / 0.28 * 0.42);

const SHINGLE = '#4d4842', BANK = '#6d7647', BANK2 = '#5f6a3f', DITCH = '#5a4c3a';
const WATER_MAT = new THREE.MeshPhongMaterial({ color: 0x2f4846, specular: 0x5a6e70, shininess: 80 });

// ───────── 城の設計（局所座標：x 右、z 前＝大手側。ang で回す） ─────────
const SPECS = {
  kiyosu: { ang: 0, rings: [
    { hx: 68, hz: 58, bank: 3.6, moat: 18, water: true, gates: [{ side: 's', at: 0, w: 9, bridge: 6 }], corners: true, inner: true },
    { hx: 150, hz: 132, bank: 3.0, moat: 24, water: true, gates: [{ side: 's', at: 0, w: 10, bridge: 7, main: true }, { side: 'e', at: 20, w: 8, bridge: 5 }, { side: 'n', at: -30, w: 8, bridge: 5 }], corners: true },
  ], keep: { x: 18, z: -14, tiers: 3 }, palace: true, buke: true, town: { r: 1150, max: 9000 }, pad: [180, 260] },
  nagoya: { ang: 0.25, rings: [
    { hx: 74, hz: 66, bank: 3.2, moat: 16, water: false, gates: [{ side: 's', at: 0, w: 7, bridge: 4, main: true }, { side: 'n', at: 10, w: 6, bridge: 3 }], corners: true, inner: true },
  ], keep: null, palace: true, buke: false, town: { r: 620, max: 2400 }, pad: [100, 150] },
  inuyama: { ang: 0.1, hill: true, rings: [
    { hx: 44, hz: 36, bank: 0, moat: 0, cliff: true, gates: [{ side: 's', at: 6, w: 6, bridge: 0, main: true }], corners: true, inner: true },
    { hx: 70, hz: 30, oz: 64, bank: 1.6, moat: 10, water: false, gates: [{ side: 's', at: -10, w: 6, bridge: 3, main: true }], corners: false },
  ], keep: { x: -6, z: -8, tiers: 3 }, palace: false, buke: false, town: { r: 720, max: 2400 }, pad: [52, 80] },
};
export const CASTLES = [];

function L2W(c, lx, lz) {
  const ca = Math.cos(c.ang), sa = Math.sin(c.ang);
  return [c.x + lx * ca + lz * sa, c.z - lx * sa + lz * ca];
}
function W2L(c, x, z) {
  const ca = Math.cos(c.ang), sa = Math.sin(c.ang), dx = x - c.x, dz = z - c.z;
  return [dx * ca - dz * sa, dx * sa + dz * ca];
}
// 門の局所位置と外向きの法線
function gateLocal(r, g) {
  const oz = r.oz || 0;
  if (g.side === 's') return { x: g.at, z: oz + r.hz, nx: 0, nz: 1 };
  if (g.side === 'n') return { x: g.at, z: oz - r.hz, nx: 0, nz: -1 };
  if (g.side === 'e') return { x: r.hx, z: oz + g.at, nx: 1, nz: 0 };
  return { x: -r.hx, z: oz + g.at, nx: -1, nz: 0 };
}

// ───────── 部品 ─────────
function bankSeg(ps, len, x, z, ry, r) {
  if (r.bank > 0) {
    ps.push(part(taper(len, r.bank, r.bank * 3.2 + 3, 2.4), BANK, 0, x, 0, z, 0, ry));
    ps.push(part(box(len, 2.1, 0.5), '#d9d1bb', 0, x, r.bank + 1.05, z, 0, ry));
    ps.push(part(box(len + .3, 0.28, 1.2), SHINGLE, 0, x, r.bank + 2.15, z, 0, ry));
  } else {
    ps.push(part(box(len, 2.2, 0.5), '#d9d1bb', 0, x, 1.1, z, 0, ry));
    ps.push(part(box(len + .3, 0.28, 1.2), SHINGLE, 0, x, 2.25, z, 0, ry));
  }
}
// 城の建物も家と同じく高さを誇張する（土塁の上端から上だけ伸ばす）
function tall(ps, g, base, eave, k, roofK) { ps.push(stretchY(mergeGeometries(g), eave, k, roofK, base)); }
function yagura(ps, x, y, z, s) {
  const g = [];
  g.push(part(box(s, 4.0, s), '#d9d1bb', 0, x, y + 2.0, z));
  g.push(part(box(s + .1, 1.4, s + .1), BOARD_DARK(), 0, x, y + 0.7, z));
  g.push(part(hip(s + 2.6, 1.8, s + 2.6, 0.6), SHINGLE, 0, x, y + 4.0, z));
  g.push(part(box(s - 2, 3.0, s - 2), '#d9d1bb', 0, x, y + 6.2, z));
  g.push(part(hip(s + 1.2, 2.2, s + 1.2, 1.4), SHINGLE, 0, x, y + 7.6, z));
  tall(ps, g, y, y + 9.8, 1.6, 1.6);
}
function BOARD_DARK() { return '#3f342a'; }
function gateHouse(ps, x, H, z, w, ry, main) {
  const g = [];
  if (main) {
    g.push(part(box(w + 4, 4.2, 6.5), '#d9d1bb', 0, 0, H + 2.1, 0));
    g.push(part(box(w + 4.1, 1.2, 6.6), BOARD_DARK(), 0, 0, H + 0.6, 0));
    g.push(part(hip(w + 7, 2.4, 9.4, w / 2), SHINGLE, 0, 0, H + 4.2, 0));
  } else {
    g.push(part(box(w + 1.5, 0.7, 1.2), WOODD, 0, 0, H + 1.6, 0));
    g.push(part(gable(w + 3, 1.2, 3), SHINGLE, 0, 0, H + 2.0, 0));
  }
  for (const s of [-1, 1]) g.push(part(box(1.0, H + 2, 1.2), '#2e2416', 0, s * (w / 2 + .3), (H + 2) / 2 - .2, 0));
  g.push(part(box(w * 0.48, H + 0.6, 0.35), '#3a2a1a', 0, -w * 0.25, (H + .6) / 2, 0.1));
  g.push(part(box(w * 0.48, H + 0.6, 0.35), '#3a2a1a', 0, w * 0.25, (H + .6) / 2, 0.1));
  const m = stretchY(mergeGeometries(g), H + 6.6, 1.5, 1.5, H);
  m.rotateY(ry); m.translate(x, 0, z);
  ps.push(m);
}
function keepTower(ps0, x, z, H, tiers) {
  // 三重櫓（望楼型）：入母屋の大屋根に望楼を載せる。高さは1.6倍に誇張
  const ps = [];
  let y = H;
  const W = [17, 12.5, 8.4];
  for (let k = 0; k < tiers; k++) {
    const w = W[k], h = k === 0 ? 6 : 4.2;
    ps.push(part(box(w, h, w * 0.84), '#ddd6c4', 0, x, y + h / 2, z));
    ps.push(part(box(w + .1, 1.4, w * 0.84 + .1), BOARD_DARK(), 0, x, y + 0.7, z));
    ps.push(part(hip(w + 3.8, k === tiers - 1 ? 3.6 : 2.4, w * 0.84 + 3.8, k === tiers - 1 ? 2.2 : w / 2 - 1.5), SHINGLE, 0, x, y + h - 0.3, z));
    if (k === 0) ps.push(part(gable(w * 0.6, 2.6, 4), SHINGLE, 0, x, y + h + 0.2, z + w * 0.42));
    y += h + (k === 0 ? 1.2 : 0.6);
  }
  ps.push(part(box(0.6, 1.0, 0.6), '#c8a040', 0, x - 2.2, y + 3.1, z), part(box(0.6, 1.0, 0.6), '#c8a040', 0, x + 2.2, y + 3.1, z));
  tall(ps0, ps, H, H + 40, 1.6, 1.6);
}
function palace(ps0, x, z, H) {
  const ps = [];
  ps.push(part(box(40, 4.8, 22), '#cfc5ad', 0, x, H + 1.8, z), part(hip(44, 6.2, 26, 10), SHINGLE, 0, x, H + 4.2, z));
  ps.push(part(box(22, 4.2, 14), '#cfc5ad', 0, x - 30, H + 1.6, z + 14), part(hip(25, 4.6, 17, 5), SHINGLE, 0, x - 30, H + 3.7, z + 14));
  ps.push(part(box(14, 4, 10), '#cfc5ad', 0, x + 28, H + 1.5, z + 18), part(gable(15.5, 3, 11.5), SHINGLE, 0, x + 28, H + 3.5, z + 18));
  tall(ps0, ps, H, H + 4.0, 1.8, 1.3);
}
function flags(group, pts, color) {
  const pole = new THREE.InstancedMesh(FLAG_GEO.pole, MAT, pts.length);
  const cloth = new THREE.InstancedMesh(FLAG_GEO.cloth, FLAG_MAT, pts.length);
  const c = new THREE.Color(color), d = new THREE.Object3D();
  pts.forEach(([x, y, z, a = 0], i) => {
    d.position.set(x, y, z); d.rotation.set(0, a, 0); d.scale.setScalar(1); d.updateMatrix();
    pole.setMatrixAt(i, d.matrix); cloth.setMatrixAt(i, d.matrix); cloth.setColorAt(i, c);
  });
  group.add(pole, cloth);
}

// ───────── 城を建てる ─────────
function placeCastle(def) {
  const S = SPECS[def.id];
  const c = { ...def, ...S, ang: S.ang, gates: [], wallSlots: [], blockers: [] };
  c.toLocal = (x, z) => W2L(c, x, z);
  // 川に掛かるなら川から離す
  const ext = Math.max(...S.rings.map((r) => Math.hypot(r.hx + r.moat, r.hz + r.moat + (r.oz || 0))));
  for (let k = 0; k < 40 && riverDist(c.x, c.z) < ext * 0.8; k++) {
    const e = 6, gx = riverDist(c.x + e, c.z) - riverDist(c.x - e, c.z), gz = riverDist(c.x, c.z + e) - riverDist(c.x, c.z - e), l = Math.hypot(gx, gz) || 1;
    c.x += gx / l * 12; c.z += gz / l * 12;
  }
  if (S.hill) {
    // 頂へ寄せる
    let best = -1e9, bx = c.x, bz = c.z;
    for (let dz = -200; dz <= 200; dz += 10) for (let dx = -200; dx <= 200; dx += 10) {
      const h = heightAt(c.x + dx, c.z + dz) - Math.hypot(dx, dz) * 0.02;
      if (h > best) { best = h; bx = c.x + dx; bz = c.z + dz; }
    }
    c.x = bx; c.z = bz;
    c.H = flattenPad(c.x, c.z, S.pad[0], S.pad[1], heightAt(c.x, c.z) - 2);
    const r2 = S.rings[1], [x2, z2] = L2W(c, 0, r2.oz);
    c.H2 = flattenPad(x2, z2, 40, 70, heightAt(x2, z2) - 1);
  } else {
    c.H = flattenPad(c.x, c.z, S.pad[0], S.pad[1]);
  }
  return c;
}
function buildCastle(c) {
  const g = new THREE.Group();
  const ps = [];
  const fl = [];
  const water = [], ditch = [];
  const allPs = ps;
  c.rings.forEach((r, ri) => {
    const oz = r.oz || 0, Hb = (c.hill && ri === 1) ? c.H2 - c.H : 0;
    const ps = [];
    const gates = r.gates.map((gt) => ({ ...gt, ...gateLocal(r, gt) }));
    const gap = (side, from, to) => {
      // 辺上の区間 [from,to] から門の開口を除いた区間
      let segs = [[from, to]];
      for (const gt of gates) if (gt.side === side) {
        const a = (side === 's' || side === 'n') ? gt.x : gt.z - oz;
        segs = segs.flatMap(([p, q]) => (a - gt.w / 2 > p && a + gt.w / 2 < q) ? [[p, a - gt.w / 2], [a + gt.w / 2, q]] : [[p, q]]);
      }
      return segs;
    };
    for (const [p, q] of gap('s', -r.hx, r.hx)) bankSeg(ps, q - p, (p + q) / 2, oz + r.hz + Hb * 0, 0, r);
    for (const [p, q] of gap('n', -r.hx, r.hx)) bankSeg(ps, q - p, (p + q) / 2, oz - r.hz, 0, r);
    for (const [p, q] of gap('e', -r.hz, r.hz)) bankSeg(ps, q - p, r.hx, oz + (p + q) / 2, Math.PI / 2, r);
    for (const [p, q] of gap('w', -r.hz, r.hz)) bankSeg(ps, q - p, -r.hx, oz + (p + q) / 2, Math.PI / 2, r);
    if (r.corners) for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) yagura(ps, sx * (r.hx - 2), r.bank, oz + sz * (r.hz - 2), 8);
    for (const gt of gates) {
      const ry = gt.side === 's' || gt.side === 'n' ? 0 : Math.PI / 2;
      gateHouse(ps, gt.x, r.bank > 0 ? r.bank : 1, gt.z, gt.w, ry, gt.main || ri === 0);
      // 土橋：堀の上を渡る細い通路
      if (r.moat > 0) {
        const len = r.moat + 4, bx = gt.x + gt.nx * (r.moat / 2 + 2), bz = gt.z + gt.nz * (r.moat / 2 + 2);
        const geo = box(gt.bridge, 1.6, len);
        ps.push(part(geo, '#7d6c50', 0, bx, -0.6, bz, 0, ry));
      }
      // 合戦用：門の外・橋・内の点（世界座標）
      const out = r.moat + 14, br = r.moat + 4;
      const [ox, oz2] = L2W(c, gt.x + gt.nx * out, gt.z + gt.nz * out);
      const [bx0, bz0] = L2W(c, gt.x + gt.nx * br, gt.z + gt.nz * br);
      const [gx, gz] = L2W(c, gt.x, gt.z);
      const [ix, iz] = L2W(c, gt.x - gt.nx * 16, gt.z - gt.nz * 16);
      c.gates.push({ ring: ri, main: !!gt.main, side: gt.side, outer: [ox, oz2], bridge: [bx0, bz0], gate: [gx, gz], inner: [ix, iz], width: gt.bridge || gt.w, w: gt.w });
    }
    // 塀の上の持ち場（守り手が並ぶ）
    const step = 3.2;
    const sides = [['s', -r.hx, r.hx], ['n', -r.hx, r.hx], ['e', -r.hz, r.hz], ['w', -r.hz, r.hz]];
    for (const [side, a0, a1] of sides) for (const [p, q] of gap(side, a0 + 6, a1 - 6)) for (let a = p + 1; a < q; a += step) {
      const inset = r.bank > 0 ? 1.2 : 1.0;
      const [lx, lz, nx, nz] = side === 's' ? [a, oz + r.hz - inset, 0, 1] : side === 'n' ? [a, oz - r.hz + inset, 0, -1] : side === 'e' ? [r.hx - inset, oz + a, 1, 0] : [-r.hx + inset, oz + a, -1, 0];
      const [wx, wz] = L2W(c, lx, lz), [fx, fz] = L2W(c, lx + nx, lz + nz);
      c.wallSlots.push({ x: wx, z: wz, y: c.H + Hb + (r.bank > 0 ? r.bank : 0) + 0.3, face: Math.atan2(fx - wx, fz - wz), ring: ri });
    }
    c.blockers.push({ ring: ri, hx: r.hx, hz: r.hz, oz, moat: r.moat, bank: r.bank, gates: gates.map((gt) => ({ x: gt.x, z: gt.z, nx: gt.nx, nz: gt.nz, w: gt.bridge || gt.w })) });
    // 堀
    if (r.moat > 0) {
      const w = r.moat, list = r.water ? water : ditch;
      list.push([2 * r.hx + 2 * w + 8, w, 0, oz - r.hz - w / 2 - 4], [2 * r.hx + 2 * w + 8, w, 0, oz + r.hz + w / 2 + 4],
        [w, 2 * r.hz + 8, -r.hx - w / 2 - 4, oz], [w, 2 * r.hz + 8, r.hx + w / 2 + 4, oz]);
    }
    // 旗
    for (let a = -r.hx + 10; a < r.hx - 8; a += 18) if (Math.abs(a) > 12) { const [wx, wz] = L2W(c, a, oz + r.hz - 1.5); fl.push([wx, c.H + Hb + r.bank + .2, wz, c.ang]); }
    if (ps.length) { const m = mergeGeometries(ps); m.translate(0, Hb, 0); allPs.push(m); }
    // 格子：曲輪・堀・土塁
    const [cx, cz] = L2W(c, 0, oz);
    gridFillRect(cx, cz, r.hx + r.moat + 4, r.hz + r.moat + 4, KIND.moat, -c.ang);
    gridFillRect(cx, cz, r.hx + 3, r.hz + 3, KIND.wall, -c.ang);
    gridFillRect(cx, cz, r.hx - 5, r.hz - 5, KIND.castle, -c.ang);
    for (const gt of c.gates.filter((q) => q.ring === ri)) for (const [x, z] of [gt.outer, gt.bridge, gt.gate, gt.inner]) gridSet(x, z, KIND.road);
  });
  if (c.keep) keepTower(ps, c.keep.x, c.keep.z, 0, c.keep.tiers);
  if (c.palace) palace(ps, -10, 20, 0);
  if (c.hill) {
    // 二の丸の屋形
    const r2 = c.rings[1];
    ps.push(part(box(22, 4, 12), '#cfc5ad', 0, 16, c.H2 - c.H + 1.4, r2.oz + 4), part(hip(25, 4, 15, 6), SHINGLE, 0, 16, c.H2 - c.H + 3.4, r2.oz + 4));
  }
  const mesh = new THREE.Mesh(mergeGeometries(ps), MAT);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  const mk = (list, mat, y) => {
    if (!list.length) return;
    const gs = list.map(([sx, sz, x, z]) => { const q = new THREE.PlaneGeometry(sx, sz); q.rotateX(-Math.PI / 2); q.translate(x, y, z); return q; });
    const m = new THREE.Mesh(mergeGeometries(gs), mat);
    m.receiveShadow = true;
    g.add(m);
  };
  mk(water, WATER_MAT, 0.12);
  mk(ditch, new THREE.MeshLambertMaterial({ color: DITCH }), 0.1);
  g.position.set(c.x, c.H, c.z);
  g.rotation.y = c.ang;
  const fg = new THREE.Group();
  flags(fg, fl, '#b6912c');
  scene.add(g, fg);
  c.group = g;
  // 城の周りに松
  const r = rand(c.x | 0);
  const outer = c.rings[c.rings.length - 1];
  clearTrees(c.x, c.z, Math.hypot(outer.hx, outer.hz) + outer.moat + 20);
  for (let i = 0; i < 18; i++) {
    const a = r() * 6.28, d = Math.hypot(outer.hx, outer.hz) + outer.moat + 18 + r() * 30;
    EXTRA_TREES.push([c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, 'c', 0.9]);
  }
}
// 兵が堀・土塁を越えないよう押し戻す。直前の位置が曲輪の内なら内へ、外なら外へ。門の通路（土橋の幅）だけは通れる。
export function castleBlock(x, z, px, pz) {
  for (const c of CASTLES) {
    if (Math.abs(x - c.x) > 400 || Math.abs(z - c.z) > 400) continue;
    for (const b of c.blockers) {
      let [lx, lz] = W2L(c, x, z);
      lz -= b.oz;
      const ox = b.hx + b.moat + 4, oz = b.hz + b.moat + 4, ix = b.hx - 2, iz = b.hz - 2;
      if (Math.abs(lx) > ox || Math.abs(lz) > oz) continue;
      if (Math.abs(lx) < ix && Math.abs(lz) < iz) continue;
      let pass = false;
      for (const g of b.gates) {
        const gz = g.z - b.oz;
        if (g.nz !== 0 ? (Math.abs(lx - g.x) < g.w / 2 && Math.sign(lz) === Math.sign(g.nz)) : (Math.abs(lz - gz) < g.w / 2 && Math.sign(lx) === Math.sign(g.nx))) pass = true;
      }
      if (pass) continue;
      let [qx, qz] = W2L(c, px, pz);
      qz -= b.oz;
      const inside = Math.abs(qx) < (ix + ox) / 2 && Math.abs(qz) < (iz + oz) / 2 && (Math.abs(qx) < ix + 1 || Math.abs(qz) < iz + 1) && !(Math.abs(qx) > ox - 1 || Math.abs(qz) > oz - 1)
        ? Math.max(Math.abs(qx) - ix, Math.abs(qz) - iz) < Math.min(ox - Math.abs(qx), oz - Math.abs(qz)) : false;
      let nx = lx, nz = lz;
      if (!inside) {
        if (ox - Math.abs(lx) < oz - Math.abs(lz)) nx = Math.sign(lx) * (ox + .2); else nz = Math.sign(lz) * (oz + .2);
      } else {
        if (Math.abs(lx) / ix > Math.abs(lz) / iz) nx = Math.sign(lx) * (ix - .3); else nz = Math.sign(lz) * (iz - .3);
      }
      nz += b.oz;
      const ca = Math.cos(c.ang), sa = Math.sin(c.ang);
      return [c.x + nx * ca + nz * sa, c.z - nx * sa + nz * ca];
    }
  }
  return null;
}

// 堀・土塁の帯の中か（強襲で越える途中）。どの城のどの曲輪かを返す
export function inBand(x, z) {
  for (const c of CASTLES) {
    if (Math.abs(x - c.x) > 400 || Math.abs(z - c.z) > 400) continue;
    for (const b of c.blockers) {
      let [lx, lz] = W2L(c, x, z);
      lz -= b.oz;
      const ox = b.hx + b.moat + 4, oz = b.hz + b.moat + 4, ix = b.hx - 2, iz = b.hz - 2;
      if (Math.abs(lx) <= ox && Math.abs(lz) <= oz && !(Math.abs(lx) < ix && Math.abs(lz) < iz)) return { c, b, lx, lz };
    }
  }
  return null;
}
export function localToWorld(c, lx, lz) { return L2W(c, lx, lz); }

// ───────── 城下と町 ─────────
export const LOTS = { machiya: [], kura: [], buke: [], stall: [], temple: [] };
const TOWNS = [];
// 外ほどまばら：家の間に空き地を挟み、向き・引き・奥行きを不揃いにする（長屋が均質に並ばないように）
function roadSides(center, R, castle, kind, prBase, opt = {}) {
  const r = rand((center.x * 13 + center.z * 7 + (opt.lanesOnly ? 5 : 0)) | 0);
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const keepOut = castle ? Math.max(...castle.rings.map((q) => Math.max(q.hx, q.hz) + q.moat)) + 14 : 0;
  for (const road of GEO.roads) for (let i = 1; i < road.pts.length; i++) {
    if (opt.lanesOnly && !road.lane) continue;
    const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i], L = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / L, uz = (bz - az) / L;
    for (let s = 0; s < L;) {
      const front = 5.4 + r() * 2.8, depth = 9 + r() * 4.5;
      s += front / 2;
      const x0 = ax + ux * s, z0 = az + uz * s;
      const dc = Math.hypot(x0 - center.x, z0 - center.z), out = sm(0.2, 1.0, dc / R);
      // 外へ行くほど空き地が増える
      if (r() < 0.06 + 0.55 * out) { s += front / 2 + 3 + r() * (6 + 22 * out); continue; }
      if (dc < R) for (const side of [-1, 1]) {
        if (r() < 0.45 * out) continue;
        const off = road.w / 2 + 1.2 + depth / 2 + r() * (0.6 + 5 * out);
        const x = x0 - uz * side * off, z = z0 + ux * side * off;
        if (castle && Math.hypot(x - castle.x, z - castle.z) < keepOut) continue;
        if (opt.keep && Math.hypot(x - center.x, z - center.z) < opt.keep) continue;
        const rd = riverDist(x, z);
        if (rd < 10 || heightAt(x, z) < 0.2) continue;
        // 大河の向こう岸には建てない（中心までより川が遠ければ確かめなくてよい）
        let across = false;
        if (rd <= dc) for (let k = 1; k < 6 && !across; k++) { const t = k / 6; if (riverDist(x + (center.x - x) * t, z + (center.z - z) * t) < 0) across = true; }
        if (across) continue;
        if (CASTLES.some((c) => Math.hypot(x - c.x, z - c.z) < Math.max(...c.rings.map((q) => Math.max(q.hx, q.hz) + q.moat)) + 10)) continue;
        const pr = prBase + dc * (opt.spread || 1) + r() * (opt.jit ?? 90);
        const ang = Math.atan2(uz * side, -ux * side) + (r() - .5) * (0.05 + 0.3 * out);
        LOTS[kind].push({ x, z, ang, face: [uz * side, -ux * side], pr, sx: front / 6 * (1 - 0.15 * out * r()), sz: depth / 11 * (1 - 0.25 * out * r()), town: opt.town });
        if (r() < 0.12) LOTS.kura.push({ x: x - uz * side * (depth / 2 + 4), z: z + ux * side * (depth / 2 + 4), ang: Math.atan2(uz * side, -ux * side), pr: pr + 60, sx: 1, sz: 1, town: opt.town });
      }
      s += front / 2 + 0.6 + (r() < 0.1 + 0.3 * out ? 1.5 + r() * 4 * (0.3 + out) : 0);
    }
  }
}
// 町割り：城（町の中心）を囲む通り。城の向きに揃えた縦の通り（間隔 sp）と、その3本に1本の横町。
// 格子が見えすぎないよう、通りごとに向き・長さ・端を少しずつずらし、ゆるく曲げ、外側ほど途切れさせる。
// 家はここに城から近い順に建つので、町は同心円に広がる（街道沿いは少し先まで伸びる）。
function gridLanes(cx, cz, fx, fz, Rg, sp, seed) {
  const r = rand(seed), lanes = [], n = Math.floor(Rg / sp);
  const add = (o, cross) => {
    const h = Math.sqrt(Math.max(0, Rg * Rg - o * o)) * (0.75 + 0.25 * r());
    if (h < 30) return;
    const a = (r() - .5) * 0.07, ca = Math.cos(a), sa = Math.sin(a);
    let dx = cross ? fz : fx, dz = cross ? -fx : fz;
    [dx, dz] = [dx * ca - dz * sa, dx * sa + dz * ca];
    const nx = -dz, nz = dx, bow = (r() - .5) * 14, sh = (r() - .5) * 0.3 * h;
    // 通りを数区間に分け、外側の区間はときどき抜く（その先は田畑のまま）
    const pts = [];
    for (let t = -1; t <= 1.001; t += 0.25) {
      const along = t * h + sh, off = o + bow * (1 - t * t);
      pts.push([cx + nx * off + dx * along, cz + nz * off + dz * along]);
    }
    let run = [];
    for (let i = 0; i < pts.length; i++) {
      const d = Math.hypot(pts[i][0] - cx, pts[i][1] - cz) / Rg;
      if (d > 0.55 && r() < 0.22) { if (run.length > 1) lanes.push(run); run = []; continue; }
      run.push(pts[i]);
    }
    if (run.length > 1) lanes.push(run);
  };
  for (let k = -n; k <= n; k++) {
    add(k * sp + (r() - .5) * sp * 0.25, false);
    if (k % 3 === 0) add(k * sp + (r() - .5) * sp * 0.4, true);
  }
  return lanes;
}
export const STREETS = [];
// 寺社（実在の位置。座標はおおよそ）。門前町は発展とともに少しずつ家が増える
export const SACRED = [
  { id: 'js_masumida', name: '真清田社', note: '尾張一宮', kind: 'shrine', lon: 136.8016, lat: 35.3035, size: 1.3, forest: 140, max: 260 },
  { id: 'js_konomiya', name: '国府宮', note: '尾張大国霊社', kind: 'shrine', lon: 136.8140, lat: 35.2190, size: 1.1, forest: 100, max: 110 },
  { id: 'js_jimokuji', name: '甚目寺', note: '観音', kind: 'temple', lon: 136.8289, lat: 35.1953, max: 160 },
  { id: 'js_banshoji', name: '萬松寺', note: '織田家の菩提寺', kind: 'temple', lon: 136.9005, lat: 35.1725, max: 70 },
  { id: 'js_kasadera', name: '笠寺', note: '観音', kind: 'temple', lon: 136.9320, lat: 35.1094, max: 120 },
  { id: 'js_ryusenji', name: '龍泉寺', note: '観音', kind: 'temple', lon: 137.0075, lat: 35.2105, max: 50 },
  { id: 'js_arako', name: '荒子観音', note: '', kind: 'temple', lon: 136.8603, lat: 35.1440, max: 50 },
];
function placeSacred() {
  const E = META.extent, C = META.compress, MX = 111320 * Math.cos((E.south + E.north) / 2 * Math.PI / 180), MY = 110940;
  for (const q of SACRED) {
    q.x = (q.lon - E.west) * MX / C - SX / 2; q.z = (E.north - q.lat) * MY / C - SZ / 2;
    // 川の中に落ちたら岸へずらす
    for (let k = 0; k < 12 && riverDist(q.x, q.z) < 40; k++) q.z += 15;
    // 正面（門・鳥居）はいちばん近い街道へ向ける
    let best = { d: 1e9, x: q.x, z: q.z + 1 };
    for (const r of GEO.roads) { const s = segDist(q.x, q.z, r.pts); if (s.d < best.d) { const [ax, az] = r.pts[s.i], [bx, bz] = r.pts[s.i + 1]; best = { d: s.d, x: ax + (bx - ax) * s.t, z: az + (bz - az) * s.t }; } }
    q.ang = Math.atan2(best.x - q.x, best.z - q.z);
    q.road = best;
  }
}
function buildTowns() {
  for (const c of CASTLES) {
    const R = c.town.r;
    // 街道沿い（同心円より少し先まで建つ）
    roadSides(c, R * 1.5, c, 'machiya', 0, { town: c.id, spread: 0.72 });
    // 城を囲む町割り
    const [mx, mz] = L2W(c, 0, 1), fl = Math.hypot(mx - c.x, mz - c.z);
    for (const pts of gridLanes(c.x, c.z, (mx - c.x) / fl, (mz - c.z) / fl, R * 1.2, 58, c.id.length * 31)) GEO.roads.push({ id: 'lane', name: '', w: 5, pts, lane: true });
    roadSides(c, R * 1.2, c, 'machiya', 0, { town: c.id, jit: 40, lanesOnly: true });
    GEO.roads = GEO.roads.filter((q) => !q.lane);
    if (c.buke) {
      // 武家屋敷：外堀の外を巡る
      const r = c.rings[c.rings.length - 1], off = r.moat + 36;
      for (const [side, a0, a1] of [['n', -r.hx, r.hx], ['e', -r.hz, r.hz], ['w', -r.hz, r.hz]])
        for (let a = a0 + 14; a < a1 - 10; a += 30) {
          const [lx, lz, ang] = side === 'n' ? [a, -r.hz - off, 0] : side === 'e' ? [r.hx + off, a, -Math.PI / 2] : [-r.hx - off, a, Math.PI / 2];
          const [x, z] = L2W(c, lx, lz);
          if (riverDist(x, z) < 20) continue;
          LOTS.buke.push({ x, z, ang: ang + c.ang, pr: Math.abs(a) + 20, sx: 1, sz: 1, town: c.id });
        }
    }
    if (c.rings.length > 1 && !c.hill) {
      const a = c.rings[0], b = c.rings[1];
      for (let lz = -b.hz + 20; lz < b.hz - 16; lz += 30) for (let lx = -b.hx + 20; lx < b.hx - 16; lx += 30) {
        if (Math.abs(lx) < a.hx + a.moat + 16 && Math.abs(lz) < a.hz + a.moat + 16) continue;
        if (Math.abs(lx) < 10 && lz > 0) continue; // 大手の通り
        const [x, z] = L2W(c, lx, lz);
        LOTS.buke.push({ x, z, ang: c.ang + (lz > 0 ? 0 : Math.PI), pr: -1, sx: 0.85, sz: 0.85, town: c.id, inner: true });
      }
    }
    TOWNS.push({ id: c.id, x: c.x, z: c.z, r: R, max: c.town.max });
  }
  for (const t of GEO.towns) {
    const R = t.kind === 'post' ? 180 : t.kind === 'shrine' ? 520 : 480;
    roadSides(t, R, null, 'machiya', t.kind === 'post' ? 30 : 0, { town: t.id, spread: t.kind === 'post' ? 2 : 0.72 });
    if (t.kind !== 'post') {
      for (const pts of gridLanes(t.x, t.z, 0, 1, R * 0.7, 58, t.id.length * 17)) GEO.roads.push({ id: 'lane', name: '', w: 5, pts, lane: true });
      roadSides(t, R * 0.7, null, 'machiya', 0, { town: t.id, jit: 40, lanesOnly: true });
      GEO.roads = GEO.roads.filter((q) => !q.lane);
    }
    TOWNS.push({ id: t.id, x: t.x, z: t.z, r: R, max: t.kind === 'post' ? 160 : 1500 });
  }
  // 門前町：門・鳥居から街道までの参道と、境内を囲む小さな町割り
  placeSacred();
  for (const q of SACRED) {
    const fx = Math.sin(q.ang), fz = Math.cos(q.ang), front = q.kind === 'temple' ? 45 : 30 * (q.size || 1) + 6;
    const keep = q.kind === 'temple' ? 62 : 34 * (q.size || 1);
    const len = Math.min(420, Math.max(120, q.road.d + 40));
    GEO.roads.push({ id: 'lane', name: '', w: 5, lane: true, pts: [[q.x + fx * front, q.z + fz * front], [q.x + fx * (front + len), q.z + fz * (front + len)]] });
    for (const pts of gridLanes(q.x + fx * (front + 60), q.z + fz * (front + 60), fx, fz, 150, 50, q.id.length * 13)) GEO.roads.push({ id: 'lane', name: '', w: 4, pts, lane: true });
    roadSides(q, len + front, null, 'machiya', 0, { town: q.id, jit: 25, lanesOnly: true, keep });
    GEO.roads = GEO.roads.filter((r) => !r.lane);
    TOWNS.push({ id: q.id, x: q.x, z: q.z, r: len, max: q.max });
  }
  // 市（清洲の大手道の先）
  const k = CASTLES.find((c) => c.id === 'kiyosu');
  if (k) {
    const g = k.gates.find((q) => q.main && q.ring === k.rings.length - 1);
    const [dx, dz] = [g.outer[0] - k.x, g.outer[1] - k.z], l = Math.hypot(dx, dz);
    const mx = g.outer[0] + dx / l * 150, mz = g.outer[1] + dz / l * 150;
    for (let i = 0; i < 3; i++) for (let j = -6; j <= 6; j++) {
      if (Math.abs(j) < 1) continue;
      LOTS.stall.push({ x: mx - dz / l * j * 6.5 + dx / l * (i - 1) * 14, z: mz + dx / l * j * 6.5 + dz / l * (i - 1) * 14, ang: Math.atan2(dx, dz) + (i === 1 ? Math.PI : 0), pr: Math.abs(j) * 10 + i * 3, sx: 1, sz: 1, town: 'kiyosu' });
    }
    STREETS.market = { x: mx, z: mz, dx: dx / l, dz: dz / l };
  }
  // 重なりを除く（町ごとの優先度順）
  for (const kind of ['machiya', 'kura']) {
    LOTS[kind].sort((a, b) => a.pr - b.pr);
    const kept = [], cellMap = new Map();
    for (const l of LOTS[kind]) {
      const key = Math.round(l.x / 6) + ',' + Math.round(l.z / 6);
      let clash = false;
      for (let dx = -1; dx <= 1 && !clash; dx++) for (let dz = -1; dz <= 1 && !clash; dz++) {
        const q = cellMap.get((Math.round(l.x / 6) + dx) + ',' + (Math.round(l.z / 6) + dz));
        if (q && Math.hypot(q.x - l.x, q.z - l.z) < 5.6) clash = true;
      }
      if (clash) continue;
      cellMap.set(key, l); kept.push(l);
    }
    LOTS[kind] = kept;
  }
  for (const kind of ['machiya', 'kura', 'buke', 'stall']) LOTS[kind].sort((a, b) => a.pr - b.pr);
}

// 寺社：熱田社（大きな杜）、津島社、清洲の寺
function shrine(x, z, size, forest, ang = 0) {
  const H = heightAt(x, z);
  const g = [];
  g.push(part(box(18 * size, 1.2, 14 * size), '#9a958a', 0, 0, 0.3, 0));
  g.push(part(box(12 * size, 5, 8 * size), '#5a4030', 0, 0, 3.0, 0));
  g.push(part(gable(15 * size, 5 * size, 11 * size), '#6b5a3e', 0, 0, 5.4, 0, 0, Math.PI / 2));
  g.push(part(box(0.25, 1.4, 11 * size), '#c9a446', 0, 0, 5.4 + 5 * size, 0));
  // 鳥居
  for (const s of [-1, 1]) g.push(part(new THREE.CylinderGeometry(.35, .4, 6, 8), '#a23a24', 0, s * 3, 3, 30 * size));
  g.push(part(box(9, .5, .7), '#2a2420', 0, 0, 6.2, 30 * size), part(box(7.6, .35, .5), '#a23a24', 0, 0, 5.2, 30 * size));
  const m = new THREE.Mesh(stretchY(mergeGeometries(g), 5.4, 1.5, 1.3), MAT);
  m.position.set(x, H, z); m.rotation.y = ang;
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  clearTrees(x, z, 20 * size);
  const r = rand((x * 3) | 0);
  for (let i = 0; i < forest * 1.6; i++) {
    const a = r() * 6.28, d = 22 * size + Math.sqrt(r()) * (30 + forest * 0.45) * size;   // 社を包む鎮守の森
    EXTRA_TREES.push([x + Math.cos(a) * d, z + Math.sin(a) * d, r() < .4 ? 'c' : 'b', 1.15]);
  }
  gridFillRect(x, z, 40 * size, 40 * size, KIND.temple);
}
function temple(x, z, ang) {
  const H = heightAt(x, z);
  const ps = [
    part(box(26, 1.2, 20), '#9a958a', 0, 0, 0.2, 0),
    part(box(20, 7, 14), '#5a4030', 0, 0, 4.0, 0),
    part(box(20.2, 1.1, 14.2), PLASTER, 0, 0, 7.0, 0),
    part(hip(28, 8, 21, 5), '#4a4d52', 0, 0, 7.4, 0),
    part(box(10, 6, 5.5), '#5a4030', 0, 0, 2.8, 38),
    part(hip(13, 3.4, 8, 3.2), '#4a4d52', 0, 0, 5.8, 38),
  ];
  const wall = (len, wx, wz, ry) => { ps.push(part(box(len, 2.8, 0.8), '#c8b48a', 0, wx, 0.9, wz, 0, ry), part(box(len + .4, 0.4, 1.5), '#3e4044', 0, wx, 2.5, wz, 0, ry)); };
  wall(90, 0, -36, 0); wall(72, -45, 0, Math.PI / 2); wall(72, 45, 0, Math.PI / 2); wall(40, -25, 36, 0); wall(40, 25, 36, 0);
  const m = new THREE.Mesh(stretchY(mergeGeometries(ps), 7.4, 1.5, 1.3), MAT);
  m.position.set(x, H, z); m.rotation.y = ang;
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  clearTrees(x, z, 50);
  const r = rand((x * 7) | 0);
  for (let i = 0; i < 44; i++) { const a = r() * 6.28, d = 50 + r() * 26; EXTRA_TREES.push([x + Math.cos(a) * d, z + Math.sin(a) * d, r() < .6 ? 'c' : 'b', 1.1]); }
  gridFillRect(x, z, 46, 38, KIND.temple, -ang);
}

// ───────── 発展で増える建物 ─────────
const builds = {};
const COLORS = {
  machiya: ['#6a625a', '#5e574f', '#746b5f', '#6c6458', '#58524c'],
  kura: ['#ffffff'], buke: ['#5a564f', '#4d4a45', '#625d55'],
  stall: ['#2f4a7a', '#e8e2d0', '#8a3a2a', '#b8862a', '#3f5f4a'],
};
const dummy = new THREE.Object3D();
function makeBuild(kind) {
  const list = LOTS[kind];
  const mesh = new THREE.InstancedMesh(SHAPES[kind], MAT, Math.max(1, list.length));
  mesh.count = 0; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const r = rand(kind.length * 977), col = new THREE.Color(), pal = COLORS[kind];
  list.forEach((l, i) => {
    l.y = heightAt(l.x, l.z) - 0.1;
    l.rs = 0.92 + r() * 0.16;
    l.sy = kind === 'machiya' ? (r() < 0.2 ? 1.2 : 0.9 + r() * 0.15) : 1;
    l.c = new THREE.Color(pal[Math.floor(r() * pal.length)]).multiplyScalar(0.9 + r() * 0.2);
    mesh.setColorAt(i, l.c);
  });
  scene.add(mesh);
  builds[kind] = { mesh, list, shown: new Uint8Array(list.length), born: new Float32Array(list.length).fill(-99) };
}
// 町ごとに n 軒（優先度順）を建てる
let tNow = 0;
function setTownCount(kind, townId, n, animate) {
  const b = builds[kind];
  let k = 0;
  const changed = [];
  for (let i = 0; i < b.list.length; i++) {
    const l = b.list[i];
    if (l.town !== townId) continue;
    const want = k < n ? 1 : 0;
    k++;
    if (want && !b.shown[i]) { b.shown[i] = 1; b.born[i] = animate ? tNow + Math.random() * 1.2 : -99; changed.push(l); }
    if (!want && b.shown[i]) { b.shown[i] = 0; }
  }
  return changed;
}
function syncBuild(kind) {
  const b = builds[kind];
  // 表示する区画だけを前へ詰める（InstancedMesh.count で切る）
  const order = [];
  for (let i = 0; i < b.list.length; i++) if (b.shown[i]) order.push(i);
  b.order = order;
  order.forEach((i, k) => {
    const age = tNow - b.born[i];
    placeLotAt(b, k, i, age < 0 ? 0 : age < .8 ? easeBack(age / .8) : 1);
  });
  b.mesh.count = order.length;
  b.mesh.instanceMatrix.needsUpdate = true;
}
const easeBack = (t) => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
function placeLotAt(b, slot, i, grow) {
  const l = b.list[i];
  dummy.position.set(l.x, l.y, l.z);
  dummy.rotation.set(0, l.ang, 0);
  dummy.scale.set(l.sx * l.rs, Math.max(0.001, grow) * l.rs * l.sy, l.sz * l.rs);
  dummy.updateMatrix();
  b.mesh.setMatrixAt(slot, dummy.matrix);
}

// ───────── 地表の重ね描き（町の地面・通り・原野・湿地） ─────────
const OVERLAYS = [];
function makeOverlay(cx, cz, size, scale) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = Math.round(size * scale);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const seg = 8;
  const g = new THREE.PlaneGeometry(size, size, Math.round(size / seg), Math.round(size / seg));
  g.rotateX(-Math.PI / 2);
  g.translate(cx, 0, cz);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)) + 0.18);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  m.receiveShadow = true;
  m.renderOrder = 1;
  scene.add(m);
  const o = { cx, cz, size, scale, cv, ctx: cv.getContext('2d'), tex, x0: cx - size / 2, z0: cz - size / 2 };
  OVERLAYS.push(o);
  return o;
}
function tile(ctx, scale, base, strokes, seed) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), r = rand(seed);
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  for (const [color, n, s0, s1] of strokes) {
    x.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const px = r() * 256, py = r() * 256, s = s0 + r() * (s1 - s0);
      for (const [ox, oy] of [[0, 0], [-256, 0], [256, 0], [0, -256], [0, 256]]) {
        if (px + ox < -s || px + ox > 256 + s || py + oy < -s || py + oy > 256 + s) continue;
        x.beginPath(); x.ellipse(px + ox, py + oy, s, s * (0.4 + r() * 0.6), r() * 3, 0, 6.3); x.fill();
      }
    }
  }
  const p = ctx.createPattern(c, 'repeat');
  p.setTransform(new DOMMatrix().scale(1 / scale));
  return p;
}
const PAT_DEF = {
  wild: ['#737a46', [['#828a52', 1400, .6, 2.2], ['#626a3c', 1200, .6, 2.2], ['#959660', 300, .5, 1.6], ['#58603a', 500, 1, 3], ['#4f5636', 90, 2, 4]], 3],
  marsh: ['#65704c', [['#55625a', 160, 2, 7], ['#737e54', 1200, .6, 2.2], ['#4e5a50', 200, 1, 4], ['#848a52', 700, .5, 1.6]], 5],
  earth: ['#9c8a6c', [['#918063', 500, 1, 3], ['#a9967a', 400, 1, 2.5], ['#857559', 120, 2, 4]], 7],
  street: ['#a8987a', [['#9c8c6e', 500, 1, 3], ['#b3a384', 300, 1, 2], ['#918264', 80, 1, 2]], 9],
  gravel: ['#a39a86', [['#938a78', 700, .5, 1.5], ['#b0a894', 500, .5, 1.5], ['#887e6c', 60, 1, 3]], 11],
  yard: ['#878760', [['#7a7a56', 600, 1, 3], ['#96946a', 400, 1, 2.5], ['#a0957a', 140, 2, 6]], 13],
};
function pats(o) {
  if (o.pat) return o.pat;
  o.pat = {};
  for (const [k, [b, s, seed]] of Object.entries(PAT_DEF)) o.pat[k] = tile(o.ctx, o.scale, b, s, seed);
  return o.pat;
}
// 開墾で田に変わる原野の区画（清洲の周り）
const WILD = [];
const smooth01 = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
function setupWild(c) {
  const r = rand(91);
  for (let z = c.z - 1150; z < c.z + 1150; z += 44) for (let x = c.x - 1150; x < c.x + 1150; x += 44) {
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < 330 || d > 1150 || riverDist(x, z) < 20) continue;
    // 原野はところどころ。外縁ほど少なくして輪郭を作らない
    if (r() > 0.5 * (1 - smooth01((d - 800) / 350))) continue;
    const blobs = [];
    for (let k = 0; k < 5; k++) blobs.push([x + (r() - .5) * 34, z + (r() - .5) * 34, 7 + r() * 8, r() * 3]);
    WILD.push({ x, z, pr: d + r() * 500, blobs });
  }
  WILD.sort((a, b) => a.pr - b.pr);
}
export const STATE = { kaikon: 0.35, shogyo: 0.45, chisui: 0.3, flood: 0 };
function paint(o) {
  const ctx = o.ctx, s = o.scale, P = pats(o);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, o.cv.width, o.cv.height);
  ctx.setTransform(s, 0, 0, s, -o.x0 * s, -o.z0 * s);
  // 川べりの湿地・台風の出水は地表の素材（葦原・水をかぶった田）として描く
  // 城の中
  for (const c of CASTLES) {
    if (Math.abs(c.x - o.cx) > o.size || Math.abs(c.z - o.cz) > o.size) continue;
    ctx.save(); ctx.translate(c.x, c.z); ctx.rotate(-c.ang);
    c.rings.slice().reverse().forEach((r, k) => {
      ctx.fillStyle = k === c.rings.length - 1 ? P.gravel : P.yard;
      ctx.fillRect(-r.hx, (r.oz || 0) - r.hz, r.hx * 2, r.hz * 2);
    });
    ctx.restore();
  }
  // 区画の地面と通り
  const streets = new Map();
  for (const kind of ['machiya', 'kura', 'buke', 'stall']) {
    const b = builds[kind];
    if (!b) continue;
    for (let i = 0; i < b.list.length; i++) {
      if (!b.shown[i]) continue;
      const l = b.list[i];
      if (Math.abs(l.x - o.cx) > o.size / 2 + 20 || Math.abs(l.z - o.cz) > o.size / 2 + 20) continue;
      const w = (kind === 'buke' ? 27 : 6.2 * l.sx) + 2, d = (kind === 'buke' ? 26 : 11.4 * l.sz) + 2;
      ctx.save(); ctx.translate(l.x, l.z); ctx.rotate(-l.ang);
      // 町家の裏：庭と小さな畑（奥行き約14m）
      if (kind === 'machiya') { ctx.fillStyle = P.yard; ctx.fillRect(-w / 2 - .3, -d / 2 - 14, w + .6, 15); }
      ctx.fillStyle = kind === 'buke' ? P.yard : P.earth;
      ctx.fillRect(-w / 2, -d / 2, w, d); ctx.restore();
    }
  }
  // 家の建った区間の道を踏み固めた通りとして広げる
  ctx.strokeStyle = P.street; ctx.lineCap = 'round';
  const b = builds.machiya;
  for (let i = 0; i < b.list.length; i++) {
    if (!b.shown[i]) continue;
    const l = b.list[i];
    if (Math.abs(l.x - o.cx) > o.size / 2 || Math.abs(l.z - o.cz) > o.size / 2) continue;
    const fx = l.face[0], fz = l.face[1], off = 11.4 * l.sz / 2 + 1.2 + 2.6;
    ctx.lineWidth = 6;
    const sx = l.x + fx * off, sz = l.z + fz * off;
    ctx.beginPath(); ctx.moveTo(sx - fz * 4, sz + fx * 4); ctx.lineTo(sx + fz * 4, sz - fx * 4); ctx.stroke();
  }
  if (STREETS.market && builds.stall.shown.some((v) => v)) {
    const m = STREETS.market;
    ctx.save(); ctx.translate(m.x, m.z); ctx.rotate(-Math.atan2(m.dx, m.dz)); ctx.fillStyle = P.street; ctx.fillRect(-48, -26, 96, 52); ctx.restore();
  }
  o.tex.needsUpdate = true;
}

// ───────── 堤（治水） ─────────
const LEVEES = [];
function setupLevees(c) {
  for (const rv of GEO.rivers) {
    if (rv.hw > 40) continue;
    const pts = rv.pts.filter(([x, z]) => Math.hypot(x - c.x, z - c.z) < 1300);
    if (pts.length < 3) continue;
    for (const side of [1, -1]) {
      const pos = [], col = [], idx = [], base = [], prof = [];
      const P = [[-6.5, 0], [-2, 1], [2, 1], [6.5, 0]];
      const c1 = new THREE.Color('#5f6a3e'), c2 = new THREE.Color('#78804c');
      pts.forEach(([x, z], i) => {
        const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)];
        let nx = -(bz - az), nz = bx - ax; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
        for (const [o, h] of P) {
          const px = x + nx * side * (rv.hw + 12 + o), pz = z + nz * side * (rv.hw + 12 + o);
          pos.push(px, 0, pz); base.push(heightAt(px, pz)); prof.push(h);
          const cc = h > 0 ? c2 : c1; col.push(cc.r, cc.g, cc.b);
        }
      });
      for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 3; k++) {
        const a = i * 4 + k, b2 = a + 1, cc = a + 4, d = a + 5;
        if (side > 0) idx.push(a, cc, b2, b2, cc, d); else idx.push(a, b2, cc, b2, d, cc);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx);
      const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
      LEVEES.push({ mesh, base, prof });
    }
  }
}
function setLevee(k) {
  for (const s of LEVEES) {
    const p = s.mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, s.base[i] - 0.5 + s.prof[i] * 3.2 * k + 0.5 * Math.min(1, k * 4));
    p.needsUpdate = true;
    s.mesh.geometry.computeVertexNormals();
    s.mesh.visible = k > 0.01;
  }
}

// ───────── 組み立て ─────────
export function buildAll() {
  for (const def of GEO.castles) CASTLES.push(placeCastle(def));
}
export function buildStructures() {
  for (const c of CASTLES) buildCastle(c);
  buildTowns();
  for (const k of ['machiya', 'kura', 'buke', 'stall']) makeBuild(k);
  const at = GEO.towns.find((t) => t.id === 'atsuta'), ts = GEO.towns.find((t) => t.id === 'tsushima');
  shrine(at.x + 60, at.z - 160, 1.6, 260);
  shrine(ts.x + 90, ts.z - 40, 1.1, 90);
  const ky = CASTLES.find((c) => c.id === 'kiyosu');
  for (const q of SACRED) {
    if (q.kind === 'shrine') shrine(q.x, q.z, q.size, q.forest, q.ang); else temple(q.x, q.z, q.ang);
    makeOverlay(q.x, q.z, 700, 1.2);
  }
  setupWild(ky);
  setupLevees(ky);
  for (const c of CASTLES) makeOverlay(c.x, c.z, c.id === 'kiyosu' ? 2500 : 1300, c.id === 'kiyosu' ? 1 : 1.2);
  for (const t of GEO.towns.filter((q) => q.kind !== 'post')) makeOverlay(t.x, t.z, 1100, 1.2);
  for (const t of GEO.towns.filter((q) => q.kind === 'post')) makeOverlay(t.x, t.z, 420, 1.2);
  applyState(false);
}
// 商業・開墾・治水の段階を町並みに反映する
export function applyState(animate) {
  tNow = performance.now() / 1000;
  const changed = [];
  const sh = STATE.shogyo, grow = Math.pow(clamp((sh - 0.42) / 0.58, 0, 1), 1.6);
  for (const t of TOWNS) {
    // 永禄三年（商業0.45）は清洲で約100軒。五年（0.75）で今の十年分、十年（1.0）でさらに倍ほどに広がる
    const f = t.id === 'kiyosu' ? 0.011 + 0.989 * grow : t.id === 'atsuta' || t.id === 'tsushima' ? 0.03 + 0.97 * grow : t.id === 'nagoya' || t.id === 'inuyama' ? 0.015 + 0.985 * grow : t.id.startsWith('js_') ? 0.12 + 0.88 * grow : 0.1 + 0.9 * grow;
    const nm = Math.round(t.max * f);
    changed.push(...setTownCount('machiya', t.id, nm, animate));
    setTownCount('kura', t.id, Math.round(nm * 0.1 * clamp((sh - 0.2) / 0.8, 0, 1)), animate);   // 蔵は建った町家に比例
  }
  setTownCount('buke', 'kiyosu', Math.round(LOTS.buke.length * (0.3 + 0.7 * grow)), animate);
  const st = setTownCount('stall', 'kiyosu', Math.round(LOTS.stall.length * clamp((sh - 0.3) / 0.5, 0, 1)), animate);
  for (const k of ['machiya', 'kura', 'buke', 'stall']) syncBuild(k);
  for (const k of ['machiya', 'kura', 'buke', 'stall']) {
    const b = builds[k];
    b.order.forEach((i, slot) => b.mesh.setColorAt(slot, b.list[i].c));
    if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate = true;
  }
  setDevelopment(devOf(STATE.kaikon), animate);
  setLevee(STATE.chisui >= 0.4 ? clamp(0.55 + (STATE.chisui - 0.4), 0, 1) : 0);
  for (const o of OVERLAYS) paint(o);
  markTownGrid();
  setFlood(STATE.flood);
  for (const f of stateHooks) f();
  refreshGrid();
  return changed;
}
// 建っている家の区画だけを町・武家地のマスにする（町が広がると城の近くの田は町に変わる）
const townCells = new Set();
function markTownGrid() {
  for (const i of townCells) if (GRID.data[i] === KIND.town || GRID.data[i] === KIND.buke) GRID.data[i] = GRID.base[i];
  townCells.clear();
  const cnt = new Map();
  for (const k of ['machiya', 'kura', 'buke', 'stall']) {
    const b = builds[k];
    if (!b) continue;
    for (let i = 0; i < b.list.length; i++) {
      if (!b.shown[i]) continue;
      const g = gridIndex(b.list[i].x, b.list[i].z);
      if (g < 0) continue;
      const c = cnt.get(g) || { n: 0, buke: false };
      c.n += k === 'buke' ? 4 : k === 'kura' ? 0.5 : 1; c.buke = c.buke || k === 'buke';
      cnt.set(g, c);
    }
  }
  // 家が3軒以上建ったマスだけを町の地面にする（まばらな所は田畑・原のまま、家の周りは区画の庭で描く）
  for (const [g, v] of cnt) {
    if (v.n < 3) continue;
    const cur = GRID.data[g];
    if (cur === KIND.castle || cur === KIND.moat || cur === KIND.wall || cur === KIND.temple || cur === KIND.road) continue;
    GRID.data[g] = v.buke ? KIND.buke : KIND.town;
    townCells.add(g);
  }
}
export function animateBuilds() {
  tNow = performance.now() / 1000;
  for (const k of ['machiya', 'kura', 'buke', 'stall']) {
    const b = builds[k];
    if (!b || !b.order) continue;
    let dirty = false;
    b.order.forEach((i, slot) => {
      const age = tNow - b.born[i];
      if (age > -2 && age < 1.0) { placeLotAt(b, slot, i, age < 0 ? 0 : age < .8 ? easeBack(age / .8) : 1); dirty = true; }
    });
    if (dirty) b.mesh.instanceMatrix.needsUpdate = true;
  }
}
export const stateHooks = [];
// 建っている区画（人の賑わいを置くため）
export function shownLots(kind, town) {
  const b = builds[kind], out = [];
  if (!b) return out;
  for (let i = 0; i < b.list.length; i++) if (b.shown[i] && (!town || b.list[i].town === town)) out.push(b.list[i]);
  return out;
}
export function townCounts() {
  const out = {};
  for (const t of TOWNS) out[t.id] = builds.machiya.list.reduce((n, l, i) => n + (l.town === t.id && builds.machiya.shown[i] ? 1 : 0), 0);
  return out;
}
export function wildCells() { return WILD; }
