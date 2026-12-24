import json,sys,numpy as np,glob; from ana import load,rev
for d in ('m0','m1'):
    m,P=load(d); I=sum((json.load(open(f)) for f in sorted(glob.glob(d+'/info*.json'))),[]); D=np.array([x['duel'] for x in I]); co=[c['id'] for c in m['cohorts']]; r=rev(P)[-1]; c0=np.array(m['co'])
    kind=np.where(D[:,:,4]>0,2,np.where((D[:,:,2]!=0)|(D[:,:,3]!=0),1,0)); kc=(np.diff(kind,axis=0)!=0).sum(0)
    # 目標（対の時は中点、控えは組の位置+ずらし）の一コマの跳び
    T=np.where(kind[:,:,None]>0,D[:,:,:2],D[:,:,:2]+D[:,:,8:10]); J=np.hypot(*np.moveaxis(np.diff(T,axis=0),2,0)); far=(J>3).sum(0)
    st=np.array([x['simT'] for x in I]); print(d,'戦況の刻み',(np.diff(st)!=0).sum(),'/180コマ','目標が3m超跳んだ回数 合計',far.sum(),'種別の替わり',kc.sum())
    osc=np.array([(r[c0==c]>=3).mean() if (c0==c).any() else 0 for c in co]); n=np.array([(c0==c).sum() for c in co])
    for j in np.argsort(-far*(osc>.5)*(n>25))[:6]: print('  組',co[j],m['cohorts'][j]['unit'],m['cohorts'][j]['role'],'n',n[j],'往復率',osc[j].round(2),'跳び',far[j],'替わり',kc[j],'跳びの中央',np.median(J[J[:,j]>3,j]).round(1) if far[j] else 0,'場所',D[90,j,8:10])
    if d=='m0':
        j=np.argsort(-far*(osc>.5)*(n>25))[0]
        for k in range(60,84): print(k,kind[k,j],D[k,j,:4],D[k,j,8:10],T[k,j].round(1))
