# 白目の暗さの切り分け： python me_wake.py 作る / 測る
import sys,json,numpy as np
import hr
from PIL import Image
H=hr.Hk()['sakon'];cam=hr.O['sakon']['c1'];L=hr.L(H);U1=[[*v[:3],1/len(hr.D)*4,1/len(hr.D)*4,1/len(hr.D)*4] for v in hr.L(dict(H,key=dict(H['key'],rgb=[0]*3),fill=dict(H['fill'],rgb=[0]*3)))[60:]]
C=[('いま',{}),('地の色',dict(mode=3)),('まぶた抜き',dict(nuku=[1,0,0,0])),('兜抜き',dict(nuku=[0,1,0,0])),('毛抜き',dict(nuku=[0,0,1,0])),('顔の残り抜き',dict(nuku=[0,0,0,1])),('全部抜き',dict(nuku=[1,1,1,1])),('当たる光だけ',dict(L=L[:48])),('補助だけ',dict(L=L[48:60])),('空と下だけ',dict(L=L[60:])),('当たる光だけ・全部抜き',dict(L=L[:48],nuku=[1,1,1,1])),('ゲームの目の暗さ入り',dict(me=1))]
if sys.argv[1]=='作る': json.dump([dict(id='sakon',cam=cam,L=q.get('L',L),mode=q.get('mode',0),bg=[0,0,0],me=q.get('me',0),nuku=q.get('nuku',[0,0,0,0])) for _,q in C],open('hikari/mw.json','w'))
else:
    lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4);im=lin(np.asarray(Image.open('hikari/mw.jpg').convert('RGB'),float)/255)@[.2126,.7152,.0722];w,h=960,1116;c=im.shape[1]//w;A=[im[i//c*h:(i//c+1)*h,i%c*w:(i%c+1)*w] for i in range(len(C))]
    alb=A[1];S=lin(np.asarray(Image.open('../face/pc/sakon.jpg').convert('RGB').resize((w,h),Image.LANCZOS),float)/255)@[.2126,.7152,.0722]
    # 3D の白目：地の色が明るい画素。まぶたの縁 2 画素は除く
    from scipy.ndimage import binary_erosion
    m=np.zeros_like(alb,bool);m[300:380,300:415]=1;rgb=lin(np.asarray(Image.open('hikari/mw.jpg').convert('RGB').crop((w,0,2*w,h)),float)/255);m&=(alb>.2)&(rgb[...,2]>.32*rgb[...,0]);m=binary_erosion(m,iterations=2);ys,xs=np.nonzero(m);print('白目の画素',m.sum(),'x',xs.min(),xs.max(),'y',ys.min(),ys.max(),'地の色',rgb[m].mean(0).round(3))
    from PIL import ImageDraw;pm=Image.new('L',(w,h));ImageDraw.Draw(pm).polygon([(358,332),(380,330),(403,337),(387,350),(357,355)],fill=1);pm=np.asarray(pm)>0;ps=S[pm];print('肖像の白目 線形の輝度 中央',np.median(ps).round(4),'上位25%',np.percentile(ps,75).round(4))
    for (n,_),a in zip(C,A): print(n,'平均',a[m].mean().round(4),'中央',np.median(a[m]).round(4),'肖像の',(np.median(a[m])/np.median(ps)).round(2))
    q=np.quantile(ys,[1/3,2/3]);r=m&(np.arange(w)[None]>350);Y=np.arange(h)[:,None];X=np.arange(w)[None]
    for n,k in dict(瞳の右の上=r&(Y<338),瞳の右の下=r&(Y>=344),目尻=r&(X>388),瞳の左=m&(X<350)).items(): print(n,k.sum(),'いま',np.median(A[0][k]).round(4),'まぶた抜き',np.median(A[2][k]).round(4),'全部抜き',np.median(A[6][k]).round(4))
    print('肖像 白目の上/下/目尻',[np.median(S[pm&z]).round(4) for z in (Y<338,Y>=344,X>388)])
    Image.fromarray((m*255).astype(np.uint8)).save('hikari/mw_m.png')
