import json,sys,numpy as np; import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt; from matplotlib import font_manager as fm; from scipy.signal import spectrogram
plt.rcParams['font.family']='Yu Gothic'; rows=[a.split(':') for a in sys.argv[2:]]; fig,ax=plt.subplots(len(rows),3,figsize=(16,3.5*len(rows)),squeeze=False)
for r,(D,k,name) in enumerate(rows):
    for i in range(3):
        x=np.fromfile(f'{D}/{k}{i}.raw','<f4'); f,t,S=spectrogram(x,32000,nperseg=960,noverlap=800,nfft=2048); a=ax[r,i]; S=10*np.log10(S+1e-12); a.pcolormesh(t,f/1000,S,vmin=S.max()-60,vmax=S.max(),cmap='magma',shading='auto'); a.set_ylim(0,8); a.set_xlim(0,3.2); a.set_title(f'{name} {i+1}頭目  {len(x)/32000:.2f}秒',fontsize=11); a.set_ylabel('kHz'); a.set_xlabel('秒')
plt.tight_layout(); plt.savefig(sys.argv[1],dpi=75)
