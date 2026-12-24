import sys; sys.path.insert(0,'../end_out')
from _sub import sub
sub('site/js/epilogue.js',[("P.view.warm = 3 - 1.9 * b;","P.view.warm = 3 - 2.2 * b;")])
sub('site/js/main.js',[("<span>まもなくタイトルへ戻ります</span>","")])
s=open('site/style.css',encoding='utf8',newline='').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
r("linear-gradient(transparent 1%, #000 20%)","linear-gradient(transparent 1%, #000 11%)",2)
r("rgba(24,12,4,.44), rgba(24,12,4,.26) 55%, rgba(24,12,4,0) 100%)","rgba(10,14,24,.40), rgba(12,13,18,.24) 55%, rgba(14,12,10,0) 100%)")
r("#summary .sm-links span { visibility: hidden; } #summary.soon .sm-links span { visibility: visible; }","#summary.soon .sm-links [data-go=\"title\"]::after { content: '（まもなく）'; }")
r("#summary .sm-links button { padding: 4px 8px; }","#summary .sm-links { gap: 0; flex-wrap: nowrap; white-space: nowrap; } #summary .sm-links button { padding: 4px 8px; font-size: min(3.7vw, 17px) !important; }")
open('site/style.css','w',encoding='utf8',newline='').write(s)
