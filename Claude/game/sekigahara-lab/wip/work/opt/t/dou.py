# 90 コマ（60fps）を継いで native／75%／67% を横に並べ、半分の速さで3秒の動画に。続きの継ぎ目は重なったコマの一致度で確かめる。python dou.py <場面> <出力> <題>
import sys,glob,re,subprocess as sp,numpy as np; from PIL import Image,ImageDraw,ImageFont
B='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/'; k,out,ti=sys.argv[1:]; W,H=960,1080; F=lambda s:ImageFont.truetype('C:/Windows/Fonts/meiryo.ttc',s)
def rd(f): b=sp.run(['ffmpeg','-loglevel','error','-i',f,'-f','rawvideo','-pix_fmt','rgb24','-'],stdout=sp.PIPE).stdout; n=len(b)//(W*H*3); return np.frombuffer(b[:n*W*H*3],np.uint8).reshape(n,H,W,3)
V={}
for q in('n','t75','t67'):
    fs=sorted(glob.glob(f'{B}out/taau/{k}_{q}.mkv')+glob.glob(f'{B}out/taau/{k}_{q}_f*.mkv'),key=lambda f:int((re.findall(r'_f(\d+)\.mkv',f) or [0])[0])); X=None
    for f in fs:
        s=int((re.findall(r'_f(\d+)\.mkv',f) or [0])[0]); v=rd(f)
        if X is None: X=v; continue
        if s<len(X): m=np.mean((X[s].astype(float)-v[0])**2); print(q,'継ぎ目',s,'PSNR %.1f'%(10*np.log10(65025/max(m,1e-9))),'（隣のコマどうし %.1f）'%(10*np.log10(65025/np.mean((X[s].astype(float)-X[s-1])**2)))); X=np.concatenate([X[:s+1],v[1:]]) if s+len(v)>len(X) else X
    V[q]=X[:90]; print(q,len(V[q]))
n=min(len(v) for v in V.values()); g=lambda v:v.astype(np.float32).mean(3)
for q in V: # 時間方向のちらつき：動かない画素（native で隣のコマとの差が小さい所）での2コマ差
    a=g(V[q][:n]); d2=np.abs(a[2:]-2*a[1:-1]+a[:-2]); N=g(V['n'][:n]); st=np.abs(N[2:]-N[:-2])<4; print(q,'ちらつき（静かな画素の時間2階差の平均）%.2f  全体 %.2f'%(d2[st].mean(),d2.mean()),'nativeとのPSNR %.1f'%(10*np.log10(65025/max(1e-9,np.mean((V[q][:n].astype(np.float32)-V['n'][:n])**2)))) )
def mk(name,qs,w0):
    TW=len(qs)*w0+(len(qs)-1)*8; TW+=TW%2; head=Image.new('RGB',(TW,64),(16,16,16)); d=ImageDraw.Draw(head); d.text((8,2),ti,font=F(20),fill='white'); nm={'n':'native 3840×2160','t75':'TAAU 75%（内部 2880×1620）','t67':'TAAU 67%（内部 2560×1440）'}
    for i,q in enumerate(qs): d.text((8+i*(w0+8),32),nm[q],font=F(20),fill=(255,220,120))
    p=sp.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{TW}x{H+64}','-r','30','-i','-','-c:v','libx264','-crf','12','-preset','slow','-pix_fmt','yuv420p',f'{B}taau/{name}.mp4'],stdin=sp.PIPE); hd=np.asarray(head); x=(W-w0)//2
    for i in range(n):
        fr=np.full((H+64,TW,3),16,np.uint8); fr[:64]=hd
        for j,q in enumerate(qs): fr[64:,j*(w0+8):j*(w0+8)+w0]=V[q][i][:,x:x+w0]
        p.stdin.write(fr.tobytes())
    p.stdin.close(); p.wait()
mk(out+'_3retsu',['n','t75','t67'],632); mk(out+'_n_t75',['n','t75'],956)
C=Image.new('RGB',(3*960,2*540)); 
for j,i in enumerate((20,70)):
    for a,q in enumerate(('n','t75','t67')): C.paste(Image.fromarray(V[q][min(i,n-1)][270:810]),(a*960,j*540))
C.save(f'{B}out/taau/koma_{k}.jpg')
