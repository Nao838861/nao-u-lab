# fit.json → kao.js の COM と FIT
import json,re,statistics as S
O=json.load(open('fit/fit.json'));p='n2/site/js/kao.js';s=open(p,encoding='utf-8').read();C=json.load(open('fit/com.json'));K=list(O['ishida']['F'])
import os
# 中央値を共通側へ移す（合計は同じ）
D={k:S.median(v['F'][k] for v in O.values()) for k in K}
f=lambda v,k:re.sub(r'^(-?)0\.',r'\1.',('%.3f'%v if k in('mw','es') else '%.1f'%v).rstrip('0').rstrip('.')) or '0'
com={k:float(f(C.get(k,0)+D[k],k)) for k in K}
def out(d): return ', '.join(f'{k}: {f(v,k)}' for k,v in d.items() if f(v,k) not in('0','-0','.0','-.0',''))
a=s.index('const COM = {');b=s.index('};',a);s=s[:a]+'const COM = { '+out(com)+' '+s[b:]
rows=[]
for i,v in O.items():
    d={k:C.get(k,0)+v['F'][k]-com[k] for k in K}
    rows.append(f"  {i}: {{ {out(d)}, b: {json.dumps(v['b'],separators=(',',':'))} }},")
a=s.index('export const FIT = {');b=s.index('\n};',a);s=s[:a]+'export const FIT = {\n'+'\n'.join(rows)+s[b:]
open(p,'w',encoding='utf-8',newline='\n').write(s);print('COM',out(com))
