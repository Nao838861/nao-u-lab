# p215.py：左近52回目の p211（＋p310〜p313）が入っている版へ、家康・石田・福島・小早川の合わせ込みを足す差分を作る
import difflib,re,json,os,shutil,sys
rd=lambda p:open(p,encoding='utf-8',newline='').read().replace('\r\n','\n')
def blocks(o,n):
    # 行が長いので、変わった行は語の単位で狭める。前後を伸ばして一意にする
    out=[];S=o
    A=re.split(r'(?<=[;,{}\n])',o);B=re.split(r'(?<=[;,{}\n])',n);M=difflib.SequenceMatcher(None,A,B,autojunk=False)
    for t,a,b,c,d in M.get_opcodes():
        if t=='equal': continue
        x,y=a,b
        while x==y or S.count(''.join(A[x:y]))!=1 or len(''.join(A[x:y]))<12:
            if x>0: x-=1
            else: y+=1
        out.append([x,y,a,b,c,d])
    # 重なりをまとめる
    r=[]
    for q in out:
        if r and q[0]<r[-1][1]: r[-1][1]=max(r[-1][1],q[1]);r[-1][2].append(q[2:])
        else: r.append([q[0],q[1],[q[2:]]])
    R=[]
    for x,y,L in r:
        s='';p=x
        for a,b,c,d in L: s+=''.join(A[p:a])+''.join(B[c:d]);p=b
        s+=''.join(A[p:y]);old=''.join(A[x:y]);assert S.count(old)==1;R.append((old,s))
    return R
# 元は本体の今の版（p312 のまばたきの直し入り）。本体側だけが変えた3行は本体のものを残す
O=rd('n31/site/js/kao.js');N=rd('n2/site/js/kao.js');o=O.split('\n');n=N.split('\n')
def keep(key,upto=1):
    i=[k for k,x in enumerate(o) if x.startswith(key[0])];j=[k for k,x in enumerate(n) if x.startswith(key[1])];assert len(i)==len(j)==1,(key,len(i),len(j));n[j[0]:j[0]+1]=o[i[0]:i[0]+upto]
keep(['    sh[i] = dk; a0[i * 4 + 3] = .25;']*2);keep(['  const fm = mk(','  return { g: [mk(p, K.ix'],2)
K=blocks(O,'\n'.join(n));L=blocks(rd('fit/x/lords_52.js'),rd('n2/site/js/lords.js'))
chk=O
for x,y in K: assert chk.count(x)==1;chk=chk.replace(x,y)
assert chk=='\n'.join(n)
os.makedirs('p215_files',exist_ok=True);json.dump(dict(kao=K,lords=L),open('p215_files/sabun.json','w',encoding='utf-8'),ensure_ascii=False)
T=json.loads(re.search(r'HADA_HITO = (\{.*?\});',rd('n22/site/js/lords.js'))[1]);V={k:T[k] for k in('ieyasu','ishida','fukushima','kobayakawa')}
shutil.copyfile('n22/site/img/hada_map.jpg','p215_files/hada_map.jpg')
open('p215.py','w',encoding='utf-8',newline='\n').write(f'''# 家康・石田・福島・小早川を肖像へ合わせ込んだ版。左近52回目の p211 と p310・p311（あれば p312・p313）が入っている写しの根で  python p215.py
# 顔・髭・髪・兜の置き方・顎紐・石田の喉輪外し・肌の値と図・鼻の穴の切り分け。左近とほかの人は変えない
import re,json,os,shutil
here=os.path.dirname(os.path.abspath(__file__));D=json.load(open(os.path.join(here,'p215_files','sabun.json'),encoding='utf-8'));V={V!r}
def rd(p): t=open(p,encoding='utf-8',newline='').read();return t.replace('\\r\\n','\\n'),'\\r\\n' in t
W={{}}
def R(n,L):
    s,c=rd(f'site/js/{{n}}.js')
    L=[(a,b) for a,b in L if not(s.count(a)==0 and s.count(b)==1)] # まばたきの直し（p312）など、もう入っている所は飛ばす
    for a,b in L: assert s.count(a)==1,(n,s.count(a),a[:120])
    for a,b in L: s=s.replace(a,b)
    W[n]=[s,c]
R('kao',D['kao']);R('lords',D['lords'])
s=W['lords'][0];m=re.search(r'HADA_HITO = (\\{{.*?\\}});',s);assert m,'先に p310 を当てる';T=json.loads(m[1])
for k,v in V.items(): assert k in T;T[k]=v
W['lords'][0]=s[:m.start(1)]+json.dumps(T,separators=(',',':'))+s[m.end(1):]
# 人の番号 vH0 は武将用（HERO）にしか無い。兵と毛皮の版では 0 にする
R('troops',[['float ana=fr*sat(1.6*exp(','float ana=(abs(HBAN-1.)<.5||abs(HBAN-12.)<1.5?0.:fr)*sat(1.6*exp('],['uniform sampler2D tHada;\\n#endif','uniform sampler2D tHada;\\n#define HBAN vH0.w\\n#else\\n#define HBAN 0.\\n#endif']])
for n,(s,c) in W.items(): open(f'site/js/{{n}}.js','w',encoding='utf-8',newline='').write(s.replace('\\n','\\r\\n') if c else s)
shutil.copyfile(os.path.join(here,'p215_files','hada_map.jpg'),'site/img/hada_map.jpg');print('p215 を当てた')
''')
print(len(K),len(L),os.path.getsize('p215_files/sabun.json'))
