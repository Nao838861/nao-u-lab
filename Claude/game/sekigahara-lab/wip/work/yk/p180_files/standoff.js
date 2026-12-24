// ───── 大谷の備えと、そこへ寄せる小早川勢の見せ方 ─────
// 大谷が松尾山の側へ前もって築いておいた空堀と柵。向きと位置は、寝返りの後に両軍が出会う所に合わせてある。
const OTANI_WORKS = { x: -3317, z: 159, fx: .2421, fz: .9703, half: 88, arc: 360, outer: 8.4 };
// 兵数・士気・勝敗の計算は変えない。計算上の位置を calc にしまい、組を描く位置だけを備えに合わせて置き直す。
// 計算の1刻みの間だけ元の位置へ戻すので、崩れる時刻や出来事の順番は、この見せ方が有っても無くても同じになる。
const Standoff = (() => {
  const { x: X0, z: Z0, fx, fz, arc: C } = OTANI_WORKS, tx = -fz, tz = fx, { min, max, abs, hypot, floor, atan2, sin, cos, sign } = Math;
  const clamp = (v, a, b) => max(a, min(b, v)), ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, hash = (n) => { const s = sin(n * 127.1 + 311.7) * 43758.5453; return s - floor(s); };
  // a は柵に沿った横（東が負）、k は柵からの距離（松尾山の側が正）。弧は遠くへ行くほど真っすぐに戻す
  const bow = (a, k) => min(a * a, 10800) / C * clamp(1 - (k - 60) / 90, 0, 1), at = (a, k) => { const y = k - bow(a, k); return [X0 + fx * y + tx * a, Z0 + fz * y + tz * a]; };
  const along = (x, z) => (x - X0) * tx + (z - Z0) * tz, out = (x, z) => (x - X0) * fx + (z - Z0) * fz, look = (a, s) => { const m = 2 * clamp(a, -100, 100) / C; return atan2((fx + tx * m) * s, (fz + tz * m) * s); };
  const GATE = [-84.6, -39.6, 5.4, 50.4], LANE = [-69, -23, 23, 69], ORDER = [2, 1, 3], FLANK = ['wakisaka', 'kutsuki', 'akaza'], KEY = ['x', 'z', 'px', 'pz', 'yaw', 'prevYaw', 'rankYaw', 'prevRankYaw', 'phase', 'contactWith'];
  const swap = (o) => { const c = o.calc, x = o.x, z = o.z; o.x = c.x; o.z = c.z; c.x = x; c.z = z; };
  // 組の位置の入れ替え。毎刻み400組余りに行うので、項目を並べて書く
  const trade = (g) => { const c = g.calc; let v = g.x; g.x = c.x; c.x = v; v = g.z; g.z = c.z; c.z = v; v = g.px; g.px = c.px; c.px = v; v = g.pz; g.pz = c.pz; c.pz = v; v = g.yaw; g.yaw = c.yaw; c.yaw = v; v = g.prevYaw; g.prevYaw = c.prevYaw; c.prevYaw = v; v = g.rankYaw; g.rankYaw = c.rankYaw; c.rankYaw = v; v = g.prevRankYaw; g.prevRankYaw = c.prevRankYaw; c.prevRankYaw = v; v = g.phase; g.phase = c.phase; c.phase = v; v = g.contactWith; g.contactWith = c.contactWith; c.contactWith = v; };
  const cast = (S) => ['otani', 'kobayakawa', ...FLANK].map((id) => S.byId[id]).filter((u) => u?.calc);
  /** 計算の前に、組の位置を計算上の位置へ戻す */
  function begin(S) { if (S.show) for (const u of cast(S)) { swap(u); for (const g of u.cohorts) if (g.calc) trade(g); } }
  function enter(u, seat) { u.calc = { x: u.x, z: u.z }; for (const g of u.cohorts) { g.calc = { seat: seat?.get(g) ?? null }; for (const k of KEY) g.calc[k] = g[k]; } }
  function leave(u) { delete u.calc; for (const g of u.cohorts) { delete g.calc; delete g.ease; delete g.post; } }
  // 持ち場の表に、近い組から順に割り当てる。前後の並びを保つので、すれ違いは少ない
  function seats(u, list, front) {
    const map = new Map(), kind = (g) => g.band === 'honjin' ? 'honjin' : g.role;
    for (const role of ['teppo', 'yumi', 'yari', 'honjin', 'kiba', 'nimotsu']) {
      const G = u.cohorts.filter((g) => kind(g) === role).sort((p, q) => front * (out(p.x, p.z) - out(q.x, q.z)) || p.id - q.id), L = list.filter((s) => s.role === role);
      for (let i = 0; i < L.length && i < G.length;) { let j = i; while (j < L.length && L[j].row === L[i].row) j++; const g = G.slice(i, j).sort((p, q) => along(p.x, p.z) - along(q.x, q.z)), s = L.slice(i, i + g.length).sort((p, q) => p.a - q.a); g.forEach((v, n) => map.set(v, s[n])); i = j; }
      for (let i = L.length; i < G.length; i++) map.set(G[i], { role, row: 99, a: (hash(i * 3.7) - .5) * 240, k: 345 + (i - L.length) * 3 });
    }
    return map;
  }
  // 小早川：先手は柵の前の四つの寄せ口、その後ろに二の手、残りは坂に詰まった備の群れ
  function crowdSeats() {
    const L = [], put = (role, row, a, k, o) => L.push({ role, row, a, k, ...o });
    LANE.forEach((c, i) => { const f = (role, x, y) => put(role, 0, c + x, y, { lane: i, wave: 0 });
      f('yari', -14, 0); f('yari', -1, 1.5); f('teppo', 13.5, 3); f('yumi', 12.5, 13); f('yari', -13, 10.5); f('yari', 0, 12); f('honjin', -8, 22); f('honjin', 6.5, 23.5); });
    LANE.forEach((c, i) => { const s = (hash(i + 5) - .5) * 12, f = (role, x, y) => put(role, 1, c * 1.16 + s + x, y, { lane: i, wave: 1 });
      f('teppo', -9, 0); f('yumi', 8, 1.5); f('yari', -13, 10); f('yari', 0, 9); f('yari', 13, 11); f('yari', -6, 19); f('honjin', 7, 20); f('honjin', 0, 29); });
    for (let n = 0; n < 31; n++) { const r = floor(n / 7), q = n % 7, h = (j) => hash(n * 7.13 + j) - .5, c = (q - 3 + (r % 2 ? .35 : -.1)) * (45 - r * 1.5) + h(1) * 15, y = 128 + r * 49 + h(2) * 19 - (abs(q - 3) < 1.5 ? 7 : 0), w = h(3) * .5, f = (role, x, b) => put(role, 2 + r, c + x * cos(w) - b * sin(w), y + x * sin(w) + b * cos(w), { tilt: w });
      f('teppo', -8, 0); f('yumi', 8, 0); f('yari', -7, 9); f('yari', 6, 8.5); f('yari', -6, 17); f('yari', 7, 17.5); f('honjin', -7, 26); f('honjin', 6, 26); f('kiba', 0, 38); }
    for (let n = 0; n < 8; n++) put('kiba', 8, (n - 3.5) * 34, 372 + hash(n) * 14); for (let n = 0; n < 39; n++) put('nimotsu', 9, (n % 13 - 6) * 23 + hash(n) * 7, 398 + floor(n / 13) * 14 + hash(n + 50) * 5);
    return L;
  }
  // 大谷：口の内に槍、その間の柵ぎわに鉄砲と弓、吉継のまわりに旗本
  const CAMP = [['yari', 0, -84.6, -7.5, { gate: 0 }], ['yari', 0, -39.6, -7.5, { gate: 1 }], ['yari', 0, 5.4, -7.5, { gate: 2 }], ['yari', 0, 50.4, -7.5, { gate: 3 }], ['yumi', 0, -64, -6.5], ['teppo', 0, -18, -6], ['teppo', 0, 28, -6], ['yumi', 0, 71, -6.5], ['yari', 1, -28, -19, { back: 1 }], ['yari', 1, 38, -19, { back: 3 }], ['honjin', 1, -15, -26], ['honjin', 1, 15, -26], ['honjin', 1, -9, -38], ['honjin', 1, 9, -38], ['kiba', 1, -58, -27], ['kiba', 1, 66, -26]].map(([role, row, a, k, o]) => ({ role, row, a, k, ...o }));

  // 一組を (x, z) へ運ぶ。lim はこの刻みに歩ける長さ
  function walk(g, x, z, yaw, lim) {
    const ex = x - g.x, ez = z - g.z, d = hypot(ex, ez), q = d > lim ? lim / d : 1; g.px = g.x; g.pz = g.z; g.prevYaw = g.yaw; g.prevRankYaw = g.rankYaw; if (d < 1e-6 && abs(yaw - g.yaw) < 1e-4) return 0; g.x += ex * q; g.z += ez * q;
    const want = d > 9 ? atan2(ex, ez) : yaw, w = atan2(sin(want - g.yaw), cos(want - g.yaw)); g.yaw += clamp(w, -.65, .65);
    const r = yaw - g.rankYaw, m = min(d, lim) * .055; g.rankYaw += clamp(atan2(sin(2 * r), cos(2 * r)) / 2, -m, m); return d;
  }
  const slide = (u, x, z, lim) => { const ex = x - u.x, ez = z - u.z, d = hypot(ex, ez), q = d > lim ? lim / d : 1; u.x += ex * q; u.z += ez * q; };
  /** 計算の後に、描く位置を進める */
  function end(S, dt) {
    const { otani: o, kobayakawa: K } = S.byId, F = S.flags; if (!F.betrayT) return; const on = S.t >= F.betrayT + 240 /* 予告編が使う12:08台には掛けない */ && !isBroken(o) && !isBroken(K) && K.side === 'E' && !S.fired.has('four_loyal');
    if (!on && !S.show) return; if (on && !S.show && F.standoffDone) return;
    if (!S.show) { S.show = { c: 0, last: null, shift: clamp(out(K.x, K.z) - 175, 0, 1600), flank: 0, sally: -1 }; enter(o, seats(o, CAMP, -1)); enter(K, seats(K, crowdSeats(), 1)); } else for (const u of cast(S)) { swap(u); for (const g of u.cohorts) if (g.calc) trade(g); }
    const V = S.show, beat = S.beat ?? null, dc = beat === null || V.last === null ? dt * .45 : clamp(beat - V.last, 0, 1.5); V.last = beat; V.c += dc;
    if (!on) { // 大谷が崩れたら、計算上の位置へ歩いて戻す
      F.standoffDone = 1; let left = 0;
      const settle = (u) => { swap(u); for (const g of u.cohorts) if (g.calc) trade(g); leave(u); };
      for (const u of cast(S)) { if (isBroken(u)) { if (u.routView || u.status === 'gone') settle(u); else left++; continue; } // 崩れた隊は、描いていた場所から走り出す（main.js の routOrigin）
        slide(u, u.calc.x, u.calc.z, 3.4 * dt); let far = hypot(u.x - u.calc.x, u.z - u.calc.z); for (const g of u.cohorts) { const c = g.calc; if (!g.n) continue; g.phase = c.phase; g.contactWith = c.contactWith; delete g.ease; delete g.post; far = max(far, walk(g, c.x, c.z, c.yaw, 3.1 * dt)); } if (far <= 3.1 * dt) settle(u); else left++; }
      if (!left) delete S.show; return; }
    // 小早川の本隊。計算では手前で止まるが、備えに当たるまで同じ速さで下りてくる
    const near = V.shift < 40; V.shift = max(0, V.shift - 1.4 * dt); if (!V.shift) V.at ??= S.t; const kc = at(0, 178 + V.shift), oy = out(o.calc.x, o.calc.z), dk = clamp(oy + 26, -240, 0), kx = kc[0] - K.calc.x, kz = kc[1] - K.calc.z; slide(K, kc[0], kc[1], 2.2 * dt);
    const four = S.fired.has('rule:four'); if (four && !V.flank && FLANK.some((id) => { const u = S.byId[id]; return u.side === 'E' && !isBroken(u) && hypot(u.x - o.calc.x, u.z - o.calc.z) < 185; })) V.flank = 1;
    // 打って出る：計算で押し返している間は三つの口から。その合間にも、口を替えて短く出る
    const wave = S.fired.has('rule:otani_counter_2') ? 2 : S.fired.has('rule:otani_counter_1') ? 1 : 0, big = wave && !S.fired.has('rule:kobaya_return_' + wave), t0 = V.c % 54, sally = near && !V.flank && dk > -6 && t0 > 8 && t0 < 40 ? ORDER[floor(V.c / 54) % 3] : -1, goes = (j) => (big ? j > 0 : j === sally);
    const outK = 20, foeK = 30.5, act = near && dk > -40;
    // 寄せ手の間合い。寄せては撃ちすくめられ、下がって立て直す。口ごとに拍をずらす
    const stand = (i, h) => { if (goes(i)) return 47; const T = 39 + i * 4.5, q = ((V.c + i * 13.7 + h * 8) % T) / T; let k = q < .46 ? 13.6 : 35; if (V.flank && i === 0) k = 58; else if (V.flank) k = q < .6 ? 13.6 : 27; return k; };
    const pair = (E, w, a, k, s) => { // 口の外で組み合う二組
      const [mx, mz] = [E, w].reduce((m, g) => [m[0] + g.x / 2, m[1] + g.z / 2], [0, 0]), [x, z] = at(a, k); if (hypot(E.x - w.x, E.z - w.z) < 15.5 && hypot(mx - x, mz - z) < 9) { E.phase = w.phase = 'contact'; E.contactWith = w.id; w.contactWith = E.id; delete E.ease; delete w.ease; return true; } return s; };
    const fire = [], hot = {}, form = ease(-118, -45, dk);
    for (const g of o.cohorts) { if (!g.n) continue; const s = g.calc.seat; if (!s) continue; let a = s.a, k = s.k, lim = 2.3 * dc, yaw; const j = s.gate;
      if (act && j !== undefined && goes(j)) { k = outK; lim = 2.7 * dc; } if (act && big && s.back) { a = GATE[s.back]; k = -8; }
      if (V.flank && act) { if (j === 0) { a = -92; k = -1; } else if (s.back === 1) { a = -92; k = -20; } else if (s.role === 'yumi' && s.a < 0) { a = -70; k = -14; } else if (s.role === 'kiba' && s.a < 0) { a = -66; k = -38; } } if (dk < 0) k += dk;
      yaw = look(a, 1); let [x, z] = at(a, k); if (form < 1) { x = o.x + (g.calc.x - o.calc.x) * (1 - form) + (x - o.x) * form; z = o.z + (g.calc.z - o.calc.z) * (1 - form) + (z - o.z) * form; } if (V.flank && act && a <= -90) yaw = atan2(-tx, -tz);
      const d = hypot(x - g.x, z - g.z); if (d > 34 || !near || dk < -6) lim = max(lim, 1.35 * dt); const m = walk(g, x, z, yaw, lim); g.contactWith = undefined; g.post = 1; g.ease = .3; g.phase = m > 2 ? 'march' : near ? (s.role === 'yumi' ? 'contact' : 'march') : 'hold';
      if (j !== undefined) hot['o' + j] = g; if (s.back === 1) hot.b = g; if (near && (s.role === 'teppo' || s.role === 'yumi') && m < 5) fire.push(g); }
    o.shooters.length = 0; o.shooters.push(...fire); { const [x, z] = at(0, -27 + dk); slide(o, form < 1 ? o.calc.x : x, form < 1 ? o.calc.z : z, 1.5 * dt); }
    const shot = [], still = !V.shift && dk === 0 && S.t > V.at + 400; // 後ろの備は、着いてからは行き先が変わる時だけ計算する
    for (const g of K.cohorts) { if (!g.n) continue; const s = g.calc.seat; if (!s) continue; const h = s.h ??= hash(g.id * .37), j = s.j ??= hash(g.id * .91), lane = s.lane; let a = s.a, k = s.k, lim, yaw, x, z;
      if (lane !== undefined) { const f = stand(lane, h); a += (h - .5) * 9; if (s.wave) k += 74 + (j - .5) * 12 + (f < 20 ? -5 : f > 45 ? 9 : 0); else k += f + (s.k ? (j - .3) * 7 : 0); lim = (f < 20 ? 2.1 : 2.8) * (.88 + .24 * h) * dc; if (!s.wave && s.role === 'yari' && s.k === 0 && act && goes(lane)) { a = GATE[lane]; k = foeK; } if (dk < 0) { k += dk * (s.wave ? .8 : 1); lim = max(lim, 1.2 * dt); } } else { const beatNo = floor(V.c / 47 + h * .2 + s.row * .37 + floor(s.a / 45) * .61) % 2; if (still && s.on === beatNo) { const m = walk(g, s.x, s.z, s.w, 1.5 * dc); g.contactWith = undefined; g.phase = m > 2 ? 'march' : 'hold'; continue; } s.on = still ? beatNo : -1; k += (beatNo ? -5 : 0) + dk * .5; lim = 1.5 * dc; if (dk < 0) lim = max(lim, dt); }
      [x, z] = at(a, k + V.shift); yaw = look(a * clamp(1 - k / 220, 0, 1), -1) + (s.tilt ?? (h - .5) * .5) * .6; const q = ease(640 - (s.row ?? 9) * 26, 170, V.shift); if (q < 1) { x = g.calc.x + kx + (x - g.calc.x - kx) * q; z = g.calc.z + kz + (z - g.calc.z - kz) * q; }
      const d = hypot(x - g.x, z - g.z); if (V.shift > 0 || d > 30 || S.t < V.at + 150) lim = max(lim, 2.7 * dt); const m = walk(g, x, z, yaw, lim); g.contactWith = undefined;
      if (lane === undefined) { if (still) { s.x = x; s.z = z; s.w = yaw; } g.phase = m > 2 ? 'march' : 'hold'; g.post = 1; g.ease = .42; continue; }
      g.phase = m > 2 || near ? 'march' : 'hold'; g.post = 1; g.ease = s.role === 'yari' && !s.wave ? 1 : .6; if (near && !s.wave && (s.role === 'teppo' || s.role === 'yumi')) { if (m < 6) { shot.push(g); if (s.role === 'yumi') g.phase = 'contact'; } } if (!s.wave && s.role === 'yari' && s.k === 0) hot['k' + lane] = g; }
    K.shooters.length = 0; K.shooters.push(...shot);
    if (act) for (let j = 0; j < 4; j++) if (goes(j) && hot['o' + j] && hot['k' + j]) pair(hot['k' + j], hot['o' + j], GATE[j], (outK + foeK) / 2, false);
    // 脇坂・朽木・赤座は、柵の東の端から回り込む
    if (V.flank) FLANK.forEach((id, i) => { const u = S.byId[id]; if (isBroken(u) || u.side !== 'E') return; if (!u.calc) { enter(u); }
      const [a, k] = [[-146, -4], [-137, 52], [-150, -66]][i], [cx, cz] = at(a, k + dk * .9), ux = cx - u.calc.x, uz = cz - u.calc.z; slide(u, cx, cz, 1.5 * dt); const live = u.cohorts.filter((g) => g.n), mate = i === 0 ? hot.o0 : i === 2 ? hot.b : null, p = [-103, i ? -20 : -1];
      let e = null; if (mate) { const [x, z] = at(p[0], p[1] + dk); for (const g of live) if (g.role === 'yari') { const d = hypot(g.x - x, g.z - z) - (g.id === u.calc.lead ? 40 : 0); if (!e || d < e.d) e = { g, d }; } u.calc.lead = e?.g.id; }
      for (const g of live) { let x = g.calc.x + ux, z = g.calc.z + uz; const w = e?.g === g; if (w) [x, z] = at(p[0], p[1] + dk); const m = walk(g, x, z, atan2(tx, tz), max(1.6 * dt, 2 * dc)); g.contactWith = undefined; g.post = 1; g.ease = .6; g.phase = 'march'; } if (e && mate) pair(e.g, mate, -97.5, p[1] + dk, false); u.shooters.length = 0; });
  }
  return { begin, end };
})();

