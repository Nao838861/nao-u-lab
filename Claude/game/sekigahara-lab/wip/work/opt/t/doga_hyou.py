# 姿勢の表のテクスチャの中身を画に：横＝56人×36本、縦＝人の段。上＝回転（四元数 xyz→RGB）、下＝位置
import numpy as np,json,os; from PIL import Image
T='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/'
for i in (3,2):
    f=f'{T}out/hyou/{i}.json'
    if not os.path.exists(f): continue
    r=json.load(open(f,encoding='utf-8')); n={3:'kiba',2:'ransen'}[i]; print(n,r['q'],r['table'],'頂点ごと/表=%.1f倍'%(r['q']['bone']/r['table']))
    for k in ('muki','ichi'):
        a=np.fromfile(f'{T}out/hyou/{i}_{k}.f32',np.float32).reshape(r['rows'],r['W'],4)[...,:3]; rows=int(np.ceil(r['n']/56)); a=a[:rows]; print(k,a.shape,np.percentile(a,[1,50,99]).round(2))
        if k=='ichi': lo,hi=np.percentile(a.reshape(-1,3),[2,98],axis=0); a=(a-lo)/(hi-lo+1e-6)
        else: a=a*.5+.5
        u=(np.clip(a,0,1)*255).astype(np.uint8); Image.fromarray(u).save(f'{T}doga/p242_hone/hyou_{n}_{k}.png'); Image.fromarray(u[:27,:432]).resize((3888,243),0).save(f'{T}doga/p242_hone/hyou_{n}_{k}_kakudai.png')
