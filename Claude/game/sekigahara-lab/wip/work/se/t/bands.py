import sys,os,numpy as np; from scipy.io import wavfile; from scipy.signal import butter,sosfiltfilt
B=((40,110),(110,220),(220,600),(600,2000),(2000,8000)); T=sys.argv[1] if len(sys.argv)>1 else 't'
print('版 距離 | 全体 | '+' '.join(f'{a}-{b}' for a,b in B)+' | 波高率 | 左右の相関')
for v in ('old','new'):
    for d in (1500,500,250,120,70,50,25,15):
        f=f'{T}/d_{v}_{d}.f32'; w=f'{T}/d_{v}_{d}.wav'
        if os.path.exists(f): sr=48000; x=np.fromfile(f,'<f4').reshape(-1,2)[2*sr:].astype(float)
        elif os.path.exists(w): sr,x=wavfile.read(w); x=x[2*sr:]/32768.
        else: continue
        m=x.mean(1); r=lambda y:20*np.log10(np.sqrt((y**2).mean())+1e-7)
        o=[r(sosfiltfilt(butter(3,[a,b],'bp',fs=sr,output='sos'),m)) for a,b in B]
        print(f'{v} {d:5d} | {r(m):6.1f} | '+' '.join(f'{q:7.1f}' for q in o),f'| {20*np.log10(abs(m).max()+1e-9)-r(m):5.1f} | {np.corrcoef(x[:,0],x[:,1])[0,1]:.2f}  最大 {abs(x).max():.2f}')
