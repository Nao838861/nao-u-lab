# 馬の歩様：蹄の速度を離地・着地でつなぐ、体の上下を脚の力から求める、肩と股の付け根を動かす
import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
a=s.index("function horseGait(ph, mode) {"); b=s.index("const seat = (h, o = {})",a)
s=s[:a]+'''/** 脚が地面を押す力から、体の上下と前後の揺れを求める。1脚の力は接地の間だけの山。合計と体重の差を2回積分する */
const GZ = [.62, .62, -.72, -.72], BODY = {};
const bodyOf = (mode, T) => { if (BODY[mode]) return BODY[mode]; const G = HG[mode], N = 240, F = [], Mo = [], load = [1.14, 1.14, .86, .86];
  for (let n = 0; n < N; n++) { let f = 0, m = 0; G.off.forEach((o, i) => { let u = n / N - o; u -= Math.floor(u); if (u < G.duty) { u /= G.duty; const w = load[i] * sin(PI * u) ** (mode === 'walk' ? .75 : 1.15) * (1 + (i > 1 ? .18 : -.18) * cos(PI * u)); f += w; m += w * (GZ[i] + G.st * G.duty * (.5 - u) * .30); } }); F.push(f); Mo.push(m); }
  const twice = (x) => { const M = 6, C = []; for (let k = 1; k <= M; k++) { let c = 0, s = 0; x.forEach((v, n) => { c += v * cos(2 * PI * k * n / N); s += v * sin(2 * PI * k * n / N); }); const w = 2 * PI * k / T; C.push([k, -2 * c / N / (w * w), -2 * s / N / (w * w)]); } return (ph) => C.reduce((a, [k, c, s]) => a + c * cos(2 * PI * k * ph) + s * sin(2 * PI * k * ph), 0); };
  const mean = F.reduce((a, b) => a + b) / N, mm = Mo.reduce((a, b) => a + b) / N; // 平均の力が体重に釣り合う大きさへそろえる。回りにくさは回転半径 .62m
  return (BODY[mode] = { y: twice(F.map((v) => (v / mean - 1) * 9.81)), pit: twice(Mo.map((v) => -(v - mm) / mean * 9.81 / (.62 * .62) / R)) }); };
/** 蹄：接地の間は地面と同じ速さで後ろへ。振り出しは、離地と着地の速さが地面と合う5次曲線（行き過ぎてから迎えに戻る動きもここから出る） */
const swingZ = (u, tr, v) => { const u2 = u * u, u3 = u2 * u, u4 = u3 * u, u5 = u4 * u; return -tr / 2 + v * u + (tr - v) * (10 * u3 - 15 * u4 + 6 * u5); };
// 蹄の傾き。離地から着地までを12等分（度）。前肢は手首ごと深く畳み、後肢は低く前へ出す
const HOOF = { f: { slow: [38, 62, 78, 82, 78, 66, 50, 32, 16, 4, -4, -6, -4], fast: [48, 82, 106, 116, 112, 98, 76, 50, 26, 8, -4, -8, -5] }, h: { slow: [40, 62, 72, 70, 60, 48, 34, 20, 9, 1, -5, -6, -4], fast: [52, 84, 98, 96, 84, 66, 46, 28, 12, 1, -7, -9, -5] } };
const hoofS = {}; const hoof = (hind, fast, duty) => { const k = hind + '/' + fast + '/' + duty; if (hoofS[k]) return hoofS[k]; const L = HOOF[hind ? 'h' : 'f'][fast ? 'fast' : 'slow'], n = 48, y = []; for (let i = 0; i < n; i++) { const f = i / n; if (f < duty) { const u = f / duty; y.push(u < .08 ? L[12] * (1 - u / .08) : u < .58 ? 0 : L[0] * smooth(.58, 1.06, u)); } else { const x = (f - duty) / (1 - duty) * 12, j = min(11, Math.floor(x)); y.push(L[j] + (L[j + 1] - L[j]) * (x - j)); } } const g = y.map((_, i) => (y[(i + n - 1) % n] + 2 * y[i] + y[(i + 1) % n]) / 4); return (hoofS[k] = ring(g)); };
const TH = { walk: 1.6, trot: .72, cant: .64, run: .58 };
function horseGait(ph, mode) {
  const G = HG[mode], fast = mode === 'cant' || mode === 'run', tr = G.st * G.duty, BD = bodyOf(mode, TH[mode]), y = G.y + BD.y(ph), pitch = max(-9, min(9, BD.pit(ph))) * (fast ? 1 : .8), base = [];
  const feet = G.off.map((o, i) => { let f = ph - o; f -= Math.floor(f); const hind = i > 1, fw = G.fw * (hind ? 1.5 : .8), pit = hoof(hind, fast, G.duty)(f), D = 1 - G.duty; let z, up = 0;
    if (f < G.duty) { const u = f / G.duty; z = tr * (.5 - u); base.push(.055 * (fast ? 1 : .55) * sin(PI * (.5 - u)) * (hind ? .7 : 1)); }
    else { const u = (f - G.duty) / D, v = -G.st * D; z = swingZ(u, tr, v * .62); const a = hind ? 1.7 : 1.45, b = hind ? 2.2 : 2.0, pk = a / (a + b), nrm = pk ** a * (1 - pk) ** b; up = G.lift * (hind ? (fast ? .66 : .78) : 1) * (u ** a * (1 - u) ** b / nrm); base.push(-.055 * (fast ? 1 : .55) * cos(PI * u) * (hind ? .7 : 1)); }
    const a = max(0, pit) * R; return [z + fw + .055 * (1 - cos(a)) , up + .115 * sin(a) * (f < G.duty ? 1 : 1 - smooth(0, .35, (f - G.duty) / D)), pit]; });
  const c = BD.y(ph) / (mode === 'walk' ? .012 : .035), rock = pitch / (fast ? -5 : 5), lag = (d) => max(-9, min(9, BD.pit(ph - d)));
  // 首は体の前後の揺れを打ち消す向きに、少し遅れて付く。歩く時は1周期に2回うなずく
  return { y, pitch, roll: fast ? 1.4 * S1(ph) : mode === 'walk' ? 1.8 * S1(ph) : 1.0 * S1(ph), yaw: mode === 'walk' ? 1.6 * S1(ph + .25) : 0, neck: G.neck + (mode === 'walk' ? G.nod * S1(ph * 2 + .35) : -lag(.07) * (fast ? 1.25 : .9)), head: G.head + (mode === 'walk' ? -.4 * G.nod * S1(ph * 2 + .3) : lag(.12) * (fast ? .8 : .5)), tail: 7 * S1(ph), tp: G.tp + 5 * S1(ph - .1), feet, base, c, rock };
}
'''+s[b:]
# 付け根の前後（肩甲骨と骨盤の代わり）と、滑らかな脚
r("hind = i > 1, a = of(b), t =","hind = i > 1, a = V.add(of(b), Q.rot(bq, [0, 0, h.base?.[i] ?? 0])), t =")
r("k = ik(a, t, hind ? .54 : .53, hind ? .47 : .43, Q.rot(bq, [0, 0, hind ? -1 : 1]), hind);","k = limb(a, t, hind ? .54 : .53, hind ? .47 : .43, Q.rot(bq, [0, 0, hind ? -1 : 1]), hind, .03, .30);")
for n,l in (('hWalk','1.6'),('hTrot','.72'),('hCant','.64'),('hRun','.58')): r("H.%s = { len: %s, phase: 1, f:"%(n,l),"H.%s = { len: %s, phase: 1, n: 48, f:"%(n,l))
open(p,'w',encoding='utf-8',newline='\n').write(s)
