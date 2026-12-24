# fit.json の値 → kao.js の COM（全員の中央値）と FIT（一人ずつの差）
import json,re,sys,statistics as S
O=json.load(open('fit/fit.json',encoding='utf-8'));p='n2/site/js/kao.js';s=open(p,encoding='utf-8').read()
f=lambda v,k:re.sub(r'^(-?)0\.',r'\1.',('%.3f'%v if k in('mw','es','eo','lu','ll') else '%.1f'%v).rstrip('0').rstrip('.')) or '0'
a=s.index('const COM = {');b0=s.index('}',a);C={m[0]:float(m[1]) for m in re.findall(r'(\w+): (-?[\d.]+)',s[a:b0])}
a2=s.index('export const FIT = {');b2=s.index('\n};',a2);old={}
for l in s[a2:b2].split('\n')[1:]:
    i=l.strip().split(':')[0];t=l[:l.index(' b: ')];old[i]={m[0]:float(m[1]) for m in re.findall(r'(\w+): (-?[\d.]+)',t)};old[i]['_b']=json.loads(re.search(r'b: (\[\[\[.*?\]\]\])',l)[1])
T={}
for i in old:
    v=O[i];T[i]={k:C.get(k,0)+(max(-24,min(24,q)) if k=='gx' else q) for k,q in (v['abs'] if 'abs' in v else {k:q for k,q in old[i].items() if k!='_b'}).items()}
if len(sys.argv)>1:
    K=set().union(*T.values());C={k:float(f(S.median(T[i].get(k,0) for i in T),k)) for k in sorted(K) if k not in('gx','gy')}
out=lambda d:', '.join(f'{k}: {f(v,k)}' for k,v in d.items() if f(v,k) not in('0','-0','.0','-.0',''))
rows=[]
for i in old:
    v=O[i];d={k:T[i].get(k,0)-C.get(k,0) for k in dict.fromkeys([*T[i],*C])};b=v.get('b') or old[i]['_b'];n=v.get('n');ir=v.get('ir')
    rows.append(f"  {i}: {{ {out(d)}, b: {json.dumps(b,separators=(',',':'))}{', n: '+json.dumps(n,separators=(',',':')) if n else ''}{', ir: '+json.dumps(ir) if ir else ''} }},")
s=s[:a2]+'export const FIT = {\n'+'\n'.join(rows)+s[b2:];s=s[:a]+'const COM = { '+out(C)+' '+s[b0:]
open(p,'w',encoding='utf-8',newline='\n').write(s);print('COM',out(C))
