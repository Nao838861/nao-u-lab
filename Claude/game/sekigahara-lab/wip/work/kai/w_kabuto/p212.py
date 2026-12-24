# 左近の兜を肖像の線へ合わせた形に替える。使い方: python p212.py <site/js のあるフォルダ>  もう一度当てても増えない
import sys,json,os,io
js=os.path.join(sys.argv[1],'js');here=os.path.dirname(os.path.abspath(__file__));rd=lambda p:io.open(p,encoding='utf-8',newline='').read()
Y=os.path.join(js,'yoroi.js');s=rd(Y);k=s.find('\n// ───────────────── 肖像の線へ合わせた兜')
if k>=0:s=s[:k]
s=s.rstrip('\n')+'\n'+rd(os.path.join(here,'fit_kabuto.js')).replace('\r\n','\n')
io.open(Y,'w',encoding='utf-8',newline='').write(s)
L=os.path.join(js,'lords.js');s=rd(L)
def rep(a,b):
    global s
    if b in s:return
    assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
rep("import { yoroi, shikoro,","import { yoroi, shikoro, fitKabuto,")
rep("const h = w.h; if (!h) return; const k = h.k,","const h = w.h; if (!h) return; if (h.fit) { fitKabuto(ps, w, hi, TOOL, HYOU[h.fit], B.HEA); return; } const k = h.k,")
rep("h: { k: 'suji', n: 56,","h: { fit: 'sakon', k: 'suji', n: 56,")
t=json.dumps(json.load(open(os.path.join(here,'hyou.json'))),separators=(',',':'));m='/** 肖像の線から解いた兜の寸法（mm・度）。解き方は tools/kabuto */\nconst HYOU = { sakon: ';i=s.find(m)
if i>=0:j=s.index('\n',i+len(m));s=s[:i]+m+t+' };'+s[j:]
else:rep('function kabuto(ps, w, hi)',m+t+' };\nfunction kabuto(ps, w, hi)')
io.open(L,'w',encoding='utf-8',newline='').write(s);print('p212 済')
