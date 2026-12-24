import io,sys
class F:
    def __init__(s,p='w3/site/js/kao.js'): s.p=p; s.t=io.open(p,encoding='utf-8',newline='').read()
    def R(s,a,b,n=1):
        assert s.t.count(a)==n,(s.t.count(a),a[:100]); s.t=s.t.replace(a,b); return s
    def save(s): io.open(s.p,'w',encoding='utf-8',newline='').write(s.t)
