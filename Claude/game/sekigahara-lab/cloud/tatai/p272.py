# 写しの根で実行。p272：近くの兵の戦いに、多対一（1人を2〜3人で囲む）を足す。あわせて、個別に計算する人数の上限で組が入れ替わり、一騎打ちが途中でほどける件を直す。
# 触るのは site/js/agents.js だけ。戦況（battle.js）は読むだけで、書き戻さない
import io
def sub(p,L):
    s=io.open(p,encoding='utf-8',newline='').read()
    for a,b in L:
        a=a.replace('\n',nl); b=b.replace('\n',nl); assert s.count(a)==1,(p,s.count(a),a[:90]); s=s.replace(a,b)
    io.open(p,'w',encoding='utf-8',newline='').write(s)
A='site/js/agents.js'
nl='\r\n' if '\r\n' in io.open(A,encoding='utf-8',newline='').read() else '\n'
sub(A,[
 # ── 一騎打ちが途中でほどける件
 ("const set = new Set(), P = pairOf(); let n = 0; const put = (id) => { if (set.has(id)) return true; const c = cohorts()[id], k = c.parts.reduce((s, p) => s + p.n, 0); if (n + k > A.max) return false; set.add(id); n += k; return true; };\n    for (const [d, id] of L) { if (d > 95 && !mem.has(id)) continue; if (!put(id)) break; const o = P.get(id); if (o !== undefined && (low || mem.has(o)) && live(cohorts()[o].g)) put(o); }\n",
  """const P = pairOf(), near0 = new Set(L.map((q) => q[1]));
    const choose = (first) => { const set = new Set(); let n = 0; const put = (id) => { if (set.has(id)) return true; const c = cohorts()[id], k = c.parts.reduce((s, p) => s + p.n, 0); if (n + k > A.max) return false; set.add(id); n += k; return true; }; for (const id of first) put(id); for (const [d, id] of L) { if (d > 95 && !mem.has(id)) continue; if (!put(id)) break; const o = P.get(id); if (o !== undefined && (low || mem.has(o)) && live(cohorts()[o].g)) put(o); } return set; };
    // 上限の人数からあふれた組でも、斬り合いの途中なら終わるまで残す（先に席を取るので、合計は上限のまま）。残した組は leave が立ち、新しい斬り合いを始めない
    let set = choose([]); const stay = new Set(); for (let more = true; more;) { more = false; for (const [id, G] of mem) if (!set.has(id) && !stay.has(id) && near0.has(id) && !(G.leave && now - G.leave > 12) && G.list.some((a) => a.mate || a.gang)) { stay.add(id); more = true; } if (more) set = choose(stay); }
    for (const [id, G] of mem) G.leave = stay.has(id) ? G.leave || now : 0;
"""),
 ("  function drop(a) { if (a.mate) {","  function drop(a) { quit(a); if (a.mate) {"),
 ("can = (a) => up(a) && melee(a) && !a.mate && !a.sd, E =","can = (a) => up(a) && melee(a) && !a.mate && !a.gang && !a.sd && !a.G.leave, E ="),
 # ── 多対一の本体
 ("  // 場面を移した直後から戦いの最中に見えるよう、帯の中に斬り合う組と倒れた者を置く\n",
  """  // ───── 多対一：人数の多い側の余りが、1人の敵を2〜3人で囲む ─────
  // 立つ所は正面と左右50〜75°。突きは 0.4〜0.9 秒ずらして代わる代わる。型（二人一組の8秒）には割り込まず、組む前の間合いか、型が終わった所から入る
  // 勝ち負けは先に決めない。一突きごとに HP の割合で当たり、当たった者が崩れる。誰もが同じ調子で突くので、同じ腕の1人が2人に勝ち切るのは 1/3×1/2、3人には 1/4×1/3×1/2 になる
  const gangs = new Set(), PACE = 2.4, HP = .10, REACH = { yThrust: 6.15, yBeat: 5.65, kSlash: 2.95 }, /* 穂先・切っ先がちょうど相手に届く間合い（TIPS×1.6 から胴の厚みを引いた値） */ reach = (k, d) => d > REACH[k] - .5 && d < REACH[k] + .4, skill = (a) => A.even ? 1 : .75 + .5 * fr(a.seed * 57.1); A.even = false; /* 腕の差と、横からの当たりやすさを外す（勝率を確かめる時だけ） */
  function quit(a) { const g = a.gang; if (!g) return; a.gang = null; if (g.v === a) g.v = null; else { const i = g.L.indexOf(a); if (i >= 0) g.L.splice(i, 1); } }
  const loose = (a) => up(a) && melee(a) && !a.mate && !a.gang && !a.G.leave && !a.G.brk && a.set > 6 && (a.st === 'meas' || a.st === 'seek' || a.st === 'after' || a.st === 'support');
  // その場の人数。味方と敵の、前に出ている者を半径 8m で数える
  function crowd(t, s) { let p = 0, q = 0; const f = (b) => { if (!b.G || !up(b) || !melee(b) || (b.role !== 'F' && !b.mate && !b.gang)) return; if (side(b.G.g) === s) p++; else q++; }; f(t); around(t, 8, (b) => { if (dist(b, t) < 8) f(b); }); return [p, q]; }
  // 囲みに回してよい人数。隊の計算で残っている人数（g.n）の比から出すので、隊の計算で負けている側が、画の上だけ囲んで勝つ事は無い
  function allow() { for (const G of mem.values()) { G.sur = 0; G.ratio = 1; if (!G.contact || !G.foes.length || G.brk) continue; let p = 0, q = 0, nf = 0, no = 0, used = 0; const s = side(G.g); for (const H of mem.values()) { if (!H.contact || H.brk || hypot(H.mx - G.mx, H.mz - G.mz) > 30) continue; if (side(H.g) === s) { p += H.g.n; no += H.nF ?? 0; } else { q += H.g.n; nf += H.nF ?? 0; } } if (!q) continue; G.ratio = p / q; for (const g of gangs) if (g.v && g.s === s && hypot(g.v.x - G.mx, g.v.z - G.mz) < 30) used += g.L.length - 1; G.sur = min(Math.round((G.ratio - 1) * nf), Math.ceil(no * .4)) - used; } }
  function form(t, L) { // L[0] が正面。残りは左右に分かれる
    const y0 = toward(t, L[0]), g = { v: t, L, s: side(L[0].G.g), most: max(L.length, random() < .4 ? 3 : 2), t0: now, next: now + rnd(.3, .9), chk: 0, last: null, bx: 0, bz: 0 }; let sd = 0; gangs.add(g); if (!t.mate && t.tg) t.tg.eng = max(0, t.tg.eng - 1); t.role = 'F'; t.gang = g; t.st = 'beset'; t.tg = L[0]; t.t = PACE * rnd(.3, 1.2);
    L.forEach((a, i) => { if (i) { let k = wrap(toward(t, a) - y0) < 0 ? -1 : 1; if (sd) k = -sd; sd = k; a.off3 = k * rnd(.87, 1.31); } else a.off3 = 0; if (a.tg && a.tg !== t) { a.tg.eng = max(0, a.tg.eng - 1); t.eng++; } a.tg = t; a.role = 'F'; a.gang = g; a.st = 'gang'; a.shy = a.brave < .3 || a.nerve < .4 ? rnd(.6, 1.4) : 0; /* 及び腰の者は遠巻きにし、突く回数も少ない */ a.t = PACE * rnd(.1, 1) + (a.shy ? rnd(.4, 1.5) : 0); a.slow = rnd(0, .7); }); return g; }
  function surround(G, a, t) { // a が t に、近くの余った味方と一緒に掛かる
    const s = side(G.g), can = (e) => side(e.G.g) !== s && dist(a, e) < 9.5 && (e.gang ? e.gang.v === e && e.gang.s === s && e.gang.L.length < e.gang.most : loose(e)) && !(G.nearF && walled(a, e)); if (!(G.sur > 0) || !loose(a)) return false;
    if (!t || !up(t) || !can(t)) { let b = null, bd = 9.5; around(a, 9.5, (e) => { if (e.G && up(e) && melee(e) && can(e)) { const d = dist(a, e); if (d < bd) { bd = d; b = e; } } }); if (!b) return false; t = b; } /* 目の前の相手が控えや鉄砲なら、近くの戦っている敵へ */ const [p, q] = crowd(t, s), ex = min(p - q, G.sur); if (ex < 1) return false;
    if (t.gang) { const g = t.gang; const y0 = toward(t, g.L[0]), k = -Math.sign(g.L[1]?.off3 || 1); a.off3 = k * rnd(.87, 1.31); a.tg = t; a.gang = g; a.st = 'gang'; a.shy = 0; a.t = PACE * rnd(.3, 1); a.slow = 0; g.L.push(a); G.sur--; return true; }
    const H = []; around(t, 12, (b) => { if (b === a || !b.G || side(b.G.g) !== s || !loose(b) || dist(b, t) > 12 || (G.nearF && walled(b, t))) return; H.push(b); }); if (!H.length) return false;
    H.sort((b, c) => dist(b, t) - dist(c, t)); const L = [a, ...H.slice(0, ex > 1 && random() < .4 ? 2 : 1)].sort((b, c) => abs(wrap(toward(t, b) - t.yaw)) - abs(wrap(toward(t, c) - t.yaw))); const m0 = L.findIndex((b) => b.set === t.set); if (m0 < 0) return false; L.unshift(L.splice(m0, 1)[0]);
    { let n = 0; around(t, 5, (b) => { if (!L.includes(b) && (b.mate || b.type === 4 || b.type === 7) && dist(b, t) < 5) n++; }); if (n) return false; } // すぐ横で別の組が斬り合っている所では始めない
    form(t, L); G.sur -= L.length - 1; return true; }
  function part(g) { // 囲みを解く。1人ずつ残ったら、そのまま一対一の間合いへ
    gangs.delete(g); const v = g.v, L = [...g.L]; for (const p of v ? [v, ...L] : L) { p.gang = null; if (p.st !== 'gang' && p.st !== 'beset') continue; p.st = 'seek'; p.t = 0; p.tg = null; } if (v && L.length === 1 && v.st === 'seek' && L[0].st === 'seek') for (const [p, q] of [[v, L[0]], [L[0], v]]) { p.st = 'meas'; p.tg = q; q.eng = max(1, q.eng); p.ang = toward(q, p); p.orb = rnd(-1, 1); p.t = rnd(.4, 1.6); p.mt = now; } }
  function keepGangs() { for (const g of [...gangs]) { const ok = (a, st) => up(a) && a.gang === g && a.st === st && !a.mate && !a.G.brk; if (g.L.some((a) => !ok(a, 'gang'))) g.L = g.L.filter((a) => ok(a, 'gang') || (a.gang === g && (a.gang = null), false)); if (g.v && !ok(g.v, 'beset')) { if (g.v.gang === g) g.v.gang = null; g.v = null; } if (!g.v || g.L.length < 2 || !g.L.some((a) => a.set === g.v.set)) { part(g); continue; } if (g.L[0].set !== g.v.set) g.L.unshift(g.L.splice(g.L.findIndex((a) => a.set === g.v.set), 1)[0]);
      if (now < g.chk) continue; g.chk = now + 1; const v = g.v; let x = 0, z = 0; for (const a of g.L) { const y = toward(v, a); x -= sin(y); z -= cos(y); } let fx = v.G.dx, fz = v.G.dz, bd = 14; around(v, 14, (b) => { if (b.G && side(b.G.g) !== g.s && loose(b)) { const d = dist(b, v); if (d < bd && d > 2) { bd = d; fx = (b.x - v.x) / d; fz = (b.z - v.z) / d; } } }); x += fx * 1.3; z += fz * 1.3; const l = hypot(x, z) || 1; g.bx = x / l; g.bz = z / l; /* 囲みの空いた側で、味方のいる方へ下がる */
      const [p, q] = crowd(v, g.s); if (g.L.length > 2 && p <= q) { const a = g.L.pop(); a.gang = null; a.st = 'seek'; a.t = 0; a.tg = null; } else if (p < q && now - g.t0 > 2) part(g); /* 敵の加勢が来たら、余りの者から離れる */ } }
  const plan = (g, a) => a.set === 8 ? 'kSlash' : random() < (a === g.L[0] ? .75 : a === g.v ? .5 : .25) ? 'yBeat' : 'yThrust'; // 正面は叩いて誘い、横は突く
  function poke(g, a, t, k) { a.nk = null; play(a, k, { cr: rnd(.95, 1.15), to: k === 'yThrust' ? 1.6 : 2.0, evT: k === 'kSlash' ? .74 : k === 'yThrust' ? .8 : 1.27, ev: () => land(g, a, t) }); a.tired += .03; }
  function land(g, a, t) { if (a.gang !== g || t.gang !== g || !up(t) || dist(a, t) > (a.set === 8 ? 3.9 : 6.75)) return; const p = random(); say(a.set === 8 && t.set === 8 ? (p < .8 ? 'clang' : 'plate') : p < .62 ? 'wood' : p < .86 ? 'plate' : 'clang', t, .85);
    const w = abs(wrap(toward(t, a) - t.yaw)), q = HP * skill(a) * (A.even ? 1 : w > 2 ? 1.6 : w > .8 ? 1.25 : 1); if (random() < q) { fell(g, a, t); return; } t.nerve = max(0, t.nerve - .02); if (random() < .25) say('pain', t, .7, rnd(.03, .12)); if (!A.even && !busy(t) && now > (t.qt ?? 0) && t.t > .5 && random() < .4) play(t, t.set === 8 ? 'kFlinch' : pick([['yFlinch', 2], ['yJostle', 1]]), { to: 1.2 }); } // ひるむ、押し返す。その分だけ自分の番が遅れる
  function fell(g, a, t) { // t が a の一突きで崩れる。10回に3回は、討たれずに逃げる
    const v = t === g.v; A.tally?.(g, a, t); quit(t); a.nerve = min(1, a.nerve + .08); if (random() < .3) { stop(t); t.st = 'flee'; t.t = 14; t.nerve = .1; t.role = 'S'; t.tg = null; } else { die(t); puff(t.x, t.z, .22, 1.6); }
    if (v) { gangs.delete(g); for (const p of g.L) { p.gang = null; p.ev = null; p.tg = null; p.st = 'after'; p.t = rnd(.3, 1.5); } g.L = []; return; } /* 倒れた者には、もう突かない */ if (g.L.length > 1 && !A.even && random() < .35) { const p = g.v; part(g); stop(p); p.st = 'flee'; p.t = rnd(2, 3.4); p.nerve = .35; p.tg = null; } /* 1人を倒した隙に抜け出す */ }
  // 場面を移した直後から戦いの最中に見えるよう、帯の中に斬り合う組と倒れた者を置く
"""),
 ("const p = spot(), a = E.pop(), b = W.shift(); if (!p || !a || !b) break; const y = atan2(-G.dx, -G.dz) + rnd(-.7, .7);",
  "const p = spot(), a = E.pop(), b = W.shift(); if (!p || !a || !b) break; const y = atan2(-G.dx, -G.dz) + rnd(-.7, .7); if (i % 2 && E.length > 2 && ratio(G) > 1.15) { const L = [a, E.pop(), ...(random() < .4 ? [E.pop()] : [])], m0 = L.findIndex((q) => q.sword === b.sword); if (m0 < 0) { E.push(...L); W.unshift(b); continue; } L.unshift(L.splice(m0, 1)[0]); b.x = p[0]; b.z = p[1]; b.yaw = b.face = y + PI; let k = random() < .5 ? 1 : -1; L.forEach((q, j) => { const w = y + PI + (j ? (k = -k) * rnd(.87, 1.31) : 0), r = q.sword ? 4 : 6.4; q.x = p[0] + sin(w) * r; q.z = p[1] + cos(w) * r; q.yaw = q.face = w + PI; }); for (const q of [b, ...L]) { q.set = q.sword ? 8 : 7; q.sd = 1; q.role = 'F'; q.hard = 2; q.age = 9; } form(b, L); continue; }"),
 ("  // 場面を移した直後から戦いの最中に見えるよう、帯の中に斬り合う組と倒れた者を置く\n  function seedFight(G) {",
  "  const ratio = (G) => { let p = 0, q = 0; for (const H of mem.values()) if (H.contact && !H.brk && hypot(H.mx - G.mx, H.mz - G.mz) < 30) side(H.g) === side(G.g) ? p += H.g.n : q += H.g.n; return q ? p / q : 1; };\n  // 場面を移した直後から戦いの最中に見えるよう、帯の中に斬り合う組と倒れた者を置く\n  function seedFight(G) {"),
 ("if (!up(a) || a.mate || a.sd) continue; let q; if (a.type === 4) q = G.contact","if (!up(a) || a.mate || a.gang || a.sd) continue; let q; if (a.type === 4) q = G.contact"),
 # ── 討たれた時、突かれた時
 ("  const die = (a) => { say('plate', a, .7);","  const die = (a) => { quit(a); say('plate', a, .7);"),
 ("if (!free(t) || !melee(t)) return; t.nerve -= .05","if (!free(t) || t.gang || !melee(t)) return; t.nerve -= .05"),
 # ── 相手の選び方：人数の余る側は、狙われている敵も避けない
 ("const s = dist(a, e) + 4.5 * e.eng + (e.mate ? 14 : 0) +","const s = dist(a, e) + (G.sur > 0 ? 1.5 : 4.5) * e.eng + (e.mate ? (G.sur > 0 ? 9 : 14) : e.gang ? (G.sur > 0 && e.gang.v === e && e.gang.s === side(G.g) && e.gang.L.length < e.gang.most ? 0 : 14) : 0) +"),
 ("fit = (e) => up(e) && e.st === 'meas'","fit = (e) => up(e) && !G.leave && !e.G.leave && e.st === 'meas'"),
 ("a.tg = null; break; } const p = random(), fit =","a.tg = null; break; } if (G.sur > 0 && random() < .85 && surround(G, a, t)) break; const p = random(), fit ="),
 ("if (o && p < .82 && G.duels < 10) {","if (o && p < .82 && o.G.sur > 0 && random() < .85 && surround(o.G, o, a)) break; /* 少ない側から掛かっても、相手の余りが加わる */ if (o && p < .82 && G.duels < 10) {"),
 # ── 囲む者と囲まれた者の動き
 ("      case 'recoil': goto(a, a.rx, a.rz, 3.6,",
  """      case 'gang': { const g = a.gang, v = g?.v; if (!v) { a.st = 'seek'; a.t = 0; a.tg = null; break; } const y = toward(a, v); if (busy(a)) { a.face = y; a.qt = now + .25; break; } a.slow -= dt;
        const i = g.L.indexOf(a), cur = y + PI; if (i && now - g.t0 > 4 && a.brave > .75 && abs(a.off3) < 2.2) a.off3 += Math.sign(a.off3) * .12 * dt; /* 強気な者は、隙を見て後ろへ回り込む */ const want = i ? toward(v, g.L[0]) + a.off3 : cur + a.orb * .10 * sin(now * .5 + a.seed * 9), e = wrap(want - cur), k = a.nk ??= plan(g, a), wait = (a.set === 8 ? 4.0 : 6.5) + a.shy + (1 - a.nerve) * .6 + .3 * sin(now * (.7 + a.seed) + a.seed * 50), R = a.t < .7 ? REACH[k] : wait /* 番が来るまでは穂先の届かない所で待ち、出る時に一歩詰める */, w = cur + clamp(e, -.5, .5), d = dist(a, v), r = abs(e) > .6 ? max(R, 6.2) : R, fx = v.x + v.vx * .4, fz = v.z + v.vz * .4;
        if (a.slow > 0) stay(a, y); else goto(a, fx + sin(w) * r, fz + cos(w) * r, d > 9 ? 4.4 * a.pace : abs(d - r) > .8 || abs(e) > .4 || a.t < .7 ? 2.9 : 1.7, y); if (a.t < 0 && now > (a.qt ?? 0) && now > g.next && abs(e) < .5 && reach(k, d) && abs(wrap(y - a.yaw)) < .25) { a.t = PACE * (a.shy ? 1.5 : 1) * rnd(.85, 1.2); g.next = now + rnd(.4, .9); g.last = a; poke(g, a, v, k); } break; }
      case 'beset': { const g = a.gang; if (!g || !g.L.length) { a.st = 'seek'; a.t = 0; a.tg = null; break; } let f = g.L[0], m = 1e9; for (const p of g.L) { if (p.set !== a.set) continue; const d = dist(a, p) - (p === g.last ? 1.4 : 0); if (d < m) { m = d; f = p; } } m = dist(a, f); a.tg = f; const y = toward(a, f); if (busy(a)) { a.face = y; a.qt = now + .25; break; }
        const near = a.set === 8 ? 2.6 : 5.3, k = a.set === 8 ? 'kSlash' : m > 5.95 ? 'yThrust' : 'yBeat', step = a.t < 0 && m > REACH[k] + .35; if (step) goto(a, f.x - sin(y) * REACH[k], f.z - cos(y) * REACH[k], 2.4, y); else goto(a, a.x + g.bx * 3, a.z + g.bz * 3, m < near ? 1.9 : a.nerve < .3 ? 1.5 : .9, y);
        if (a.t < 0 && now > (a.qt ?? 0) && reach(k, m) && abs(wrap(y - a.yaw)) < .25) { a.t = PACE * rnd(.85, 1.2); poke(g, a, f, k); } break; }
      case 'recoil': goto(a, a.rx, a.rz, 3.6,"""),
 # ── 毎コマの手入れ
 ("a.eng = 0; a.mate = a.tg = null; if (melee(a)) a.set","a.eng = 0; a.mate = a.tg = null; quit(a); if (melee(a)) a.set"),
 ("if (melee(a)) { n++; if (a.role === 'F') nF++; if (a.mate) G.duels++; } }","if (melee(a)) { n++; if (a.role === 'F') nF++; if (a.mate) G.duels++; else if (a.gang) G.duels += a.gang.v === a ? 1 : 0; } }"),
 ("    for (const G of mem.values()) { if (G.brk && G.brkT === undefined) breakUp(G); const cut","    if (re) allow(); keepGangs();\n    for (const G of mem.values()) { if (G.brk && G.brkT === undefined) breakUp(G); const cut"),
 ("A.reset = () => { mem.clear();","A.reset = () => { gangs.clear(); mem.clear();"),
 ("A.freshed = T.freshId; mem.clear();","A.freshed = T.freshId; mem.clear(); gangs.clear();"),
])
