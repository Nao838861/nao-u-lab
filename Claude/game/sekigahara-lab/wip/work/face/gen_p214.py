# p214.py（家康・石田・福島・小早川の肌の値、肌の図、鼻の穴の切り分け）を作る。p311 の後に当てる
import re,json,os,shutil
T=json.loads(re.search(r'HADA_HITO = (\{.*?\});',open('n22/site/js/lords.js',encoding='utf-8').read())[1]);V={k:T[k] for k in('ieyasu','ishida','fukushima','kobayakawa')}
os.makedirs('p214_files',exist_ok=True);shutil.copyfile('n22/site/img/hada_map.jpg','p214_files/hada_map.jpg')
open('p214.py','w',encoding='utf-8',newline='\n').write(f'''# 家康・石田・福島・小早川の肌：一人ずつの値、兜の写り込みを埋めた肌の図、鼻の穴（この4人は顔の側で塗るので p311 の分を切る。左近とほかの人は変えない）
# p310・p311 の後に、写しの根で  python p214.py
import re,json,os,shutil
here=os.path.dirname(os.path.abspath(__file__));V={V!r}
rd=lambda p:open(p,encoding='utf-8',newline='').read()
def wr(p,s): open(p,'w',encoding='utf-8',newline='').write(s)
p='site/js/lords.js';s=rd(p);m=re.search(r'HADA_HITO = (\\{{.*?\\}});',s);assert m,'先に p310 を当てる';T=json.loads(m[1])
for k,v in V.items(): assert k in T;T[k]=v
wr(p,s[:m.start(1)]+json.dumps(T,separators=(',',':'))+s[m.end(1):])
p='site/js/troops.js';s=rd(p);a='float ana=fr*sat(1.6*exp(';assert s.count(a)==1,'先に p311 を当てる'
wr(p,s.replace(a,'float ana=(abs(vH0.w-1.)<.5||abs(vH0.w-12.)<1.5?0.:fr)*sat(1.6*exp('))
shutil.copyfile(os.path.join(here,'p214_files','hada_map.jpg'),'site/img/hada_map.jpg');print('p214 を当てた')
''')
print(V)
