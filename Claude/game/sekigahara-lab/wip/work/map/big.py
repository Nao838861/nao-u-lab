import numpy as np, json, math, heapq
from numba import njit
from PIL import Image, ImageDraw
@njit(cache=True)
def rs1(A, oy, ox, ry, rx, y0, h, x0, w):
    """格子 A[添字-oy, 添字-ox] を c=(o+.5)*r-.5 で引く（PIL の BICUBIC の拡大と同じ核）"""
    def k(t):
        t=abs(t)
        return 1.5*t*t*t-2.5*t*t+1 if t<1 else (-.5*t*t*t+2.5*t*t-4*t+2 if t<2 else 0.)
    H,W=A.shape; out=np.empty((h,w),np.float32)
    for j in range(h):
        c=(y0+j+.5)*ry-.5; b=math.floor(c); wy=[k(c-b-q) for q in (-1,0,1,2)]
        for i in range(w):
            d=(x0+i+.5)*rx-.5; a=math.floor(d); s=0.
            for q in range(4):
                yy=min(H-1,max(0,b-1+q-oy)); r=0.
                for p in range(4): r+=A[yy,min(W-1,max(0,a-1+p-ox))]*k(d-a-(p-1))
                s+=r*wy[q]
            out[j,i]=s
    return out
def assemble(npz, X0, Y0, x0, y0, w, h):
    """今の地図の左上を (0,0) とする z14 の画素で、[x0,x0+w)×[y0,y0+h) の標高"""
    z=np.load(npz); A=z['a'].astype(np.float64); B=z['z12']
    ox=3599*1024-(14401*256+X0); oy=1616*1024-(6467*256+Y0)   # z12 の左上（今の地図からの画素）
    big=rs1(B,0,0,.25,.25,y0-oy,h,x0-ox,w)
    ax,ay=-X0-x0,-Y0-y0; H,W=A.shape
    e=np.minimum(np.minimum(np.arange(W)+1,np.arange(W)[::-1]+1)[None,:],np.minimum(np.arange(H)+1,np.arange(H)[::-1]+1)[:,None]); k=np.clip(e/10,0,1)
    sl=(slice(ay,ay+H),slice(ax,ax+W)); big[sl]=big[sl]*(1-k)+A*k
    return big
if __name__=='__main__':
    b=assemble('dem.npz',20,242,-700,-772,2744,2744); np.save('big.npy',b); print(b.min(),b.max())
    gy,gx=np.gradient(b,7.79); s=np.clip(.75+(-gx*.6+gy*.4)*.9,.3,1.2)
    lv=np.interp(b,[0,60,120,250,600,1300],[.95,.9,.8,.6,.55,.8]); im=Image.fromarray(np.uint8(np.clip(s*lv,0,1)*220)); d=ImageDraw.Draw(im); d.rectangle((700,772,2040,1629),outline=255,width=3); d.rectangle((700,1629,2040,1629+341),outline=200,width=3); im.resize((1372,1372)).save('v_big.jpg')
