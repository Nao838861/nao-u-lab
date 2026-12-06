// 野戦テスト：戦線実験室のエンジン（labcore.js）をそのまま回し、兵の位置・生死・状態を国マップの兵の描画へ写す。
// 配置と調整値は fieldscenarios.js、戦いの計算は labcore.js。ここで座標・時間を換算し、描画と命令を受け渡す。
//   座標：実験室の 1 ピクセル = 0.2m。戦場の中心を (cx, cz) に置く。実験室の x → 地図の x、y → 地図の z。
//   時間：実験室の 1 秒 = 国マップの 4 秒（実験室の歩く速さは実寸の約4倍なので、これで実寸になる）。
import * as THREE from 'three';
import { battle } from './labcore.js';
import { Army, battleFx } from './army.js';
import { heightAt, scene } from './world.js';
import { bankAt } from './fieldriver.js';
import { createFieldRunner } from './fieldrunner.js';
import { applyLabOrder } from './laborders.js';

export const PX = 0.2, SEC = 4;
const MIX = { foot: [['yari', .95], ['hata', .05]], horse: [['kiba', 1]], gun: [['teppo', 1]] };

// opt.sim は配置済みの大きな隊。実験室の9状況は opt.mode から作る。
export function createLabArmy(opt) {
  const initial = opt.sim || battle(opt.mode, opt.profiles || {});
  if (opt.playSide >= 0) initial.setAI(opt.playSide, false);
  const runner = opt.background && createFieldRunner(initial, opt.background, opt.playSide);
  const sim = runner ? runner.view : initial;
  const { W, H } = sim;
  const toGame = (x, y) => [opt.cx + (x - W / 2) * PX, opt.cz + (y - H / 2) * PX];
  const toLab = (x, z) => [(x - opt.cx) / PX + W / 2, (z - opt.cz) / PX + H / 2];

  const army = new Army();
  for (const su of sim.units) army.addUnit({ name: su.name, side: su.side, color: opt.colors[su.side], n: su.troops.length, quality: 1, mix: MIX[su.type] || MIX.foot, mode: 'lab', ctrl: su.side === opt.playSide ? 'player' : 'ai' });
  army.build();
  const m = army.men, base = [];
  { let k = 0; for (const u of army.units) { base.push(k); k += u.n; } }
  const fallenDummy = new THREE.Object3D(), col = new THREE.Color();
  const seenShot = new WeakSet();
  const seenLog = new WeakSet();
  let acc = 0;
  const motion = runner ? { x: new Float32Array(m.n), z: new Float32Array(m.n),
    face: new Float32Array(m.n), phase: new Float32Array(m.n), alpha: 1 } : null;
  let renderClock = 0, lastFrame = 0, blendMs = 16, lastCall = performance.now();

  function sync() {
    const T = army.time;
    sim.units.forEach((su, ui) => {
      const au = army.units[ui];
      let alive = 0, dead = 0, wounded = 0, escaped = 0, running = 0, regrouping = 0;
      let energy = 0, nerve = 0, morale = 0;
      const formationFace = Math.atan2(Math.cos(su.a), Math.sin(su.a));
      su.troops.forEach((s, j) => {
        const k = base[ui] + j;
        if (s.st >= 3) {
          if (s.st === 3) { if (s.fatal) dead++; else wounded++; }
          else escaped++;
          if (m.alive[k]) {
            m.alive[k] = 0;
            if (s.st === 3 && army.fallen) {
              const i = army.fallen.count++;
              fallenDummy.position.set(m.x[k], heightAt(m.x[k], m.z[k]), m.z[k]); fallenDummy.rotation.set(0, m.face[k] + (Math.random() - .5) * 2, 0); fallenDummy.updateMatrix();
              army.fallen.setMatrixAt(i, fallenDummy.matrix); army.fallen.setColorAt(i, col.set(au.color));
              army.fallen.instanceMatrix.needsUpdate = true; if (army.fallen.instanceColor) army.fallen.instanceColor.needsUpdate = true;
            }
          }
          return;
        }
        alive++;
        if (s.st === 2) { running++; if (s.regrouping) regrouping++; }
        else { energy += s.energy; nerve += s.nerve; morale += s.m; }
        const [x, z] = toGame(s.x, s.y), moved = Math.hypot(x - m.x[k], z - m.z[k]);
        m.x[k] = x; m.z[k] = z;
        m.st[k] = s.st === 2 ? 2 : s.st === 1 ? 1 : 0;
        m.mor[k] = s.m; m.energy[k] = s.energy; m.nerve[k] = s.nerve;
        m.engaged[k] = s.engaged ? 1 : 0;
        m.phase[k] += moved * (s.type === 'horse' ? 2.2 : 3.6);
        const v = Math.hypot(s.vx, s.vy) * PX / SEC;
        m.amp[k] += ((v > 0.25 ? 0.55 : 0) - m.amp[k]) * 0.3;
        // 追撃から列へ戻る間も敵を向く。実際に追う兵や逃げる兵は走る方向を向く。
        const steppingBack = su.cmd.frontOrder === 'yield' && s.vx * Math.cos(su.a) + s.vy * Math.sin(su.a) < 0;
        const useVelocity = s.st === 2 || (!steppingBack && v > 0.35 && (!su.facingRout || s.chasing || s.engaged));
        m.face[k] = useVelocity ? Math.atan2(s.vx, s.vy) : formationFace;
        m.busy[k] = s.flash > 0 ? 1 : 0;
        if (s.flash > 0.1 && s.engaged && Math.random() < 0.02) battleFx('dust', x, heightAt(x, z), z, 0, 0, T);
      });
      au.alive = alive; au.dead = dead; au.wounded = wounded; au.escaped = escaped;
      const st = su.stats;
      if (st.good || (alive && (su.mountedAssembly || su.retiring))) { const [x, z] = toGame(su.ax, su.ay); au.center.x = x; au.center.z = z; }
      au.routShare = alive ? running / alive : 0; au.steady = alive - running;
      au.regrouping = regrouping;
      au.morale = au.steady ? morale / au.steady : 0;
      au.nerve = au.steady ? nerve / au.steady : null;
      au.rallied = su.rallied || 0; au.firstBreak = su.firstBreak;
      au.reengaged = su.reengaged || 0;
      au.energy = au.steady ? energy / au.steady : null;
      au.brace = su.cmd.k === 'brace'; au.ready = su.ready;
      const k = su.cmd.k;
      au.state = !alive ? 'gone' : !st.good ? 'rout' : st.ties > 0 ? 'fight' : k === 'hold' || k === 'brace' ? 'hold' : 'deploy';
      au.stateText = !alive ? (st.esc ? '退いた' : '壊滅') : !st.good ? '敗走' : st.ties > 0 ? (k === 'charge' ? '突撃・交戦' : '交戦')
        : k === 'charge' ? '突撃' : k === 'attack' ? '前進' : k === 'move' ? '移動' : k === 'brace' ? (su.ready > .7 ? '構え' : '構え中') : su.reset ? '整列' : su.waitUntil && su.releasedAt == null && sim.ai[su.side] ? '命令待ち' : '待機';
      if (alive && su.breakWave) {
        au.stateText = running + escaped >= (alive + escaped) / 2 ? '総崩れ' : '動揺';
      }
      if (alive && su.mountedAssembly) au.stateText = regrouping || st.good > running ? '再集結' : '退避';
      if (alive && su.retiring) au.stateText = '撤退';
      if (st.good && su.cmd.frontOrder) au.stateText += (su.cmd.frontOrder === 'press' ? '・押し込み' : '・後退中') + (su.frontActing || 0) + '人';
      if (alive && su.positionLabel) au.stateText += '・' + su.positionLabel;
      if (su.relieving && !sim.finished) au.stateText += '・後列交代' + su.relieving + '組';
      if (su.pursuing && !sim.finished) au.stateText += '・追撃' + su.pursuing + '人';
    });
    for (const sh of sim.shots) if (!seenShot.has(sh)) {
      seenShot.add(sh);
      const [x, z] = toGame(sh.x1, sh.y1), [x2, z2] = toGame(sh.x2, sh.y2), d = Math.hypot(x2 - x, z2 - z) || 1;
      battleFx('shot', x, heightAt(x, z), z, (x2 - x) / d, (z2 - z) / d, T);
    }
    for (let i = sim.log.length - 1; i >= 0; i--) {
      const e = sim.log[i];
      if (seenLog.has(e)) continue;
      seenLog.add(e);
      const [x, z] = e.at ? toGame(...e.at) : [opt.cx, opt.cz];
      army.log(e.msg, { x, z });
    }
  }

  // 国マップの時間で進める（合戦の画面は army.step(秒) を呼ぶ）
  army.step = (dt, deadline = Infinity, renderDelta) => {
    if (sim.finished) return;
    if (runner) {
      const now = performance.now();
      renderClock += renderDelta == null ? Math.min(100, now - lastCall) : renderDelta * 1000;
      lastCall = now;
      if (runner.advance(dt / SEC)) {
        for (let k = 0; k < m.n; k++) {
          motion.x[k] += (m.x[k] - motion.x[k]) * motion.alpha;
          motion.z[k] += (m.z[k] - motion.z[k]) * motion.alpha;
          motion.face[k] += (m.face[k] - motion.face[k]) * motion.alpha;
          motion.phase[k] += (m.phase[k] - motion.phase[k]) * motion.alpha;
        }
        // 戦闘計算の配信間隔に合わせる。次の結果を待つ間も前回の位置から滑らかに進める。
        blendMs = Math.max(16, blendMs * .85, renderClock - lastFrame + 16);
        lastFrame = renderClock;
        army.t = sim.time * SEC;
        army.lab.contactAt = sim.contactAt == null ? null : sim.contactAt * SEC;
        army.over = sim.finished;
        sync();
        // ±πの境目でも直前に表示した向きから短い方へ回す。
        for (let k = 0; k < m.n; k++)
          motion.face[k] += Math.round((m.face[k] - motion.face[k]) / (2 * Math.PI)) * (2 * Math.PI);
      }
      motion.alpha = sim.finished ? 1 : Math.min(1, (renderClock - lastFrame) / blendMs);
      return;
    }
    acc += dt / SEC;
    let n = 0;
    while (acc >= sim.dt && !sim.finished && n < 40) {
      sim.step(); acc -= sim.dt; n++;
      if (army.lab.contactAt === null && sim.units.some(u => u.stats.ties)) army.lab.contactAt = sim.time * SEC;
      if (deadline !== Infinity && performance.now() >= deadline) { acc %= sim.dt; break; }
    }
    if (n >= 40) acc = 0; // 重いときは実験室の時間を間引かずに遅らせる
    army.t = sim.time * SEC;
    army.over = sim.finished;
    sync();
  };
  army.time = performance.now() / 1000;
  sync();
  if (runner) {
    motion.x.set(m.x); motion.z.set(m.z); motion.face.set(m.face); motion.phase.set(m.phase);
    army.motion = motion;
  }
  let river;
  if (initial.bankY != null) {
    const vertices = [], indices = [];
    for (let i = 0; i <= Math.ceil(W / 52); i++) {
      const x = Math.min(W, i * 52), bank = bankAt(x, initial.bankY);
      for (const y of [bank, bank - 96]) {
        const [gx, gz] = toGame(x, y);
        vertices.push(gx, heightAt(gx, gz) + .45, gz);
      }
      if (i) { const j = 2 * i; indices.push(j-2,j-1,j, j,j-1,j+1); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    river = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0x548899, side: THREE.DoubleSide }));
    scene.add(river);
  }
  if (runner || river) {
    const dispose = army.dispose.bind(army);
    army.dispose = () => {
      runner?.dispose();
      if (river) { scene.remove(river); river.geometry.dispose(); river.material.dispose(); }
      dispose();
    };
  }

  // 命令：合戦の画面からの命令を実験室の order() へ渡す
  const uid = (u) => army.units.indexOf(u);
  function order(command) {
    if (runner) runner.order(command);
    if (!runner || sim.time === 0) applyLabOrder(initial, command);
    return true;
  }
  army.orderMove = (u, path) => { const p = path[path.length - 1], [x, y] = toLab(p.x, p.z); return order({ kind: 'move', id: uid(u), x, y }); };
  army.orderAttack = (u, target) => order({ kind: 'attack', id: uid(u), target: uid(target) });
  army.orderStop = u => order({ kind: 'stop', id: uid(u) });
  army.orderBrace = u => order({ kind: 'brace', id: uid(u) });
  if (opt.sim) {
    army.canOrderFront = u => u.ctrl === 'player' && u.alive > 0 && initial.units[uid(u)].type === 'foot';
    army.orderFront = (u, intent) => army.canOrderFront(u) && order({ kind: 'front', id: uid(u), intent });
  }
  army.canSplit = () => false;
  army.split = () => null;
  army.orderStorm = () => false;
  army.lab = { sim, toGame, toLab, W, H, contactAt: null };
  return army;
}
