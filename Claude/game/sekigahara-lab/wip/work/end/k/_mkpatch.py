# base と w_end の差から p150.py を作る。置き換えは「一度だけ現れる」まで前後の行を足す
import os,difflib,shutil,pprint
B='base'; W='w_end'; out='p150_files'; ed={}; new=[]
rd=lambda p:open(p,encoding='utf8',newline='').read()
for d,_,fs in os.walk(W):
    if '__pycache__' in d or '.git' in d.split(os.sep): continue
    for f in fs:
        p=os.path.join(d,f); r=os.path.relpath(p,W).replace('\\','/'); b=os.path.join(B,r)
        if not os.path.exists(b): new.append(r); continue
        if open(b,'rb').read()==open(p,'rb').read(): continue
        x=rd(b).replace('\r\n','\n'); y=rd(p).replace('\r\n','\n'); X=x.split('\n'); Y=y.split('\n'); reps=[]
        G=[g for g in difflib.SequenceMatcher(None,X,Y,autojunk=False).get_opcodes() if g[0]!='equal']
        # 行の中まで絞る：前後の同じ字を外し、一度だけ現れるまで周りの字を足す（ほかのパッチと当たりにくくする）
        P=[0]; Q=[0]
        for l in X: P.append(P[-1]+len(l)+1)
        for l in Y: Q.append(Q[-1]+len(l)+1)
        H=[]
        for _,i,j,k,l in G:
            a,b2,c,e=P[i],min(P[j],len(x)),Q[k],min(Q[l],len(y))
            while a<b2 and c<e and x[a]==y[c]: a+=1; c+=1
            while b2>a and e>c and x[b2-1]==y[e-1]: b2-=1; e-=1
            H.append([a,b2,c,e])
        z=rd('D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/main/w_int/'+r).replace('\r\n','\n') # 今の本体でも一度だけ現れる目印を選ぶ
        def grow(h):
            a,b2,c,e=h; alt=None
            W2=[24,16,10,6,3]+list(range(32,200,8)); N=[(n,n) for n in W2]+[q for n in W2+[0] for q in ((n,0),(n,1),(0,n),(1,n),(n,4),(4,n))]
            for nl,nr in N:
                l0=max(0,a-nl); r0=min(len(x),b2+nr); k=x[l0:r0]; g=[l0,r0,c-(a-l0),e+(r0-b2)]
                if x.count(k)==1:
                    if z.count(k)==1 and 'prelude' not in k and 'pening' not in k: return g # 冒頭の札は本線が作り直し中なので、目印にも使わない
                    alt=alt or g
            print('本体に合う目印なし',r,x[a-20:b2+20][:120]); return alt
        M=[]
        for h in H:
            g=grow(h)
            while M and g[0]<M[-1][1][1]: # 周りの字が重なれば一つにまとめる
                q=M.pop(); h=[q[0][0],h[1],q[0][2],h[3]]; g=grow(h)
            M.append((h,g))
        ed[r]=[(x[a:b2],y[c:e]) for _,(a,b2,c,e) in M]
        t=x
        for o,n in ed[r]: assert t.count(o)==1,(r,o[:80]); t=t.replace(o,n)
        assert t==y,r
for r in new: os.makedirs(os.path.dirname(f'{out}/{r}'),exist_ok=True); shutil.copyfile(f'{W}/{r}',f'{out}/{r}')
s='''# 上の説明の色分けと読む時間、結び（エンディング）を入れるパッチ。写しの根（site/ がある所）で  python <この場所>/p150.py
# 先に全部の置き換え先を確かめ、一つでも見つからなければ何も書かずに止まる。改行は CRLF/LF のどちらでも元のまま保つ。新しいファイルは隣の p150_files/ から写す
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
NEW = '''+pprint.pformat(new,width=160)+'''
EDITS = '''+pprint.pformat(ed,width=10**9,sort_dicts=False)+'''

bad, plan = [], []
for f, reps in EDITS.items():
    if not os.path.exists(f): bad.append(f + '：ファイルが無い'); continue
    raw = open(f, encoding='utf-8', newline='').read(); crlf = raw.count('\\r\\n') * 2 > raw.count('\\n'); s = raw.replace('\\r\\n', '\\n')
    for i, (a, b) in enumerate(reps):
        if s.count(a) != 1: bad.append(f'{f}：{i + 1}番目の置き換え先が {s.count(a)} か所「{a.strip()[:70]}」'); continue
        s = s.replace(a, b)
    plan.append((f, s.replace('\\n', '\\r\\n') if crlf else s))
for f in NEW:
    if not os.path.exists(os.path.join(HERE, 'p150_files', f)): bad.append('p150_files/' + f + ' が無い')
    if os.path.exists(f) and open(f, 'rb').read() != open(os.path.join(HERE, 'p150_files', f), 'rb').read(): bad.append(f + '：中身の違う同じ名前のファイルがある')
if bad: print('何も書かずに止めた：\\n  ' + '\\n  '.join(bad)); sys.exit(1)
for f, s in plan: open(f, 'w', encoding='utf-8', newline='').write(s)
for f in NEW:
    os.makedirs(os.path.dirname(f) or '.', exist_ok=True)
    with open(os.path.join(HERE, 'p150_files', f), 'rb') as r, open(f, 'wb') as w: w.write(r.read())
print('済：書き替え', len(plan), '件、新しいファイル', len(NEW), '件')
'''
open('p150.py','w',encoding='utf8',newline='\n').write(s)
print({k:len(v) for k,v in ed.items()},new,os.path.getsize('p150.py'))
