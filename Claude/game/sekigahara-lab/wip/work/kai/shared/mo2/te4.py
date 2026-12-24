# 刀も：真上を通る瞬間の刃の反転を均す（刃の通り道は短い窓で保つ）
import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
r("function easeShaft(F, dt, sg = .06) {","function easeShaft(F, dt, sg = .06, B0 = 120) {")
r("const at = (o) => o.slice(120, 124), r = Math.ceil","const at = (o) => o.slice(B0, B0 + 4), r = Math.ceil")
r("o[120 + j] = q[j]; }); }","o[B0 + j] = q[j]; }); }")
r("if (!c.phase && !c.kata && !/^(teppo|zS)/.test(k) && !/Shot$/.test(k)) easeShaft(F, c.len / (n - 1));","if (!c.phase && !/^(teppo|zS)/.test(k) && !/Shot$/.test(k)) easeShaft(F, c.len / (n - 1), c.kata ? .045 : .06, c.kata ? 128 : 120);")
open(p,'w',encoding='utf-8',newline='\n').write(s)
