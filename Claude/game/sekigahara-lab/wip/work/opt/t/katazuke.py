# 自分の生データ（.rgb、4K）を PNG にしてから消す
import glob,os,sys,numpy as np; from PIL import Image
T='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/'; keep=('ab_l1_kl','ab_v_LE_kl','ab_v_L42_kl'); n=0
for f in glob.glob(T+'ab_*/*.rgb')+glob.glob(T+'taau/[ac]_v*.rgb')+glob.glob(T+'tog_v*/**/*.rgb',recursive=True)+glob.glob(T+'ji/*.rgb')+glob.glob(T+'bun/**/*.rgb',recursive=True)+glob.glob(T+'kren/**/*.rgb',recursive=True):
    if os.path.basename(os.path.dirname(f)) in keep or os.path.getsize(f)!=24883200: continue
    a=np.fromfile(f,np.uint8).reshape(2160,3840,3)[::-1]; o=f[:-4]+'.png'; Image.fromarray(a).save(o,compress_level=3); assert np.array_equal(np.asarray(Image.open(o)),a); os.remove(f); n+=1
print(n,'枚')
