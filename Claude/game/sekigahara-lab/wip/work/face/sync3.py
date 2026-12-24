# n2 の kao.js と、lords.js の顎紐の差分を、肌を当てた写し n3 へ
import shutil,sys
V=sys.argv[1] if len(sys.argv)>1 else 'n3'
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/';shutil.copy(F+'n2/site/js/kao.js',F+V+'/site/js/kao.js')
a=open(F+'n2/site/js/lords.js',encoding='utf-8').read();p=F+V+'/site/js/lords.js';s=open(p,encoding='utf-8').read()
if 'HIMO' not in s:
    g=lambda t,e:a[a.index(t):a.index(e,a.index(t))]
    for x,y in(("hairdo } from './kao.js'","hairdo, HIMO } from './kao.js'"),("  if (w.cd && w.h) { const cc",g('  const hm = w.cd','  if (w.cd && w.h) { const cc')+"  if (w.cd && w.h) { const cc"),("function tassel(ps,","\n"+g('/** 肖像の線から起こした顎紐','function tassel(ps,')+"function tassel(ps,")): assert s.count(x)==1,x;s=s.replace(x,y)
else:
    i=s.index('/** 肖像の線から起こした顎紐');j=s.index('function tassel(ps,');s=s[:i]+a[a.index('/** 肖像の線から起こした顎紐'):a.index('function tassel(ps,')]+s[j:]
s=s.replace("hairdo, HIMO } from","hairdo, HIMO, yellAt } from")
open(p,'w',encoding='utf-8',newline='\n').write(s)
