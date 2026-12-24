# 明暗の差を部位で分ける： python bunkai.py <回> …   hikaku_sabun ④ と同じ 32×32 の升。寄与 = その部位の二乗和 / 全体の二乗和
import sys,json,numpy as np
from PIL import Image,ImageDraw
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/';G=json.load(open(F+'kiroku/guide_v2_24made.json',encoding='utf-8'))['sakon']
C=G['co'][:G['far'][1]];J=G['jw'];M=Image.new('L',(480,558));ImageDraw.Draw(M).polygon([tuple(q) for q in [*G['hr'][:6],*G['sb'][:5],*reversed(J),*reversed(C)]],fill=255)
w=np.asarray(M)/255.;x0,y0,x1,y1=M.getbbox();N=32;lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def low(c):
    R=np.full((N,N),np.nan);c=c[y0:y1,x0:x1];q=w[y0:y1,x0:x1];h,z=q.shape
    for y in range(N):
        for x in range(N):
            s=np.s_[h*y//N:h*(y+1)//N,z*x//N:z*(x+1)//N];k=q[s].sum()
            if k>q[s].size*.4: R[y,x]=(c[s]*q[s]).sum()/k
    return R
X=(np.arange(N)+.5)/N*(x1-x0)+x0;Yy=(np.arange(N)+.5)/N*(y1-y0)+y0;xx,yy=np.meshgrid(X,Yy)
def reg(x,y):
    if x>296 and y<310: return 'もみあげ'
    if y<124-.0*x: return '額'
    if (x<84 and y<166) or (108<x<245 and y<152): return '眉'
    if (x<84 and y<204) or (146<x<235 and y<186): return '目'
    if y<232 and 84<=x<146: return '鼻梁と目頭'
    if 58<x<152 and y<292: return '鼻'
    if x<228 and 292<=y<372 and not(70<x<172 and y>334): return '口髭'
    if 70<x<172 and 334<=y<366: return '口'
    if y>=366: return '顎'
    return '頬'
Rg=np.array([[reg(a,b) for a in X] for b in Yy]);L=lambda f:low(lin(np.asarray(Image.open(f).convert('RGB').resize((480,558),Image.LANCZOS))/255.)@[.2126,.7152,.0722]);O={}
for n in sys.argv[1:]:
    K=F+f'kiroku/sakon/{n}/';a,b=L(K+'0_shozo.jpg'),L(K+'3d.jpg');g=np.nanmean(a)/np.nanmean(b);d=np.log2((b*g+.004)/(a+.004));ok=~np.isnan(d);t=(d[ok]**2).sum()
    O[n]={r:dict(升=int((ok&(Rg==r)).sum()),平均の差=round(float(d[ok&(Rg==r)].mean()),2),RMS=round(float((d[ok&(Rg==r)]**2).mean()**.5),2),寄与=round(float((d[ok&(Rg==r)]**2).sum()/t*100),1)) for r in sorted(set(Rg[ok]))}
    ph=[float((d[ok&(a>q)]**2).mean()**.5) for q in(.02,.04)];O[n]['全体']=dict(RMS=round(float((t/ok.sum())**.5),3),露出=round(float(g),3),肖像の輝度が002より上だけ=round(ph[0],3),肖像の輝度が004より上だけ=round(ph[1],3))
    print('==',n,O[n]['全体']);[print(f"  {r}\t{v['升']}升 平均{v['平均の差']:+.2f} RMS{v['RMS']:.2f} 寄与{v['寄与']}%") for r,v in sorted(O[n].items(),key=lambda q:-q[1].get('寄与',-1)) if r!='全体']
json.dump(O,open(F+'kiroku/sakon/meian_bui.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
