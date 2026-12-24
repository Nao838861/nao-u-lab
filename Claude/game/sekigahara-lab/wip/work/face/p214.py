# 家康・石田・福島・小早川の肌：一人ずつの値、兜の写り込みを埋めた肌の図、鼻の穴（この4人は顔の側で塗るので p311 の分を切る。左近とほかの人は変えない）
# p310・p311 の後に、写しの根で  python p214.py
import re,json,os,shutil
here=os.path.dirname(os.path.abspath(__file__));V={'ieyasu': [1.545, 1.059, 0.649, 12, 0.8, 0.7, 1.0, 1.05], 'ishida': [1.668, 1.112, 0.373, 1, 0.6, 0.5, 1.0, 0.6], 'fukushima': [1.513, 1.153, 0.518, 13, 0.6, 0.4, 1.0, 0.91], 'kobayakawa': [1.36, 1.135, 0.802, 11, 1.0, 1.0, 1.0, 0.86]}
rd=lambda p:open(p,encoding='utf-8',newline='').read()
def wr(p,s): open(p,'w',encoding='utf-8',newline='').write(s)
p='site/js/lords.js';s=rd(p);m=re.search(r'HADA_HITO = (\{.*?\});',s);assert m,'先に p310 を当てる';T=json.loads(m[1])
for k,v in V.items(): assert k in T;T[k]=v
wr(p,s[:m.start(1)]+json.dumps(T,separators=(',',':'))+s[m.end(1):])
p='site/js/troops.js';s=rd(p);a='float ana=fr*sat(1.6*exp(';assert s.count(a)==1,'先に p311 を当てる'
wr(p,s.replace(a,'float ana=(abs(vH0.w-1.)<.5||abs(vH0.w-12.)<1.5?0.:fr)*sat(1.6*exp('))
shutil.copyfile(os.path.join(here,'p214_files','hada_map.jpg'),'site/img/hada_map.jpg');print('p214 を当てた')
