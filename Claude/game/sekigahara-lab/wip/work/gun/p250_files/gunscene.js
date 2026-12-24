// 鉄砲を撃つ場面の差し込み：左近狙撃・問鉄砲・朝霧の先陣・島津の威嚇。scene.js と同じ舞台の仕組みで、戦況の時刻は止めたまま役者だけを置き直す。
// 場所は、その時刻に部隊が実際にいる所から決める。u は銃口の向く先、v は横（列の並ぶ向き）。
// 一斉射撃は揃えない。端から波のように 0.6 秒ほどかけて走らせ、火皿の口薬、筒先の炎、反動、煙の順に見せる。
import * as THREE from 'three';
import { T_FIRE } from './motion.js';
const { sin, cos, PI, max, min, random, abs, atan2, hypot } = Math, rnd = (a, b) => a + (b - a) * random(), mix = (a, b, k) => a + (b - a) * k, ease = (k) => { k = max(0, min(1, k)); return k * k * (3 - 2 * k); }, pick = (L) => L[Math.floor(random() * L.length)];
const RT = 1.3; // 兵の動きの時計は、画面の秒の 1.3 倍で進む
const DD = { d6: 3.40, d7: 4.30, d8: 1.55, d3: 3.10 }, HIT = { d3: 3.24, d6: 3.10, d7: 1.90, d8: 3.90 };
export const MUZ = { teppo: [1.29, 1.53, 0], zShot: [1.50, 1.0, 0], nShot: [1.50, 1.185, 0], uShot: [1.24, 1.70, .23], vShot: [1.44, 1.22, .23] }; // 構えごとの筒先：前へ、高さ、上向き

export function gunScene(name, { T, SIM, camera, target, heightAt, world, sound, U3 }) {
  const A = T.agents, S = A.S(), units = (id) => { const u = SIM.byId[id]; return u ? (u.cohorts ?? u.parts?.flatMap((p) => p.cohorts) ?? []).filter((g) => g.n) : []; };
  const leadAt = (id) => { const l = T.leads.find((l) => l.u.id === id); return l?.x ? [l.x, l.z] : [SIM.byId[id].x, SIM.byId[id].z]; }, mean = (L) => [L.reduce((s, g) => s + g.x, 0) / L.length, L.reduce((s, g) => s + g.z, 0) / L.length];
  const near = (id, role, n, at) => units(id).filter((g) => g.role === role).sort((a, b) => hypot(a.x - at[0], a.z - at[1]) - hypot(b.x - at[0], b.z - at[1])).slice(0, n);
  const D = DEF[name]({ units, leadAt, mean, near, SIM, heightAt, world }); if (!D || D.cast.some((c) => !c.length)) return null;
  const O = [...D.O], L0 = hypot(...D.e), e = [D.e[0] / L0, D.e[1] / L0], r = [e[1], -e[0]], fy = atan2(e[0], e[1]);
  // 舞台とカメラの通り道に掛かる隊も借りて、画の中に人が重ならないようにする
  const own = new Set(D.cast.flat().map((g) => g.id)), extra = SIM.cohorts.filter((g) => g.n && !own.has(g.id) && D.clear.some(([u, v, R]) => hypot(g.x - O[0] - e[0] * u - r[0] * v, g.z - O[1] - e[1] * u - r[1] * v) < R)).slice(0, 40).map((g) => g.id);
  const sets = D.cast.map((c) => c.map((g) => g.id)), st = A.begin([...sets.flat(), ...extra], D.lead, true); st.x = O[0]; st.z = O[1]; for (const a of st.cast) a.ex = 0;
  const of = (i, f) => st.cast.filter((a) => a.type !== 7 && sets[i].includes(a.G.g.id) && f(a.type)), foot = (t) => t === 0 || t === 5, gun = (t) => t === 1, horse = (t) => t === 4, lord = st.lead;
  const X = (u, v) => [O[0] + e[0] * u + r[0] * v, O[1] + e[1] * u + r[1] * v], P = (u, v, h) => { const [x, z] = X(u, v); return new THREE.Vector3(x, heightAt(x, z) + h, z); }, U = (a) => (a.x - O[0]) * e[0] + (a.z - O[1]) * e[1], V = (a) => (a.x - O[0]) * r[0] + (a.z - O[1]) * r[1];
  const put = (a, u, v, yaw = fy, sp = 0) => { if (!a) return a; [a.x, a.z] = X(u, v); a.yaw = yaw; a.vx = sin(yaw) * sp; a.vz = cos(yaw) * sp; a.sv = a.gait = sp; a.yv = 0; a.ex = 1; a.hard = 2; a.soft = 0; a.clip = -1; a.dash = false; a.ram = false; a.brake = null; a.act = null; a.plant = false; a.mate = null; a.c = 0; a.did = 0; a.up = sp > .5 ? .5 : 1; a.w0 = rnd(0, 1); A.stop(a); A.stay(a, yaw); if (a.type !== 4 && a.type !== 7) a.set = [0, 1, 2, 3, 6, 0, 4][a.type] ?? 0; return a; };
  const clear = () => { for (const a of st.cast) { a.ex = 0; a.hard = 2; a.act = null; a.mate = null; A.stop(a); } };
  const go = (a, u, v, sp, face = fy, then = null) => { a.act = (q, dt) => { q.c += dt; if (q.did) return; const [x, z] = X(u, v), d = hypot(x - q.x, z - q.z); if (d > .5) A.goto(q, x, z, sp, d > 2.5 ? null : face); else { q.did = 1; A.stay(q, face); then?.(q); } }; };
  const duel = (a, b, u, v, k, hit, dir) => { if (!a || !b) return; const h = DD[k] * S / 2, c = cos(dir), s = sin(dir), ya = atan2(e[0] * c + r[0] * s, e[1] * c + r[1] * s), sw = k === 'd8' || k === 'd3', at = max(0, HIT[k] - hit); put(a, u - c * h, v - s * h, ya); put(b, u + c * h, v + s * h, ya + PI); a.set = sw ? 8 : 7; b.set = k === 'd8' ? 8 : 7; a.mate = b; b.mate = a; A.play(a, k + 'A', { at, cr: 1, hold: true }); A.play(b, k + 'B', { at, cr: 1, hold: true }); };
  const melee = (E1, W1, spots, dir) => spots.forEach(([u, v], i) => { const w = i % 3 !== 1; duel(w ? E1.pop() : W1.pop(), w ? W1.pop() : E1.pop(), u, v, pick(['d7', 'd6', 'd3', 'd8']), rnd(.4, 5), dir + (w ? 0 : PI) + rnd(-.5, .5)); });
  const puffs = []; T.extraDust = puffs; const puff = (x, z, k, life = 1.5) => puffs.push({ x, z, k, t: 0, life });
  // ───── 発砲 ─────
  // big は手前で大きく映す兵の番号（二人まで）。画の火と音の時刻は、同じ兵の動きの時計から取る
  let salvo = null, shots = []; const hear = () => camera.position;
  const boom = (a, far = 0) => { const c = hear(), dx = a.x - c.x, dz = a.z - c.z, d = hypot(dx, dz), R = camera.matrixWorld.elements, l = hypot(R[0], R[2]) || 1, late = max(0, (T_FIRE - a.ct) / a.cr) / (E.slow * RT); E.fired.push([E.i, E.t + late, a.id, d]); salvo?.fire({ delay: late + d / 340, d: d + far, pan: (dx * R[0] + dz * R[2]) / l / max(d, 3) * .8, g: a.loud ?? 1 }); };
  const aimed = (a, clip, at, big = -1) => { A.play(a, clip, { at: T_FIRE - at * RT * E.slow, cr: 1, to: 8.9, hold: true, evT: T_FIRE - .06, ev: at > 0 ? () => boom(a) : null }); /* もう撃った後の姿なら鳴らさない */ a.gun = clip; if (big >= 0) shots[big] = a; };
  const CTX = { A, T, S, O, e, r, fy, X, P, U, V, put, clear, go, duel, melee, puff, aimed, of, foot, gun, horse, lord, st, near, D, SIM, wave: (v, v0, v1, t0, len) => t0 + len * (v - v0) / (v1 - v0) + rnd(-.05, .06), move: (x, z) => { O[0] = x; O[1] = z; st.x = x; st.z = z; }, echo: (t, d, n, g) => E.later.push({ t, f: () => { for (let i = 0; i < n; i++) salvo?.fire({ delay: rnd(0, .55) + .02 * i, d, pan: rnd(-.35, .35), g }); } }), say: (k, x, z, g, d = 0) => sound?.at(k, x, z, g, d) };
  const SC = D.shots(CTX);
  const E = { st, S: SC, gun: name, fog: D.fog, mix: D.mix ?? {}, i: -1, t: 0, slow: 1, dof: 1, focus: 0, done: false, stage: O, fired: [], later: [] };
  salvo = sound?.salvo?.(D.air) ?? null;
  E.cut = (i) => { clear(); shots = []; E.later = []; puffs.length = 0; T.muzzle.set(null); T.muzzle2.set(null); E.i = i; E.t = 0; E.slow = typeof SC[i].slow === 'function' ? SC[i].slow(0) : SC[i].slow ?? 1; SC[i].set(); E.fresh = true; };
  E.step = (dt) => { E.t = min(E.t + dt, SC[E.i].len); for (const q of E.later) if (!q.did && E.t >= q.t) { q.did = 1; q.f(); } for (let i = puffs.length - 1; i >= 0; i--) if ((puffs[i].t += dt * E.slow) > puffs[i].life) puffs.splice(i, 1); E.view(); };
  E.view = () => { const s = SC[E.i], k = min(1, E.t / s.len), c = s.cam(E.t, k), t = T.now(), j = .010 * (c.shake ?? .5), kick = c.kick ? .05 * Math.exp(-max(0, E.t - c.kick) * 9) * (E.t > c.kick ? 1 : 0) : 0; E.slow = typeof s.slow === 'function' ? s.slow(E.t) : s.slow ?? 1; camera.position.copy(c.p); camera.position.x += (sin(t * 2.1) + .5 * sin(t * 5.3)) * j; camera.position.y += (sin(t * 2.7 + 1) + .5 * sin(t * 6.1)) * j + kick * sin(E.t * 62); target.copy(c.q); camera.lookAt(target); if (camera.fov !== c.fov) { camera.fov = c.fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
    T.duo = true; [T.muzzle, T.muzzle2].forEach((m, i) => { const a = shots[i]; if (!a || a.ct > T_FIRE + 3.2) { m.set(null); return; } const z = MUZ[a.gun]; m.dim = s.dim ?? .5; m.set(a, (a.ct - T_FIRE) / a.cr / (RT * E.slow), S, z[1], 3.3, z[0], z[2]); }); E.focus = c.focus || c.p.distanceTo(c.q); E.dof = c.dof ?? 1; if (U3) { U3.uFill.value.w = 0; if (s.fill && lord) { U3.uFill.value.set(lord.x, heightAt(lord.x, lord.z) + 2.1 * S, lord.z, s.fill); U3.uFillAt.value.copy(camera.position); U3.uFillAt.value.y += 2.2; } } };
  E.end = () => { if (U3) U3.uFill.value.w = 0; T.duo = false; T.muzzle.set(null); T.muzzle2.set(null); T.extraDust = null; salvo?.end(); };
  return E;
}

const DEF = {
  // 島左近：山裾を北へ回り込んだ黒田の鉄砲衆が、柵の前で指揮を執る左近を狙う
  sakon({ units, near, world }) {
    const O = [-2446, -1146], e = [-.42, -.91], G = [O[0] - 17, O[1] - 38];
    return { O, e, lead: 'sakon', clear: [[0, 0, 30], [22, 0, 26], [44, 0, 24], [8, -14, 22]], cast: [near('kuroda', 'teppo', 3, G), near('sakon', 'yari', 5, O), near('kuroda', 'yari', 4, O)], air: 'field', mix: { din: .34, roar: .30, level: 2, near: 60 },
      shots(c) {
        const { A, P, U, V, S, fy, put, go, duel, melee, puff, aimed, of, foot, gun, lord, wave } = c, G = of(0, gun).slice(0, 30), W = of(1, foot), K = of(2, foot), back = fy + PI, N = 13;
        const line = (i) => [40 + 1.1 * sin(i * 1.7) + .05 * (i - 6) ** 2, (i - 6) * 1.75 + .25 * sin(i * 2.9)];
        const row = (tm, big = []) => { for (let i = 0; i < N; i++) { const [u, v] = line(i), g = put(G[i], u, v, back + Math.atan2(v, u) * 1 + rnd(-.03, .03)); aimed(g, 'nShot', tm(i, v), big.indexOf(i)); } };
        const rear = () => { G.slice(N, N + 9).forEach((g, i) => { const v = [-11, -8.6, -.4, 1.8, 4, 6.3, 8.4, 10.6, -13][i] + rnd(-.3, .3), u = (i < 2 || i > 7 ? 45.6 : 46.6) + rnd(-.4, .8); put(g, u, v, back + rnd(-.3, .3)); A.play(g, 'teppo', { at: rnd(0, 2.4), cr: rnd(.9, 1.1), to: 4.7, hold: true }); }); };
        const field = () => { const w = W.slice(12), k = K.slice(); melee(k, w, [[-4, 13], [3, 17], [9, 14], [-11, 11], [14, 20], [-2, 23], [6, 26], [-14, 19], [17, 12], [-19, 14], [-8, 29], [12, 31]], -PI / 2); // 横では味方と黒田の槍組が打ち合っている
          k.splice(0, 26).forEach((a, i) => { const v = rnd(27, 40), u = rnd(-22, 22); put(a, u, v, fy - PI / 2, 3); a.set = 7; go(a, u, v - 8, rnd(2, 4)); }); };
        const guard = () => W.slice(0, 12).forEach((a, i) => { const w = -.35 + i * .34, R = 5.0 + (i % 3) * 1.6; put(a, -abs(cos(w)) * R - 1.5 - (i < 3 ? 3 : 0), sin(w) * R + 1, fy + PI / 2 * sin(w) * .8 + rnd(-.3, .3)); a.set = i % 3 ? 7 : 0; if (i % 4 === 1) A.play(a, 'yShout', { at: rnd(0, 1), hold: true }); else if (i % 4 === 2) A.play(a, 'yPoint', { at: rnd(0, 1), hold: true }); });
        let tc = 0; const saihai = (at) => { put(lord, 0, 0, fy + .42); A.play(lord, 'hSai', { at, cr: 1, hold: true }); };
        return [
          { len: 3.2, slow: 1, say: '黒田長政「鉄砲衆、左近を狙え！　あの男さえ倒せば崩れる！」', set() { row(() => 4.1 + rnd(-.25, .25)); rear(); field(); guard(); saihai(.2); // 半分はもう構え、残りは駆け込んで膝をつく
              [8, 9, 11, 12].forEach((i, n) => { const g = G[i], [u, v] = line(i); put(g, u + 6 + n * 1.3, v + rnd(-1, 1), back, 4.5); go(g, u, v, 4.6, back, (q) => A.play(q, 'nShot', { at: 1.6, cr: 1.25, to: 5.6, hold: true })); }); },
            cam: (t, k) => ({ p: P(mix(48.4, 47.2, k), mix(-4.9, -4.1, k), mix(2.75, 2.55, k)), q: P(0, mix(-.6, 0, k), 2.6), fov: mix(27, 22, ease(k)), focus: mix(7, 46, ease((t - 1.2) / 1.1)), dof: 1.1 }) },
          { len: 1.9, slow: .8, fill: .75, set() { field(); guard(); saihai(1.2); }, cam: (t, k) => ({ p: P(31, -1.6, 2.9), q: P(0, 0, mix(3.0, 3.1, k)), fov: mix(12.6, 11.2, k), dof: .8, shake: .8 }) },
          { len: 2.7, slow: .8, dim: .42, set() { row((i, v) => (1.15 + .60 * (i / (N - 1)) + (i ? rnd(-.05, .05) : 0)), [1, 7]); rear(); }, cam: (t, k) => ({ p: P(mix(34.6, 35.2, k), mix(-13.2, -12.5, k), 1.75), q: P(40.0, -3.5, 1.75), fov: 34, dof: .7, kick: 1.2, shake: 1 }) },
          { len: 4.5, get say() { return tc > 1.55 ? '島左近「ぐっ……！　まだだ……まだ……」' : ''; }, slow: (t) => t < .5 ? .7 : t < 2.0 ? .62 : 1, fill: .4, set() { field(); guard(); saihai(2.6); let n = 0, w = 0; const h = [sin(lord.yaw), cos(lord.yaw)], fall = [lord.x - h[0] * 3.0 - h[1] * 2.6, lord.z - h[1] * 3.0 + h[0] * 2.6];
              c.echo(0, 42, 9, .8);
              lord.act = (q, dt) => { w += dt; if (n < 1 && w > .10) { n = 1; A.play(q, 'hHit', { at: 0, cr: 1, hold: true }); q.hard = 1; } if (n < 2 && w > 1.72) { n = 2; for (let i = 0; i < 6; i++) puff(fall[0] + rnd(-1.3, 1.3), fall[1] + rnd(-1.3, 1.3), .36, 1.7); } };
              // 家臣：気づいた者から駆け寄り、四人が膝をついて抱え、残りは前へ出て囲む
              W.slice(0, 12).forEach((a, i) => { const go0 = .45 + .09 * i + rnd(0, .3), tend = i < 5, [du, dv] = [[1.7, .8], [-1.6, 1.0], [-.5, 1.6], [.75, 1.7], [-2.4, -.5], [5.2, 2.6], [5.6, 5], [3.6, 6.6], [.8, 7.4], [-2.6, 6.8], [-5.6, 4.6], [-6.6, 1.8]][i], gx = fall[0] + c.e[0] * du + c.r[0] * dv, gz = fall[1] + c.e[1] * du + c.r[1] * dv, face = atan2(fall[0] - gx, fall[1] - gz), an = i % 2 ? .5 : -.6; let s = 0;
                a.act = (q, dt) => { s += dt; if (s < go0) return; if (!q.did) { const d = hypot(gx - q.x, gz - q.z); if (q.w > 0) A.stop(q); if (d > .55) { A.goto(q, gx, gz, rnd(5.6, 6.6), d > 1.6 ? null : tend ? face : fy + an * .5); return; } q.did = 1; A.stay(q, tend ? face : fy + an * .5); if (tend) A.play(q, 'nTend', { at: 0, cr: rnd(.9, 1.15), hold: true }); else A.play(q, i % 2 ? 'yShout' : 'yGuard', { hold: true }); } }; }); },
            cam: (t, k) => (tc = t, { p: P(mix(7.4, 5.6, ease(k)), mix(-12.4, -10.2, ease(k)), mix(2.3, 3.0, k)), q: P(mix(0, -2.4, ease((t - .8) / 1.5)), mix(0, -2.0, ease((t - .8) / 1.5)), mix(3.0, 1.1, ease((t - 1.0) / 1.5))), fov: mix(31, 29, k), dof: .8, shake: 1.2 }) },
        ];
      } };
  },
  // 問鉄砲：山裾に横一列。山を見上げて撃ち、遅れて山上の陣に響く
  toi({ units, near, leadAt, heightAt, world }) {
    const M = leadAt('kobayakawa'), trees = (x, z, R) => world.treeObstacles.filter((t) => hypot(t.x - x, t.z - z) < R + t.r).length; let O = null, bs = 1e9; // 山の北の裾で、木と斜面の少ない所を選ぶ
    for (let x = -2990; x <= -2780; x += 14) for (let z = 560; z <= 720; z += 14) { const h = heightAt(x, z), s = trees(x, z, 26) * 6 + trees(x + 6, z + 40, 24) * 2 + abs(heightAt(x + 14, z) - h) * 1.2 + abs(heightAt(x - 14, z) - h) * 1.2 + abs(heightAt(x, z + 12) - h) * .8 + (world.waterAt?.(x, z) < 3 ? 30 : 0) + abs(x + 2890) * .02; if (s < bs) { bs = s; O = [x, z]; } }
    const e = [M[0] - O[0], M[1] - O[1]], dist = hypot(...e);
    return { O, e, lead: 'kobayakawa', clear: [[0, 0, 40], [dist, 0, 46]], cast: [near('ieyasu', 'teppo', 2, O), near('ieyasu', 'yari', 2, O), near('kobayakawa', 'yari', 5, M), near('kobayakawa', 'kiba', 1, M)], air: 'valley', mix: { din: 0, roar: 0, level: .4, near: 400, music: .22 },
      shots(c) {
        const { A, P, fy, put, go, aimed, of, foot, gun, horse, lord, wave, move, X } = c, G = of(0, gun), Y = of(1, foot), F = of(2, foot), H = of(3, horse), N = min(24, G.length), base = [...c.O], FIRST = 1.55, LEN = 3.4, quiet = max(.12, FIRST + dist / 340 - LEN); // 音が山の上に届く時刻（場面が替わってからの秒）
        // 山上の陣は幕に囲まれている。幕にも木にもさえぎられず、谷の側から人の顔が見える所へ構える
        const Q = c.T.curtains ?? [], loc = (x, z) => [(x - M[0]) * c.e[0] + (z - M[1]) * c.e[1], (x - M[0]) * c.r[0] + (z - M[1]) * c.r[1]], WL = Q.map((w) => [...loc(w[0], w[1]), ...loc(w[2], w[3])]).filter((w) => hypot(w[0], w[1]) < 70), sd = (a, b, c, d, x, y) => (c - a) * (y - b) - (d - b) * (x - a), cut = (a, b, x, y) => WL.some((w) => sd(a, b, x, y, w[0], w[1]) * sd(a, b, x, y, w[2], w[3]) < 0 && sd(...w, a, b) * sd(...w, x, y) < 0), gapW = (x, y) => WL.reduce((m, w) => { const dx = w[2] - w[0], dy = w[3] - w[1], t = max(0, min(1, ((x - w[0]) * dx + (y - w[1]) * dy) / (dx * dx + dy * dy || 1))); return min(m, hypot(x - w[0] - dx * t, y - w[1] - dy * t)); }, 99);
        let view = [-15, -7], vs = 1e9; for (let w = -PI; w < PI; w += .13) for (const R of [10, 12.5, 15, 18]) { const a = -cos(w) * R, b = sin(w) * R, [x, z] = [M[0] + c.e[0] * a + c.r[0] * b, M[1] + c.e[1] * a + c.r[1] * b], s = abs(w) * 1.6 + (cut(a, b, 0, 0) ? 14 : 0) + (cut(a, b, 6, 6) ? 4 : 0) + (cut(a, b, 6, -6) ? 4 : 0) + (gapW(a, b) < 2.5 ? 8 : 0) + trees(x, z, 3) * 9 + abs(heightAt(x, z) - heightAt(...M)) * .5 + abs(R - 14) * .1; if (s < vs) { vs = s; view = [a, b]; } }
        const free = (a, u, v) => gapW(u, v) > 1.3 && hypot(u - view[0], v - view[1]) > 3.4 && !(abs(u * view[1] - v * view[0]) / hypot(...view) < 1.5 && u * view[0] + v * view[1] > 0);
        return [
          { len: LEN, slow: 1, dim: .55, say: '徳川家康「松尾山へ撃ちかけよ！　金吾に決めさせろ！」', set() { move(...base);
              for (let i = 0; i < N; i++) { const v = -12.5 + i * 1.72 + .2 * sin(i * 2.3), g = put(G[i], .35 * sin(i * 1.9), v, fy + rnd(-.04, .04)); aimed(g, 'uShot', FIRST + .62 * i / (N - 1) + (i > 1 ? rnd(-.07, .07) : 0), [1, 4].indexOf(i)); }
              G.slice(N).forEach((g, i) => { put(g, -4.4 + rnd(-.5, .5), -9 + i * 2.6, fy + rnd(-.2, .2)); A.play(g, 'teppo', { at: rnd(0, 2), hold: true, to: 4.6 }); }); Y.slice(0, 26).forEach((a, i) => { put(a, -8 - (i % 2) * 2 + rnd(-.4, .4), -10 + i * 1.6, fy + rnd(-.2, .2)); a.set = 0; }); },
            cam: (t, k) => ({ p: P(mix(-5.6, -6.6, ease(k)), mix(-15.6, -16.8, ease(k)), mix(2.15, 2.5, ease(k))), q: P(30, 6.5, mix(9.5, 11, k)), fov: 46, dof: .35, kick: 1.6, shake: .8 }) },
          { len: 3.6, slow: 1, fill: .5, set() { move(...M); const hit = quiet; c.echo(max(0, quiet - .05), 330, 12, 2.4); // 撃ってから二秒あまり遅れて、山の上に届く
              put(lord, 0, 0, fy + PI * .86); { let s = 0; lord.act = (q, dt) => { s += dt; if (!q.did && s > hit + .22) { q.did = 1; A.play(q, 'hRear', { cr: 1.05, hold: false }); } }; }
              H.slice(0, 9).forEach((a, i) => { const v = [-7, 6, -12, 11, -17, 16, 3, -4, 21][i], u = [3, 4.5, 7, 8, 3, 5, 11, 12, 9][i]; if (gapW(u, v) < 2.4) return; put(a, u, v, fy + PI + rnd(-1.2, 1.2)); const w = hit + rnd(.08, .8), rear = i % 3 !== 2, back = fy + PI + rnd(-.25, .25); let s = 0; a.act = (q, dt) => { s += dt; if (!q.did && s > w) { q.did = 1; if (rear) A.play(q, 'hRear', { cr: rnd(.95, 1.2) }); else q.face = back; } }; });
              F.slice(0, 74).forEach((a, i) => { const v = -21 + (i % 25) * 1.75 + rnd(-.4, .4), rw = Math.floor(i / 25), u = [-4.5, 8.5, 14][rw] + rnd(-.8, .8); if (!free(a, u, v)) { a.ex = 0; return; } put(a, u, v, fy + (i % 5 < 2 ? 0 : i % 5 === 2 ? 1.6 : -1.3) + rnd(-.5, .5)); a.set = 0; a.up = 1; const w = hit + .10 + abs(rnd(-.75, .75)) * .9, to = fy + PI + rnd(-.28, .28); let s = 0; // 谷の側へ、一人ずつ少しずつ違う頃合いで振り向く
                a.act = (q, dt) => { s += dt; if (!q.did && s > w) { q.did = 1; A.stay(q, to); } if (q.did === 1 && s > w + .5) { q.did = 2; if (i % 4 === 0) A.play(q, 'yFlinch', { cr: 1 }); else if (i % 7 === 1) A.play(q, 'yPoint', { cr: 1 }); } }; }); },
            cam: (t, k) => ({ p: P(view[0] * mix(1.06, .94, k), view[1] * mix(1.06, .94, k), mix(3.1, 2.8, k)), q: P(1.5, .4, 2.5), fov: 40, dof: .5, shake: .7 + 1.4 * ease((t - quiet) / .3) * (1 - ease((t - 1.6) / .8)) }) },
        ];
      } };
  },
  // 先陣：霧の底で息を殺す井伊の鉄砲。最初の一斉射撃
  senjin({ units, near, mean, SIM }) {
    const foe = SIM.byId.ukita_front ?? SIM.byId.ukita, all = units('ii').filter((g) => g.role === 'teppo'), W = units('ukita').filter((g) => g.role === 'teppo' || g.role === 'yari'), m = mean(all), w = near('ukita', 'teppo', 3, m), t = mean(w.length ? w : W), O = [mix(m[0], t[0], .12), mix(m[1], t[1], .12)];
    return { O, e: [t[0] - O[0], t[1] - O[1]], fog: 1, lead: 'ii', clear: [[0, 0, 30], [6, -14, 24]], cast: [near('ii', 'teppo', 2, O), near('ii', 'yari', 2, O), near('ii', 'kiba', 1, O)], air: 'fog', mix: { din: 0, roar: 0, level: 0, near: 300, music: 0 },
      shots(c) {
        const { A, P, fy, put, aimed, of, foot, gun, horse, lord } = c, G = of(0, gun), Y = of(1, foot), H = of(2, horse), N = min(19, G.length);
        return [{ len: 5.6, slow: 1, dim: .7, set() {
            for (let i = 0; i < N; i++) { const v = -11 + i * 1.9 + .25 * sin(i * 2.7), g = put(G[i], .5 * sin(i * 1.3), v, fy + rnd(-.05, .05)); aimed(g, i % 3 === 1 ? 'nShot' : 'teppo', i < 2 ? 2.62 + i * .13 : 2.8 + .55 * i / N + rnd(-.10, .10), [2, 5].indexOf(i)); }
            put(lord, -9.5, 7, fy + .15); H.slice(0, 7).forEach((a, i) => put(a, -13 - (i % 3) * 3, -5 + i * 5.2, fy + rnd(-.2, .2))); Y.slice(0, 34).forEach((a, i) => { put(a, -5.6 - Math.floor(i / 17) * 2.2 + rnd(-.4, .4), -12 + (i % 17) * 1.9 + rnd(-.3, .3), fy + rnd(-.15, .15)); a.set = 0; a.up = 1; }); },
          cam: (t, k) => ({ p: P(mix(6.4, 5.2, k), mix(-14.6, -12.4, k), mix(1.55, 1.75, k)), q: P(mix(-.6, .6, k), 1.5, 2.0), fov: mix(33, 31, k), dof: .8, kick: 2.65, shake: .6 }) }];
      } };
  },
  // 島津：座って待つ列へ人波が押し寄せる。頭の上へ放ち、人波は左右へ割れる
  shimazu({ units, near, mean, SIM }) {
    const u = SIM.byId.shimazu, run = (SIM.flags.campGroups ?? []).map((id) => SIM.cohorts[id]).filter((g) => g?.n), m = [u.x, u.z], t = run.length ? mean(run) : [u.x + 60, u.z], L = hypot(t[0] - m[0], t[1] - m[1]) || 1, e = [(t[0] - m[0]) / L, (t[1] - m[1]) / L], O = [m[0] + e[0] * 34, m[1] + e[1] * 34], more = near('konishi', 'yari', 4, t);
    return { O, e, lead: null, clear: [[0, 0, 26], [24, 0, 34], [10, -18, 20]], cast: [near('shimazu', 'teppo', 2, O), near('shimazu', 'yari', 2, O), [...new Set([...run, ...more])].slice(0, 7)], air: 'field', mix: { din: .12, roar: .45, level: 1, near: 90 },
      shots(c) {
        const { A, P, U, V, X, fy, put, puff, aimed, of, foot, gun } = c, G = of(0, gun), Y = of(1, foot), R = of(2, (t) => t < 3 || t === 5 || t === 6).slice(0, 84), N = min(17, G.length);
        const sit = (tm, big = []) => { for (let i = 0; i < N; i++) { const v = -13.6 + i * 1.7 + .2 * sin(i * 2.1), g = put(G[i], .35 * sin(i * 1.7), v, fy + rnd(-.05, .05)); aimed(g, 'vShot', tm(i), big.indexOf(i)); }
          G.slice(N, N + 9).forEach((g, i) => { put(g, -3.4 + rnd(-.3, .3), -10 + i * 2.5, fy + rnd(-.1, .1)); A.play(g, 'zShot', { at: rnd(0, 1.5), to: 2.6, cr: .8, hold: true }); }); Y.slice(0, 26).forEach((a, i) => { put(a, -6.4 - (i % 2) * 1.8 + rnd(-.3, .3), -12 + i * 1.0, fy + rnd(-.12, .12)); A.play(a, 'nWait', { at: rnd(0, 3), cr: rnd(.8, 1.1), hold: true }); }); };
        // 逃げてくる人波。音に驚いた者から順に、足をゆるめて左右へ逸れる
        const flood = (u0, len, at) => R.forEach((a, i) => { const v = rnd(-1, 1) * 11 * (.5 + .5 * random()), u = u0 + rnd(0, len), s = v >= 0 ? 1 : -1, sp = rnd(5.0, 6.6), w = at + u * .012 + rnd(0, .55), out = 19 + rnd(0, 13); put(a, u, v, fy + PI, sp * .95); a.set = a.type === 6 ? 4 : a.type === 1 ? 1 : a.type === 2 ? 2 : 7; let t = 0;
          a.act = (q, dt) => { t += dt; const [uu, vv] = [U(q), V(q)], turn = t > w || uu < 9; if (turn && !q.did) { q.did = 1; q.slowT = t + rnd(.12, .4); if (random() < .4) puff(q.x, q.z, .3, 1.2); } if (!turn) { const [x, z] = X(uu - 20, vv + .8 * sin(uu * .2 + i)); A.goto(q, x, z, sp, null); return; } const p = vv * s < 17 ? X(max(uu - 1.5, 8 + 3 * a.w0), s * out) : X(-30, s * (out + 6)); A.goto(q, p[0], p[1], t < q.slowT ? 2.6 : sp * 1.05, null); }; });
        return [
          { len: 3.6, slow: 1, dim: .6, say: '島津義弘「陣に入れるな！　味方であろうと撃て！」', set() { sit((i) => i ? 2.05 + .5 * i / N + rnd(-.09, .09) : 2.0, [4, 7]); flood(27, 26, 2.25); }, cam: (t, k) => ({ p: P(mix(-6.4, -5.6, k), mix(-11.4, -10.2, k), mix(2.75, 2.6, k)), q: P(20, 5, 2.2), fov: 38, dof: .45, focus: mix(9, 26, ease((t - .3) / 1.2)), kick: 2.05, shake: 1 }) },
          { len: 2.7, slow: .9, set() { sit(() => -.45 - rnd(0, .6)); flood(12, 24, .02); c.echo(0, 26, 4, .55); }, cam: (t, k) => ({ p: P(mix(-10.5, -11.5, k), mix(-16.5, -17.5, k), mix(8.2, 9.2, k)), q: P(11, 2.5, .8), fov: 42, dof: .2, shake: .8 }) },
        ];
      } };
  },
};
