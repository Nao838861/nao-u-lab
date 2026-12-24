# 肌の地の色：肖像と3D（同じ光）の、毛と影を除いた肌の画素の中央値を比べ、HADA_HITO の rgb を直す。 python iro3.py <回> [書く]
import sys,json,re,numpy as np
from PIL import Image
import hikaku_masuku as hm
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);W=np.array([.2126,.7152,.0722])
p='n22/site/js/lords.js';s=open(p,encoding='utf-8').read();m=re.search(r'HADA_HITO = (\{.*?\});',s);T=json.loads(m[1])
for i in('ieyasu','ishida','fukushima'):
    K=f'kiroku/{i}/{sys.argv[1]}/';A,B=[lin(np.asarray(Image.open(K+f).convert('RGB').resize((240,279),Image.LANCZOS),float)/255) for f in('0_shozo.jpg','3d.jpg')];w=np.asarray(hm.mask(i).resize((240,279)))>128;ya,yb=A@W,B@W;k=w&(ya>np.percentile(ya[w],45))&(yb>np.percentile(yb[w],45));a,b=np.median(A[k],0),np.median(B[k],0);r=(a/(a@W))/(b/(b@W));print(i,'画素',int(k.sum()),'肖像',(a/a.sum()).round(3),'3D',(b/b.sum()).round(3),'比',r.round(3))
    T[i][:3]=[round(float(v*q),3) for v,q in zip(T[i][:3],r)]
if len(sys.argv)>2: s=s[:m.start(1)]+json.dumps(T,separators=(',',':'))+s[m.end(1):];open(p,'w',encoding='utf-8',newline='\n').write(s);print('書いた')
