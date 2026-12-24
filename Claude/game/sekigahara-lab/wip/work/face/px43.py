# 43回目：肖像の線から起こした毛がある人は、兜の下の毛（まっすぐ）を減らして短く。眉の下地を尾まで柔らかく
p='n2/site/js/kao.js';s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
r("N = 1500 * (h.n ?? 1); for","N = 1500 * (h.n ?? 1) * (k.fd ? .35 : 1); for")
r("rn()) * (h.len ?? 1), a = W(...q0)","rn()) * (k.fd ? .6 : h.len ?? 1), a = W(...q0)")
r("cover((k.fd ? .50 :","cover((k.fd ? .62 :")
r("(k.fd ? st(.88, .38, t) :","(k.fd ? mix(1, .38, st(.40, .72, t)) * st(1.02, .80, t) :")
r("st(h * 1.25, h * .1, abs(y - d))","st(h * (k.fd ? 1.7 : 1.25), h * .1, abs(y - d))")
r("li: 1, ul:","li: 1, ul:")
s=s.replace("stub: .15","stub: .06",1);s=s.replace("oc: [.22, 2.2, 1.6]","oc: [.13, 2.8, 1.8]",1)
open(p,'w',encoding='utf-8',newline='\n').write(s)
