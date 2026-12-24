# 島津の三つの層を、sound.js と同じ式で重ねた量（圧縮前）
import json,numpy as np,sys; from scipy.signal import butter,sosfiltfilt,lfilter,resample_poly
D=sys.argv[1]; J=json.load(open(D+'/index.json')); FAR,DF,PW,MID,NEAR=map(float,sys.argv[2:7]); SR=32000
def ld(k): sr,c,n=J[k]; a=np.fromfile(f'{D}/{k}.raw','<f4').reshape(c,n); a=resample_poly(a,4,1,axis=1) if sr==8000 else a; return np.tile(a,2)[:,:5*SR]
def lp(x,f,Q=1):
    f=min(f,15500); w=2*np.pi*f/SR; q=10**(Q/20); al=np.sin(w)/2/q; b=np.array([(1-np.cos(w))/2,1-np.cos(w),(1-np.cos(w))/2]); a=np.array([1+al,-2*np.cos(w),1-al]); return lfilter(b/a[0],a/a[0],x)
L,M,N=ld('fleeL'),ld('flee'),ld('fleeN'); B=((40,110),(110,220),(220,600),(600,2000),(2000,8000)); db=lambda y:20*np.log10(np.sqrt((y**2).mean())+1e-7)
for d in (1500,500,250,180,120,90,70,50,35,25,15):
    s=lambda a,b:(lambda x:x*x*(3-2*x))(np.clip(np.log(b/d)/np.log(b/a),0,1)); op,ne=s(45,270),s(14,85)
    x=[lp(L,260+60*op)*FAR/(1+(d/DF)**PW), lp(M,130*75**op)*MID*op*(.35+.65*s(20,160)), lp(N,2200+11000*ne)*NEAR*ne*ne]; m=sum(x)*2.1*.8
    print(f'{d:5d} 全体 {db(m):6.1f} | '+' '.join(f"{db(sosfiltfilt(butter(3,q,'bp',fs=SR,output='sos'),m)):6.1f}" for q in B)+' | 層 '+' '.join(f'{db(q*1.68):6.1f}' for q in x)+f' 最大{abs(m).max():.2f}')
