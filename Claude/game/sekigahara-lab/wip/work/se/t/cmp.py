import sys,numpy as np; from scipy.io import wavfile
for p in sys.argv[1:]:
    x=wavfile.read(p)[1].astype(float).mean(1)/32768; print(p,[round(20*np.log10(np.sqrt((x[i:i+96000]**2).mean())+1e-9),1) for i in range(0,len(x)-48000,96000)])
a,b=[wavfile.read(p)[1].astype(float).mean(1)/32768 for p in sys.argv[1:3]]; n=min(len(a),len(b)); d=a[:n]-b[:n]; print('差の層',[round(20*np.log10(np.sqrt((d[i:i+96000]**2).mean())+1e-9),1) for i in range(0,n-48000,96000)])
