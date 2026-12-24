# 兵の記録を1コマずつの小さなファイルに分け、撮影の時計（どのコマで止めるか）とカメラの道を作る
import json,os,math
D=json.load(open('kuz/hito.json')); F=D['F']; os.makedirs('kuz/H',exist_ok=True); ME=14683
for n in range(1,len(F)+1): json.dump([[a[0],a[1],a[2],a[19],a[4],a[5],a[6],a[7],a[8],a[9],a[10],a[11],a[12],a[17],a[18],a[3],a[13],a[14]] for a in F[n-1]],open(f'kuz/H/n{n:04d}.json','w'),separators=(',',':'))
# 時計：[始めのコマ番号, 動かすコマ数 or 0, 止める秒]
S=[(110,349,0,0),(349,349,2.4,'f'),(350,350,15,1),(350,430,0,2),(430,430,7.5,3),(430,514,0,4),(514,514,5.5,5),(514,719,0,6),(719,890,0,7),(890,890,5.5,8)]
V=[]; M={}
for a,b,h,i in S:
    M[i]=round(len(V)/30,3); V+= [a]*round(h*30) if a==b else list(range(a,b))
print('長さ',len(V)/30,M)
P={n:next((a[1],a[2]) for a in F[n-1] if a[0]==ME) for n in range(20,1001)}
json.dump({'V':V,'M':M,'P':P,'brain':[b for b in D['brain'] if ME in(b[3],b[4]) ]},open('kuz/hito_plan.json','w'))
for n in(80,200,350,430,514,600,719,890): print(n,P[n])
