// 予告編：構成表（pvlist.js）を上映し、同じものを一コマずつ描いて MP4 に書き出す。
import { SECTIONS, ITEMS, TOTAL, GLADE } from './pvlist.js';
const ASPECT = 2.39, FONT = '"Hiragino Mincho ProN","Yu Mincho","YuMincho","Noto Serif CJK JP","Noto Serif JP",serif', cl = (k) => Math.max(0, Math.min(1, k)), ez = (k) => { k = cl(k); return k * k * (3 - 2 * k); };
let sound = null;
const audio = async () => sound ??= (await import('./pvaudio.js')).makeAudio();
export function makePV(A) {
  const { THREE, $, eng, world, troops, camera, controls, play, heightAt } = A, V3 = THREE.Vector3, root = $('pv'), cv = $('pvText'), cx = cv.getContext('2d'), box = $('pvBox');
  const P = { T: 0, dark: true, view: { mist: 1, slow: 1, rate: 0, focus: 20, dof: 1, clear: 0 }, cur: null, sec: -1, ready: false, state: 'idle' }, ground = (x, z, h) => new V3(x, heightAt(x, z) + h, z), RATE = 2.16;
  let E = null, shot = null, H = null, ac = null, node = null, t0 = 0, token = 0, uiT;

  // 撮る場所と角度が毎回同じになるよう、乱数を種つきに替える
  // 兵の動きも乱数を使うので、上映と書き出しのあいだは章ごとに種を入れ直し、終わったら元へ戻す
  const random0 = Math.random, rng = (seed) => { let q = seed * 48271 % 2147483647; return () => (q = q * 48271 % 2147483647) / 2147483647; };
  const seeded = (seed, f) => { const R = Math.random; Math.random = rng(seed); try { return f(); } finally { Math.random = R; } };
  // 斬り合いの場所：木が少なく、鉄砲隊が近くにいる所を候補から選ぶ
  const openSpot = () => { let best = null; const seen = [], on = A.SIM.cohorts.filter((g) => g.n); for (let i = 0; i < 14; i++) { const b = A.hotSpot(seen, i < 9 ? /^(ukita|fukushima)/ : undefined); if (!b) continue; const { x, z } = b.d, n = world.treeObstacles.filter((t) => Math.hypot(t.x - x, t.z - z) < 75).length, g = on.filter((c) => c.role === 'teppo' && Math.hypot(c.x - x, c.z - z) < 60).length; seen.push({ x, z }); const s = b.sc + (i < 9 ? 30 : 0) - n * 4 + Math.min(g, 4) * 3; if (!best || s > best.s) best = { s, b, n, g }; } P.spot = best && { n: best.n, g: best.g, s: +best.s.toFixed(1), x: best.b.d.x | 0, z: best.b.d.z | 0 }; return best?.b; };
  // ── 映像
  P.enter = async (k) => { // 章の時刻へ移り、最初のカットの場所で兵を起こしておく
    const s = SECTIONS[k]; Math.random = rng(1600 + k * 97); P.sec = k; P.ready = false; P.view.rate = 0; shot = null; if (E) { troops.agents.end(); E = null; } A.unlead(); world.glade(s.glade ? GLADE : null, .05); await A.seek(Math.round(s.t * 1800) * 2, false); A.clean(); play.autoCam = false; A.setPlaying(true); troops.update(A.SIM, 0, 1, A.marchPosition); troops.fresh = 1;
    if (s.cine) { const { shimazuScene } = await import('./scene.js'); E = shimazuScene({ T: troops, SIM: A.SIM, camera, target: controls.target, heightAt }); for (const a of E.st.cast) a.ex = 0; }
    else if (s.hot) { const b = seeded(1600, openSpot); H = { foot: true, seen: [], last: null, shots: 0, kinds: [], d: b.d, c: { x: b.d.x, z: b.d.z } }; const p = ground(b.x, b.z, 4.5), c = ground(b.d.x, b.d.z, 1.6); shot = { step: () => [p, c], fov: 40, rate: RATE }; }
    else begin(s.items.find((c) => c.k), true); P.view.rate = E ? 0 : 1; eng.fresh = 1; P.ready = true;
  };
  function begin(c, pre) { seeded(1600 + Math.round(c.T * 10), () => begin_(c, pre)); }
  function begin_(c, pre) {
    P.view.slow = c.slow ?? 1; P.view.rate = c.rate ?? RATE; P.view.dof = 1; P.view.clear = 0; P.view.mist = 1; P.view.dusk = c.dusk ?? 0; A.unlead(); A.setFov(c.fov ?? 38); eng.fresh = 1;
    if (c.k === 'cine') { E.cut(c.i); E.view(); P.view.rate = 0; P.view.clear = 6; shot = null; return; }
    if (c.k === 'lead') { const l = A.lead(c.id); if (l) { for (const v of [l.p0, l.p1]) v.y = Math.max(v.y - .55, heightAt(v.x, v.z) + .9); P.view.clear = 5; P.view.dof = .9; shot = { fov: 30, step: (dt, t) => [l.p0.clone().lerp(l.p1, .15 + .5 * t / c.d), l.c] }; } P.view.rate = 1; }
    else if (c.k === 'back') { const l = A.lead(c.id); if (l) { const [bx, bz] = A.ll2xz(...c.to), y = Math.atan2(bx - l.x, bz - l.z), s = Math.sin(y), o = Math.cos(y), at = (a, b, h, g = heightAt(l.x, l.z)) => new V3(l.x + s * a + o * b, g + h, l.z + o * a - s * b); P.view.clear = 5; P.view.dof = .5; shot = { fov: c.fov, step: (dt, t) => { const e = ez(t / c.d * .9); return [at(-5.4 - .8 * e, 1.5 - .5 * e, 3.2 + 3.6 * e), at(60, -5, 1 - 13 * e)]; } }; } }
    else if (c.k === 'army') { const [d0] = GLADE, f = [(GLADE[3][0] - d0[0]), (GLADE[3][1] - d0[1])], n = Math.hypot(...f), ux = f[0] / n, uz = f[1] / n, mid = () => { const w = A.SIM.byId[c.id]; let x = 0, z = 0, m = 0; for (const g of w.cohorts ?? w.parts.flatMap((p) => p.cohorts)) { x += g.x * g.n; z += g.z * g.n; m += g.n; } return [x / m, z / m]; }, o = mid(), at = ([a, b, h], q) => { const x = q[0] + ux * a - uz * b, z = q[1] + uz * a + ux * b; return ground(x, z, h); }; let q = o, y = null;
      P.view.dof = 0; shot = { fov: c.fov, step: (dt, t) => { const e = t / c.d, k = 1 - Math.exp(-dt * 3), m = mid(); q = [q[0] + (m[0] - q[0]) * k, q[1] + (m[1] - q[1]) * k]; const v = c.from.map((a, i) => a + (c.to[i] - a) * e), p = at(v, c.key === 'down2' ? o : q), l = at(c.look, q), s = 1 - Math.exp(-dt * 1.2); y = y ? [y[0] + (p.y - y[0]) * s, y[1] + (l.y - y[1]) * s] : [p.y, l.y]; p.y = Math.max(y[0], heightAt(p.x, p.z) + 6); l.y = y[1]; return [p, l]; } }; }
    else if (c.k === 'rise') { // 一人の背中 → 高さも奥行きも同じ比で伸ばし、引く速さが一定に見えるようにする
      const w = A.SIM.byId[c.id], gs = (w.cohorts ?? w.parts.flatMap((p) => p.cohorts)).filter((g) => g.n), y = gs[0].yaw ?? 0, f = [Math.sin(y), Math.cos(y)], mx = gs.reduce((s, g) => s + g.x, 0) / gs.length, mz = gs.reduce((s, g) => s + g.z, 0) / gs.length, g0 = gs.filter((g) => g.role !== 'kiba').sort((a, b) => Math.hypot(a.x - mx, a.z - mz) - Math.hypot(b.x - mx, b.z - mz))[0], L = troops.agents.all().filter((a) => a.type < 4 && Math.hypot(a.x - g0.x, a.z - g0.z) < 45);
      let best = null; for (const a of L) { const px = a.x - f[0] * 3 + f[1] * .5, pz = a.z - f[1] * 3 - f[0] * .5; let s = Math.hypot(a.x - g0.x, a.z - g0.z) * .02; for (const b of L) if (b !== a) { const e = Math.hypot(b.x - px, b.z - pz); if (e < 1.5) s += 3 * (1.5 - e); } if (!best || s < best.s) best = { s, a }; } const a = best?.a ?? g0, X = a.x, Z = a.z, G = heightAt(X, Z), all = A.SIM.cohorts.filter((g) => g.n && Math.hypot(g.x - X, g.z - Z) < 2200), qx = all.reduce((s, g) => s + g.x, 0) / all.length, qz = all.reduce((s, g) => s + g.z, 0) / all.length, yw = Math.atan2(qx - X, qz - Z), dy = Math.atan2(Math.sin(yw - y), Math.cos(yw - y)), far = Math.hypot(qx - X, qz - Z);
      P.view.clear = 4; P.view.dof = .6; shot = { fov: c.fov, step: (dt, t) => { const e = ez((t - 1.2) / (c.d - 1.2) * .96), m = (p, q) => p * (q / p) ** e, h = m(2.15, 430), b = m(3, 480), n = m(6, Math.max(500, far)), s = .5, v = y + dy * ez(e * 1.15); f[0] = Math.sin(v); f[1] = Math.cos(v); P.view.dof = .6 * (1 - cl(e * 5)); P.view.clear = e < .3 ? 4 : 0; P.view.mist = 1 - .82 * ez(e * 1.4); return [new V3(X - f[0] * b + f[1] * s, Math.max(G + h, heightAt(X - f[0] * b, Z - f[1] * b) + 2), Z - f[1] * b - f[0] * s), new V3(X + f[0] * n, G + 1.65 - 1.65 * cl(e * 3), Z + f[1] * n)]; } }; }
    else if (c.k === 'pull') { // 一組の斬り合い → 真上へ
      const L = troops.agents.all(), near = (x, z) => world.treeObstacles.filter((t) => Math.hypot(t.x - x, t.z - z) < 14), D = L.filter((a) => a.st === 'duel' && a.win && a.mate && a.type !== 4 && a.mate.type !== 4); let best = null; for (const a of D) for (let i = 0; i < 12; i++) { const x = (a.x + a.mate.x) / 2, z = (a.z + a.mate.z) / 2, w = i / 12 * 6.283, px = x + Math.sin(w) * 5.6, pz = z + Math.cos(w) * 5.6; let s = 2 * (1 - Math.abs(Math.sin(w - a.yaw))) + Math.hypot(x - H.c.x, z - H.c.z) * .03 + a.t * .8; for (const b of L) if (b !== a && b !== a.mate) { const e = Math.hypot(b.x - px, b.z - pz), k = cl(((b.x - px) * (x - px) + (b.z - pz) * (z - pz)) / 31.4), q = Math.hypot(b.x - px - (x - px) * k, b.z - pz - (z - pz) * k); const big = b.type === 4 ? 2.4 : 1; if (e < 2 * big) s += 4; if (q < .8 * big) s += 5; } for (const t of near(x, z)) if (Math.hypot(t.x - px, t.z - pz) < t.r + 5) s += 9; if (!best || s < best.s) best = { s, a, w, x, z }; }
      const { w, x, z } = best ?? { w: 0, ...H.c }, G = heightAt(x, z), W = Math.sin(w), O = Math.cos(w); P.view.clear = 5; P.view.dof = 1; shot = { fov: c.fov, step: (dt, t) => { const e = ez((t - 2.2) / (c.d - 2.2) * .94), m = (p, q) => p * (q / p) ** e, h = m(1.9, 330), R = m(5.6, 120); P.view.slow = t < 2 ? .38 : .38 + .62 * ez((t - 2) / 1.5); P.view.rate = RATE * (1 + 5 * ez((t - 5) / 2)); P.view.dof = 1 - cl(e * 4); P.view.clear = e < .25 ? 5 : 0; const a = w + .5 * e + .04 * t; return [new V3(x + Math.sin(a) * R, G + h, z + Math.cos(a) * R), new V3(x, G + 1.4 * (1 - e), z)]; } }; }
    else if (c.over) { const w = 1.25, [a, b] = [c.over, c.end], C = ground(H.c.x, H.c.z, 0); P.view.dof = 0; shot = { fov: c.fov, step: (dt, t) => { const e = t / c.d, R = a[0] + (b[0] - a[0]) * e, h = a[1] + (b[1] - a[1]) * e, v = w + .16 * e, x = C.x + Math.sin(v) * R, z = C.z + Math.cos(v) * R; return [new V3(x, Math.max(C.y + h, heightAt(x, z) + 40), z), C]; } }; }
    else if (c.k === 'hot') { P.view.clear = 5; let ok = false; for (const f of c.f) { H.force = f; if ((ok = A.hotCut(H))) break; } if (!ok) { H.force = undefined; ok = A.hotCut(H); } if (ok) shot = H.shot; if (c.slow) { P.view.slow = c.slow; } }
    else { let p, q, u, r; if (c.k === 'unit') { const w = A.SIM.byId[c.id], g = (w.cohorts ?? w.parts.flatMap((p) => p.cohorts)).filter((g) => g.n).sort((a, b) => (b.phase === 'contact') - (a.phase === 'contact'))[0] ?? w, y = g.yaw ?? 0, f = [Math.sin(y), Math.cos(y)], at = ([a, h, b]) => ground(g.x + f[0] * a + f[1] * b, g.z + f[1] * a - f[0] * b, h); p = at(c.back); q = at(c.look); u = q.clone().sub(p).setY(0).normalize(); r = new V3(-u.z, 0, u.x); P.view.dof = .5; } else { const v = ([lo, la, h]) => ground(...A.ll2xz(lo, la), h); p = v(c.from); q = v(c.to); u = new V3(1, 0, 0); r = new V3(0, 0, 1); P.view.dof = 0; }
      shot = { fov: c.fov, step: (dt, t) => { const e = t / c.d, x = p.clone().addScaledVector(u, c.drift[0] * e).addScaledVector(r, c.drift[2] * e); x.y = Math.max(x.y + c.drift[1] * e, heightAt(x.x, x.z) + (c.k === 'unit' ? 1.8 : 12)); return [x, q]; } }; }
    if (pre) P.view.rate = 1;
  }
  const aim = (dt, t) => { if (!shot) return; const [p, c] = shot.step(dt * (.35 + .65 * P.view.slow), t), T = P.T, j = camera.fov / 40 * .007; camera.position.copy(p); camera.position.y += (Math.sin(T * 1.9) + .5 * Math.sin(T * 3.3)) * j; camera.position.x += Math.sin(T * 1.3) * j; if (controls.target !== c) controls.target.copy(c); camera.lookAt(controls.target); camera.updateMatrixWorld(); P.view.focus = camera.position.distanceTo(controls.target); };
  P.itemAt = (T) => ITEMS.findLast((c) => c.T <= T + 1e-4) ?? ITEMS[0];
  // 一コマ分。loop() から呼ばれる
  P.step = (dt) => {
    if (P.state === 'play') { const s = SECTIONS[P.sec], first = s?.items[0], hold = first && !P.ready ? first.T + first.d - .02 : 1e9; P.T = Math.min(P.T + dt, hold); if (ac) sync(P.T >= hold); if (P.T >= TOTAL) { P.state = 'end'; P.dark = true; end(); } }
    const c = P.itemAt(P.T); if (P.state === 'play' && c !== P.cur && c.s !== SECTIONS[P.sec]) { const my = token; P.cur = c; P.dark = true; P.enter(SECTIONS.indexOf(c.s)).catch((e) => { if (my === token) fail(e); }); }
    if (P.ready && c !== P.cur) { P.cur = c; if (c.k) begin(c); }
    P.dark = !c.k || !P.ready || P.state === 'idle' || P.state === 'end'; const d = Math.min(dt, .1);
    if (P.ready) { if (c.k === 'cine') { E.step(d); if (E.fresh) { E.fresh = false; eng.fresh = 1; } P.view.slow = E.slow; P.view.focus = E.focus; P.view.dof = E.dof; } else if (E) { P.view.rate = 0; } else aim(c.k ? d : 0, c.k ? P.T - c.T : 0); }
    if (P.state !== 'save') P.paint(cx, cv.width, cv.height, P.T);
  };
  // ── 文字と明暗（上映でも書き出しでも同じ関数で描く）
  function line(g, s, x, y, size, sp, a, w = 600) { g.globalAlpha = a; g.font = `${w} ${size}px ${FONT}`; const ws = [...s].map((c) => g.measureText(c).width), tot = ws.reduce((p, q) => p + q + sp, -sp); let X = x - tot / 2; [...s].forEach((c, i) => { g.fillText(c, X, y); X += ws[i] + sp; }); g.globalAlpha = 1; }
  P.paint = (g, W, HH, T, bars) => {
    const c = P.itemAt(T), t = T - c.T, u = W / 1920, h = W / ASPECT, y0 = (HH - h) / 2, fi = (a, b) => ez(t / a) * ez((c.d - t) / b); if (!bars) g.clearRect(0, 0, W, HH); g.textAlign = 'left'; g.textBaseline = 'middle'; const black = (a) => { if (a > .002) { g.globalAlpha = a; g.fillStyle = '#000'; g.fillRect(0, 0, W, HH); g.globalAlpha = 1; } }, white = (sh) => { g.fillStyle = '#f4eee0'; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = sh * u; };
    if (!c.k) { black(1); white(0); if (c.card) { const big = c.big; line(g, c.card, W / 2, HH / 2, (big ? 150 : 62) * u * (big ? 1 + .05 * t / c.d : 1), (big ? 30 : 16 + 5 * t / c.d) * u, big ? ez(t / .05) * ez((c.d - t) / .25) : fi(.45, .4)); } }
    else {
      if (c.fadeIn) black(1 - ez(t / c.fadeIn)); white(18); if (c.sub) line(g, c.sub, W * (c.subX ?? .5), y0 + h * .80, 46 * u, (14 + 4 * t / c.d) * u, ez((t - (c.subAt ?? 1.4)) / .7) * ez((c.d - t - .3) / .6));
      if (c.name) { const s = 74 * u, x = W * .855, a = ez((t - .25) / .35) * ez((c.d - t) / .25), n = [...c.name]; g.textAlign = 'center'; g.font = `700 ${s}px ${FONT}`; g.globalAlpha = a; const Y = y0 + h / 2 - (n.length - 1) * s * .62; n.forEach((ch, i) => g.fillText(ch, x, Y + i * s * 1.24)); g.shadowBlur = 0; g.fillStyle = '#b3321d'; g.fillRect(x + s * .74, Y - s * .5, 3 * u, ((n.length - 1) * 1.24 + 1) * s * ez((t - .3) / .5)); g.globalAlpha = 1; g.textAlign = 'left'; }
      if (c.title) { const k = t - (c.titleAt ?? 1.8); if (k > -.5) black(.30 * ez((k + .5) / .5)); if (k > 0) { white(30); line(g, '関ヶ原', W / 2, HH / 2 - 26 * u, 210 * u * (1 + .035 * k / 4 + .10 * Math.exp(-k * 9)), (34 + 5 * k) * u, ez(k / .10), 700); line(g, '一六〇〇　極', W / 2, HH / 2 + 132 * u, 44 * u, (24 + 3 * k) * u, ez((k - .7) / .7)); } }
      if (c.out) black(ez((t - c.d + c.out) / c.out)); if (c.hit && t < .12) { g.globalAlpha = .30 * (1 - t / .12); g.fillStyle = '#fff'; g.fillRect(0, y0, W, h); g.globalAlpha = 1; }
    }
    g.shadowBlur = 0; g.globalAlpha = 1; if (bars) { g.fillStyle = '#000'; g.fillRect(0, 0, W, Math.ceil(y0)); g.fillRect(0, HH - Math.ceil(y0), W, Math.ceil(y0)); }
  };
  P.fit = () => { if (P.state === 'save') return; const w = Math.min(innerWidth, innerHeight * ASPECT), h = w / ASPECT, d = Math.min(devicePixelRatio || 1, 2); camera.aspect = ASPECT; camera.updateProjectionMatrix(); eng.resize(Math.round(w), Math.round(h)); cv.width = w * d; cv.height = h * d; cv.style.width = w + 'px'; cv.style.height = h + 'px'; };

  // ── 上映の音
  const startNode = (at) => { node?.stop(); node = ac.createBufferSource(); node.buffer = P.buf; node.connect(ac.destination); node.start(0, at); t0 = ac.currentTime - at; };
  function sync(hold) { if (hold) { if (ac.state === 'running') ac.suspend(); return; } if (ac.state === 'suspended') { ac.resume(); return; } if (P.buf && P.T < TOTAL - .3 && Math.abs(ac.currentTime - t0 - P.T) > .14) startNode(P.T); }
  P.play = async () => {
    const my = ++token; root.hidden = false; box.hidden = false; $('pvSave').hidden = false; box.innerHTML = '<p>音を作っています…</p>'; P.state = 'idle'; P.dark = true; ac ??= new AudioContext(); await ac.resume().catch(() => {}); await new Promise((r) => setTimeout(r, 60));
    try { const s = await audio(); if (my !== token) return; if (!P.buf) { P.buf = ac.createBuffer(2, s.L.length, s.sr); P.buf.copyToChannel(s.L, 0); P.buf.copyToChannel(s.R, 1); } } catch (e) { console.warn(e); }
    box.hidden = true; P.T = 0; P.sec = -1; P.cur = null; P.ready = false; if (P.buf) startNode(0); P.state = 'play';
  };
  const hush = () => { token++; try { node?.stop(); } catch {} node = null; };
  function end() { hush(); box.hidden = false; box.innerHTML = '<div class="row"><button class="main" id="pvAgain">もう一度見る</button><button id="pvSave2">動画で保存</button><button id="pvHome">戻る</button></div>'; $('pvAgain').onclick = P.play; $('pvSave2').onclick = P.ask; $('pvHome').onclick = P.leave; }
  function fail(e) { console.error(e); hush(); P.state = 'idle'; P.dark = true; box.hidden = false; box.innerHTML = '<p></p><div class="row"><button id="pvHome">戻る</button></div>'; box.firstChild.textContent = '途中で止まりました：' + (e?.message ?? e); $('pvHome').onclick = P.leave; }
  P.leave = async () => { if (P.state === 'save') { P.cancel = true; return; } Math.random = random0; hush(); ac?.close(); ac = null; P.state = 'idle'; P.dark = true; root.hidden = true; removeEventListener('keydown', key, true); await A.done(); };

  // ── 書き出し
  P.ask = () => {
    hush(); P.state = 'idle'; P.dark = true; root.hidden = false; box.hidden = false; $('pvSave').hidden = true; cx.fillStyle = '#000'; cx.fillRect(0, 0, cv.width, cv.height);
    if (typeof VideoEncoder === 'undefined') { box.innerHTML = '<h2>このブラウザでは書き出せません</h2><p>パソコンの Chrome か Edge の新しい版で開いてください。</p><div class="row"><button id="pvHome">戻る</button></div>'; $('pvHome').onclick = P.leave; return; }
    box.innerHTML = `<h2>予告編を動画で保存</h2><p>一コマずつ描いて MP4 にします。描画が重くてもコマ落ちしません。速いGPUのあるパソコン向けです。</p>
<label>大きさ <select id="pvH"><option value="1080">1920×1080</option><option value="1440">2560×1440</option><option value="2160">3840×2160（4K）</option></select></label>
<label>なめらかさ <select id="pvF"><option value="30">毎秒30コマ</option><option value="60">毎秒60コマ</option><option value="24">毎秒24コマ（映画と同じ）</option></select></label>
<label>描画の品質 <select id="pvQ"><option value="insane">極</option><option value="ultra">最高</option><option value="high">高</option></select></label>
<label>範囲 <select id="pvR"><option value="0">全部（${Math.floor(TOTAL / 60)}分${Math.round(TOTAL % 60)}秒）</option><option value="1">試し（激突の冒頭5秒）</option></select></label>
<div class="row"><button class="main" id="pvGo">書き出す</button><button id="pvHome">戻る</button></div>`;
    $('pvHome').onclick = P.leave; $('pvGo').onclick = () => { const o = { h: +$('pvH').value, fps: +$('pvF').value, q: $('pvQ').value }; if ($('pvR').value === '1') { o.from = SECTIONS[1].T + 1.2; o.to = o.from + 6.2; } P.save(o).catch((e) => { restore(); fail(e); }); };
  };
  let manual0, dt0, q0; const restore = () => { if (manual0 === undefined) delete window.__manual; else window.__manual = manual0; if (dt0 === undefined) delete window.__dt; else window.__dt = dt0; P.state = 'idle'; P.dark = true; eng.pr = undefined; if (q0 && q0 !== A.quality) A.setQuality(q0); P.fit(); if (manual0 === undefined) requestAnimationFrame(A.loop); };
  const nap = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
  P.save = async ({ h = 1080, w = Math.round(h * 16 / 9), fps = 30, q = 'insane', from = 0, to = TOTAL, warm = 10, onFrame }) => {
    const M = await import('./mp4-muxer.js'), my = ++token; P.cancel = false; box.innerHTML = '<h2>書き出しています</h2><p id="pvMsg">音を作っています…</p><progress id="pvBar" max="1" value="0"></progress><p><small>この画面は開いたままにしてください。</small></p><div class="row"><button id="pvStop">中止</button></div>'; box.hidden = false; $('pvStop').onclick = () => { P.cancel = true; };
    manual0 = window.__manual; dt0 = window.__dt; q0 = A.quality; window.__manual = 1; await new Promise((r) => setTimeout(r, 150)); P.state = 'save'; P.dark = true;
    const px = w * h * fps, rate = Math.round(Math.min(90e6, px * .22)); let vc = null; for (const c of ['avc1.640034', 'avc1.640033', 'avc1.640028', 'avc1.4d0034', 'avc1.42003e', 'avc1.42001f']) for (const hw of ['no-preference', 'prefer-software']) { const o = { codec: c, width: w, height: h, bitrate: rate, framerate: fps, hardwareAcceleration: hw }; try { if (!vc && (await VideoEncoder.isConfigSupported(o)).supported) vc = o; } catch {} }
    if (!vc) throw new Error('この大きさの H.264 で書き出せません。大きさを下げてください');
    const sr = 48000; let ax = null; if (typeof AudioEncoder !== 'undefined') for (const [codec, mux] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) { const o = { codec, sampleRate: sr, numberOfChannels: 2, bitrate: 192000 }; try { if (!ax && (await AudioEncoder.isConfigSupported(o)).supported) ax = { o, mux }; } catch {} }
    const target = new M.ArrayBufferTarget(), mux = new M.Muxer({ target, fastStart: 'in-memory', firstTimestampBehavior: 'offset', video: { codec: 'avc', width: w, height: h, frameRate: fps }, ...(ax ? { audio: { codec: ax.mux, numberOfChannels: 2, sampleRate: sr } } : {}) }); let err = null; const bad = (e) => { err = e; };
    const ve = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: bad }); ve.configure(vc);
    if (ax) { const s = await audio(), ae = new AudioEncoder({ output: (c, m) => mux.addAudioChunk(c, m), error: bad }); ae.configure(ax.o); const a = Math.round(from * sr), b = Math.min(s.L.length, Math.round(to * sr)); for (let i = a; i < b; i += 4800) { const n = Math.min(4800, b - i), d = new Float32Array(n * 2); d.set(s.L.subarray(i, i + n), 0); d.set(s.R.subarray(i, i + n), n); const ad = new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((i - a) / sr * 1e6), data: d }); ae.encode(ad); ad.close(); } await ae.flush(); ae.close(); }
    if (q !== A.quality) A.setQuality(q); const vh = Math.round(w / ASPECT / 2) * 2; eng.pr = 1; camera.aspect = w / vh; eng.resize(w, vh); eng.r.domElement.style.width = '100%'; eng.r.domElement.style.height = 'auto'; cv.width = 2; cv.height = 2;
    const out = document.createElement('canvas'); out.width = w; out.height = h; const g = out.getContext('2d', { alpha: false }), f0 = Math.round(from * fps), n = Math.round((to - from) * fps), began = performance.now(); P.cur = null; P.sec = -1; let last = null, tick = 0;
    for (let f = f0; f < f0 + n; f++) {
      if (P.cancel) break; if (err) throw err; P.T = f / fps; const c = P.itemAt(P.T);
      if (c.s !== SECTIONS[P.sec]) { const f1 = SECTIONS.indexOf(c.s); await P.enter(f1); window.__dt = 1 / 30; P.cur = c.k ? null : c; const T = P.T, k0 = c.s.items[0]; P.T = k0.T; P.cur = k0; for (let i = 0; i < 75; i++) { A.loop(); if (i % 5 === 0) await nap(); } P.T = T; if (c.k) P.cur = null; }
      if (c.k) { if (c !== last) { window.__dt = 1e-4; for (let i = 0; i < warm; i++) { A.loop(); await nap(); } } window.__dt = 1 / fps; A.loop(); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.drawImage(eng.r.domElement, 0, Math.round((h - vh) / 2)); } else if (c !== last || c.card) { window.__dt = 1e-4; g.fillStyle = '#000'; g.fillRect(0, 0, w, h); }
      last = c; P.paint(g, w, h, P.T, true); if (onFrame) await onFrame(out, f, c); const vf = new VideoFrame(out, { timestamp: Math.round((f - f0) / fps * 1e6), duration: Math.round(1e6 / fps) }); ve.encode(vf, { keyFrame: (f - f0) % (fps * 2) === 0 }); vf.close(); while (ve.encodeQueueSize > 3 && !err) await new Promise((r) => setTimeout(r, 2)); await nap();
      const now = performance.now(); if (now - tick > 250) { tick = now; const k = (f - f0 + 1) / n, left = (now - began) / k * (1 - k) / 1000; $('pvMsg').textContent = `${Math.round(k * 100)}%　残り約${left > 90 ? Math.round(left / 60) + '分' : Math.ceil(left) + '秒'}`; $('pvBar').value = k; }
    }
    if (P.cancel) { try { ve.close(); } catch {} restore(); P.ask(); return null; }
    await ve.flush(); ve.close(); if (err) throw err; mux.finalize(); restore(); const blob = new Blob([target.buffer], { type: 'video/mp4' }), mb = (blob.size / 1e6).toFixed(0), name = `sekigahara_trailer_${h}p${fps}.mp4`, url = URL.createObjectURL(blob);
    box.hidden = false; box.innerHTML = `<h2>できました（${mb}MB${ax ? '' : '・音なし'}）</h2><video controls playsinline style="width:100%" src="${url}"></video><p id="pvMsg"></p><div class="row"><button class="main" id="pvDl">保存する</button><button id="pvHome">戻る</button></div>`; $('pvHome').onclick = () => { URL.revokeObjectURL(url); P.leave(); };
    $('pvDl').onclick = async () => { const d = await Promise.race([window.claude?.use?.('downloads') ?? null, new Promise((r) => setTimeout(() => r(null), 4000))]).catch(() => null); if (!d) { const a = document.createElement('a'); a.href = url; a.download = name; a.click(); $('pvMsg').textContent = '保存が始まらないときは、上の動画の「︙」からダウンロードしてください。'; return; } try { await d.save({ filename: name, data: blob }); $('pvMsg').textContent = '保存しました。'; } catch (e) { $('pvMsg').textContent = e?.code === 'declined' ? '保存を取りやめました。もう一度押せます。' : '保存できませんでした。上の動画の「︙」からダウンロードできます。'; } };
    return blob;
  };
  const key = (e) => { if (e.code === 'Escape') { e.stopPropagation(); P.leave(); } }; addEventListener('keydown', key, true);
  $('pvBack').onclick = P.leave; $('pvSave').onclick = P.ask; root.onpointermove = root.onpointerdown = () => { root.classList.add('ui'); clearTimeout(uiT); uiT = setTimeout(() => root.classList.remove('ui'), 2200); };
  return P;
}
