// 専用の場面を、その時の部隊が実際にいる所で撮るための場所選び。
// findStage({ T, SIM, world, heightAt, sun, east, west }) … east / west は部隊idの並び（east が画面の右）。
// 戻り値 { at:[x,z], r:[rx,rz], f:[fx,fz], hide(x,z), from, d } を pvStage の place に渡すと、舞台がそこへ据わる。
// ぶつかっている線の真ん中を基準に、木・幕・柵・川と重ならない空いた所を、近い順に選ぶ。向きは本当の両軍の並びに合わせる
const { sin, cos, PI, max, min, abs, atan2, hypot } = Math, wrap = (a) => atan2(sin(a), cos(a));
const cohorts = (SIM, ids) => ids.flatMap((id) => { const u = SIM.byId[id]; return u ? u.cohorts ?? u.parts?.flatMap((p) => p.cohorts) ?? [] : []; }).filter((g) => g.n > 0);
// 両軍が向き合っている線の真ん中と、西から東への向き
export function frontOf({ SIM, east, west }) {
  const E = cohorts(SIM, east), W = cohorts(SIM, west); if (!E.length || !W.length) return null; const P = [];
  for (const w of W) { let b = null; for (const e of E) { const d = hypot(e.x - w.x, e.z - w.z); if (!b || d < b.d) b = { d, x: (e.x + w.x) / 2, z: (e.z + w.z) / 2, dx: e.x - w.x, dz: e.z - w.z }; } P.push(b); }
  P.sort((a, b) => a.d - b.d); const N = P.slice(0, max(3, Math.ceil(P.length * .3))).filter((q) => q.d < P[0].d + 90); let c = null; // いちばん多く集まっている所
  for (const q of N) { const s = N.reduce((m, o) => m + max(0, 1 - hypot(o.x - q.x, o.z - q.z) / 130), 0); if (!c || s > c.s) c = { s, q }; }
  const L = N.filter((o) => hypot(o.x - c.q.x, o.z - c.q.z) < 130), n = L.length, mid = (g) => [g.reduce((s, o) => s + o.x, 0) / g.length, g.reduce((s, o) => s + o.z, 0) / g.length], a = mid(E.filter((g) => hypot(g.x - c.q.x, g.z - c.q.z) < 260).concat(L.map((o) => ({ x: o.x + o.dx / 2, z: o.z + o.dz / 2 })))), b = mid(W.filter((g) => hypot(g.x - c.q.x, g.z - c.q.z) < 260).concat(L.map((o) => ({ x: o.x - o.dx / 2, z: o.z - o.dz / 2 })))), l = hypot(a[0] - b[0], a[1] - b[1]) || 1;
  return { x: L.reduce((s, o) => s + o.x, 0) / n, z: L.reduce((s, o) => s + o.z, 0) / n, r: [(a[0] - b[0]) / l, (a[1] - b[1]) / l], gap: c.q.d };
}
export function findStage({ T, SIM, world, heightAt, sun, east, west, reach = 180, wide = 26, deep = 46 }) {
  const F = frontOf({ SIM, east, west }); if (!F) return null; const R = reach + 90, near = (x, z, r = R) => abs(x - F.x) < r && abs(z - F.z) < r;
  const trees = world.treeObstacles.filter((t) => near(t.x, t.z)), pal = (world.palisade ?? []).filter((t) => near(t[0], t[1])), wall = (T.curtains ?? []).flatMap((w) => [0, .5, 1].map((k) => [w[0] + (w[2] - w[0]) * k, w[1] + (w[3] - w[1]) * k])).filter((w) => near(w[0], w[1])), a0 = atan2(F.r[1], F.r[0]), sa = atan2(sun.x, sun.z); let best = null;
  const sunny = (d) => max(0, 1.0 - d) * 9 + max(0, d - 1.8) * 3; // 日を正面に受けると人が黒くつぶれ、背にすると平らに見える。斜め前から差す向きがよい
  for (let ox = -reach; ox <= reach; ox += 20) for (let oz = -reach; oz <= reach; oz += 20) { const d = hypot(ox, oz); if (d > reach) continue; const x0 = F.x + ox, z0 = F.z + oz, base = d * .05; if (best && base > best.c) continue;
    for (const da of [0, .25, -.25, .5, -.5, .75, -.75, .95, -.95]) for (const flip of [1, -1]) { const r = [cos(a0 + da), sin(a0 + da)], f = [r[1] * flip, -r[0] * flip]; let c = base + abs(da) * 2.6 + (flip < 0 ? 2.5 : 0) + sunny(abs(wrap(atan2(f[0], f[1]) - sa))) + max(0, 1.3 - abs(wrap(atan2(f[0] + r[0] * .9, f[1] + r[1] * .9) - sa))) * 9; /* 騎馬は右斜め前を向いて撮るので、その向きでも日を正面に受けない */ if (best && c > best.c) continue;
      const at = (x, z) => [(x - x0) * r[0] + (z - z0) * r[1], (x - x0) * f[0] + (z - z0) * f[1]], hit = (x, z, m, w) => { const [u, v] = at(x, z); if (v > -24 - m && v < 2 && abs(u) < 7 + m + max(0, v + 24) * .42) return w * 6; /* カメラの居る側と、狙う相手までのあいだ */ if (v >= 2 && v < deep && abs(u) < wide + m) return w * (v < 22 ? 2.2 : 1); return v >= deep && v < deep + 45 && abs(u) < 30 ? w * .12 : 0; };
      for (const t of trees) { c += hit(t.x, t.z, t.r, 3); if (best && c > best.c) break; } if (best && c > best.c) continue; for (const t of pal) c += hit(t[0], t[1], 1, 1); for (const w of wall) c += hit(w[0], w[1], 2, 6); if (best && c > best.c) continue;
      const P = (u, v) => [x0 + r[0] * u + f[0] * v, z0 + r[1] * u + f[1] * v], h0 = heightAt(x0, z0);
      for (let u = -wide; u <= wide; u += 13) for (let v = -20; v <= deep; v += 11) { const [x, z] = P(u, v), w = world.waterAt ? world.waterAt(x, z) : 9, h = heightAt(x, z) - h0; if (w < 2) c += abs(u) < 14 && v < 20 ? 6 : 2; c += max(0, abs(h) - 1.6) * (v < 12 ? .9 : .35); }
      if (!best || c < best.c) best = { c, at: [x0, z0], r, f, d, flip, da }; } }
  if (!best) return null; const { at, r, f } = best;
  // 舞台に重なる所の実際の部隊だけを隠す。奥と両脇に離れた軍勢は、そのまま背景に見せる
  best.hide = (x, z) => { const u = (x - at[0]) * r[0] + (z - at[1]) * r[1], v = (x - at[0]) * f[0] + (z - at[1]) * f[1]; return v > -80 && v < 118 && abs(u) < 95 + max(0, v) * .1; }; best.from = F; return best;
}
// 見通し：p から c までのあいだを、木・幕・竹矢来・地面が塞ぐ重さ。0 なら何も塞がない
export function sightCost({ T, world, heightAt }, p, c, { trees, end = 1.2, pad = .5 } = {}) {
  const dx = c.x - p.x, dz = c.z - p.z, R = hypot(dx, dz) || 1, y = (a) => p.y + (c.y - p.y) * a / R; let s = 0;
  for (const t of trees ?? world.treeObstacles.filter((t) => abs(t.x - p.x) < R + 12 && abs(t.z - p.z) < R + 12)) { const ex = t.x - p.x, ez = t.z - p.z, a = (ex * dx + ez * dz) / R, q = abs(ex * dz - ez * dx) / R; if (a > -t.r * .6 && a < R - end && q < t.r + pad && t.top > y(a) - 1) s += 6 * (1 - .6 * q / (t.r + pad)); }
  const o = (ax, az, bx, bz, x, z) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
  for (const w of T.curtains ?? []) if (o(p.x, p.z, c.x, c.z, w[0], w[1]) * o(p.x, p.z, c.x, c.z, w[2], w[3]) < 0 && o(w[0], w[1], w[2], w[3], p.x, p.z) * o(w[0], w[1], w[2], w[3], c.x, c.z) < 0 && min(p.y, c.y) < heightAt(w[0], w[1]) + 2.9) s += 9;
  for (const t of world.palisade ?? []) { const ex = t[0] - p.x, ez = t[1] - p.z, a = (ex * dx + ez * dz) / R; if (a > 0 && a < R - 2 && abs(ex * dz - ez * dx) / R < .8 && t[2] + 3.4 > y(a)) s += 1.5; }
  for (let k = .08; k < .95; k += .06) if (heightAt(p.x + dx * k, p.z + dz * k) + .15 > p.y + (c.y - p.y) * k) s += 3; return s;
}
// 街道での落馬など、一人が駆けて来る場面の据え場所。x, z は本当に起きた所、yaw は駆けて来る向き。
// u は追手の来る方（駆ける向きの逆）、v は横。落ちるのは u≈25 の所で、カメラは u≈14・v≈-14 に立つ
export function findRoad({ T, world, heightAt, sun, x, z, yaw, reach = 160 }) {
  const sa = atan2(sun.x, sun.z);
  const near = (px, pz) => hypot(px - x, pz - z) < reach + 130, trees = world.treeObstacles.filter((t) => near(t.x, t.z)), pal = (world.palisade ?? []).filter((t) => near(t[0], t[1])), wall = (T.curtains ?? []).filter((w) => near(w[0], w[1])); let best = null;
  for (let ox = -reach; ox <= reach; ox += 16) for (let oz = -reach; oz <= reach; oz += 16) { const d = hypot(ox, oz); if (d > reach) continue; for (const da of [0, .2, -.2, .4, -.4, .6, -.6]) for (const flip of [1, -1]) { const e = [-sin(yaw + da), -cos(yaw + da)], r = [e[1] * flip, -e[0] * flip]; let c = d * .05 + abs(da) * 4 + max(0, 1.4 - abs(wrap(atan2(e[0] * .6 + r[0] * .8, e[1] * .6 + r[1] * .8) - sa))) * 12; /* 日を正面に受けない側から撮る */ if (best && c > best.c) continue; const at = [x + ox - e[0] * 25, z + oz - e[1] * 25], P = (u, v) => [at[0] + e[0] * u + r[0] * v, at[1] + e[1] * u + r[1] * v];
      const hit = (px, pz, m, w) => { const u = (px - at[0]) * e[0] + (pz - at[1]) * e[1], v = (px - at[0]) * r[0] + (pz - at[1]) * r[1]; if (v > -19 - m && v < 3 && u > 8 - m && u < 44 + m) return w * 6; if (u > -6 - m && u < 62 && abs(v) < 10 + m) return w * 2.2; return u >= 62 && u < 92 && abs(v) < 9 ? w * .8 : 0; };
      for (const t of trees) { c += hit(t.x, t.z, t.r, 3); if (best && c > best.c) break; } if (best && c > best.c) continue; for (const t of pal) c += hit(t[0], t[1], 1, 1); for (const w of wall) c += hit(w[0], w[1], 2, 6) + hit(w[2], w[3], 2, 6);
      const h0 = heightAt(...P(25, 0)); for (let u = 0; u <= 75; u += 12) for (const v of [-14, -7, 0, 7]) { const q = P(u, v), h = heightAt(...q) - h0; if (world.waterAt && world.waterAt(...q) < 2) c += u < 50 ? 6 : 3; c += max(0, abs(h) - 1.4) * (u < 45 ? .9 : .3); }
      if (!best || c < best.c) best = { c, at, e, r, d, da }; } }
  if (!best) return null; const { at, e, r } = best; best.hide = (px, pz) => { const u = (px - at[0]) * e[0] + (pz - at[1]) * e[1], v = (px - at[0]) * r[0] + (pz - at[1]) * r[1]; return u > -70 && u < 230 && abs(v) < 110; }; return best;
}
