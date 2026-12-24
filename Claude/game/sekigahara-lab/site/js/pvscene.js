// 予告編のために作り込んだ場面。戦況はそのままに、役者だけを野に置き直して撮る（scene.js の舞台と同じ仕組み）。
// 約束：画面の右が東軍、左が西軍。勝ち負けのある場面は、右が押し、左が倒れる。流血は描かない。
// u は画面の右、v は画面の奥。カメラは v の負の側から、低い日に向かって構える
import * as THREE from 'three';
const { sin, cos, PI, max, min, random, abs, atan2, hypot } = Math, rnd = (a, b) => a + (b - a) * random(), mix = (a, b, k) => a + (b - a) * k, ease = (k) => { k = max(0, min(1, k)); return k * k * (3 - 2 * k); };
const FIELD = [-850, -220], DD = { d0: 1.50, d1: 1.55, d2: 3.60, d3: 3.10, d6: 3.40, d7: 4.30, d8: 1.55 }, HIT = { d0: 4.86, d1: 3.9, d2: 4.32, d3: 3.24, d6: 3.10, d7: 1.90, d8: 3.90 };

// 役者の組：[部隊, 兵種, 組の数]。off は日の方位からカメラの向きをずらす角度
const CAST = {
  clash: { off: -1.02, ids: [['fukushima', 'yari', 9], ['ukita', 'yari', 10], ['ii', 'kiba', 4]] },
  // 小早川の寝返り。松尾山の斜面そのものに隊列を置き直す。dir は駆け下りる向きで、画面の左へ走る
  descent: { at: [-3036, 1258], dir: [-.285, -.958], ids: [['kobayakawa', 'yari', 62], ['kobayakawa', 'kiba', 8]] },
  rout: { off: .80, ids: [['kobayakawa', 'yari', 8], ['kobayakawa', 'kiba', 4], ['otani2', 'yari', 7], ['otani', 'yari', 3]] },
};
export function pvStage(name, { T, SIM, camera, target, heightAt, sun, ids, place }) { // place は basho.js の findStage が選ぶ。本編では、部隊が実際にいる所に据える
  const A = T.agents, def = CAST[name], C = (id, role, n) => { const u = SIM.byId[id]; return (u.cohorts ?? u.parts.flatMap((p) => p.cohorts)).filter((g) => g.role === role && g.n).slice(0, n).map((g) => g.id); };
  const sets = (ids ?? def.ids).map(([id, role, n]) => C(id, role, n)); if (sets.some((s) => !s.length)) return null; const st = A.begin(sets.flat(), null, true), S = A.S(), O = place?.at ?? def.at ?? FIELD; st.x = O[0]; st.z = O[1]; st.hide = place?.hide ?? null; for (const a of st.cast) a.ex = 0;
  const of = (i, f) => st.cast.filter((a) => sets[i].includes(a.G.g.id) && f(a.type)), foot = (t) => t === 0 || t === 5 || t === 6, horse = (t) => t === 4;
  const w = def.dir ? 0 : atan2(sun.x, sun.z) + def.off, r = place?.r ?? (def.dir ? [-def.dir[0], -def.dir[1]] : [-cos(w), sin(w)]), f = place?.f ?? [r[1], -r[0]], X = (u, v) => [O[0] + r[0] * u + f[0] * v, O[1] + r[1] * u + f[1] * v], P = (u, v, h) => { const [x, z] = X(u, v); return new THREE.Vector3(x, heightAt(x, z) + h, z); };
  const U = (a) => (a.x - O[0]) * r[0] + (a.z - O[1]) * r[1], V = (a) => (a.x - O[0]) * f[0] + (a.z - O[1]) * f[1], yaw = (d) => atan2(d * r[0], d * r[1]);
  const put = (a, u, v, d, sp = 0, tw = 0) => { [a.x, a.z] = X(u, v); a.yaw = yaw(d) + tw; a.vx = sin(a.yaw) * sp; a.vz = cos(a.yaw) * sp; a.sv = a.gait = sp; a.yv = 0; a.ex = 1; a.hard = 2; a.soft = 0; a.clip = -1; a.dash = false; a.ram = false; a.brake = null; a.act = null; a.plant = false; a.mate = null; a.c = 0; a.did = false; a.up = sp > .3 ? 0 : 1; A.stop(a); A.stay(a, a.yaw); if (a.type !== 4) a.set = a.type === 6 ? 4 : 7; return a; };
  const clear = () => { for (const a of st.cast) { a.ex = 0; a.hard = 2; a.act = null; a.mate = null; A.stop(a); } };
  const run = (a, d, sp, v) => { a.act = (q) => { const [x, z] = X(U(q) + 30 * d, v); A.goto(q, x, z, sp, null); }; };
  // 一組の斬り合い。a が勝ち、b が倒れる。hit 秒（舞台の時間）後に決まる
  const duel = (a, b, u, v, k, hit, da = -1, cr = 1, at0) => { const h = DD[k] * S / 2, at = at0 ?? max(0, HIT[k] - hit * cr), sw = k === 'd0' || k === 'd1' || k === 'd3' || k === 'd8'; put(a, u - da * h, v, da); put(b, u + da * h, v, -da); a.set = sw ? 8 : 7; b.set = k === 'd0' || k === 'd1' || k === 'd8' ? 8 : 7; a.mate = b; b.mate = a; a.type5 = 1; A.play(a, k + 'A', { at, cr, hold: true }); A.play(b, k + 'B', { at, cr, hold: true }); };
  const pick = (L) => L[Math.floor(random() * L.length)], ycl = ['yThrust', 'yBeat', 'yShout', 'yThrust', 'yGuard'];
  // 奥で続く乱戦。手前の一組の後ろを人で埋める
  const melee = (E1, W1, n, v0, v1, span) => { let i = 0; for (; i < n; i++) { const a = E1[i], b = W1[i]; if (!a || !b) break; const east = random() < .62, k = pick(['d7', 'd6', 'd8', 'd3', 'd7']); duel(east ? a : b, east ? b : a, rnd(-span, span), mix(v0, v1, ((i + .5) / n) ** .8) + rnd(-.6, .6), k, rnd(-1.0, 3.2), east ? -1 : 1, rnd(.9, 1.1)); }
    for (const [L, d] of [[E1, 1], [W1, -1]]) L.slice(n).forEach((a, j) => { const v = mix(v0 - 1, v1 + 6, random()); put(a, d * (span + rnd(0, 16)), v, -d, 2); a.set = 7; const s = rnd(2, 6), stop = rnd(.2, 2); a.act = (q, dt) => { q.c += dt; const [x, z] = X(U(q) - 8 * d, v); if (q.c < stop) A.goto(q, x, z, s, null); else if (!q.did) { q.did = true; A.stay(q, yaw(-d)); if (q.type !== 6) A.play(q, pick(ycl), { at: rnd(0, 1), cr: rnd(.9, 1.2), hold: true }); } }; }); };
  const puffs = []; T.extraDust = puffs; const puff = (u, v, k, life = 1.4) => { const [x, z] = X(u, v); puffs.push({ x, z, k, t: 0, life }); };
  const G = { U, V };
  const SC = name === 'clash' ? clash() : name === 'descent' ? descent() : rout(), cutdt = (dt) => { for (let i = puffs.length - 1; i >= 0; i--) if ((puffs[i].t += dt) > puffs[i].life) puffs.splice(i, 1); };

  function clash() {
    const E1 = of(0, foot), W1 = of(1, foot), K = of(2, horse); G.n = [E1.length, W1.length, K.length];
    return [
      // 0：両軍の槍の列が、右と左から駆け寄ってぶつかる。走りはゲーム中の駆け足と同じ速さ。
      // 一斉に止めない：穂先が交わる手前で足がゆるみ、勢いを残したまま突きに入る。当たる時は人ごとにずれ、後ろは槍を寝かせたまま押し続ける
      { len: 2.4, slow: .86, set() {
        const sp = 5.4, near = 2.6, ease1 = .50, F = 40, kinds = ['d7', 'd6', 'd2', 'd3', 'd7', 'd6'], LEAD = [[-.16, .40], [.20, 1.25], [.02, .80], [.12, .55], [-.10, 1.15], [.26, .70]], /* 手前の組は、着く時と突く時を一人ずつずらす */ wave = (v) => 1.0 + .16 * sin(v * .55) + .10 * sin(v * 1.7 + 2);
        const vel = (m, tm) => mix(sp, near, ease((m.c - tm + ease1) / ease1)) * m.jog, way = (tm, jog) => (sp * (tm - ease1) + (sp + near) / 2 * ease1) * jog + near * .24;
        for (let i = 0; i < F; i++) { const a = E1[i], b = W1[i], v = -2.6 + i * 1.6 + rnd(-.3, .3), u0 = rnd(-1.6, 1.6), k = kinds[i % 6], h = DD[k] * S / 2, east = i % 5 !== 3, tm = wave(v) + (i < 6 ? LEAD[i][0] : rnd(-.16, .20)), hit = i < 6 ? LEAD[i][1] : rnd(.30, 1.3), A1 = east ? a : b, jog = rnd(.95, 1.05);
          for (const [q, s] of [[a, 1], [b, -1]]) { put(q, u0 + s * (h + way(tm, jog)), v, -s, sp); q.jog = jog; q.soft = 5; q.set = q.type === 5 && random() < .3 ? 8 : 7; q.mate = q === a ? b : a;
            q.act = (m, dt) => { m.c += dt; if (m.c < tm) { const [x, z] = X(U(m) - 20 * s, v); A.goto(m, x, z, vel(m, tm), null); return; }
              if (!m.did) { m.did = true; m.x0 = U(m) - (u0 + s * h); m.v0 = V(m) - v; m.yaw = yaw(-s); A.stay(m, m.yaw); m.set = (k === 'd0' || k === 'd1' || (k === 'd3' && m === A1)) ? 8 : 7; A.play(m, k + (m === A1 ? 'A' : 'B'), { at: max(0, HIT[k] - hit), cr: 1, hold: true }); if (s > 0) puff(u0, v, .35, 2.0); }
              const e = Math.exp(-(m.c - tm) / .24); [m.x, m.z] = X(u0 + s * h + m.x0 * e, v + m.v0 * e); m.vx = m.vz = 0; }; } }
        for (const [L, s] of [[E1, 1], [W1, -1]]) L.slice(F).forEach((q, j) => { const row = 1 + Math.floor(j / F), v = -3.2 + (j % F) * 1.6 + rnd(-.6, .6), gap = 4.6 + row * 2.0 + rnd(-.7, .7), tm = wave(v) + .10 * row + rnd(-.1, .3), jog = rnd(.92, 1.05), press = rnd(.5, 1.1), act = random() < .45 ? rnd(.25, 1.3) : 99; put(q, s * (gap + way(tm, jog)), v, -s, sp); q.jog = jog; q.soft = 4;
          q.act = (m, dt) => { m.c += dt; if (m.did) return; const [x, z] = X(U(m) - 20 * s, v), u = m.c - tm; if (u > act && m.type !== 6) { m.did = true; A.stay(m, yaw(-s)); A.play(m, random() < .7 ? 'yThrust' : 'yGuard', { at: rnd(0, .3), cr: rnd(.9, 1.15), hold: true }); return; } A.goto(m, x, z, u < 0 ? vel(m, tm) : mix(near, press, ease(u / .7)) * jog, null); }; }); },
        cam: (t, k) => ({ p: P(mix(-1.2, .8, k), mix(-17.5, -10.5, ease(k * 1.05)), mix(3.3, 2.1, k)), q: P(0, 9, 1.9), fov: 36, dof: .25, shake: 1.5 + 4 * ease((t - .9) / .3) * (1 - ease((t - 1.5) / .6)) }) },
      // 1：騎馬。初めて馬が出るので、全力で駆けさせる
      { len: 1.2, slow: .8, set() { K.slice(0, 26).forEach((a, i) => { const v = i === 0 ? 0 : (i % 6) * 2.3 + rnd(-.3, .3), u = 6 + Math.floor(i / 6) * 5.2 + (i % 6) * 1.7 + rnd(-1, 1); put(a, i === 0 ? 5 : u + 2, v, -1, 14.5); a.dash = a.ram = true; run(a, -1, rnd(14, 15), v); }); E1.slice(0, 70).forEach((a, i) => { const v = 17 + rnd(0, 22); put(a, rnd(-30, 50), v, -1, 7); run(a, -1, rnd(6.5, 8), v); }); },
        cam: (t, k) => { const u = U(K[0]); return { p: P(u - 6.4 - 1.2 * k, -6.6, 1.15), q: P(u + 1.4, 1.2, 2.5), fov: 38, dof: .5, shake: 4 }; } },
      // 2：槍の間。突いて倒す一組は乱戦の中の一つ。手前にも左右にも別の組を置き、倒れた者に寄る前に次へ移る
      { len: 2.4, slow: 1, set() { const e = E1.find((a) => a.type === 0), b = W1.find((a) => a.type === 0), E = E1.filter((a) => a !== e), W = W1.filter((a) => a !== b); let n = 0;
          duel(e, b, 1.2, 0, 'd7', 0, -1, 1, .82); b.act = (q) => { if (n < 1 && q.ct > 2.56) { n = 1; for (let i = 0; i < 5; i++) puff(U(q) - 2.0 + rnd(-1.1, 1.1), rnd(-.7, .7), .34, 1.7); } };
          // [横, 奥, 型, 決まる秒, 勝つ側（1＝東）]
          for (const [u, v, k, hit, da] of [[-5.6, -1.9, 'd8', 1.7, 1], [6.9, -.6, 'd8', .7, 1], [-4.6, 3.0, 'd3', .6, 1], [8.0, 3.6, 'd7', 1.6, -1], [-10.5, 2.2, 'd7', .3, 1], [13.6, 2.4, 'd6', .5, 1], [2.6, 4.6, 'd6', 1.5, 1], [-1.6, 7.2, 'd8', 2.0, -1], [6.2, 7.4, 'd7', .9, 1], [-7.6, 6.2, 'd6', 1.2, 1]]) { const p = E.shift(), q = W.shift(); if (p && q) duel(da > 0 ? p : q, da > 0 ? q : p, u, v, k, hit, -da, rnd(.95, 1.05)); }
          // 奥を槍を構えて駆け抜ける新手
          E.splice(0, 9).forEach((a, i) => { const v = 5.6 + (i % 3) * 1.6 + rnd(-.3, .3); put(a, 7 + i * 2.3 + rnd(-.8, .8), v, -1, 5); run(a, -1, rnd(4.6, 5.8), v); });
          for (let i = 0; i < 9; i++) { const p = E.shift(), q = W.shift(), u = -15 + i * 3.9 + rnd(-1, 1); if (p && q) duel(i % 4 === 2 ? q : p, i % 4 === 2 ? p : q, u, rnd(4.6, 9.5), pick(['d7', 'd6', 'd3', 'd8']), rnd(-.4, 2.6), i % 4 === 2 ? 1 : -1); }
          melee(E, W, 44, 10, 44, 16); },
        cam: (t, k) => ({ p: P(mix(3.4, 1.6, k), mix(-11.6, -10.8, k), mix(3.0, 2.7, k)), q: P(mix(.6, -.5, k), 2, 1.7), fov: 38, dof: .3, clear: 14, shake: 2.5 }) },
    ];
  }

  function descent() {
    const I = of(0, foot), K = of(1, horse), order = [...new Set(I.map((a) => a.G.g.id))]; G.n = [I.length, K.length]; const near = new Set(order.slice(0, 16)); st.lod = (id) => (E.i === 0 && near.has(id) ? 0 : 1);
    const go = (a, sp, tm, v, ramp = 0) => { a.act = (q, dt) => { q.c += dt; if (q.c < tm) return; const [x, z] = X(U(q) - 30, v + .8 * sin(U(q) * .12 + v)); A.goto(q, x, z, ramp ? sp * (.22 + .78 * ease((q.c - tm) / ramp)) : sp, null); }; };
    return [
      // 0：槍を立てて待っていた隊列が、前の列から槍を伏せて駆け出す。動き出しは波になって坂の上へ伝わり、カメラは先頭と一緒に下る
      { len: 2.1, slow: 1, set() { const W = 26; I.forEach((a, i) => { const row = Math.floor(i / W), v = -5 + (i % W) * 1.75 + rnd(-.3, .3), u = row * 1.95 + rnd(-.35, .35); put(a, u, v, -1); a.set = a.type === 6 ? 4 : 0; a.ph = rnd(0, 1); const z = random(), early = z < .34 - row * .02, late = z > .74, tm = early ? 0 : late ? rnd(.95, 1.9) : rnd(.12, .95) + row * .03; /* もう駆けている者、続く者、出遅れる者を混ぜる。揃って走り出させない */ if (early) { put(a, u - rnd(0, 1.6), v, -1, rnd(1.6, 5.6)); a.set = a.type === 6 ? 4 : 0; a.up = 1; } else a.yaw += rnd(-.35, .35); go(a, rnd(5.6, 8.4), tm, v, early ? .01 : rnd(.35, 1.7)); a.ut0 = rnd(.55, 2.6) + row * .06; const f0 = a.act; a.act = (q, dt) => { if (q.c < .05 || (q.sv < .5 && hypot(q.vx, q.vz) < .5)) q.ut = q.ut0; f0(q, dt); }; }); K.forEach((a, i) => { const v = 44 + (i % 8) * 2.6, u = Math.floor(i / 8) * 5 + rnd(-1, 1); put(a, u, v, -1); go(a, rnd(9, 11), .3 + rnd(0, .4), v); }); },
        cam: (t, k) => { const x = -6.2 * max(0, t - .55) ** 1.25; return { p: P(-9.5 + x, -10.0, 4.3), q: P(3.0 + x * .92, 3.5, mix(1.9, 1.3, k)), fov: 40, dof: .3, clear: 16, shake: 1 + 1.5 * ease((t - .5) / .8) }; } },
      // 1：先頭の騎馬が、坂を加速しながら駆け下りてくる。徒の駆け出しから、次の騎馬の突入へつなぐ。カメラは前を下りながら追い抜かれる
      { len: 1.5, slow: 1, set() { K.forEach((a, i) => { const j = i - 1, row = Math.floor(j / 9), v = i ? (j % 9 - 3) * 3.0 + rnd(-.7, .7) : 0, u = i ? 2.5 + abs(v) * .42 + row * 6.0 + rnd(-1.4, 1.4) : 0; if (i > 72) { a.ex = 0; return; } put(a, u, v, -1, 8.5 + rnd(-.6, .6)); a.dash = a.ram = true; go(a, i ? rnd(14.5, 16.5) : 16, 0, v); }); I.forEach((a) => { const u = 26 + rnd(0, 62), v = rnd(-16, 58); put(a, u, v, -1, 7.4); a.set = a.type === 6 ? 4 : 0; a.up = random() < .5 ? 1 : random(); a.ut = rnd(0, 2.2); a.ur = rnd(.8, 1.5); go(a, rnd(6.8, 8.4), 0, v); }); },
        cam: (t, k) => { const x = -11.5 - 6.2 * t - .8 * t * t; return { p: P(x, mix(-8.0, -7.6, k), mix(3.6, 2.7, k)), q: P(x + 11, 3.0, mix(2.9, 2.8, k)), fov: 40, dof: .25, clear: 8, shake: 3 + 5 * k }; } },
    ];
  }

  function rout() {
    const E1 = of(0, foot), K = of(1, horse), W1 = [...of(2, foot), ...of(3, foot)]; G.n = [E1.length, K.length, W1.length];
    const ways = [['d7B', 1.94], ['d8B', 3.94], ['d6B', 3.10], ['dShot', .02], ['d3B', 3.30]];
    // 倒れる：馬や槍が届いたら、その場から崩れ落ちる
    const fall = (q, d = -1) => { q.did = true; const [c, at] = pick(ways); q.yaw = yaw(-d) + rnd(-.5, .5); q.set = c === 'd8B' ? 8 : 7; A.stay(q, q.yaw); A.play(q, q.type === 6 ? 'dNob' : c, { at: q.type === 6 ? q.nAt ?? .02 : at, cr: q.type === 6 ? 1.15 : rnd(.95, 1.2), hold: true }); puff(U(q), V(q), .35, 1.4); };
    const lying = (q, u, v) => { put(q, u, v, 1, 0, rnd(-1.4, 1.4)); const [c] = pick(ways); q.set = 7; A.play(q, c, { at: c === 'dShot' ? 3.9 : 7.9, cr: 0, hold: true }); };
    const flee = (q, v, sp) => { q.did = true; A.stop(q); const s = sp ?? rnd(6.5, 8.5); q.act = (m) => { const [x, z] = X(U(m) - 30, v + rnd(-.2, .2)); A.goto(m, x, z, s, null); }; };
    const chargers = (u, v0, v1, n, m) => { K.slice(0, n).forEach((a, i) => { const v = mix(v0, v1, (i + .5) / n) + rnd(-.6, .6); put(a, u + rnd(0, 7) + (i % 2) * 5, v, -1, 13.5); a.dash = a.ram = true; run(a, -1, rnd(12.5, 14), v); }); E1.slice(0, m).forEach((a) => { const v = rnd(v0 - 2, v1 + 8); put(a, u + 9 + rnd(0, 22), v, -1, 8); run(a, -1, rnd(7.4, 8.8), v); }); };
    const reach = (q, R = 2.6) => K.some((k) => k.ex > .5 && hypot(k.x - q.x, k.z - q.z) < R + 1.6) || E1.some((k) => k.ex > .5 && hypot(k.x - q.x, k.z - q.z) < R);
    const stand = (n, u0, u1, v0, v1, pf) => W1.slice(0, n).forEach((q) => { const v = rnd(v0, v1); put(q, rnd(u0, u1), v, 1, 0, rnd(-.2, .2)); if (q.type !== 6) A.play(q, pick(['yWary', 'yGuard', 'yShout']), { at: rnd(0, 2), cr: rnd(.9, 1.1), hold: true }); q.act = (m) => { if (m.did) return; if (reach(m)) { if (random() < pf) fall(m); else flee(m, v); } }; });
    return [
      // 0：右から騎馬と槍の波が、左の列へ突っ込む
      { len: 2.4, slow: (t) => t < .7 ? .9 : t < 1.7 ? .45 : .8, set() { stand(210, -17, 2.0, -3.4, 40, .84); chargers(10.5, -3.0, 30, 24, 190); },
        cam: (t, k) => ({ p: P(mix(-2, -5.5, k), mix(-15.5, -13, k), mix(3.4, 2.8, k)), q: P(mix(.6, -3.6, k), 6, 1.8), fov: 38, dof: .3, shake: t > .6 ? 6 : 2 }) },
      // 1：崩れの中へ。踏みとどまる者、討たれる者、逃げる者、追い越していく騎馬を一枚に。二人だけを大きく見せない
      { len: 1.2, slow: .95, set() { const E = E1.filter((a) => a.type !== 6), W = W1.filter((a) => a.type !== 6), FE = E1.filter((a) => a.type === 6), FW = W1.filter((a) => a.type === 6);
          // [横, 奥, 型, 決まる秒, 勝つ側（1＝東）]
          for (const [u, v, k, hit, da] of [[.8, .4, 'd3', .50, 1], [-5.2, -1.5, 'd8', .85, 1], [6.6, -.9, 'd6', .25, 1], [-3.4, 3.6, 'd7', .70, 1], [4.4, 4.4, 'd8', 1.25, -1], [9.8, 2.8, 'd7', .95, 1], [-9.4, 2.4, 'd6', .35, 1], [.4, 7.6, 'd7', .30, 1]]) { const p = E.shift(), q = W.shift(); if (p && q) duel(da > 0 ? p : q, da > 0 ? q : p, u, v, k, hit, -da, rnd(.95, 1.05)); }
          W.slice(0, 74).forEach((q, i) => { const back = i % 5 < 2, v = i < 7 ? rnd(-3.2, 1.5) : 2.2 + rnd(0, 30); if (back) lying(q, rnd(-15, 12), v); else { put(q, i < 7 ? rnd(-9, -2.5) : rnd(-16, 9), v, -1, 7); flee(q, v); } });
          FW.slice(0, 8).forEach((q, i) => { const v = 3.4 + i * 2.7; put(q, rnd(-8, 5), v, -1, 6.6); if (i === 1) { q.nAt = .02; q.act = (o, dt) => { o.c += dt; if (!o.did && o.c > .25) fall(o); }; } else flee(q, v); });
          E.slice(0, 96).forEach((a, i) => { const v = 2.6 + rnd(0, 34); put(a, i < 10 ? rnd(-7, 6) : rnd(5, 30), v, -1, 7.5); run(a, -1, rnd(6.4, 8.2), v); }); FE.slice(0, 10).forEach((a) => { const v = 5 + rnd(0, 24); put(a, rnd(2, 20), v, -1, 7); run(a, -1, rnd(6.6, 7.6), v); });
          K.slice(0, 14).forEach((a, i) => { const v = 5.4 + i * 2.0 + rnd(-.5, .5); put(a, 3 + (i % 3) * 5 + rnd(0, 4), v, -1, 12.5); a.dash = a.ram = true; run(a, -1, rnd(12, 13.5), v); }); },
        cam: (t, k) => ({ p: P(mix(1.4, -1.0, k), mix(-11.8, -11.0, k), mix(2.9, 2.6, k)), q: P(mix(.4, -1.8, k), 2, 1.7), fov: 38, dof: .3, clear: 12, shake: 3 }) },
      // 2：旗が倒れる
      { len: 1.2, slow: .8, set() { const B = W1.filter((a) => a.type === 6), rest = W1.filter((a) => a.type !== 6); B.slice(0, 5).forEach((q, i) => { put(q, [0, -3.6, 3.2, -7, 6][i], [0, 5.5, 8, 11, 14][i], 1); const tm = [0, .40, .10, .6, .8][i]; q.nAt = i ? .02 : .30; q.act = (m, dt) => { m.c += dt; if (!m.did && m.c > tm) fall(m); }; }); rest.slice(0, 60).forEach((q, i) => { const v = 3 + rnd(0, 26); if (i % 3 === 0) lying(q, rnd(-12, 9), v - 1.5); else { put(q, rnd(-6, 9), v, -1, 7.5); flee(q, v); } }); chargers(7, 6, 30, 12, 80); },
        cam: (t, k) => ({ p: P(mix(1.0, .6, k), -8.2, 1.5), q: P(.6, 0, mix(3.0, 1.7, ease(k * 1.2))), fov: 46, dof: .5, shake: 2 }) },
      // 3：引いて、総崩れ。左へ逃げる群れと、右から追う波。野には倒れた兵
      { len: 2.4, slow: .85, set() { W1.forEach((q, i) => { if (i % 5 < 2) lying(q, rnd(-26, 24), rnd(-12, 34)); else { const v = rnd(-6, 60); put(q, rnd(-34, 2) - v * .1, v, -1, 7.5); flee(q, v); } }); K.forEach((a) => { const v = rnd(-4, 56); put(a, rnd(10, 34), v, -1, 12); a.dash = a.ram = true; run(a, -1, rnd(11.5, 13.5), v); }); E1.forEach((a) => { const v = rnd(-7, 66); put(a, rnd(8, 58), v, -1, 7.5); run(a, -1, rnd(7, 8.6), v); }); },
        cam: (t, k) => ({ p: P(mix(-2, -7, k), mix(-27, -24, k), mix(9.5, 12.5, k)), q: P(mix(-1, -6, k), 14, 0), fov: 46, dof: 0, shake: 1 }) },
    ];
  }

  const E = { st, S: SC, G, i: -1, t: 0, slow: 1, dof: 1, focus: 0, done: false, stage: O };
  G.E = E; E.cut = (i) => { clear(); puffs.length = 0; E.i = i; E.t = 0; SC[i].set(); E.fresh = true; };
  E.step = (dt) => { E.t = min(E.t + dt, SC[E.i].len); cutdt(dt * E.slow); E.view(); };
  E.view = () => { const s = SC[E.i], k = min(1, E.t / s.len), c = s.cam(E.t, k), t = T.now(), j = .006 * (c.shake ?? .5); E.slow = typeof s.slow === 'function' ? s.slow(E.t) : s.slow ?? 1; camera.position.copy(c.p); camera.position.x += (sin(t * 13.1) + .5 * sin(t * 29.3)) * j; camera.position.y += (sin(t * 15.7 + 1) + .5 * sin(t * 33.1)) * j; target.copy(c.q); camera.lookAt(target); if (camera.fov !== c.fov) { camera.fov = c.fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(); E.focus = c.focus || c.p.distanceTo(c.q); E.dof = c.dof ?? 1; E.clear = c.clear ?? 6; };
  E.end = () => { T.extraDust = null; };
  return E;
}
