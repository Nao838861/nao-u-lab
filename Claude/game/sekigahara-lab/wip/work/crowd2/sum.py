import json,re,glob,io,sys
R={}
for s in 'ab':
    for i in '123':
        for l in io.open(f'log2/{s}{i}.txt',encoding='utf-8',errors='replace'):
            m=re.match(r'(\w+) (\{.*\})',l)
            if m: R[s,m[1]]=json.loads(m[2])
            elif 'ERR' in l or 'CONSOLE' in l: print(l[:300])
K=['幕にかかる割合','幕を抜けた','幹にかかる割合','柵にかかる割合','柵を抜けた','川に立つ割合','控え急加速率','崩れ急加速率','跳び']
print('| 場面 | '+' | '.join(K+['一斉度 中央/9割','組'])+' | 戦況 |')
print('|'+'---|'*(len(K)+4))
for n in ['kamae','ishida','otani','ukita','ieyasu','taisen','kuzure']:
    b,a=R['b',n],R['a',n]; y=[k for k in a if k.startswith('控えの')][0]; f=lambda v:'—' if v is None else '/'.join(map(str,v))
    print(f'| {n} | '+' | '.join(f'{b[k]}→{a[k]}' for k in K)+f' | {f(b[y])}→{f(a[y])} | {a["組"]} | '+('一致' if b['戦況の指紋']==a['戦況の指紋'] else 'ずれ')+' |')
