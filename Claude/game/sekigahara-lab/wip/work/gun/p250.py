# 鉄砲を撃つ場面：左近狙撃・問鉄砲・朝霧の先陣・島津の威嚇の差し込みと、場面ごとの銃声。ほかの撃ち合いにも音を付ける
import sys,os,shutil; S=sys.argv[1]; sys.path.insert(0,S)
from ed import *
HERE=os.path.dirname(os.path.abspath(__file__)); shutil.copy(HERE+'/p250_files/gunscene.js','site/js/gunscene.js')
# ── 構えの型：片膝、立って上へ、座って上へ、抱え起こす、膝をついて待つ
m=J('motion')
m.R("// 弓：打ち起こし、引き分け、離れ","""// 片膝の構え（n）、立ったまま山を仰ぐ構え（u）、座ったまま頭の上へ向ける構え（v）。発砲の時刻はどれも T_FIRE
const NS = { ...ZS, y: -.42, z: 0, pp: 2, Lx: .15, Lz: .27, Lt: 2, Rx: -.13, Rz: -.40, Ry: .055, Rt: -26, Rp: 56, wy: .80, we: 30 }, NA = { ...ZA, wy: 1.06 };
const aimShot = (name, rest, on, kick) => add(name, [[0, rest], [2.4, { hp: 2, cp: 12 }], [3.4, { ...rest, ...on, wy: on.wy - .03, we: on.we + 4 }], [4.1, on], [4.9, { cp: on.cp + 1.2, we: on.we - .5 }], [5.5, { cp: on.cp, we: on.we }], [6.1, { cp: on.cp - .6 }], [T_FIRE - .02, { cp: on.cp - .8 }], [T_FIRE + .06, { we: on.we + 9, wz: on.wz - .10, wy: on.wy + .035, cp: on.cp - 9, cy: -21, z: (rest.z ?? 0) - .05, hp: 3 }], [T_FIRE + .30, { we: on.we + 4, wz: on.wz - .05, wy: on.wy + .015, z: (rest.z ?? 0) - .03 }], [T_FIRE + .8, { ...on, we: on.we + 1, z: (rest.z ?? 0) - .02 }], [T_FIRE + 1.5, { cp: 6, hp: -4, wy: on.wy - .10, we: on.we + 14 }], [9, { ...rest, hp: 0 }]], 9);
aimShot('nShot', NS, NA); aimShot('vShot', ZS, { ...ZA, wy: .905, we: 13, cp: 4, hp: 3 });
aimShot('uShot', { ...TI, fl: 0, gl: .20, gr: -.04, wx: -.08, wy: 1.02, wz: .34, we: 56, wd: 16, cp: 8, hp: 12, z: 0 }, { ...aim, we: 13, wy: 1.405, wz: .545, cp: 1, hp: 4 });
{ const K = { ...DEF, y: -.41, z: 0, pp: 6, Lx: .15, Lz: .27, Lt: 6, Rx: -.13, Rz: -.38, Ry: .055, Rt: -14, Rp: 56, fl: 1, lx: .16, ly: .62, lz: .34, fr: 0, wx: -.36, wy: .92, wz: .20, we: 87, wd: 0, cp: 10, hp: 4 };
  add('nWait', [[0, K], [1.4, { hy: 12, cp: 12 }], [2.6, { hy: -8, cp: 9 }], [4, K]], 4); // 槍を立て、膝をついて待つ
  add('nTend', [[0, { ...K, y: -.24, cp: 18 }], [.45, { ...K, y: -.42, cp: 34, pp: 16, hp: 22, lx: .10, ly: .42, lz: .58 }], [1.1, { ly: .36, lz: .64, cp: 39, hp: 14 }], [1.9, { ly: .44, lz: .60, cp: 33, hy: 10 }], [2.8, { ly: .38, cp: 37, hy: -6 }], [4, { ly: .42, cp: 35, hy: 0 }]], 4); }
// 弓：打ち起こし、引き分け、離れ""")
m.save()
a=J('agents')
a.R("zShot: 12, hHit: 8,","zShot: 12, nShot: 9, uShot: 9, vShot: 9, teppo: 9, nWait: 4, nTend: 4, hHit: 8,")
a.save()
# ── 筒先の位置：構えごとの高さと向き
t=J('troops')
G="(abs(C2.x-${F1(CL.teppo)})<.4||abs(C2.x-${F1(CL.zShot)})<.4); }"
t.R(G,"(abs(C2.x-${F1(CL.teppo)})<.4||abs(C2.x-${F1(CL.zShot)})<.4||abs(C2.x-${F1(CL.nShot)})<.4||abs(C2.x-${F1(CL.uShot)})<.4||abs(C2.x-${F1(CL.vShot)})<.4); }")
t.R("return A.xyz+(fwd*(lo?1.50:1.29)+rgt*.07+vec3(0,lo?1.0:1.53,0))*S; }","vec2 q=lo?vec2(1.50,1.0):vec2(1.29,1.53); if(abs(C2.x-${F1(CL.nShot)})<.4) q=vec2(1.50,1.185); if(abs(C2.x-${F1(CL.uShot)})<.4) q=vec2(1.24,1.70); if(abs(C2.x-${F1(CL.vShot)})<.4) q=vec2(1.44,1.22); return A.xyz+(fwd*q.x+rgt*.07+vec3(0,q.y,0))*S; }")
t.R("if (T.spread === false || T.agents.stage) near[1].set(null); return; }","if (T.spread === false || (T.agents.stage && !T.duo)) near[1].set(null); return; }")
t.R("T.flash = (cam) => { near[0].dim = 1;","T.muzzle2 = near[1]; T.flash = (cam) => { if (!T.duo) near[0].dim = 1;")
# 札や解説で撃ち合いと言っている間は、近くに敵のいる鉄砲組も撃つ（見た目だけ。戦況の計算には触れない）
t.R("fire.add(g.id); T.fire = fire;","fire.add(g.id); if (T.fireMore) for (const id of T.fireMore) { const g = SIM.cohorts[id]; if (g?.n && g.phase !== 'rout' && !g.company.unit.routView) fire.add(id); } T.fire = fire;")
t.save()
z=J('muzzle')
z.R("M.set = (a, tau, S, up = 1.0, life = 1.6) =>","M.set = (a, tau, S, up = 1.0, life = 1.6, fw = up > 1.2 ? 1.29 : 1.52, el = .015) =>")
z.R("uM.uMa.value.set(s, .015, c)","uM.uMa.value.set(s, el || .015, c)")
z.R("(up > 1.2 ? 1.29 : 1.52)","fw",2)
z.save()
# ── 音：近い一発を六通り。斉射は一つの器にまとめ、谷の返りを付ける
s=J('sound')
s.R("  // いななき：一息に高く","""  // 斉射に使う一発。鋭い破裂と、腹に来る低い胴鳴り。一挺ずつ薬の量と筒の長さが違う
  K.crack = Array.from({ length: 7 }, (_, q) => { const hp = bq('hp', R(800, 1200), .7), md = bq('bp', R(1100, 1900), .6), lp = bq('lp', R(260, 400), .8), tl = bq('lp', R(520, 760), .6), f = R(40, 54), top = R(80, 115), a = R(.8, 1.25), k = R(13, 19); let p = 0; return buf(bake(1.5, (t) => { p += TAU * (f + top * exp(-t * 27)) / SR; const n = nz(); return tanh(2.3 * (hp(n) * 1.2 * a * exp(-t * 135) + md(n) * 1.7 * exp(-t * 44) + lp(n) * 2.3 * exp(-t * k) + sin(p) * 1.15 * exp(-t * 12.5)) + tl(nz()) * .55 * min(1, t / .03) * exp(-t * 4.2)) * .84; })); }); await rest();
  // いななき：一息に高く""")
s.R("  // 遠くの乱戦に散らす、仮の一打。","""  // 一場面ぶんの斉射。air は場所の響き：field 野、valley 山あい、fog 朝霧。返りは [遅れ, 大きさ, こもり]
  const AIR = { field: { lp: 0, echo: [[.34, .20, 900], [.78, .10, 560]] }, valley: { lp: 0, echo: [[.62, .40, 620], [1.34, .27, 430], [2.25, .16, 320]] }, fog: { lp: 5200, echo: [[.30, .24, 520], [.74, .15, 360]] } };
  Z.salvo = (air) => { const L = []; let bus = null, n = 0; const make = () => { const d = AIR[air] ?? AIR.field; bus = ctx.createGain(); bus.gain.value = 1; let o = bus; if (d.lp) { o = ctx.createBiquadFilter(); o.type = 'lowpass'; o.frequency.value = d.lp; bus.connect(o); L.push(o); } o.connect(G.sfx); L.push(bus); for (const [t, g, lp] of d.echo) { const q = ctx.createDelay(4), f = ctx.createBiquadFilter(), w = ctx.createGain(); q.delayTime.value = t; f.type = 'lowpass'; f.frequency.value = lp; w.gain.value = g; bus.connect(q); q.connect(f); f.connect(w); w.connect(G.sfx); const v = ctx.createGain(); v.gain.value = .5; w.connect(v); v.connect(G.rev); L.push(q, f, w, v); } };
    // d は耳までの距離。遠いほど高い音から先に消える。g は大きさ、delay は届くまでの秒
    return { fire({ delay = 0, d = 10, pan = 0, g = 1 }) { if (!G || !Z.on || ctx.state !== 'running' || F.still) return; if (!bus) make(); const t = ctx.currentTime + max(0, delay), a = g * .62 / (1 + pow(d / 30, 1.25)) / (1 + .05 * n); n++; if (d < 60) { Z.dip = max(Z.dip ?? 0, t + 1.4); G.mus.gain.setTargetAtTime(.2, t, .03); } const m = src(d < 90 ? turn('crack') : any(K.gun), t, a, { rate: .88 + Math.random() * .24, pan, lp: d < 12 ? 0 : clamp(16000 / (1 + d / 26), 520, 15000), wet: .10, bus }); ONE.push(m); Z.log?.push([t, a, 'salvo', d]); setTimeout(() => { n = max(0, n - 1); }, 900); },
      end() { if (!bus) return; const b = bus; b.gain.setTargetAtTime(0, ctx.currentTime, .5); setTimeout(() => { for (const x of L) x.disconnect(); }, 3500); bus = null; } }; };
  // 遠くの乱戦に散らす、仮の一打。""")
s.save()
# ── 本編へのつなぎ
h=J('main')
h.R("  ii_wound: { k: 'shimazu', seq: [3, 6, 7], late: true },","""  // 鉄砲を撃つ場面（gunscene.js）。said は、場面の中で先に言い終える台詞の数
  nukegake: { k: 'gun', name: 'senjin', seq: [0], said: 1, left: true },
  sakon: { k: 'gun', name: 'sakon', seq: [0, 1, 2, 3], said: 2 },
  toi_deppo: { k: 'gun', name: 'toi', seq: [0, 1], said: 1 },
  shimazu_shoot: { k: 'gun', name: 'shimazu', seq: [0, 1], said: 1 },
  ii_wound: { k: 'shimazu', seq: [3, 6, 7], late: true },""")
h.R("const m = await import(c.k === 'shimazu' ? './scene.js' : './pvscene.js'), ctx = { T: troops, SIM, camera, target: controls.target, heightAt, sun: U.uSunDir.value, ids: c.ids, who: c.who };","const m = await import(c.k === 'gun' ? './gunscene.js' : c.k === 'shimazu' ? './scene.js' : './pvscene.js'), ctx = { T: troops, SIM, camera, target: controls.target, heightAt, sun: U.uSunDir.value, ids: c.ids, who: c.who, world, sound, U3: U };")
h.R("h.e = c.k === 'shimazu' ? m.shimazuScene(ctx) : m.pvStage(c.k, ctx);","h.e = c.k === 'gun' ? m.gunScene(c.name, ctx) : c.k === 'shimazu' ? m.shimazuScene(ctx) : m.pvStage(c.k, ctx);")
h.R("x = cine.seq ? '' :","x = cine.seq ? s.say ?? '' :")
h.R("  const lines = LINES[e.id];\n","  const lines = seen ? LINES[e.id]?.slice(CUTS[e.id]?.said ?? 0) : LINES[e.id]; // 差し込みの中で言い終えた台詞は繰り返さない\n") if "  const lines = LINES[e.id];\n" in h.t else h.R("  const lines = LINES[e.id];\r\n","  const lines = seen ? LINES[e.id]?.slice(CUTS[e.id]?.said ?? 0) : LINES[e.id];\r\n")
h.R("cine.e && cine.e.S.length < 6) {","cine.e && cine.e.S.length < 6 && !cine.e.fog) {")
h.R("    if (group) puff(group.x, group.z, SIM.t);","    if (group && !cutWait) puff(group.x, group.z, SIM.t);")
# 音：場面ごとの地の音
h.R("near = 8; fights = K === 'shimazu' ? 0 : 200; }","near = 8; fights = K === 'shimazu' ? 0 : 200; if (E.gun) { ({ din = 0, roar = 0, near = 60 } = E.mix); fights = 0; } }")
h.R("if (cine?.e) level = cine.e.S.length === 1","if (cine?.e?.gun) level = cine.e.mix.level ?? 1; else if (cine?.e) level = cine.e.S.length === 1")
h.R("mute: pvOn, music: .62,","mute: pvOn, music: cine?.e?.gun ? cine.e.mix.music ?? .5 : .62,")
h.R("if (act && cine.e.S.length === 1 && cine.e.st.lead)","crowdShots(dt); if (act && !cine.e.gun && cine.e.S.length === 1 && cine.e.st.lead)")
h.R("const CUTS_KIND = (E) =>","""// 群れで描く鉄砲組の銃声。列ごとに火を噴く頃合い（troops.js の姿勢の計算と同じ周期）に合わせ、近い組から鳴らす
const VOLLEY = { ishida_attack: ['kuroda', 'hosokawa', 'sakon', 'gamo', 'ishida'], ishida_fence: ['ishida', 'kuroda', 'sakon', 'gamo'], sakon: ['kuroda', 'sakon'], sakon_voice: ['kuroda', 'sakon'], ishida_hold: ['ishida', 'kuroda', 'hosokawa'], fukushima_clash: ['fukushima', 'ukita_front', 'ukita'], otani_front: ['todo', 'kyogoku', 'otani2'], konishi_pressure: ['konishi', 'tsutsui', 'oda'], ishida_isolated: ['ishida', 'kuroda', 'tanaka'] };
let moreT = 0, moreId = null, shotTok = 0;
function crowdShots(dt) {
  const id = activeScene?.info ? cameraScene?.event?.id : null;
  if ((moreT -= dt) <= 0 || id !== moreId) { moreT = 1; moreId = id; const L = id && VOLLEY[id]; troops.fireMore = !L ? null : L.flatMap((u) => { const q = SIM.byId[u]; return q ? (q.cohorts ?? q.parts?.flatMap((p) => p.cohorts) ?? []).filter((g) => g.n && g.role === 'teppo' && SIM.cohorts.some((f) => f.n && f.role !== 'nimotsu' && f.company.unit.side !== g.company.unit.side && Math.abs(f.x - g.x) < 95 && Math.abs(f.z - g.z) < 95)).slice(0, 8).map((g) => g.id) : []; }); }
  if (cine || pv || !play.playing || !troops.fire?.size) return; const c = camera.position, h = clearance(), now = SHARED.uAnim.value, ag = troops.agents.mem(); if (h > 300) return; shotTok = Math.min(3, shotTok + dt * 5.5); if (shotTok < 1) return; // 一秒に五、六発まで
  for (const g0 of troops.fire) { const g = SIM.cohorts[g0]; if (!g?.n || ag.has(g0) || g.role !== 'teppo') continue; const d = Math.hypot(g.x - c.x, g.z - c.z, h); if (d > 300 || shotTok < 1) continue; for (let r = 0; r < 3; r++) { const ph = (now + g0 + r * 3) % 9, w = ph > 5.0 && ph < 6.6; if (!w || shotTok < 1 || Math.random() > dt * 2.4 * (1 - d / 330)) continue; shotTok--; sound.at('gun', g.x + (Math.random() - .5) * 14, g.z + (Math.random() - .5) * 14, .8 + Math.random() * .4, 0); } }
}
const CUTS_KIND = (E) =>""")
h.R("async function endCut(h) {","if (window.__manual) window.__cutIn = (id) => { const e = { id, t: SIM.t }; cutIn(CUTS[id], evInfo(e), e, null); }; // 検査用：一つの場面だけを開く\nasync function endCut(h) {")
h.R("document.body.classList.add('cine', 'cutin'); $('cineBar')","document.body.classList.add('cine', 'cutin'); document.body.classList.toggle('cutl', !!c.left); $('cineBar')")
h.save(); print('p250 済')
shutil.copy(HERE+'/p250_files/gun.mjs','tests/gun.mjs')
# 狭い画面では、下の字幕と札が重なるので、差し込みの間だけ札を上へ
c=F('site/max.css'); c.t+="\n@media (max-width: 900px) { .cutin #card { top: 58px; bottom: auto; background: rgba(18,15,11,.74); color: #f4ecda; } }\n/* 右へ撃つ場面では、札を左に置いて筒先を隠さない */\n@media (min-width: 901px) { .cutin.cutl #card { left: 26px; right: auto; } }\n"; c.save()
