# p247：volumetric fog の1ステップの中で、結果に出ないノイズの読み出しを省く（ステップ数は変えない）
#  ① 朝霧：ノイズの最大（.7+.42）でも高さ 1.738×厚さ より上は濃さが必ず 0。今は 4×厚さ まで読んでいた → 1.75×厚さ で打ち切り（結果は同じ）
#  ② 雲の影：7.8km／2.7km 周期のノイズなので、前に読んだ所から uVK.y m 進むまで同じ値を使う（差はごく小さい）
# ?volk=0 で元の描き方
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
e=J('engine')
e.R("uniform float uFrame,uTime,uThin; // uBank","uniform vec2 uVK; uniform float uFrame,uTime,uThin; // uVK：(朝霧のノイズを読む高さの上限, 雲の影を読み直す間隔 m)。uBank")
e.R("if(y<uFogP.z*4.){","if(y<uFogP.z*uVK.x){")
e.R("float T=1., t0=0.;","float T=1., t0=0., cs=1., ct=-1e9;")
e.R("float sh=shadow1(p)*cloudShadow0(p,uSunDir);","if(t-ct>=uVK.y){ cs=cloudShadow0(p,uSunDir); ct=t; } float sh=shadow1(p)*cs;")
e.R("export const U = {","export const U = { uVK: { value: /[?&]volk=0/.test(location.search) ? new THREE.Vector2(4, 0) : new THREE.Vector2(1.75, 30) },")
e.save()
