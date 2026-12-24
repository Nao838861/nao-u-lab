# p246：volumetric fog のレイマーチのステップ数を、視線の長さで変える。地面や兵までが近いピクセルは 1 ステップが短いので、少ないステップでも刻みは細かいまま。空と 250m より遠い所は今のまま
# eng.volNear=0（?voln=0）で元の描き方
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
e=J('engine')
e.R("uniform float uFrame,uTime,uThin; // uBank","uniform float uFrame,uTime,uThin,uVN; // uVN：近い所でステップ数を減らす割合の下限（1 で減らさない）。uBank")
e.R("int N=STEPS+(uBank.w>0.?56:0);","int N=STEPS+(uBank.w>0.?56:0); if(!sky) N=int(float(N)*mix(uVN,1.,smoothstep(10.,250.,tMax))+.5);")
e.R("export const U = {","export const U = { uVN: { value: /[?&]voln=0/.test(location.search) ? 1 : .3 },")
e.save()
