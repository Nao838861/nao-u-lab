# 切り替えの前後を調べ、動画にする。python kz_matome.py <名前> [比べる名前] ：コマごとの内部解像度・明るさ・細かさ・前のコマとの差。mp4 は doga/kaizoudo_kirikae/
import sys,glob,json,re,subprocess,numpy as np; from PIL import Image,ImageDraw,ImageFont
sys.stdout.reconfigure(encoding='utf-8'); T='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/'; O=T+'out/kz/'; D=T+'doga/kaizoudo_kirikae/'; Ft=ImageFont.truetype('C:/Windows/Fonts/seguisb.ttf',34)
def load(n):
    R={}
    for f in sorted(glob.glob(f'{O}{n}_*.mkv'),key=lambda f:int(re.findall(r'_(\d+)\.',f)[0])):
        J=json.load(open(f[:-4]+'.json')); r=subprocess.run(['ffmpeg','-loglevel','error','-i',f,'-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE).stdout; a=np.frombuffer(r,np.uint8).reshape(-1,1080,1920,3)
        for q,x in zip(J,a): R.setdefault(q['i'],(q,x))
    return R
hf=lambda g:np.abs(np.diff(g,axis=1)).mean()+np.abs(np.diff(g,axis=0)).mean()
n=sys.argv[1]; A=load(n); B=load(sys.argv[2]) if len(sys.argv)>2 else {}; I=[i for i in sorted(A) if not B or i in B]; print(n,len(I),'コマ',I[0],'〜',I[-1]); P=None; rows=[]
W=1920*(2 if B else 1); ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x1080','-r','60','-i','-','-c:v','libx264','-crf','14','-pix_fmt','yuv420p',f'{D}{n}{"_vs_"+sys.argv[2] if B else ""}.mp4'],stdin=subprocess.PIPE)
for i in I:
    q,x=A[i]; g=x.astype(np.float32).mean(2); r=[i,f"{q['w']}x{q['h']}",q['sc'],q['near'],g.mean(),hf(g)]
    if B: y=B[i][1]; h=y.astype(np.float32).mean(2); r+=[h.mean(),hf(h),10*np.log10(65025/max(1e-9,((x.astype(np.float32)-y)**2).mean()))]
    if P is not None: r+=[np.abs(g-P[0]).mean()]+([np.abs(h-P[1]).mean()] if B else [])
    P=(g,h if B else None); rows.append(r); im=[]
    for z,t in [(x,f"Auto   internal {q['w']}x{q['h']}   mip scale {q['sc']:.2f}")]+([(B[i][1],f"Fixed   internal {B[i][0]['w']}x{B[i][0]['h']}")] if B else []): k=Image.fromarray(z); d=ImageDraw.Draw(k); d.rectangle((0,0,860,56),fill=(12,12,14)); d.text((16,6),t,(240,240,240),Ft); im.append(np.asarray(k))
    ff.stdin.write(np.hstack(im).tobytes())
ff.stdin.close(); ff.wait()
print('コマ｜内部解像度｜倍率｜地面まで m｜明るさ｜細かさ'+('｜固定の明るさ｜固定の細かさ｜PSNR' if B else '')+'｜前のコマとの差'+('｜固定の差' if B else ''))
for r in rows: print('｜'.join(x if isinstance(x,str) else str(x) if isinstance(x,int) else f'{x:.2f}' for x in r))
sw=[k for k in range(1,len(rows)) if rows[k][1]!=rows[k-1][1]]
for k in sw:
    for j in (k-1,k,min(k+6,len(rows)-1)): Image.fromarray(A[I[j]][1]).save(f'{D}{n}_{I[j]:03d}_{rows[j][1]}.png')
