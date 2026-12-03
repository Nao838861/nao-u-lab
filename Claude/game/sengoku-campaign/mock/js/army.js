// 合戦の兵：一人ずつの位置と歩みを持つ。命令と隊形は隊が決め、兵は自分の席へ歩く。
// 街道では道幅・橋の幅で列の横の人数が変わり、狭い橋では一人ずつ詰まる。接敵すると横隊に開く。
// 選択・命令の単位は隊。鉄砲・騎馬は分離して別の隊にできる。堀・土塁は「強襲」を命じた歩兵だけが越える。
// 戦闘の数式は画面確認用の仮置き（勝敗・撤退・攻城の規則は未決）。
import * as THREE from 'three';
import { part, box, mergeGeometries, rand, clamp } from './shapes.js';
import { scene, heightAt, CROSSINGS, camera } from './world.js';
import { castleBlock } from './castles.js';

// ───────── 経路 ─────────
export class Path {
  constructor(pts) { // pts: [{x,z,w,y?}]
    this.p = pts;
    this.cum = [0];
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    this.len = this.cum[this.cum.length - 1];
  }
  at(s) {
    s = clamp(s, 0, this.len);
    let lo = 0, hi = this.cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.cum[m] <= s) lo = m; else hi = m; }
    const a = this.p[lo], b = this.p[hi], L = this.cum[hi] - this.cum[lo] || 1, t = (s - this.cum[lo]) / L;
    const dx = (b.x - a.x) / L, dz = (b.z - a.z) / L;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx, dz, w: Math.min(a.w, b.w) };
  }
  nearest(x, z) {
    let best = 1e18, bs = 0;
    for (let i = 1; i < this.p.length; i++) {
      const a = this.p[i - 1], b = this.p[i], dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz || 1;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / L, 0, 1);
      const d = (x - a.x - t * dx) ** 2 + (z - a.z - t * dz) ** 2;
      if (d < best) { best = d; bs = this.cum[i - 1] + t * Math.sqrt(L); }
    }
    return bs;
  }
}

// ───────── 兵の形（脚は limb=±1 で、頂点シェーダが振る） ─────────
const SKIN = '#c49a76', DARK = '#2b2620', ARMOR = '#3b342c';
function legs() {
  return [
    part(box(0.16, 0.78, 0.2), DARK, 0, -0.1, 0.39, 0, 0, 0, 0, 1),
    part(box(0.16, 0.78, 0.2), DARK, 0, 0.1, 0.39, 0, 0, 0, 0, -1),
  ];
}
function torso() {
  return [
    part(box(0.5, 0.26, 0.34), ARMOR, 0, 0, 0.88, 0),
    part(box(0.44, 0.48, 0.28), ARMOR, 0, 0, 1.2, 0),
    part(box(0.2, 0.2, 0.2), SKIN, 0, 0, 1.53, 0),
    part(new THREE.ConeGeometry(0.33, 0.14, 7), '#2a2622', 0, 0, 1.68, 0),
    // 指物（背の小旗）：隊の色
    part(box(0.03, 1.3, 0.03), '#3b2a1a', 0, 0, 1.75, -0.17),
    part(box(0.36, 0.5, 0.02), '#ffffff', 1, 0.18, 2.1, -0.17),
  ];
}
const GEO_ROLE = {
  yari: mergeGeometries([...legs(), ...torso(), part(box(0.035, 4.8, 0.035), '#5a4128', 0, 0.3, 2.1, 0.12, 0.08), part(new THREE.ConeGeometry(0.045, 0.34, 4), '#a8a8a8', 0, 0.3, 4.55, 0.31, 0.08)]),
  teppo: mergeGeometries([...legs(), ...torso(), part(box(0.05, 1.3, 0.05), '#3a2a1a', 0, 0.24, 1.5, 0.05, 0.25)]),
  hata: mergeGeometries([...legs(), ...torso(), part(box(0.05, 4.6, 0.05), '#3b2a1a', 0, 0.26, 2.3, 0), part(box(0.04, 3.4, 0.7), '#ffffff', 1, 0.3, 2.9, -0.38)]),
  kiba: mergeGeometries([
    part(box(0.5, 0.9, 1.9), '#5a4030', 0, 0, 1.15, 0), part(box(0.3, 0.7, 0.75), '#5a4030', 0, 0, 1.75, 1.05, -0.5),
    part(box(0.14, 0.9, 0.18), '#3e2c20', 0, -0.17, 0.45, 0.7, 0, 0, 0, 1), part(box(0.14, 0.9, 0.18), '#3e2c20', 0, 0.17, 0.45, -0.7, 0, 0, 0, 1),
    part(box(0.14, 0.9, 0.18), '#3e2c20', 0, 0.17, 0.45, 0.7, 0, 0, 0, -1), part(box(0.14, 0.9, 0.18), '#3e2c20', 0, -0.17, 0.45, -0.7, 0, 0, 0, -1),
    part(box(0.46, 0.55, 0.32), ARMOR, 0, 0, 1.95, 0), part(box(0.2, 0.2, 0.2), SKIN, 0, 0, 2.33, 0),
    part(new THREE.ConeGeometry(0.3, 0.16, 7), '#6a5020', 0, 0, 2.5, 0),
    part(box(0.03, 1.3, 0.03), '#3b2a1a', 0, 0, 2.6, -0.17), part(box(0.5, 0.6, 0.02), '#ffffff', 1, 0.25, 3.0, -0.17),
  ]),
};
const FALLEN = mergeGeometries([part(box(0.5, 0.25, 1.6), ARMOR, 0, 0, 0.13, 0), part(box(0.36, 0.06, 0.5), '#ffffff', 1, 0.3, 0.04, 0.6)]);
const unitMat = (() => {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float tint;\nattribute float limb;\nattribute vec2 aGait;')
      .replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position);
        if (limb != 0.0) {
          float a = sin(aGait.x) * aGait.y * limb;
          float hip = limb != 0.0 && position.y > 1.0 ? 1.3 : 0.8;
          vec2 yz = vec2(transformed.y - hip, transformed.z);
          transformed.y = hip + yz.x * cos(a) - yz.y * sin(a);
          transformed.z = yz.x * sin(a) + yz.y * cos(a);
        }
        transformed.y += abs(sin(aGait.x)) * aGait.y * 0.12;`)
      .replace('#include <color_vertex>', `
        vColor = vec3(1.0);
        #ifdef USE_COLOR
          vColor *= color;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, tint);
        #endif`);
  };
  return m;
})();

// ───────── 煙・土煙 ─────────
const puffs = (() => {
  const N = 4000;
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), info = new Float32Array(N * 4), col = new Float32Array(N * 4);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aVel', new THREE.BufferAttribute(vel, 3));
  g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 4));
  for (let i = 0; i < N; i++) info[i * 4] = -1e9;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uScale: { value: 900 } },
    vertexShader: `attribute vec3 aVel; attribute vec4 aInfo; attribute vec4 aCol; uniform float uTime, uScale; varying float vA; varying vec3 vC;
      void main(){ float age = uTime - aInfo.x; float k = clamp(age / aInfo.y, 0., 1.);
        vec3 p = position + aVel * age * (1. - .45 * k);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float sz = mix(aInfo.z, aInfo.w, sqrt(k));
        gl_PointSize = (age < 0. || k >= 1.) ? 0. : sz * uScale / -mv.z;
        vA = (1. - k) * smoothstep(0., .08, k) * aCol.a; vC = aCol.rgb; }`,
    fragmentShader: `varying float vA; varying vec3 vC; void main(){ vec2 d = gl_PointCoord - .5; float r = dot(d,d) * 4.; if (r > 1.) discard; gl_FragColor = vec4(vC, vA * exp(-r * 3.)); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = 3;
  scene.add(pts);
  return { g, m, pos, vel, info, col, N, head: 0, dirty: false };
})();
function puff(x, y, z, vx, vy, vz, birth, life, s0, s1, c) {
  const p = puffs, i = p.head; p.head = (i + 1) % p.N;
  p.pos.set([x, y, z], i * 3); p.vel.set([vx, vy, vz], i * 3); p.info.set([birth, life, s0, s1], i * 4); p.col.set(c, i * 4);
  p.dirty = true;
}
const GUN = [0.9, 0.9, 0.88, .55], DUST = [0.6, 0.53, 0.42, .28], FLASH = [1, .8, .4, .95];

// ───────── 軍勢 ─────────
// 兵科は槍足軽（旗持ちを含む）・鉄砲・騎馬。弓は保留。
const ROLE_MIX = [['teppo', 0.1], ['kiba', 0.08], ['hata', 0.03], ['yari', 0.79]];
const SPEED = { march: 1.25, run: 2.6 };
const ST = { march: '行軍', hold: '布陣', deploy: '展開', fight: '交戦', rout: '敗走', garrison: '籠城', assault: '門前', safe: '入城', gone: '壊滅', storm: '強襲' };
export const STATE_NAME = ST;
const isFoot = (r) => r === 'yari' || r === 'hata';
export class Army {
  constructor() {
    this.units = []; this.t = 0; this.men = null; this.events = []; this.over = false;
    this.meshes = {}; this.fallen = null; this.time = 0; this.impacts = [];
  }
  // def: {name, side, color, n, quality, path, s0, mode:'march'|'garrison'|'hold', ctrl:'player'|'ai', ...}
  addUnit(def) {
    const u = { files: 5, ...def, id: this.units.length, morale: 1, alive: def.n, n0: def.n, state: def.mode === 'garrison' ? 'garrison' : 'march', s: def.s0 || 0, men: [], kills: 0, center: { x: 0, z: 0 }, engaged: null, since: 0, ctrl: def.ctrl || 'ai' };
    this.units.push(u);
    return u;
  }
  build() {
    const N = this.units.reduce((a, u) => a + u.n, 0);
    const m = this.men = {
      n: N, x: new Float32Array(N), z: new Float32Array(N), tx: new Float32Array(N), tz: new Float32Array(N), y: new Float32Array(N),
      face: new Float32Array(N), alive: new Uint8Array(N), unit: new Uint16Array(N), role: [], phase: new Float32Array(N), amp: new Float32Array(N),
      reload: new Float32Array(N), slotInMesh: new Int32Array(N), storm: new Float32Array(N).fill(-1), speed: new Float32Array(N), jx: new Float32Array(N), jz: new Float32Array(N),
      hp: new Float32Array(N).fill(1), mor: new Float32Array(N), base: new Float32Array(N), energy: new Float32Array(N), nerve: new Float32Array(N), st: new Uint8Array(N),
      wd: new Float32Array(N), busy: new Uint8Array(N), engaged: new Uint8Array(N), swapNext: new Float32Array(N), swapT: new Float32Array(N), rank: new Uint16Array(N),
      kx: new Float32Array(N), kz: new Float32Array(N), stun: new Float32Array(N), cd: new Float32Array(N),
    };
    let k = 0;
    const counts = { yari: 0, teppo: 0, hata: 0, kiba: 0 };
    for (const u of this.units) {
      const r = rand(u.id * 991 + 7);
      const roles = [];
      for (const [role, f] of ROLE_MIX) for (let i = 0; i < Math.round(u.n * f); i++) roles.push(role);
      while (roles.length < u.n) roles.push('yari');
      roles.length = u.n;
      // 行軍の並び：先手に鉄砲、中ほどに旗と騎馬
      const order = { teppo: 0, yari: 1, hata: 2, kiba: 3 };
      roles.sort((a, b) => order[a] - order[b]);
      for (let i = 0; i < u.n; i++) {
        const role = roles[i];
        m.unit[k] = u.id; m.role[k] = role; m.alive[k] = 1; m.slotInMesh[k] = counts[role]++;
        m.speed[k] = (0.92 + r() * 0.16); m.jx[k] = (r() - .5) * 0.5; m.jz[k] = (r() - .5) * 0.5;
        m.phase[k] = r() * 6.28; m.reload[k] = r() * 20;
        const q = (u.quality || 1) - 1;
        m.mor[k] = clamp(.78 + r() * .15 + q * .4, 0, 1); m.base[k] = clamp(.78 + r() * .12 + q * .4, 0, 1);
        m.energy[k] = .88 + ((k * 53) % 100) / 900; m.nerve[k] = clamp(.72 + ((k * 41) % 100) / 420 + q * .5, 0, 1);
        u.men.push(k);
        k++;
      }
      this.placeStart(u);
    }
    for (const [role, n] of Object.entries(counts)) {
      if (!n) continue;
      const geo = GEO_ROLE[role].clone();
      const gait = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
      gait.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aGait', gait);
      const mesh = new THREE.InstancedMesh(geo, unitMat, n);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = true; mesh.frustumCulled = false;
      scene.add(mesh);
      this.meshes[role] = { mesh, gait };
    }
    const col = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const u = this.units[m.unit[i]];
      col.set(u.color).multiplyScalar(0.92 + ((i * 37) % 17) / 100);
      this.meshes[m.role[i]].mesh.setColorAt(m.slotInMesh[i], col);
    }
    this.fallen = new THREE.InstancedMesh(FALLEN.clone(), unitMat, N);
    this.fallen.geometry.setAttribute('aGait', new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2));
    this.fallen.count = 0; this.fallen.receiveShadow = true; this.fallen.frustumCulled = false;
    scene.add(this.fallen);
    for (const u of this.units) this.centroid(u);
    this.render();
  }
  placeStart(u) {
    const m = this.men;
    if (u.state === 'garrison') {
      u.men.forEach((k, i) => { const s = u.slots[i % u.slots.length]; m.x[k] = s.x + (i >= u.slots.length ? (Math.random() - .5) * 6 : 0); m.z[k] = s.z; });
      return;
    }
    this.columnTargets(u);
    for (const k of u.men) { m.x[k] = m.tx[k]; m.z[k] = m.tz[k]; }
    if (u.mode === 'hold') { u.state = 'hold'; u.line = this.lineFacing(u, 1); u.line.files = u.files; }
  }
  dispose() {
    for (const { mesh } of Object.values(this.meshes)) { scene.remove(mesh); mesh.geometry.dispose(); mesh.dispose(); }
    if (this.fallen) { scene.remove(this.fallen); this.fallen.dispose(); }
    for (let i = 0; i < puffs.N; i++) puffs.info[i * 4] = -1e9;
    puffs.g.attributes.aInfo.needsUpdate = true;
  }
  log(text, at) { this.events.push({ t: this.t, text, at }); }

  // ───── 隊の中身 ─────
  roles(u) {
    const m = this.men, c = { foot: 0, teppo: 0, kiba: 0 };
    for (const k of u.men) if (m.alive[k]) { const r = m.role[k]; if (isFoot(r)) c.foot++; else c[r]++; }
    return c;
  }
  // 本隊の兵科：歩兵 → 騎馬 → 鉄砲の順
  body(u) { const c = this.roles(u); return c.foot ? 'foot' : c.kiba ? 'kiba' : 'teppo'; }
  canSplit(u, role) {
    if (u.ctrl !== 'player' || u.parent != null || !u.alive || u.state === 'rout') return false;
    const c = this.roles(u);
    if (!c[role] || this.body(u) === role) return false;
    if ((u.children || []).some((q) => q.role === role && q.alive)) return false;
    return true;
  }
  split(u, role) {
    if (!this.canSplit(u, role)) return null;
    const m = this.men;
    const take = u.men.filter((k) => m.alive[k] && m.role[k] === role);
    const v = this.addUnit({ name: `${u.name}・${role === 'teppo' ? '鉄砲' : '騎馬'}`, side: u.side, color: u.color, n: take.length, quality: u.quality, ctrl: u.ctrl, files: role === 'teppo' ? 12 : 6 });
    v.n0 = take.length; v.alive = take.length; v.men = take; v.parent = u; v.role = role; v.morale = u.morale;
    u.children = [...(u.children || []), v];
    u.men = u.men.filter((k) => !take.includes(k));
    for (const k of take) m.unit[k] = v.id;
    this.centroid(u); this.centroid(v);
    // 鉄砲は元の場所に留まる。騎馬は本隊の脇に寄る。
    const L = u.line || { dx: 0, dz: 1 };
    v.state = 'hold';
    v.line = { x: v.center.x, z: v.center.z, dx: L.dx, dz: L.dz, files: v.files };
    if (role === 'kiba') { v.line.x += -L.dz * 30; v.line.z += L.dx * 30; }
    if (u.state === 'hold' && u.line) u.line.files = u.files;
    this.log(`${u.name}隊から${role === 'teppo' ? '鉄砲' : '騎馬'}${take.length}人を分けた`, v.center);
    return v;
  }

  // ───── 命令（プレイヤーの隊） ─────
  orderMove(u, path, face, files) {
    if (!path || path.length < 2 || u.state === 'rout' || !u.alive) return false;
    u.path = new Path(path); u.s = Math.min(u.path.len, this.columnLength(u) + 2); u.files = u.role === 'teppo' ? 8 : u.role === 'kiba' ? 6 : 8;
    // 先頭を経路の少し先に置くと列がすぐ動く。後列は列の長さだけ経路の手前（今いる場所の後ろ）から
    const back = this.columnLength(u);
    const pts = path.slice();
    const d0x = pts[0].x - pts[1].x, d0z = pts[0].z - pts[1].z, l0 = Math.hypot(d0x, d0z) || 1;
    pts.unshift({ x: pts[0].x + d0x / l0 * back, z: pts[0].z + d0z / l0 * back, w: pts[0].w });
    u.path = new Path(pts); u.s = back;
    u.brace = false;
    u.state = 'march'; u.after = 'line'; u.endFace = face; u.endFiles = files; u.chase = null; u.since = 0; u.engaged = null;
    return true;
  }
  orderAttack(u, target, path) {
    if (!this.orderMove(u, path, null)) return false;
    u.chase = target; u.repath = this.t + 8; u.after = 'line';
    return true;
  }
  orderBrace(u) {
    this.orderStop(u);
    u.brace = true; u.ready = u.ready || 0;
    this.log(`${u.name}隊が足を止めて構える（突撃を受け止めやすい）`, u.center);
  }
  orderStop(u) {
    if (!u.alive || u.state === 'rout' || u.state === 'safe') return;
    this.centroid(u);
    const L = u.line || this.lineFacing(u, 1);
    u.state = 'hold'; u.chase = null;
    u.line = { x: u.center.x, z: u.center.z, dx: L.dx, dz: L.dz, files: u.line?.files };
  }
  orderStorm(u, path, stormPt, castle) {
    if (this.body(u) !== 'foot') return false;
    if (!this.orderMove(u, path, null)) return false;
    u.after = 'storm'; u.stormPt = stormPt; u.stormCastle = castle;
    return true;
  }
  columnLength(u) { return Math.ceil(u.alive / (u.files || 5)) * 1.7; }

  // ───── 隊形 ─────
  columnTargets(u) {
    const m = this.men, P = u.path;
    let s = u.s;
    const live = u.men.filter((k) => m.alive[k]);
    let i = 0;
    while (i < live.length) {
      const p = P.at(s);
      const files = clamp(Math.floor(p.w / 1.25), 1, u.files || 5);
      const nx = -p.dz, nz = p.dx;
      for (let f = 0; f < files && i < live.length; f++, i++) {
        const k = live[i], off = (f - (files - 1) / 2) * 1.25;
        m.tx[k] = p.x + nx * off + m.jx[k] * .4; m.tz[k] = p.z + nz * off + m.jz[k] * .4;
        m.face[k] = Math.atan2(p.dx, p.dz);
      }
      s -= files === 1 ? 1.5 : 1.7;
      if (s < -400) s = -400;
    }
  }
  // 横隊：兵は「列（縦の並び）」に属し、前が抜けると同じ列の後ろが詰める。
  // 列の本数は広がり（回り込み）で増え、浅くなりすぎない範囲で後ろの兵が新しい外側の列へ移る。
  lineTargets(u) {
    const m = this.men, L = u.line;
    const key = `${L.x.toFixed(0)},${L.z.toFixed(0)}`;
    if (!u.cols || u.colsFor !== L) this.buildFiles(u);
    // 抜けた兵（倒れた・壊走）を列から外す。前が空けば後ろが詰まる
    for (const f of u.cols) for (let i = f.length - 1; i >= 0; i--) if (!m.alive[f[i]] || m.st[f[i]] >= 2) f.splice(i, 1);
    // 前列の空き：空になった列・浅い列へ、隣の深い列の最後尾から回す
    const F = u.cols;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < F.length; i++) {
      const nb = [F[i - 1], F[i + 1]].filter(Boolean).sort((a, b) => b.length - a.length)[0];
      if (nb && nb.length - F[i].length >= 2) F[i].push(nb.pop());
    }
    const fx = L.dx, fz = L.dz, rx = -fz, rz = fx;
    const n = F.length, half = (n - 1) / 2;
    const enemyHalf = u.engaged ? (u.engaged.frontW || 30) / 2 : Infinity;
    F.forEach((file, i) => {
      const off = (i - half) * 1.35;
      // 回り込み：敵の幅より外の列は前へ曲がる（翼を巻く）
      const over = Math.max(0, Math.abs(off) - enemyHalf);
      const bend = u.wrap ? Math.min(over * 0.75, 14) : 0;
      file.forEach((k, r) => {
        const back = r * 1.6 + m.wd[k] - bend;
        m.tx[k] = L.x + rx * off - fx * back + m.jx[k] * .5; m.tz[k] = L.z + rz * off - fz * back + m.jz[k] * .5;
        if (!m.busy[k]) m.face[k] = Math.atan2(fx, fz);
        m.rank[k] = r;
      });
    });
    u.frontW = n * 1.35;
    u.depth = Math.ceil(F.reduce((a, f) => a + f.length, 0) / Math.max(1, n)) * 1.6;
  }
  buildFiles(u) {
    const m = this.men, L = u.line;
    const live = u.men.filter((k) => m.alive[k] && m.st[k] < 2);
    const order = { teppo: 0, yari: 2, hata: 3, kiba: 4 };
    // いまの位置から前後の順を取る（列の並び替えで兵が飛ばないように）
    const fx = L.dx, fz = L.dz;
    live.sort((a, b) => order[m.role[a]] - order[m.role[b]] || ((m.x[b] - L.x) * fx + (m.z[b] - L.z) * fz) - ((m.x[a] - L.x) * fx + (m.z[a] - L.z) * fz));
    const files = clamp(L.files || Math.round(Math.sqrt(live.length * 3.2)), 4, 90);
    const n = Math.min(files, live.length);
    u.cols = Array.from({ length: n }, () => []);
    // 横の位置で列に入れる
    const rx = -fz, rz = fx;
    const rows = Math.ceil(live.length / n);
    for (let r = 0; r < rows; r++) {
      const row = live.slice(r * n, (r + 1) * n).sort((a, b) => ((m.x[a] - L.x) * rx + (m.z[a] - L.z) * rz) - ((m.x[b] - L.x) * rx + (m.z[b] - L.z) * rz));
      const lo = Math.floor((n - row.length) / 2);
      row.forEach((k, i) => u.cols[lo + i].push(k));
    }
    u.colsFor = L; u.wrap = 0;
  }
  // 攻める側で、敵と触れていない後列は厚みを保ちつつ外側へ列を足して回り込む
  widen(u, dt) {
    if (!u.cols || u.holdGround || u.role === 'teppo') return;
    const m = this.men, F = u.cols;
    const alive = F.reduce((a, f) => a + f.length, 0);
    const enemyW = u.engaged ? (u.engaged.frontW || 30) : 0;
    const minDepth = 4;
    u.widenT = (u.widenT || 0) + dt;
    if (u.widenT < 6) return; // 6秒に一度、左右に一列ずつ
    u.widenT = 0;
    if (alive / (F.length + 2) < minDepth) return;
    if (F.length * 1.35 > enemyW + 30) return; // もう敵より十分広い
    // 後ろの兵（前で戦っていない者）から新しい外側の列へ
    const takeRear = () => {
      let best = null;
      for (const f of F) if (f.length > minDepth && (!best || f.length > best.length)) best = f;
      if (!best) return null;
      const k = best[best.length - 1];
      if (m.busy[k]) return null;
      return best.pop();
    };
    const left = [], right = [];
    const depth = Math.max(minDepth, Math.floor(alive / (F.length + 2)));
    for (let i = 0; i < depth; i++) { const a = takeRear(); if (a == null) break; left.push(a); const b = takeRear(); if (b == null) break; right.push(b); }
    if (!left.length) return;
    F.unshift(left); if (right.length) F.push(right);
    u.wrap = 1;
    if (!u.wrapLogged) { u.wrapLogged = true; this.log(`${u.name}隊の後列が横に広がり、${u.engaged.name}隊の脇へ回り込む`, u.center); }
  }
  // 列の交代：疲れた前列を、同じ列のすぐ後ろの元気な兵と入れ替える
  rotate(u) {
    if (!u.cols || this.body(u) === 'kiba') return;
    const m = this.men;
    let swaps = 0;
    for (const f of u.cols) {
      if (swaps >= Math.max(3, u.cols.length / 8)) break;
      if (f.length < 2) continue;
      const a = f[0], b = f[1];
      if (!m.engaged[a] || m.energy[a] > 0.32 || m.energy[b] < 0.65 || m.mor[b] < 0.45 || this.t < m.swapNext[a]) continue;
      f[0] = b; f[1] = a;
      m.swapNext[a] = m.swapNext[b] = this.t + 12;
      m.swapT[a] = m.swapT[b] = this.t + 3;
      swaps++; this.rotations = (this.rotations || 0) + 1;
    }
  }
  crowdTargets(u) {
    // 門前：土橋の幅だけが門へ寄り、残りは堀の外にたまる
    const m = this.men, G = u.gateInfo;
    const live = u.men.filter((k) => m.alive[k]);
    const ox = G.outer[0], oz = G.outer[1], bx = G.gate[0], bz = G.gate[1];
    const dl = Math.hypot(bx - ox, bz - oz), dx = (bx - ox) / dl, dz = (bz - oz) / dl;
    const files = clamp(Math.floor(G.width / 1.2), 1, 4);
    live.sort((a, b) => ((m.x[a] - bx) ** 2 + (m.z[a] - bz) ** 2) - ((m.x[b] - bx) ** 2 + (m.z[b] - bz) ** 2));
    let i = 0;
    for (let r = 0; i < live.length && r * 1.3 < dl - 1.5; r++) for (let f = 0; f < files && i < live.length; f++, i++) {
      const k = live[i], off = (f - (files - 1) / 2) * 1.15;
      m.tx[k] = bx - dx * (1.6 + r * 1.3) - dz * off; m.tz[k] = bz - dz * (1.6 + r * 1.3) + dx * off;
      m.face[k] = Math.atan2(dx, dz);
    }
    for (let j = 0; i < live.length; j++, i++) {
      const k = live[i], ring = Math.floor(Math.sqrt(j / 3));
      const rr = 3 + ring * 1.5, ang = (j % 2 ? 1 : -1) * Math.min(1.3, (j % 23) / 23 * 1.3 + 0.05);
      m.tx[k] = ox - dx * rr * Math.cos(ang) - dz * rr * Math.sin(ang) * 2.2 + m.jx[k];
      m.tz[k] = oz - dz * rr * Math.cos(ang) + dx * rr * Math.sin(ang) * 2.2 + m.jz[k];
      m.face[k] = Math.atan2(dx, dz);
    }
  }
  stormTargets(u) {
    // 強襲：堀・土塁を越える。前から順に少しずつしか越えられない
    const m = this.men, P = u.stormPt;
    const live = u.men.filter((k) => m.alive[k] && isFoot(m.role[k]));
    live.forEach((k, i) => {
      if (m.storm[k] < 0) m.storm[k] = this.t + i * 1.6;
      const a = i * 2.399, r = 1.5 + Math.sqrt(i) * 1.2;
      m.tx[k] = P.x + Math.cos(a) * r; m.tz[k] = P.z + Math.sin(a) * r;
    });
    // 騎馬・鉄砲は外で待つ
    for (const k of u.men) if (m.alive[k] && !isFoot(m.role[k])) { m.tx[k] = m.x[k]; m.tz[k] = m.z[k]; }
  }
  routTargets(u) {
    const m = this.men;
    for (const k of u.men) {
      if (!m.alive[k]) continue;
      if (u.retreat) {
        const s = Math.min(u.retreat.len, (u.rs || 0) - (k % 40) * 1.4);
        const p = u.retreat.at(s);
        m.tx[k] = p.x + (m.jx[k]) * 6; m.tz[k] = p.z + m.jz[k] * 6;
        m.face[k] = Math.atan2(p.dx, p.dz);
      } else {
        m.tx[k] = m.x[k] + (u.away?.x || 0) * 3; m.tz[k] = m.z[k] + (u.away?.z || 0) * 3;
      }
    }
  }
  centroid(u) {
    const m = this.men;
    let x = 0, z = 0, n = 0;
    for (const k of u.men) if (m.alive[k]) { x += m.x[k]; z += m.z[k]; n++; }
    u.alive = n;
    if (n) { u.center.x = x / n; u.center.z = z / n; }
    return u.center;
  }
  frontPoint(u) {
    if (u.state === 'march') { const p = u.path.at(u.s); return { x: p.x, z: p.z }; }
    return u.center;
  }
  lineFacing(u, sign) {
    const p = u.path.at(u.s);
    return { x: p.x, z: p.z, dx: p.dx * sign, dz: p.dz * sign };
  }
  stateName(u) {
    if (u.state === 'hold' && u.brace) return (u.ready || 0) > 0.7 ? '構え' : '構え中';
    if (u.state === 'hold' && u.holdGround) return '持ち場';
    if (u.state === 'march' && u.chase) return '攻撃へ';
    return ST[u.state];
  }

  // ───── 1ステップ ─────
  step(dt) {
    if (this.over) return;
    this.t += dt;
    const m = this.men, U = this.units;
    for (const u of U) this.centroid(u);
    const enemies = (u) => U.filter((v) => v.side !== u.side && v.alive > 0 && v.state !== 'rout' && v.state !== 'gone' && v.state !== 'safe');
    for (const u of U) {
      if (!u.alive) { if (u.state !== 'gone') { u.state = 'gone'; this.log(`${u.name}隊が壊滅した`, u.center); } continue; }
      u.since += dt;
      const foes = enemies(u);
      const fp = this.frontPoint(u);
      let near = null, nd = 1e9;
      for (const v of foes) { if (v.state === 'garrison') continue; const q = this.frontPoint(v); const d = Math.hypot(q.x - fp.x, q.z - fp.z); if (d < nd) { nd = d; near = v; } }
      const player = u.ctrl === 'player';
      switch (u.state) {
        case 'march': {
          const p = u.path.at(u.s);
          const head = u.men.find((k) => m.alive[k]);
          const lag = head !== undefined ? Math.hypot(m.x[head] - p.x, m.z[head] - p.z) : 0;
          const pace = (u.pace || 1) * this.paceOf(u);
          if (lag < 6) { u.s = Math.min(u.path.len, u.s + SPEED.march * dt * pace); u.stuck = 0; }
          else if ((u.stuck = (u.stuck || 0) + dt) > 15) u.s = Math.min(u.path.len, u.s + SPEED.march * dt * 0.5); // 引っかかった先頭は少しずつ流す
          // 攻撃命令：目標を追い、近づいたら開く
          if (u.chase) {
            if (!u.chase.alive || u.chase.state === 'gone' || u.chase.state === 'safe') { this.orderStop(u); break; }
            const d = Math.hypot(u.chase.center.x - fp.x, u.chase.center.z - fp.z);
            if (d < 230) { this.deploy(u, u.chase); u.aggressive = true; break; }
            if (this.t > u.repath && this.repathTo) { u.repath = this.t + 8; this.repathTo(u, u.chase); }
          } else if (!player && near && nd < 230) { this.deploy(u, near); break; }
          if (u.s >= u.path.len - 1) {
            if (u.after === 'line' || u.after == null && player) {
              const P2 = u.path.at(u.path.len);
              const f = u.endFace || { dx: P2.dx, dz: P2.dz };
              u.state = 'hold'; u.line = { x: P2.x, z: P2.z, dx: f.dx, dz: f.dz, files: u.endFiles || (u.role === 'teppo' ? 14 : undefined) };
              break;
            }
            if (u.after === 'storm') { u.state = 'storm'; u.since = 0; this.log(`${u.name}隊が${u.stormCastle.name}の堀と土塁に取り付いた（強襲）`, u.stormPt); break; }
          }
          if (u.hold && u.s >= u.hold.s) { u.state = 'hold'; u.line = this.lineFacing(u, -1); this.log(`${u.name}隊が${u.hold.name}に布陣した`, u.line); break; }
          if (u.gateInfo && u.s >= u.path.len - 2) { u.state = 'assault'; u.since = 0; this.log(`${u.name}隊が${u.castleName}の門前に寄せた。土橋の幅しか門へ寄れない`, { x: u.gateInfo.outer[0], z: u.gateInfo.outer[1] }); }
          this.columnTargets(u);
          break;
        }
        case 'hold':
          if (near && nd < 220) {
            if (u.holdGround || u.brace || u.role === 'teppo') {
              // 持ち場維持：位置は動かさず向きだけ敵へ
              const dx = near.center.x - u.line.x, dz = near.center.z - u.line.z, d = Math.hypot(dx, dz) || 1;
              u.line.dx += (dx / d - u.line.dx) * 0.04; u.line.dz += (dz / d - u.line.dz) * 0.04;
              const l = Math.hypot(u.line.dx, u.line.dz); u.line.dx /= l; u.line.dz /= l;
            } else { this.deploy(u, near, true); break; }
          }
          this.lineTargets(u);
          if (this.broken(u)) this.rout(u);
          break;
        case 'deploy': case 'fight': {
          if (!near || nd > 420) { if (player) { this.orderStop(u); } else this.resume(u); break; }
          const tgt = u.chase && u.chase.alive ? u.chase : near;
          u.engaged = tgt;
          const L = u.line, q = tgt.center;
          const dx = q.x - L.x, dz = q.z - L.z, d = Math.hypot(dx, dz) || 1;
          L.dx += (dx / d - L.dx) * 0.05; L.dz += (dz / d - L.dz) * 0.05;
          const l = Math.hypot(L.dx, L.dz); L.dx /= l; L.dz /= l;
          const gap = d - (u.depth || 10) * 0.5 - (tgt.depth || 10) * 0.5;
          const ready = u.since > 40 || player;
          const adv = !u.holdGround && !u.brace && u.role !== 'teppo' && (u.aggressive || tgt.state === 'rout');
          if (ready && adv && gap > 2.5) { const v = (this.body(u) === 'kiba' ? 2.2 : 0.9) * dt; L.x += L.dx * Math.min(v, gap - 2.5); L.z += L.dz * Math.min(v, gap - 2.5); }
          if (gap < 5) u.state = 'fight';
          this.lineTargets(u);
          if (this.broken(u)) this.rout(u);
          break;
        }
        case 'assault':
          if (near && nd < 160) { this.deploy(u, near); break; }
          this.crowdTargets(u);
          if (this.broken(u)) { this.rout(u); break; }
          if (u.since > 600 && !this.over && u.ctrl !== 'player' && !U.some((v) => v.side !== u.side && v.alive && ['march', 'hold', 'deploy', 'fight'].includes(v.state))) { this.over = true; this.log(`ここで場面を止める。門の破り方・後詰・兵糧の扱いはまだ決めていない`, { x: u.gateInfo.outer[0], z: u.gateInfo.outer[1] }); }
          break;
        case 'storm': {
          this.stormTargets(u);
          // 越え終えたら中で布陣
          const inside = u.men.filter((k) => m.alive[k] && isFoot(m.role[k]) && Math.hypot(m.x[k] - u.stormPt.x, m.z[k] - u.stormPt.z) < 30).length;
          const foot = u.men.filter((k) => m.alive[k] && isFoot(m.role[k])).length;
          if (foot && inside > foot * 0.85) {
            for (const k of u.men) m.storm[k] = -1;
            const L = u.line || { dx: 0, dz: 1 };
            u.state = 'hold'; u.line = { x: u.stormPt.x, z: u.stormPt.z, dx: L.dx, dz: L.dz };
            this.log(`${u.name}隊が堀・土塁を越えて${u.stormCastle.name}の曲輪に入った`, u.stormPt);
          }
          if (u.morale < 0.25) { for (const k of u.men) m.storm[k] = -1; this.rout(u); }
          break;
        }
        case 'rout':
          u.rs = Math.min((u.rs || 0) + SPEED.run * dt, u.retreat ? u.retreat.len : 0);
          this.routTargets(u);
          if (u.retreat && u.rs >= u.retreat.len - 1 && u.enterCastle) { u.state = 'safe'; this.log(`${u.name}隊の残兵が${u.enterCastle}へ逃げ込んだ`, u.center); }
          if (u.retreat && u.rs >= u.retreat.len - 1 && !u.enterCastle && u.since > 30) { u.state = 'hold'; for (const k of u.men) { m.st[k] = 0; m.mor[k] = Math.max(m.mor[k], 0.5); m.nerve[k] = 0.4; } u.line = { x: u.center.x, z: u.center.z, dx: 0, dz: 1 }; this.log(`${u.name}隊が退いて立て直した`, u.center); }
          break;
        case 'garrison':
          u.men.forEach((k, i) => { if (!m.alive[k]) return; const s = u.slots[i % u.slots.length]; m.tx[k] = s.x - Math.sin(s.face) * (i >= u.slots.length ? 2.5 : 0); m.tz[k] = s.z - Math.cos(s.face) * (i >= u.slots.length ? 2.5 : 0); m.face[k] = s.face; });
          break;
        case 'safe':
          for (const k of u.men) if (m.st[k] === 2) { m.st[k] = 0; m.nerve[k] = 0.4; m.mor[k] = Math.max(m.mor[k], 0.45); }
          if (u.innerPt) u.men.forEach((k, i) => { if (!m.alive[k]) return; const a = i * 2.4, r = 2 + Math.sqrt(i) * 1.1; m.tx[k] = u.innerPt[0] + Math.cos(a) * r; m.tz[k] = u.innerPt[1] + Math.sin(a) * r; });
          break;
      }
    }
    this.combat(dt);
    this.move(dt);
    this.checkCastles();
    const att = U.filter((u) => u.side === 0);
    if (!this.over && att.every((u) => u.state === 'rout' || u.state === 'gone')) { this.over = true; this.log('寄せ手が崩れて退いた。追撃や戦の終わり方はまだ決めていない', att[0].center); }
  }
  paceOf(u) {
    // 騎馬だけの隊は開けた所で速い。混成隊は徒歩に合わせる
    if (this.body(u) !== 'kiba') return 1;
    const c = this.roles(u);
    if (c.foot || c.teppo) return 1;
    return this.slowGround ? (this.slowGround(u.center.x, u.center.z) ? 1.15 : 1.9) : 1.9;
  }
  checkCastles() {
    // 本丸に寄せ手がいて、城方の兵がいなければ制圧
    if (!this.castles) return;
    for (const c of this.castles) {
      if (c.taken) continue;
      const inner = c.rings[0];
      const inRing = (k) => { const [lx, lz] = c.toLocal(this.men.x[k], this.men.z[k]); return Math.abs(lx) < inner.hx - 2 && Math.abs(lz - (inner.oz || 0)) < inner.hz - 2; };
      let att = 0, def = 0;
      for (let k = 0; k < this.men.n; k++) if (this.men.alive[k] && Math.abs(this.men.x[k] - c.x) < 300 && Math.abs(this.men.z[k] - c.z) < 300 && inRing(k)) { if (this.units[this.men.unit[k]].side === 0) att++; else def++; }
      if (att > 20 && def === 0) { c.taken = true; this.log(`寄せ手が${c.name}の本丸を押さえた（城の支配が移る）`, { x: c.x, z: c.z }); }
    }
  }
  deploy(u, v, holding) {
    const c = holding ? u.line : this.frontPoint(u);
    const q = this.frontPoint(v), dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz) || 1;
    u.line = { x: c.x, z: c.z, dx: dx / d, dz: dz / d, files: u.line?.files };
    if (!holding) { u.line.x = c.x - dx / d * 10; u.line.z = c.z - dz / d * 10; u.line.files = undefined; }
    u.state = 'deploy'; u.since = 0; u.engaged = v;
    u.aggressive = u.side === 0 && u.ctrl !== 'player';
    if (!this.contactLogged) { this.contactLogged = true; this.log(`${u.name}隊と${v.name}隊が互いを見つけ、列を開いて横に広がる`, c); }
  }
  resume(u) {
    u.state = 'march'; u.engaged = null;
    u.s = Math.max(u.s, u.path.nearest(u.center.x, u.center.z));
    if (u.side === 0) this.log(`${u.name}隊が列を組み直して先へ進む`, u.center);
  }
  // 隊が崩れる：逃げ出した兵が三割を超えるか、残った兵の士気が尽きるか、人数が四割を切る
  broken(u) {
    if (u.state === 'garrison') return false;
    const steady = u.alive * (1 - (u.routShare || 0));
    return (u.routShare || 0) > 0.3 || u.morale < 0.33 || steady < u.n0 * 0.4;
  }
  rout(u) {
    u.state = 'rout'; u.chase = null; u.since = 0; u.brace = false;
    for (const k of u.men) { this.men.storm[k] = -1; this.men.st[k] = 2; }
    if (!u.retreat && this.retreatFor) u.retreat = this.retreatFor(u);
    u.rs = u.retreat ? u.retreat.nearest(u.center.x, u.center.z) : 0;
    this.log(`${u.name}隊が崩れた（残り${u.alive}人）${u.enterCastle ? `。${u.enterCastle}へ退く` : ''}`, u.center);
  }
  // 一人ずつの戦い（戦線実験室 v3 の作りを国マップの縮尺へ移したもの。係数は仮）
  // 体力・士気・スタミナ・踏ん張りを兵ごとに持つ。士気は周りの味方へ伝わり、壊走は一人ずつ広がる。
  combat(dt) {
    const m = this.men, U = this.units, T = this.time;
    const cell = 3, hash = new Map();
    const hk = (x, z) => (Math.floor(x / cell) * 73856093) ^ (Math.floor(z / cell) * 19349663);
    for (let k = 0; k < m.n; k++) if (m.alive[k]) { const key = hk(m.x[k], m.z[k]); let a = hash.get(key); if (!a) hash.set(key, a = []); a.push(k); }
    this.hash = hash; this.cell = cell;
    const face = U.map((u) => {
      if (u.line && u.state !== 'march') return [u.line.dx, u.line.dz];
      if (u.path) { const p = u.path.at(u.s); return [p.dx, p.dz]; }
      return [0, 1];
    });
    const down = (k, by) => {
      if (!m.alive[k]) return;
      m.alive[k] = 0;
      const u = U[m.unit[k]];
      if (((k * 97) >>> 0) % 100 < 30) u.dead = (u.dead || 0) + 1; else u.wounded = (u.wounded || 0) + 1;
      if (by !== undefined) { U[m.unit[by]].kills++; m.mor[by] = Math.min(1, m.mor[by] + 0.06); }
      // 目の前で味方が倒れると、まわりの士気と踏ん張りが削れる
      const ckx = Math.floor(m.x[k] / cell), ckz = Math.floor(m.z[k] / cell);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of hash.get(((ckx + a) * 73856093) ^ ((ckz + b) * 19349663)) || []) {
        if (j === k || !m.alive[j] || U[m.unit[j]].side !== u.side) continue;
        if ((m.x[j] - m.x[k]) ** 2 + (m.z[j] - m.z[k]) ** 2 > 25) continue;
        m.mor[j] = Math.max(0, m.mor[j] - 0.05); m.nerve[j] = Math.max(0, m.nerve[j] - 0.03);
      }
      const i = this.fallen.count++;
      const d = new THREE.Object3D();
      d.position.set(m.x[k], m.y[k], m.z[k]); d.rotation.set(0, m.face[k] + (Math.random() - .5) * 2, 0); d.updateMatrix();
      this.fallen.setMatrixAt(i, d.matrix);
      this.fallen.setColorAt(i, new THREE.Color(u.color));
      this.fallen.instanceMatrix.needsUpdate = true;
      if (this.fallen.instanceColor) this.fallen.instanceColor.needsUpdate = true;
    };
    const hit = (t, k, amount, flank) => {
      m.hp[t] -= amount;
      m.mor[t] = Math.max(0, m.mor[t] - 0.05 - (flank ? 0.04 : 0));
      m.nerve[t] = Math.max(0, m.nerve[t] - 0.03 - (flank ? 0.03 : 0));
      if (m.hp[t] <= 0) down(t, k);
    };
    const STILL = new Set(['hold', 'deploy', 'fight', 'garrison', 'assault']);
    for (let k = 0; k < m.n; k++) {
      if (!m.alive[k]) continue;
      const u = U[m.unit[k]];
      if (u.state === 'safe' || u.state === 'gone') continue;
      const [fx, fz] = face[u.id];
      m.busy[k] = 0; m.engaged[k] = 0;
      m.cd[k] -= dt; m.stun[k] = Math.max(0, m.stun[k] - dt);
      // まわり 6m
      let friends = 0, mood = 0, panic = 0, pressure = 0, threat = 0, foe = -1, fd = 1e9, near12 = false, enemies6 = 0;
      const cx = Math.floor(m.x[k] / cell), cz = Math.floor(m.z[k] / cell);
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
        const list = hash.get(((cx + a) * 73856093) ^ ((cz + b) * 19349663));
        if (!list) continue;
        for (const j of list) {
          if (j === k) continue;
          const ex = m.x[j] - m.x[k], ez = m.z[j] - m.z[k], d2 = ex * ex + ez * ez;
          if (d2 > 36) continue;
          if (U[m.unit[j]].side === U[m.unit[k]].side) {
            if (m.st[j] === 2) panic++;
            else if (d2 < 16) { friends++; mood += m.mor[j]; }
          } else if (m.st[j] < 2) {
            near12 = true; enemies6++;
            if (d2 < fd) { fd = d2; foe = j; }
            if (d2 < 4.8) {
              pressure++;
              const dd = Math.sqrt(d2) || 1, dot = (fx * ex + fz * ez) / dd;
              if (dot < 0.3) threat += dot < -0.4 ? 1.6 : 0.85; // 脇・背後から
            }
          }
        }
      }
      if (!near12) for (const v of U) if (v.side !== u.side && v.alive && Math.abs(v.center.x - m.x[k]) < 14 && Math.abs(v.center.z - m.z[k]) < 14) { near12 = true; break; }
      // 前の二列は、6m 以内の敵へ打ち合える間合い（約1.3m）まで詰める。後列は自分の席で待つ
      if (foe >= 0 && fd < 36 && m.st[k] === 0 && m.stun[k] <= 0 && (m.rank[k] === 0 || u.state === 'assault' || u.state === 'storm' || !u.cols) && u.state !== 'garrison' && u.state !== 'march' && u.state !== 'rout') {
        const d = Math.sqrt(fd), ex = m.x[foe] - m.x[k], ez = m.z[foe] - m.z[k];
        m.tx[k] = m.x[k] + ex * (d - 1.3) / d; m.tz[k] = m.z[k] + ez * (d - 1.3) / d;
      }
      const engaged = foe >= 0 && fd < 4.8; // 手の届く距離（約2.2m）。すぐ後ろの列は含まない
      m.engaged[k] = engaged ? 1 : 0;
      m.energy[k] = clamp(m.energy[k] + (engaged ? -0.03 : 0.03) * dt, 0, 1);
      // 壊走中の兵：戦わず、安全になれば少しずつ落ち着く
      if (m.st[k] === 2) {
        if (!near12) m.mor[k] = Math.min(1, m.mor[k] + 0.01 * dt);
        continue;
      }
      // 士気
      const raw = pressure ? 0.006 + 0.007 * Math.min(3, pressure) + 0.014 * Math.min(3, threat) + 0.014 * Math.min(4, panic) : 0.012 * Math.min(4, panic) - 0.02;
      const cover = Math.min(6, friends) * 0.0016 - Math.max(0, enemies6 - friends) * 0.004; // 囲まれると支えが消える
      const contagion = friends ? (mood / friends - m.mor[k]) * 0.12 : 0;
      const fatigue = engaged ? Math.max(0.4 - m.energy[k], 0) * 0.03 : 0;
      let dm = contagion - (raw - cover) - fatigue;
      if (raw - cover < 0 && m.mor[k] >= m.base[k]) dm = contagion * 0.5;
      if (u.state === 'rout') dm = Math.min(dm, 0);
      m.mor[k] = clamp(m.mor[k] + dm * dt, 0, 1);
      // 踏ん張り：不利が続くと削れ、尽きるとその兵が逃げ出す
      if (near12 && (m.mor[k] < 0.5 || panic)) m.nerve[k] = Math.max(0, m.nerve[k] - (Math.max(0.5 - m.mor[k], 0) * 0.14 + Math.min(3, panic) * 0.018 + (threat ? 0.01 : 0)) * dt);
      else if (!near12 && m.mor[k] > 0.5) m.nerve[k] = Math.min(1, m.nerve[k] + 0.012 * dt);
      if (m.nerve[k] <= 0 && u.state !== 'garrison') { m.st[k] = 2; u.routers = (u.routers || 0) + 1; continue; }
      m.st[k] = m.mor[k] < 0.42 ? 1 : m.mor[k] > 0.5 ? 0 : m.st[k];
      m.wd[k] = clamp(m.wd[k] + (m.st[k] === 1 ? 1.2 : -0.8) * dt, 0, 2.6); // 乱れた兵は隊の中で半歩下がる
      // 白兵
      if (engaged && m.stun[k] <= 0 && m.cd[k] <= 0 && (m.st[k] === 0 || Math.random() < 0.4)) {
        const t = foe, v = U[m.unit[t]];
        m.face[k] = Math.atan2(m.x[t] - m.x[k], m.z[t] - m.z[k]); m.busy[k] = 1;
        const [tfx, tfz] = face[v.id];
        const flank = (tfx * (m.x[k] - m.x[t]) + tfz * (m.z[k] - m.z[t])) / (Math.sqrt(fd) || 1) < 0.2;
        const role = m.role[k];
        const q = (u.quality || 1) * (0.6 + 0.4 * m.energy[k]) * (role === 'yari' || role === 'hata' ? 1.1 : role === 'kiba' ? 1.25 : 0.7) * (flank ? 1.35 : 1) * (m.storm[t] >= 0 ? 1.6 : 1);
        if (Math.random() < 0.2 * q) hit(t, k, 0.12 + Math.random() * 0.1, flank);
        m.cd[k] = 1 + Math.random();
        // 騎馬の突撃の衝撃：構えた槍の列は受け止め、崩れかけた列は乱れる
        if (role === 'kiba' && m.amp[k] > 0.4 && this.body(u) === 'kiba' && (u.lastImpact ?? -99) < this.t - 4) {
          u.lastImpact = this.t;
          let support = 0;
          for (const j of hash.get(hk(m.x[t], m.z[t])) || []) if (U[m.unit[j]].side === v.side && m.st[j] === 0) support++;
          const facing = clamp((tfx * (m.x[k] - m.x[t]) + tfz * (m.z[k] - m.z[t])) / (Math.sqrt(fd) || 1), 0, 1);
          const brace = clamp(0.21 + 0.37 * m.mor[t] + 0.32 * m.energy[t] + (0.17 + 0.24 * (v.ready || 0)) * facing + 0.035 * Math.min(support, 5), 0, 1.16);
          const shock = clamp(1.25 * (0.73 - 0.39 * brace) + 0.07, 0, 0.92); // 1.25：駆け足の騎馬の速さ（実験室の接近速度に相当）
          const buckles = shock + 0.15 * (1 - m.energy[t]) + 0.11 * (1 - m.mor[t]) - 0.12 * (v.ready || 0) * facing > 0.6;
          const dx = (m.x[t] - m.x[k]) / (Math.sqrt(fd) || 1), dz = (m.z[t] - m.z[k]) / (Math.sqrt(fd) || 1);
          this.impacts.push({ x: m.x[t], z: m.z[t], buckles, t: performance.now() / 1000 });
          if (buckles) {
            for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const j of hash.get(((Math.floor(m.x[t] / cell) + a) * 73856093) ^ ((Math.floor(m.z[t] / cell) + b) * 19349663)) || []) {
              if (U[m.unit[j]].side !== v.side) continue;
              const r = Math.hypot(m.x[j] - m.x[t], m.z[j] - m.z[t]);
              if (r > 5) continue;
              const tr = 1 - r / 5;
              m.kx[j] += dx * 3.5 * tr; m.kz[j] += dz * 3.5 * tr; m.stun[j] = Math.max(m.stun[j], 1.5 * tr);
              m.mor[j] = Math.max(0, m.mor[j] - 0.12 * tr);
            }
          } else { m.kx[k] -= dx * 1.5; m.kz[k] -= dz * 1.5; m.mor[k] -= 0.03; }
        }
      }
      // 射撃：鉄砲は止まって前を向いた範囲だけ。味方越しには撃たない。籠城兵は弓・礫として射る
      const shooter = m.role[k] === 'teppo' || u.state === 'garrison';
      if (shooter && STILL.has(u.state) && m.amp[k] < 0.25 && !engaged && m.st[k] === 0) {
        m.reload[k] -= dt;
        if (m.reload[k] <= 0) {
          const range = m.role[k] === 'teppo' ? 110 : 70;
          let best = -1, bd = range * range;
          for (const v of U) {
            if (v.side === u.side || !v.alive || v.state === 'gone' || v.state === 'safe') continue;
            const dx = v.center.x - m.x[k], dz = v.center.z - m.z[k];
            if (dx * dx + dz * dz > bd * 2.2) continue;
            const pick = v.men[(k * 7 + Math.floor(T * 3)) % v.men.length];
            if (!m.alive[pick]) continue;
            const ex = m.x[pick] - m.x[k], ez = m.z[pick] - m.z[k], e2 = ex * ex + ez * ez;
            const cone = u.state === 'garrison' ? -1 : 0.6;
            if (e2 < bd && (fx * ex + fz * ez) > cone * Math.sqrt(e2)) { bd = e2; best = pick; }
          }
          let screened = false;
          if (best >= 0 && u.state !== 'garrison') {
            const ex = m.x[best] - m.x[k], ez = m.z[best] - m.z[k], L = Math.sqrt(bd);
            for (const tt of [3, 6, 10]) {
              if (tt > L - 2) break;
              const px = m.x[k] + ex / L * tt, pz = m.z[k] + ez / L * tt;
              for (const j of hash.get(hk(px, pz)) || []) if (j !== k && U[m.unit[j]].side === u.side && Math.hypot(m.x[j] - px, m.z[j] - pz) < 1.0) { screened = true; break; }
              if (screened) break;
            }
          }
          if (best >= 0 && !screened) {
            const teppo = m.role[k] === 'teppo';
            m.reload[k] = teppo ? 24 + Math.random() * 10 : 9 + Math.random() * 6;
            m.face[k] = Math.atan2(m.x[best] - m.x[k], m.z[best] - m.z[k]);
            const tv = U[m.unit[best]];
            const p = teppo ? 0.5 : 0.2;
            if (Math.random() < p * (tv.state === 'march' ? 1.3 : m.storm[best] >= 0 ? 2 : 1)) hit(best, k, teppo ? 0.55 : 0.3, false);
            m.mor[best] = Math.max(0, m.mor[best] - (teppo ? 0.05 : 0.02));
            if (teppo) for (const j of hash.get(hk(m.x[best], m.z[best])) || []) if (U[m.unit[j]].side === tv.side) m.mor[j] = Math.max(0, m.mor[j] - 0.012);
            if (teppo) {
              const ffx = Math.sin(m.face[k]), ffz = Math.cos(m.face[k]);
              puff(m.x[k] + ffx * .8, m.y[k] + 1.5, m.z[k] + ffz * .8, ffx * 2, .5, ffz * 2, T, 0.12, 1.2, 1.8, FLASH);
              for (let j = 0; j < 3; j++) puff(m.x[k] + ffx, m.y[k] + 1.5, m.z[k] + ffz, ffx * (1 + Math.random() * 2) + (Math.random() - .5), .4 + Math.random() * .6, ffz * (1 + Math.random() * 2) + (Math.random() - .5), T, 5 + Math.random() * 3, 1.5, 7, GUN);
            }
          } else m.reload[k] = screened ? 2 : 1 + Math.random();
        }
      }
      if (engaged && Math.random() < 0.01) puff(m.x[k], m.y[k] + .3, m.z[k], 0, .6, 0, T, 2.5, 1.5, 4, DUST);
    }
    // 隊の士気は兵の平均。壊走した兵の割合が増えると隊が崩れる
    for (const u of U) {
      let s = 0, n = 0, r = 0;
      for (const k of u.men) if (m.alive[k]) { if (m.st[k] === 2) r++; else { s += m.mor[k]; n++; } }
      u.morale = n ? s / n : 0;
      u.routShare = (n + r) ? r / (n + r) : 0;
      if (u.cols && (u.state === 'fight' || u.state === 'deploy' || u.state === 'hold')) {
        u.rotT = (u.rotT || 0) + dt;
        if (u.rotT > 1) { u.rotT = 0; this.rotate(u); }
        if (u.state === 'fight' && u.aggressive) this.widen(u, dt);
      }
      if (u.ready !== undefined) u.ready = clamp(u.ready + (u.brace && u.state === 'hold' ? 0.04 : -0.08) * dt, 0, 1);
    }
  }
  move(dt) {
    const m = this.men, U = this.units, hash = this.hash, cell = this.cell;
    const paceCache = new Map();
    for (let k = 0; k < m.n; k++) {
      if (!m.alive[k]) continue;
      const u = U[m.unit[k]];
      let pace = paceCache.get(u);
      if (pace === undefined) { pace = this.paceOf(u) * (u.pace || 1); paceCache.set(u, pace); }
      // 隊は踏みとどまっていても、逃げ出した兵は一人で後ろへ走る
      if (m.st[k] === 2 && u.state !== 'rout' && u.state !== 'safe') {
        const f = u.line ? [u.line.dx, u.line.dz] : [Math.sin(m.face[k]), Math.cos(m.face[k])];
        m.tx[k] = m.x[k] - f[0] * 12 + m.jx[k] * 8; m.tz[k] = m.z[k] - f[1] * 12 + m.jz[k] * 8;
        m.face[k] = Math.atan2(-f[0], -f[1]);
      }
      let dx = m.tx[k] - m.x[k], dz = m.tz[k] - m.z[k];
      if (m.stun[k] > 0) { dx *= 0.15; dz *= 0.15; }
      const d = Math.hypot(dx, dz);
      const run = u.state === 'rout' || m.st[k] === 2 || (u.state === 'deploy' && d > 6) || d > 25;
      let vmax = (run ? SPEED.run : SPEED.march * 1.15) * m.speed[k] * (m.role[k] === 'kiba' ? Math.max(1, pace) : Math.min(1.1, pace));
      const storming = m.storm[k] >= 0;
      if (storming && this.t < m.storm[k]) { dx = 0; dz = 0; }
      if (storming && this.inBand && this.inBand(m.x[k], m.z[k])) vmax *= 0.22;
      let step = Math.min(Math.hypot(dx, dz), vmax * dt);
      const dd = Math.hypot(dx, dz);
      let mx = dd > 1e-3 ? dx / dd * step : 0, mz = dd > 1e-3 ? dz / dd * step : 0;
      const cx = Math.floor(m.x[k] / cell), cz = Math.floor(m.z[k] / cell);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const list = hash.get(((cx + a) * 73856093) ^ ((cz + b) * 19349663));
        if (!list) continue;
        for (const j of list) {
          if (j === k) continue;
          const ex = m.x[k] - m.x[j], ez = m.z[k] - m.z[j], e2 = ex * ex + ez * ez;
          if (e2 < 0.62 && e2 > 1e-6) { const e = Math.sqrt(e2), push = (0.79 - e) * 0.5; mx += ex / e * push; mz += ez / e * push; }
        }
      }
      // 突撃で押された分
      if (m.kx[k] || m.kz[k]) { const part = Math.min(1, dt * 2.5); mx += m.kx[k] * part; mz += m.kz[k] * part; m.kx[k] -= m.kx[k] * part; m.kz[k] -= m.kz[k] * part; if (Math.abs(m.kx[k]) + Math.abs(m.kz[k]) < .02) m.kx[k] = m.kz[k] = 0; }
      let nx = m.x[k] + mx, nz = m.z[k] + mz;
      // 堀と土塁は越えない（強襲中で順番の来た歩兵だけは越える）
      if (!(storming && this.t >= m.storm[k])) {
        const blk = castleBlock(nx, nz, m.x[k], m.z[k]);
        if (blk) { nx = blk[0]; nz = blk[1]; }
      }
      const moved = Math.hypot(nx - m.x[k], nz - m.z[k]);
      m.x[k] = nx; m.z[k] = nz;
      m.phase[k] += moved * (m.role[k] === 'kiba' ? 2.2 : 3.6);
      m.amp[k] += ((moved / dt > 0.25 ? 0.55 : 0) - m.amp[k]) * Math.min(1, dt * 4);
      if (moved / dt > 0.4 && d > 1.5 && !m.busy[k] && u.state !== 'garrison') m.face[k] = Math.atan2(mx, mz);
    }
  }
  groundY(x, z) {
    let y = heightAt(x, z);
    for (const c of CROSSINGS) {
      if (c.kind !== 'bridge') continue;
      const dx = x - c.x, dz = z - c.z;
      if (dx * dx + dz * dz > c.len * c.len) continue;
      const ca = Math.cos(c.dir), sa = Math.sin(c.dir);
      const lx = dx * ca - dz * sa, lz = dx * sa + dz * ca;
      if (Math.abs(lx) < c.width / 2 + .6 && Math.abs(lz) < c.len / 2) y = Math.max(y, c.y + 0.18);
    }
    return y;
  }
  render() {
    const m = this.men, d = new THREE.Object3D();
    if (!m) return;
    for (let k = 0; k < m.n; k++) {
      const M = this.meshes[m.role[k]], i = m.slotInMesh[k];
      if (!m.alive[k]) { d.position.set(0, -999, 0); d.scale.setScalar(0); d.updateMatrix(); M.mesh.setMatrixAt(i, d.matrix); continue; }
      m.y[k] = this.groundY(m.x[k], m.z[k]);
      d.position.set(m.x[k], m.y[k], m.z[k]); d.rotation.set(0, m.face[k], 0); d.scale.setScalar(1); d.updateMatrix();
      M.mesh.setMatrixAt(i, d.matrix);
      M.gait.array[i * 2] = m.phase[k]; M.gait.array[i * 2 + 1] = m.amp[k];
    }
    for (const { mesh, gait } of Object.values(this.meshes)) { mesh.instanceMatrix.needsUpdate = true; gait.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
    puffs.m.uniforms.uTime.value = this.time;
    puffs.m.uniforms.uScale.value = innerHeight * 0.9;
    if (puffs.dirty) { for (const a of ['position', 'aVel', 'aInfo', 'aCol']) puffs.g.attributes[a].needsUpdate = true; puffs.dirty = false; }
  }
}
export { puffs };
