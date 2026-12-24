import sys,numpy as np; from scipy.io import wavfile; from scipy.signal import butter,sosfilt
for f in sys.argv[1:]:
    sr,x=wavfile.read(f); m=x.astype(float).mean(1)/32768; o=[]
    for lo,hi in ((60,300),(300,1000),(1000,8000)):
        h=sosfilt(butter(3,[lo,hi],'bp',fs=sr,output='sos'),m); o.append(' '.join(f'{20*np.log10(np.sqrt((h[i:i+2*sr]**2).mean())+1e-6):5.0f}' for i in range(0,len(h)-sr,2*sr)))
    print(f); [print('  ',n,v) for n,v in zip(('低','中','高'),o)]
