# 自己相関ではなく、声の倍音（低い F0）と笛（高い G0）を別々に追う
import json,sys,numpy as np; from scipy.signal import stft,butter,sosfiltfilt,hilbert,find_peaks
def an(D,k,old):
    x=np.fromfile(f'{D}/{k}.raw','<f4'); sr=32000; f,t,S=stft(x,sr,nperseg=1280,noverlap=0,nfft=8192); P=abs(S)
    e=P.sum(0); on=e>e.max()*.05; g=[];h=[]; bandG=(f>900)&(f<2700); 
    for i in np.where(on)[0]:
        c=P[:,i]; 
        fs=np.arange(60,1700 if old else 700,6.); sc=[sum(np.interp(n*q,f,c)**.5/n**.3 for n in range(1,7))-sum(np.interp((n-.5)*q,f,c)**.5/n**.3 for n in range(1,7)) for q in fs]; h.append((t[i],fs[int(np.argmax(sc))])); g.append((t[i],f[bandG][np.argmax(c[bandG])]))
    pw=(P**2).sum(1); cs=np.cumsum(pw)/pw.sum(); q=[f[np.searchsorted(cs,v)] for v in (.25,.5,.75)]
    env=abs(hilbert(x)); env=sosfiltfilt(butter(2,30,'lp',fs=sr,output='sos'),env); E=20*np.log10(env+1e-4); n=int(.35*sr),int(len(x)*.62); seg=E[n[0]:n[1]]; pk,_=find_peaks(seg,prominence=1.5,distance=sr//25); vl,_=find_peaks(-seg,prominence=1.5,distance=sr//25)
    h=np.array(h);g=np.array(g); mid=(h[:,0]>len(x)/sr*.2)&(h[:,0]<len(x)/sr*.7)
    print(f'{k:8s} 長さ{len(x)/sr:.2f} 低い声 平均{h[mid,1].mean():.0f} 最大{h[mid,1].max():.0f} | 900-2700の山 平均{g[mid,1].mean():.0f} 最初{g[:2,1].mean():.0f} | Q25/50/75 {q[0]:.0f}/{q[1]:.0f}/{q[2]:.0f} | 震え {len(pk)/((n[1]-n[0])/sr):.1f}/秒 深さ{(seg[pk].mean()-seg[vl].mean()) if len(pk) and len(vl) else 0:.1f}dB')
for i in range(3): an('t/k0',f'neigh{i}',1)
for k in ('neigh','scream'):
    for i in range(3): an('t/k3',f'{k}{i}',0)
