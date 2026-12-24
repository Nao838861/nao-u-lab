# 一コマの進みをならす（描画の間隔が揺れても、兵とカメラの動きが脈打たない）。中ほどの兵の動きも、表の行の間をつなぐ
import sys; S=sys.argv[1]; sys.path.insert(0,S); from ed import *
m=J('main')
m.R("function loop() {\n  const elapsed = Math.min(1, window.__dt ?? clock.getDelta());" if "function loop() {\n" in m.t else "function loop() {\r\n  const elapsed = Math.min(1, window.__dt ?? clock.getDelta());",
"""// 一コマの進み。画面の更新時刻から取り、短い揺れはならす。ならした分の差は owed に貯めて少しずつ返すので、時計は遅れも進みもしない
let rafAt = 0, frameAvg = 0, owed = 0;
function frameTime(ts) {
  const raw = rafAt && ts > rafAt ? (ts - rafAt) / 1000 : 0; if (ts > 0) rafAt = ts; clock.getDelta();
  if (!raw || raw > .2 || !frameAvg) { frameAvg = Math.min(raw || 1 / 60, .05); owed = 0; return raw || 1 / 60; } // 止まっていた後は、そのまま受ける
  frameAvg += (raw - frameAvg) * .10; const out = Math.max(raw * .25, frameAvg + owed * .12); owed += raw - out; return out;
}
function loop(ts) {
  const elapsed = Math.min(1, window.__dt ?? frameTime(ts));""")
m.save()
t=J('troops')
t.R("#if LOD<2\n  float u=f-float(i);" if "#if LOD<2\n  float u=f-float(i);" in t.t else "#if LOD<2\r\n  float u=f-float(i);","#if LOD<3 && !defined(SHADOW)\n  float u=f-float(i);")
t.save(); print('p179b 済')
