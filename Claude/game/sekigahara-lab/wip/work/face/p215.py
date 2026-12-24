# 家康・石田・福島・小早川を肖像へ合わせ込んだ版。左近52回目の p211 と p310・p311（あれば p312・p313）が入っている写しの根で  python p215.py
# 顔・髭・髪・兜の置き方・顎紐・石田の喉輪外し・肌の値と図・鼻の穴の切り分け。左近とほかの人は変えない
import re,json,os,shutil
here=os.path.dirname(os.path.abspath(__file__));D=json.load(open(os.path.join(here,'p215_files','sabun.json'),encoding='utf-8'));V={'ieyasu': [1.545, 1.059, 0.649, 12, 1.0, 0.7, 1.0, 1.05], 'ishida': [1.668, 1.112, 0.373, 1, 1.0, 0.5, 1.0, 0.6], 'fukushima': [1.513, 1.153, 0.518, 13, 0.6, 0.3, 1.0, 0.91], 'kobayakawa': [1.36, 1.135, 0.802, 11, 1.0, 0.4, 1.0, 0.86]}
def rd(p): t=open(p,encoding='utf-8',newline='').read();return t.replace('\r\n','\n'),'\r\n' in t
W={}
def R(n,L):
    s,c=rd(f'site/js/{n}.js')
    L=[(a,b) for a,b in L if not(s.count(a)==0 and s.count(b)==1)] # まばたきの直し（p312）など、もう入っている所は飛ばす
    for a,b in L: assert s.count(a)==1,(n,s.count(a),a[:120])
    for a,b in L: s=s.replace(a,b)
    W[n]=[s,c]
R('kao',D['kao']);R('lords',D['lords'])
s=W['lords'][0];m=re.search(r'HADA_HITO = (\{.*?\});',s);assert m,'先に p310 を当てる';T=json.loads(m[1])
for k,v in V.items(): assert k in T;T[k]=v
W['lords'][0]=s[:m.start(1)]+json.dumps(T,separators=(',',':'))+s[m.end(1):]
# 人の番号 vH0 は武将用（HERO）にしか無い。兵と毛皮の版では 0 にする
R('troops',[['float ana=fr*sat(1.6*exp(','float ana=(abs(HBAN-1.)<.5||abs(HBAN-12.)<1.5?0.:fr)*sat(1.6*exp('],['uniform sampler2D tHada;\n#endif','uniform sampler2D tHada;\n#define HBAN vH0.w\n#else\n#define HBAN 0.\n#endif']])
for n,(s,c) in W.items(): open(f'site/js/{n}.js','w',encoding='utf-8',newline='').write(s.replace('\n','\r\n') if c else s)
shutil.copyfile(os.path.join(here,'p215_files','hada_map.jpg'),'site/img/hada_map.jpg');print('p215 を当てた')
