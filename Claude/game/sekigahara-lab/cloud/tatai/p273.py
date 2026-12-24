# 写しの根で実行。p273（多対一の槍）：p272 の後に当てる。囲む者が立つ場所を決める時に、槍の線の左右 0.5m に人がいれば横へずれ、空きが無ければ加わらない・離れる。線に人がいる間は突かない。
# 触るのは site/js/agents.js だけ。戦況は読むだけで、書き戻さない（gokin/p273.py とは別の物）
import io
def sub(p,L):
    s=io.open(p,encoding='utf-8',newline='').read()
    for a,b in L:
        a=a.replace('\n',nl); b=b.replace('\n',nl); assert s.count(a)==1,(p,s.count(a),a[:90]); s=s.replace(a,b)
    io.open(p,'w',encoding='utf-8',newline='').write(s)
A='site/js/agents.js'
nl='\r\n' if '\r\n' in io.open(A,encoding='utf-8',newline='').read() else '\n'
sub(A,[
 ("  // その場の人数。味方と敵の、前に出ている者を半径 8m で数える\n","""  // 槍の線：(x, z) に立って t へ構えた時、柄から穂先までの左右 w に、ほかの人が入っているか
  const lane = (a, x, z, t, w = .5) => { if (a.sword) return false; const dx = t.x - x, dz = t.z - z, L = hypot(dx, dz) || 1; let n = false; around({ x: x + dx * .5, z: z + dz * .5 }, L * .5 + .7, (b) => { if (n || b === a || b === t || !up(b)) return; const ex = b.x - x, ez = b.z - z, f = (ex * dx + ez * dz) / L; if (f > .3 && f < L - .5 && abs(ex * dz - ez * dx) / L < (b.type === 4 || b.type === 7 ? w + .6 : w)) n = true; }); return n; };
  // 囲む者 a の立つ向き（L[0] から見た角度）。左右 50〜75°、だめなら 105° まで。ほかの囲む者とは 0.55rad 以上離し、槍の線が空いている所だけ。無ければ null
  function slot(a, t, y0, k, L) { const s = rnd(0, .44); for (let i = 0; i < 16; i++) { const o = (i < 10 ? (i < 5 ? k : -k) : i % 2 ? -k : k) * (i < 10 ? .87 + (s + i % 5 * .09) % .44 : 1.45 + ((i - 10) >> 1) * .19), w = y0 + o; if (L.some((p, j) => p !== a && abs(wrap(o - (j ? p.off3 : 0))) < .55)) continue; if (!lane(a, t.x + sin(w) * 6, t.z + cos(w) * 6, t, .6)) return o; } return null; }
  // 立った後で線に人が入った時：近くの空いた向きへ横に歩く。見つからなければ囲みから離れて後ろへ下がる
  function clearLane(g, a, i) { if (a.sword || now < (a.lk ?? 0)) return; a.lk = now + .15; const v = g.v, d = dist(a, v); if (d > 8.5 || !lane(a, a.x, a.z, v, a.bl ? .62 : .5)) { a.bl = 0; return; } a.bl = (a.bl || 0) + .15; if (a.sh > now) return; const cur = toward(v, a), y0 = toward(v, g.L[0]);
    for (const q of [.16, .3, .45, .6, .8]) for (const s of a.seed > .5 ? [1, -1] : [-1, 1]) { const w = cur + s * q; if (g.L.some((p) => p !== a && abs(wrap(w - toward(v, p))) < .5) || lane(a, v.x + sin(w) * d, v.z + cos(w) * d, v, .62)) continue; a.sh = now + .7; if (i) a.off3 = wrap(w - y0); else a.fw = w; return; }
    if (a.bl > .4) { quit(a); if (!i && g.L.length) { const o = g.L[0].off3; for (const p of g.L) p.off3 = wrap(p.off3 - o); } if (a.tg) a.tg.eng = max(0, a.tg.eng - 1); a.tg = null; a.fw = null; a.bl = 0; a.st = 'support'; a.role = 'S'; a.act = rnd(2, 6); } }
  // その場の人数。味方と敵の、前に出ている者を半径 8m で数える
"""),
 ("let sd = 0; gangs.add(g); if (!t.mate","let sd = 0; for (const a of L) { a.bl = 0; a.fw = null; } gangs.add(g); if (!t.mate"),
 ("L.forEach((a, i) => { if (i) { let k","L.forEach((a, i) => { if (i && a.off4 !== undefined) { a.off3 = a.off4; a.off4 = undefined; } else if (i) { let k"),
 ("k = -Math.sign(g.L[1]?.off3 || 1); a.off3 = k * rnd(.87, 1.31); a.tg = t;","k = -Math.sign(g.L[1]?.off3 || 1), o = slot(a, t, y0, k, g.L); if (o === null) return false; a.off3 = o; a.bl = 0; a.fw = null; a.tg = t;"),
 ("    form(t, L); G.sur -= L.length - 1; return true; }","    { const y0 = toward(t, L[0]), M = [L[0]]; if (lane(L[0], t.x + sin(y0) * 6, t.z + cos(y0) * 6, t)) return false; for (const b of L.slice(1)) { const o = slot(b, t, y0, M[1] ? -Math.sign(M[1].off3) : wrap(toward(t, b) - y0) < 0 ? -1 : 1, M); if (o === null) continue; b.off3 = b.off4 = o; M.push(b); } if (M.length < 2 || !M.includes(a)) { for (const b of M) b.off4 = undefined; return false; } L.length = 0; L.push(...M); } // 槍の線が空く所にだけ立つ\n    form(t, L); G.sur -= L.length - 1; return true; }"),
 ("        const i = g.L.indexOf(a), cur = y + PI; if (i && now","        const i = g.L.indexOf(a), cur = y + PI; clearLane(g, a, i); if (a.gang !== g) break; if (!i && a.fw != null && abs(wrap(a.fw - cur)) < .06) a.fw = null; if (i && now"),
 (": cur + a.orb * .10 * sin(now * .5 + a.seed * 9), e = wrap",": a.fw ?? cur + a.orb * .10 * sin(now * .5 + a.seed * 9), e = wrap"),
 ("now > g.next && abs(e) < .5 && reach(k, d)","now > g.next && !a.bl && abs(e) < .5 && reach(k, d)"),
 ("if (a.t < 0 && now > (a.qt ?? 0) && reach(k, m) && abs(wrap(y - a.yaw)) < .25) {","if (a.t < 0 && now > (a.qt ?? 0) && reach(k, m) && abs(wrap(y - a.yaw)) < .25 && !lane(a, a.x, a.z, f)) {"),
])
