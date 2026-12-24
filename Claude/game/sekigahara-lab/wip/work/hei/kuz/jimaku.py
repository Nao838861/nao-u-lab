# jimaku.py <名> <重ね> … 時間割 tl_<重ね>.json に合わせて、元の字幕（sub*.py の T）と足した場面の字幕（ji_<重ね>.py の INS）を並べ直す
import json,re,sys,io,importlib.util
N,C=sys.argv[1:3]
def load(p,cut=False):
    s=io.open(p,encoding='utf8').read(); s=s.split('\nf=lambda')[0] if cut else s; d={}; exec(s,d); return d
J=load(f'ji_{C}.py'); T=load(J['OLD'],True)['T'] if J.get('OLD') else []; DROP=set(J.get('DROP',())); REP=J.get('REP',{}); L=[]; t=0
for s in json.load(open(f'tl_{C}.json')):
    if s['k']=='ins':
        d=s['d']
        for a,b,j,e in J['INS'].get(s['n'],()): assert b<=d+.01,(s['n'],b,d); L.append((t+a,t+b,j,e))
    else:
        d=s['b']-s['a']
        for a,b,j,e in T:
            if a in DROP: continue
            x,y=max(a,s['a']),min(b,s['b']); 
            if min(b,s['b'])-max(a,s['a'])>.55*(b-a): j,e=REP.get(a,(j,e)); L.append((t+max(0,a-s['a'])+(.2 if a<s['a'] else 0),t+y-s['a']-(.1 if b>s['b'] else 0),j,e))
    t+=d
L.sort(); f=lambda t:'%02d:%02d:%02d,%03d'%(t//3600,t%3600//60,t%60,min(999,round(t%1*1000))); p=0
for i,(a,b,j,e) in enumerate(L):
    cj=len(re.sub('[、。\n]','',j))/(b-a); ce=len(e.replace('\n',' '))/(b-a); wj=max(map(len,j.split('\n'))); we=max(map(len,e.split('\n')))
    if cj>6.2 or ce>19 or wj>24 or we>54 or a<p-.001 or j.count('\n')>1: print('要直し',round(a,1),j.replace('\n','/'),round(b-a,1),round(cj,1),round(ce,1),wj,we,'重なり' if a<p else '')
    p=b
for k,n in((2,'ja'),(3,'en')): io.open(f'out/{N}_{n}.srt','w',encoding='utf-8',newline='\n').write('\n'.join(f'{i+1}\n{f(q[0])} --> {f(q[1])}\n{q[k]}\n' for i,q in enumerate(L)))
print(N,'字幕',len(L),'枚、全長',round(t,1),'秒')
