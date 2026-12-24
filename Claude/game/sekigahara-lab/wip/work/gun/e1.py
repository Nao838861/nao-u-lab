import io
p='p250_files/gunscene.js'; t=io.open(p,encoding='utf-8').read()
def R(a,b,n=1):
    global t; assert t.count(a)==n,(t.count(a),a[:80]); t=t.replace(a,b)
R("late = max(0, (T_FIRE - a.ct) / a.cr) / E.slow;","late = max(0, (T_FIRE - a.ct) / a.cr) / (E.slow * RT);")
R("const DD =","const RT = 1.3; // 兵の動きの時計は、画面の秒の 1.3 倍で進む\nconst DD =")
R("A.play(a, clip, { at: T_FIRE - at, cr: 1, to: 8.9, hold: true, evT: T_FIRE - .06,","A.play(a, clip, { at: T_FIRE - at * RT * E.slow, cr: 1, to: 8.9, hold: true, evT: T_FIRE - .06,")
R("E.t = 0; SC[i].set(); E.slow = SC[i].slow ?? 1;","E.t = 0; E.slow = typeof SC[i].slow === 'function' ? SC[i].slow(0) : SC[i].slow ?? 1; SC[i].set();")
R("(a.ct - T_FIRE) / a.cr, S,","(a.ct - T_FIRE) / a.cr / (RT * E.slow), S,")
R("G.slice(N, N + 9).forEach((g, i) => { const v = -9 + i * 2.3 + rnd(-.4, .4), u = 46.5 + rnd(-.5, 1.4); put(","G.slice(N, N + 9).forEach((g, i) => { const v = [-11, -8.6, -.4, 1.8, 4, 6.3, 8.4, 10.6, -13][i] + rnd(-.3, .3), u = (i < 2 || i > 7 ? 45.6 : 46.6) + rnd(-.4, .8); put(")
R("[3, 5, 8, 11].forEach((i, n) =>","[8, 9, 11, 12].forEach((i, n) =>")
R("row((i, v) => .8 * (1.15 +","row((i, v) => (1.15 +")
R("const w = 1.0 + i * .42, R = 5.4 + (i % 3) * 1.5; put(a, -abs(cos(w)) * R - 1.5, sin(w) * R,","const w = -.35 + i * .34, R = 5.0 + (i % 3) * 1.6; put(a, -abs(cos(w)) * R - 1.5 - (i < 3 ? 3 : 0), sin(w) * R + 1,")
R("tend = i < 5, an = tend ? 2.2 + i * 1.05 : -.9 + (i - 5) * .42, R = tend ? 1.75 : 4.4 + (i % 2), gx = fall[0] + sin(fy + an) * R, gz = fall[1] + cos(fy + an) * R, face = atan2(fall[0] - gx, fall[1] - gz);","tend = i < 5, [du, dv] = [[1.5, 1.1], [-1.6, 1.0], [-.5, 2.0], [.7, 2.1], [-2.5, -.9], [5.2, 2.6], [5.6, 5], [3.6, 6.6], [.8, 7.4], [-2.6, 6.8], [-5.6, 4.6], [-6.6, 1.8]][i], gx = fall[0] + c.e[0] * du + c.r[0] * dv, gz = fall[1] + c.e[1] * du + c.r[1] * dv, face = atan2(fall[0] - gx, fall[1] - gz), an = i % 2 ? .5 : -.6;")
R("mix(-12.2, -9.6, ease(k)), mix(2.3, 1.9, k)), q: P(mix(0, -2.2, ease((t - .8) / 1.5)), mix(0, .6, ease((t - .8) / 1.5)), mix(3.0, 1.2,","mix(-12.2, -8.6, ease(k)), mix(2.3, 2.5, k)), q: P(mix(0, -2.0, ease((t - .8) / 1.5)), mix(0, .6, ease((t - .8) / 1.5)), mix(3.0, 1.15,")
R("P(mix(-4.6, -6.2, ease(k)), mix(-15.4, -17.2, ease(k)), mix(2.0, 3.1, ease(k))), q: P(26, 14, mix(10.5, 12.5, k)), fov: 44","P(mix(-5.6, -6.6, ease(k)), mix(-15.6, -16.8, ease(k)), mix(2.15, 2.5, ease(k))), q: P(30, 2.5, mix(9.5, 11, k)), fov: 46")
R("cam: (t, k) => ({ p: P(mix(-15.5, -13.8, k), mix(-7.5, -5.5, k), mix(3.0, 2.7, k)), q: P(3, .6, 2.7), fov: 38,","cam: (t, k) => ({ p: P(view[0] * mix(1.06, .94, k), view[1] * mix(1.06, .94, k), mix(3.1, 2.8, k)), q: P(1.5, .4, 2.5), fov: 40,")
R("F = of(2, foot), H = of(3, horse), N = min(24, G.length), base = [...c.O], quiet = .55;","""F = of(2, foot), H = of(3, horse), N = min(24, G.length), base = [...c.O], quiet = .55;
        // 山上の陣は幕に囲まれている。幕にも木にもさえぎられず、谷の側から人の顔が見える所へ構える
        const Q = c.T.curtains ?? [], loc = (x, z) => [(x - M[0]) * c.e[0] + (z - M[1]) * c.e[1], (x - M[0]) * c.r[0] + (z - M[1]) * c.r[1]], WL = Q.map((w) => [...loc(w[0], w[1]), ...loc(w[2], w[3])]).filter((w) => hypot(w[0], w[1]) < 70), sd = (a, b, c, d, x, y) => (c - a) * (y - b) - (d - b) * (x - a), cut = (a, b, x, y) => WL.some((w) => sd(a, b, x, y, w[0], w[1]) * sd(a, b, x, y, w[2], w[3]) < 0 && sd(...w, a, b) * sd(...w, x, y) < 0), gapW = (x, y) => WL.reduce((m, w) => { const dx = w[2] - w[0], dy = w[3] - w[1], t = max(0, min(1, ((x - w[0]) * dx + (y - w[1]) * dy) / (dx * dx + dy * dy || 1))); return min(m, hypot(x - w[0] - dx * t, y - w[1] - dy * t)); }, 99);
        let view = [-15, -7], vs = 1e9; for (let w = -PI; w < PI; w += .13) for (const R of [10, 12.5, 15, 18]) { const a = -cos(w) * R, b = sin(w) * R, [x, z] = [M[0] + c.e[0] * a + c.r[0] * b, M[1] + c.e[1] * a + c.r[1] * b], s = abs(w) * 1.6 + (cut(a, b, 0, 0) ? 14 : 0) + (cut(a, b, 6, 6) ? 4 : 0) + (cut(a, b, 6, -6) ? 4 : 0) + (gapW(a, b) < 2.5 ? 8 : 0) + trees(x, z, 3) * 9 + abs(heightAt(x, z) - heightAt(...M)) * .5 + abs(R - 14) * .1; if (s < vs) { vs = s; view = [a, b]; } }
        const free = (a, u, v) => gapW(u, v) > 1.3 && hypot(u - view[0], v - view[1]) > 3.4 && !(abs(u * view[1] - v * view[0]) / hypot(...view) < 1.5 && u * view[0] + v * view[1] > 0);""")
R("if (abs(v) < 3 && rw < 1) { a.ex = 0; return; }","if (!free(a, u, v)) { a.ex = 0; return; }")
R("[3, 4.5, 7, 8, 3, 5, 11, 12, 9][i]; put(a,","[3, 4.5, 7, 8, 3, 5, 11, 12, 9][i]; if (gapW(u, v) < 2.4) return; put(a,")
# 寄りの武将に当てる柔らかい光（逆光で黒くつぶれないように）
R("world, sound }) {\n","world, sound, U3 }) {\n") if "world, sound }) {\n" in t else None
R("E.focus = c.focus || c.p.distanceTo(c.q); E.dof = c.dof ?? 1; };","E.focus = c.focus || c.p.distanceTo(c.q); E.dof = c.dof ?? 1; if (U3) { U3.uFill.value.w = 0; if (s.fill && lord) { U3.uFill.value.set(lord.x, heightAt(lord.x, lord.z) + 2.1 * S, lord.z, s.fill); U3.uFillAt.value.copy(camera.position); U3.uFillAt.value.y += 2.2; } } };")
R("E.end = () => { T.duo = false;","E.end = () => { if (U3) U3.uFill.value.w = 0; T.duo = false;")
R("{ len: 1.9, slow: .8, set()","{ len: 1.9, slow: .8, fill: .75, set()"); R("t < 2.0 ? .62 : 1, set()","t < 2.0 ? .62 : 1, fill: .4, set()"); R("{ len: 3.7, slow: 1, set() { move(...M);","{ len: 3.7, slow: 1, fill: .5, set() { move(...M);")
io.open(p,'w',encoding='utf-8',newline='').write(t)
q='p250.py'; t=io.open(q,encoding='utf-8').read(); R("who: c.who, world, sound };\")","who: c.who, world, sound, U3: U };\")"); io.open(q,'w',encoding='utf-8',newline='').write(t)
