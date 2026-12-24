# 専用の場面を実際の部隊の位置で撮る・鉄砲と矢の撃ち合いを見渡す合間・武将の寄りの見通し。
# 写しの根で python p260.py <kai のパス>。basho.js はこの台本と同じ所に置いてある
import sys, os, shutil
sys.path.insert(0, sys.argv[1]); from ed import J, F
here = os.path.dirname(os.path.abspath(__file__)); shutil.copyfile(os.path.join(here, 'basho.js'), 'site/js/basho.js')

# ── 舞台の置き場所を外から渡せるようにする。渡さなければ（予告編）今までと同じ
s = J('pvscene')
s.R("export function pvStage(name, { T, SIM, camera, target, heightAt, sun, ids }) {", "export function pvStage(name, { T, SIM, camera, target, heightAt, sun, ids, place }) { // place は basho.js の findStage が選ぶ。本編では、部隊が実際にいる所に据える")
s.R("O = def.at ?? FIELD; st.x = O[0]; st.z = O[1];", "O = place?.at ?? def.at ?? FIELD; st.x = O[0]; st.z = O[1]; st.hide = place?.hide ?? null;")
s.R("const w = def.dir ? 0 : atan2(sun.x, sun.z) + def.off, r = def.dir ? [-def.dir[0], -def.dir[1]] : [-cos(w), sin(w)], f = [r[1], -r[0]],", "const w = def.dir ? 0 : atan2(sun.x, sun.z) + def.off, r = place?.r ?? (def.dir ? [-def.dir[0], -def.dir[1]] : [-cos(w), sin(w)]), f = place?.f ?? [r[1], -r[0]],")
s.save()

# ── 舞台のあいだ隠すのは、舞台に重なる隊だけ。周りの本物の軍勢は背景に残す
t = J('troops')
t.R("if (Math.hypot(g.x - sg.x, g.z - sg.z) < 260) continue; }", "if (sg.hide ? sg.hide(g.x, g.z) : Math.hypot(g.x - sg.x, g.z - sg.z) < 260) continue; }")
# 煙の板の四角い縁：模様のゆらぎが半径を縮めるため、板の端でも濃さが残って直線で切れていた。端の手前で必ず 0 にする（濃くはならない）
t.R("a=smoothstep(1.,.1,r+(n-.5)*1.3+(m-.5)*.6)*fk;", "a=smoothstep(1.,.1,r+(n-.5)*1.3+(m-.5)*.6)*smoothstep(1.,.36,r+max(0.,m-.45)*.5)*fk;")
t.R("float a=smoothstep(1.,.15,r+(n-.5)*1.3+(m-.5)*.5)*vA;", "float a=smoothstep(1.,.15,r+(n-.5)*1.3+(m-.5)*.5)*smoothstep(1.,.36,r+max(0.,m-.45)*.5)*vA;")
# 撃ち合いを見渡すあいだだけ、弓の組が次々に射る。一本ごとの太さ・色・飛び方は変えない
t.R("  const arrow = fxMesh(quad, {}, `out vec2 fu;", "  const AN = 8, VL = { value: 0 }, aP = [], aK = []; for (let i = 0; i < AN; i++) for (let k = 0; k < 6; k++) { aP.push(...quad.slice(k * 3, k * 3 + 3)); aK.push(i); } // ak≧1 は続けて射た分。T.volley が 1 の時だけ出す\n  const arrow = fxMesh(aP, { ak: [aK, 1] }, `in float ak; uniform float uVolley; out vec2 fu;")
t.R("float t=C2.y-${F1(T_LOOSE)}; if(t<0.||t>2.7)return; float S=uScale[2],s=h1(iid*.37),el=.20+.22*h1(iid*.91);", "if(ak>.5&&uVolley<.5)return; float t=mod(C2.y-${F1(T_LOOSE)}+ak*.75+step(.5,ak)*.7*h1(iid*.53+ak),6.); if(t>2.7)return; float S=uScale[2],s=h1(iid*.37+ak*1.7),el=.20+.22*h1(iid*.91+ak*2.3);")
t.R("  T.muzzle2 = near[1]; T.flash =", "  arrow.m.material.uniforms.uVolley = T.volley = VL; T.muzzle2 = near[1]; T.flash =")
t.save()

c = J('scene')
c.R("heightAt, who = 'ii' }) {", "heightAt, who = 'ii', place: P0 = null }) { // P0 は basho.js の findRoad が選んだ場所")
c.R("e = [(a0[0] - b0[0]) / L, (a0[1] - b0[1]) / L]", "e = P0?.e ?? [(a0[0] - b0[0]) / L, (a0[1] - b0[1]) / L]")
c.R("O = [mix(a0[0], b0[0], place), mix(a0[1], b0[1], place)]; st.x = O[0]; st.z = O[1];", "O = P0?.at ?? [mix(a0[0], b0[0], place), mix(a0[1], b0[1], place)]; st.x = O[0]; st.z = O[1]; st.hide = P0?.hide ?? null;")
c.R(", r = [e[1], -e[0]], place = who", ", r = P0?.r ?? [e[1], -e[0]], place = who")
c.R("done: false, stage: O };", "done: false, stage: O, clear: P0 ? 15 : undefined }; // 茂った草地では、カメラの前の草を広めに低くする")
c.save()

m = J('main')
m.R("import { makeSound } from './sound.js';", "import { makeSound } from './sound.js'; import { findStage, findRoad, sightCost } from './basho.js';")
# 差し込み：here を書いた場面は、[東の隊, 西の隊] がぶつかっている実際の所で撮る
m.R("  fukushima_clash: { k: 'clash', seq: [0, 1, 2] },", "  fukushima_clash: { k: 'clash', seq: [0, 1, 2], here: [['fukushima'], ['ukita']] }, // here＝[東の隊, 西の隊]。両軍がいま向き合っている所に舞台を据える")
m.R("sun: U.uSunDir.value, ids: c.ids, who: c.who, world, sound, U3: U };", "sun: U.uSunDir.value, ids: c.ids, who: c.who, world, sound, U3: U, place: c.here === 'impact' ? e.impact && findRoad({ T: troops, world, heightAt, sun: U.uSunDir.value, ...e.impact }) : c.here ? stagePlace(...c.here) : null };")
m.R("const wantCut = (e) =>", "// 専用の場面を据える所。両軍の隊の id を渡すと、ぶつかっている所の近くで、木・幕・柵・川と重ならない場所と向きを返す\nfunction stagePlace(east, west) { troops.update(SIM, 0, 1, marchPosition); const p = findStage({ T: troops, SIM, world, heightAt, sun: U.uSunDir.value, east, west }); if (window.__manual) window.__place = p; return p; }\nconst wantCut = (e) =>")
m.R("ukita_flee: { k: 'rout', seq: [0, 2, 3],", "ukita_flee: { k: 'rout', seq: [0, 2, 3], here: [['fukushima', 'terazawa', 'kobayakawa'], ['ukita']],")
# 忠勝の落馬は 700m 南の決まった所で撮っていた。落馬の起きた所の街道筋へ据える（直政の場面は 75m の差で、背景も合っているので触らない）
m.R("honda_fall: { k: 'shimazu', who: 'honda', seq: [0] },", "honda_fall: { k: 'shimazu', who: 'honda', seq: [0], here: 'impact' },")

# ── 撃ち合いを見渡す合間（8時50分ごろ）
m.R("h0 = THREE.MathUtils.lerp(g0, 5.2, sm(k * 1.05));", "h0 = THREE.MathUtils.lerp(g0, f.h1 ?? 5.2, sm(k * 1.05));")
m.R("  if (k >= 1) { h.fly = null; h.shot = {", "  if (k >= 1 && f.then) { h.fly = null; h.shot = f.then; h.shots++; return; }\n  if (k >= 1) { h.fly = null; h.shot = {")
m.R("function hotName(d) {", """// 鉄砲と矢が行き交う所を、列の斜め上から見渡す。撃っている組がいちばん多く画に入り、木に塞がれない側を選んで、列に沿ってゆっくり渡る
// その場所のまわりで、西軍から東軍へ向かう向き
function eastward(x, z, d) { const c = { E: [0, 0, 0], W: [0, 0, 0] }; for (const g of SIM.cohorts) { const q = c[(g.company.unit.group ?? g.company.unit).side]; if (g.n && q && Math.hypot(g.x - x, g.z - z) < 110) { q[0] += g.x * g.n; q[1] += g.z * g.n; q[2] += g.n; } } const { E, W } = c; let e = [E[0] / (E[2] || 1) - W[0] / (W[2] || 1), E[1] / (E[2] || 1) - W[1] / (W[2] || 1)]; if (!E[2] || !W[2] || Math.hypot(...e) < 6) { const k = (d.a.company.unit.group ?? d.a.company.unit).side === 'E' ? 1 : -1; e = [d.dx * k, d.dz * k]; } const l = Math.hypot(...e) || 1; return [e[0] / l, e[1] / l]; }
function overlook(b) {
  const d = b.d, m = (d.gap ?? 40) * .5, F = troops.firing(), hot1 = new Set(F), idle = SIM.cohorts.filter((g) => g.n && !hot1.has(g)), mx = d.a.x - d.dx * m, mz = d.a.z - d.dz * m, near = F.filter((g) => Math.hypot(g.x - mx, g.z - mz) < 60), mean = (k, o) => near.length ? (o + near.reduce((q, g) => q + g[k], 0) / near.length) / 2 : o, cx = mean('x', mx), cz = mean('z', mz); // 撃っている組が集まる側へ少し寄せる
  const trees = world.treeObstacles.filter((t) => Math.abs(t.x - cx) < 150 && Math.abs(t.z - cz) < 150), sun = U.uSunDir.value, D = eastward(cx, cz, d), V = [-D[1], D[0]], fov = 36, tx = Math.tan(fov * Math.PI / 360) * camera.aspect * .9; let best = null;
  // 画に入る撃ち手の多さ。真ん中ほど重く数え、手前を塞ぐ槍の列は減らす
  const seen = (p, c) => { const L = Math.hypot(c.x - p.x, c.z - p.z) || 1, ux = (c.x - p.x) / L, uz = (c.z - p.z) / L, at = (g) => { const ex = g.x - p.x, ez = g.z - p.z, a = ex * ux + ez * uz; return [a, Math.abs(ex * uz - ez * ux) / (Math.max(a, 1) * tx)]; }; let n = 0, k = 0; for (const g of F) { const [a, q] = at(g); if (a > 24 && a < 170 && q < 1) n += (g.role === 'yumi' ? 1.5 : 1) * Math.min(1, 80 / a) * (1.2 - .8 * q); } for (const g of idle) { const [a, q] = at(g); if (a > 0 && a < L * .8 && q < 1.1) k += .55; } return Math.min(9, n) - Math.min(4, k); };
  for (const w of [-.8, -.6, -.4, -.2, 0, .2, .4, .6, .8]) /* 東軍が画面の右になる側からだけ撮る */ for (const R of [46, 54, 62]) for (const H of [22, 27]) for (const side of [1, -1]) { const ux = V[0] * Math.cos(w) + D[0] * Math.sin(w), uz = V[1] * Math.cos(w) + D[1] * Math.sin(w), p = hAt(cx + ux * R, cz + uz * R, H), c = hAt(cx, cz, 2.5), go = (v, k, h) => hAt(v.x + (c.x - v.x) * .14 + V[0] * k, v.z + (c.z - v.z) * .14 + V[1] * k, h), p1 = go(p, 9 * side, 8.5), c1 = go(c, 3 * side, 9); // 上から両軍の間を見せ、降りながら渡る。低くなると、矢が明るい空と靄を背に浮かぶ
    const sc = seen(p, c) + seen(p1, c1) - (sightCost({ T: troops, world, heightAt }, p, c, { trees, pad: 1.5 }) + sightCost({ T: troops, world, heightAt }, p1, c1, { trees, pad: 2 })) * .7 - Math.abs(R - 52) * .03 - Math.max(0, -(ux * sun.x + uz * sun.z) / (Math.hypot(sun.x, sun.z) || 1) + .1) * 7 /* 日を正面に受けると白くかすむ */; if (!best || sc > best.sc) best = { sc, p, c, p1, c1, H }; }
  const { p, c, p1, c1, H } = best, len = 11, go = track(p, p1, c, c1, len), late = (t) => { const x = Math.min(1, t / len); return len * (x * .2 + (1 - (1 - x) * (1 - x)) * .8); }; /* 早めに降りて、矢がよく見える低い所に長く留まる */ return { p, c, shot: { kind: 'overlook', t: 0, len, fov, step: (dt, t) => go(dt, late(t)) }, h1: H };
}
function hotName(d) {""")
m.R("function peekStep(dt) {\n", "function peekStep(dt) {\n  { const k = hot?.fly?.then?.kind ?? hot?.shot?.kind; if (k === 'overlook') troops.volley.value = 1; else if (hot || clearance() > 260) troops.volley.value = 0; } // 見渡しのあいだは、弓の組が続けて射る\n")
m.R("寄り道は四カットで切り上げて、合戦へ戻る。「他の激戦区を見る」を押せば次の激戦へ */", "寄り道は四カットで切り上げて、合戦へ戻る。「他の激戦区を見る」を押せば次の激戦へ */ if (h.peek && h.want && h.shots >= h.want) { s.len = s.t; return; } /* 合間は、決めたカットを見せ終えたら足さずに空へ戻る */")
m.R("let idleT = 0, peekT = 30, fovBack = false, shootShown = null;", "let idleT = 0, peekT = 30, fovBack = false, shootShown = null, overShown = null;")
m.R("shoot = T1 > 8.6 && T1 < 9.5 && shootShown !== seekVersion; if (idleT < (shoot ? 1.2 : 2.6) || peekT < (shoot ? 8 : 36)) return;", "over = T1 > 8.8 && T1 < 9.2 && overShown !== seekVersion && (shootShown === seekVersion || T1 > 8.87), shoot = over || (T1 > 8.6 && T1 < 9.5 && shootShown !== seekVersion); /* 8時50分を過ぎたら、もう一度だけ、鉄砲と矢の行き交う所を上から見渡す */ if (idleT < (shoot ? 1.2 : 2.6) || peekT < (shoot ? 8 : 36)) return;")
m.R("if (S0) shootShown = seekVersion; if (!b)", "if (S0) { if (over) overShown = seekVersion; else shootShown = seekVersion; } if (!b)")
# 両軍の間を横から見る画は、低くて手前の人垣しか映らなかった。同じ見渡しの選び方に替える
m.R("exchange: () => bestOf(40, () => {", "exchange: () => { const o = overlook({ d }).shot; return { s: 0, fov: o.fov, len: 6.4, step: o.step }; },\n    exchangeLow: () => bestOf(40, () => {")
m.R("volley: 0, bows: 0, exchange: 0,", "volley: 0, bows: 0, exchange: 0, exchangeLow: 0,")
m.R("if (S0) { h.plan = ['volley', 'bows', 'exchange']; h.want = 3; }", "const O = S0 && over ? overlook(S0) : null; if (O) { h.plan = []; h.want = 1; } else if (S0) { h.plan = ['volley', 'bows', 'exchange']; h.want = 3; }")
m.R("document.body.classList.add('peek'); glide(h, b); h.fly.dur =", "document.body.classList.add('peek'); glide(h, b); if (O) Object.assign(h.fly, { p1: O.p, t1: O.c, D: Math.hypot(O.p.x - h.fly.p0.x, O.p.z - h.fly.p0.z), h1: O.h1, then: O.shot }); h.fly.dur =")
m.save()
