import sys,re,json
for n in sys.argv[1:]:
    print('==',n)
    for l in open(f'log2/{n}.txt',encoding='utf-8'):
        m=re.match(r'(\w+) (\{.*)',l)
        if m:
            o=json.loads(m[2]); print(m[1],*[f'{k}{o[k]}' for k in ('戦況の指紋','柵の近く','柵にかかる','柵を抜けた','柵の近くの馬','馬体が柵にかかる','幕にかかる割合','幕を抜けた','幹にかかる割合','川に立つ割合','控え急加速率','崩れ急加速率','跳び','gl')])
        elif l.startswith('[['): pass
        elif l.startswith('['): print('   rate',l[1:6])
        else: print(l.rstrip()[:int(230)])
