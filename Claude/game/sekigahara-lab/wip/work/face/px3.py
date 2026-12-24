import json
def ed(p,L):
    s=open(p,encoding='utf-8').read()
    for a,b in L:
        assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
    open(p,'w',encoding='utf-8',newline='\n').write(s)
ed('fit/fit2.mjs',[
 ("ez: 12, ey: 9, eh: 6, rl: 12, cd: 8 }","ez: 9, ey: 5, eh: 3, rl: 7, cd: 5 }"),
 ("R.push((c[1] + 6) * (G.jw ? .4 : 1.6));","R.push((c[1] - (G.pp?.[0] ?? -6)) * (G.pp?.[1] ?? 1.6));"),
 (": k === 'nt' ? 0 :",": k === 'nt' || ['ez', 'ey', 'eh', 'rl', 'cd'].includes(k) ? 0 :"),
 ("start = base,","start = SK.map((k, i) => process.env.ZERO && ['ez', 'ey', 'eh', 'rl', 'cd'].includes(k) ? 0 : base[i]),"),
])
X=json.load(open('fit/extra.json'));X['sakon'].update(pp=[-12,1.2],ea=[[379,305],[387,321],[402,328],[421,319],[437,298],[446,278]]);json.dump(X,open('fit/extra.json','w'))
O=json.load(open('fit/fit.json',encoding='utf-8'));O['sakon']=json.load(open('kiroku/fit/8.json',encoding='utf-8'))['sakon'];json.dump(O,open('fit/fit.json','w'))
