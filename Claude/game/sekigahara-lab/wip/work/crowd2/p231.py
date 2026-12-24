# 群衆AI 第2段の続き：柵（笹尾山の竹矢来・大谷の備え）を抜ける兵をなくす。w_g1 の上に当てる。写しの根で python p231.py <kai>
import sys, os, shutil
K = sys.argv[1]; sys.path.insert(0, K); from ed import J
here = os.path.dirname(os.path.abspath(__file__)); shutil.copytree(os.path.join(here, 'p231_files'), '.', dirs_exist_ok=True)

# ── 柵の値は2つ分とも渡し、どちらを見るかは一人ずつの場所で選ぶ（works.js の pick と同じ決まり）。前はカメラに近い方の1つだけだった
f = J('fence')
f.R("uniform vec4 uFn,uFnR,uFnP,uFnS; uniform ivec2 uFnB; /*",
    "uniform vec4 uFnA[8]; uniform ivec4 uFnI; vec4 uFn,uFnR,uFnP,uFnS; ivec2 uFnB; void fnPick(vec2 p){ vec2 e=abs(p-uFnA[4].xy); int i=uFnA[4].z!=0.&&max(e.x,e.y)<330.?4:0; uFn=uFnA[i]; uFnR=uFnA[i+1]; uFnP=uFnA[i+2]; uFnS=uFnA[i+3]; uFnB=i>0?uFnI.zw:uFnI.xy; } /*")
# 馬は体の長さの分だけ柵から離す
f.R("vec2 fnBlock(vec2 p0,vec2 p){", "vec2 fnBlock(vec2 p0,vec2 p,float R){").R("abs(k1)>=.62)", "abs(k1)>=R)").R("(k0<0.?-.62:.62)", "(k0<0.?-R:R)")
f.save()

t = J('troops')
t.R("bool fnc=uFn.z!=0.&&!snap&&!duel&&!hold; if(fnc)", "bool fnc=uFnA[0].z!=0.&&!snap&&!duel&&!hold; if(fnc) fnPick(s0.xz); if(fnc)")
t.R("uFn: { value: new THREE.Vector4() }, uFnR: { value: new THREE.Vector4() }, uFnP: { value: new THREE.Vector4(900, 6, 0, 0) }, uFnS: { value: new THREE.Vector4() }, uFnB: { value: [0, 0] }",
    "uFnA: { value: new Float32Array(32) }, uFnI: { value: new Int32Array(4) }")
# ── 進みが速い時（rate 6 以上）に柵の扱いを丸ごと切っていた。今の追い方では切らない。場面を移した直後の慣らしにも、いまの柵を渡す
t.R("{ const Q = T.fence; if (Q?.on && rate < 6) { u.uFn.value.set(...Q.geo); u.uFnR.value.set(...Q.rows); u.uFnP.value.set(...Q.par); u.uFnS.value.set(...Q.span); u.uFnB.value[0] = Q.bits[0]; u.uFnB.value[1] = Q.bits[1]; } else u.uFn.value.set(0, 0, 0, 0); } step(); nearRead", "step(); nearRead")
t.R("    if (T.fresh) { T.freshId = (T.freshId ?? 0) + 1;",
    "    { const Q = T.fence, A = u.uFnA.value; if (Q?.on && (u.uCrowd.value || rate < 6)) (Q.all ?? [Q]).forEach((q, i) => { A.set(q.geo, i * 16); A.set(q.rows, i * 16 + 4); A.set(q.par, i * 16 + 8); A.set(q.span, i * 16 + 12); u.uFnI.value.set(q.bits, i * 2); }); else A.fill(0); }\n    if (T.fresh) { T.freshId = (T.freshId ?? 0) + 1;")
t.R("p=fnBlock(p00,p);", "p=fnBlock(p00,p,horse?2.:.62);")
t.save()
