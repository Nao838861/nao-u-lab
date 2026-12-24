import io,sys
class F:
    def __init__(s,p): s.p=p; s.t=io.open(p,encoding='utf-8',newline='').read()
    def R(s,a,b,n=1):
        assert s.t.count(a)==n,(s.p,s.t.count(a),a[:110]); s.t=s.t.replace(a,b); return s
    def save(s): io.open(s.p,'w',encoding='utf-8',newline='').write(s.t)
def J(n): return F('site/js/'+n+'.js')
