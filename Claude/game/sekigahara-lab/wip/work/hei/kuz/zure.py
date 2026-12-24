# 途中からの記録（data/replay）と、頭からの通し計算（kuz/sim.json）を、同じ時刻で比べる
import re,base64,gzip,json,glob,struct,sys
D=json.load(open('D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hei/kuz/sim.json')); R={r[0]:r[1] for r in D['rows']}
for f in sorted(glob.glob((sys.argv[1] if len(sys.argv)>1 else '.')+'/data/replay/*.js')):
    s=open(f).read(); d=gzip.decompress(base64.b64decode(re.search(r"point='([^']+)'",s).group(1))); n=struct.unpack('<I',d[:4])[0]; j=json.loads(d[4:4+n]); T=j['tables']; t=T[0]['rows'][0][0]
    if t==52200: print([ (x['columns'],len(x['rows'])) for x in T]); print(list(j),{k:str(v)[:150] for k,v in j.items() if k!='tables'})
    U=next(x for x in T if 'morale' in x['columns']); c=U['columns']; g=lambda r,k:r[c.index(k)]
    if t not in R: print(t,'通しに無い'); continue
    df=[]
    for i,r in enumerate(U['rows']):
        id=D['ids'][i]; q=R[t][i]; m=g(r,'morale'); 
        if isinstance(m,(int,float)): df.append((abs(m-q[3]),id,round(m,4),q[3]))
    df.sort(reverse=True); print(t,len(df),[x[1:] for x in df[:4] if x[0]>1e-4])
