# 腕が伸び切っても、ねじれの向きを続ける
import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
r("const { ref, b, v } = al[i]; x.e = V.add(V.mul(x.d, x.c), V.mul(V.add(V.mul(ref, cos(v)), V.mul(b, sin(v))), x.h)); });","const { ref, b, v } = al[i]; x.p = V.add(V.mul(ref, cos(v)), V.mul(b, sin(v))); x.e = V.add(V.mul(x.d, x.c), V.mul(x.p, x.h)); });")
r("n1 = V.cross(V.norm(V.sub(W, S)), V.norm(V.sub(E, S)));","n1 = X[i].p ? Q.rot(q, V.cross(X[i].d, X[i].p)) : V.cross(V.norm(V.sub(W, S)), V.norm(V.sub(E, S)));")
open(p,'w',encoding='utf-8',newline='\n').write(s)
