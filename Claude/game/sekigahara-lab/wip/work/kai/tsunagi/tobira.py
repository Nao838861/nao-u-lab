# 章の扉（全動画で共通の型）。編集の時に章の間へ差し込む。章の側には題を入れない
# 使い方： python tobira.py <動画の表.py> kakunin   … 変わり目だけをつないだ確認用
import sys,os,subprocess,re,importlib.util
from concurrent.futures import ThreadPoolExecutor,ProcessPoolExecutor
import numpy as np
from PIL import Image,ImageDraw,ImageFont
K='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai/'; O=K+'tsunagi/out/'; W,H,FPS=1920,1080,30
F=lambda n,z: ImageFont.truetype('C:/Windows/Fonts/'+n,z); SB,SR,MB,JB,JM='segoeuib.ttf','segoeui.ttf','consolab.ttf','YuGothB.ttc','YuGothM.ttc'
# 日本語を主に、英訳を小さく添える（2026-12-25 ユーザー）。章の名前は (日本語, 英語)、部の名前も同じ
AC=(255,179,92); INK=(243,239,228); DIM=(178,176,166)
ss=lambda a,b,x:(lambda k:k*k*(3-2*k))(min(1,max(0,(x-a)/(b-a))))
def ff(*a):
    o=str(a[-1]); b=os.path.basename(o)
    if re.match(r'[th]\d+\.mp4$',b) and os.path.exists(o) and os.path.getsize(o)>1e5 and '--zenbu' not in sys.argv: return
    subprocess.run(['ffmpeg','-v','error','-y',*map(str,a)],check=True)
def frame(f,t):
    p=O+f'_f_{os.path.basename(f)}_{t:.2f}.png'; ff('-ss',t,'-i',f,'-frames:v',1,p); return Image.open(p).convert('RGB').resize((W,H))
def dur(f): return float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout)
def row(d,parts,pos,y,a):   # 章の並び。部ごとにすき間。済＝明るい線、今＝橙
    n=sum(len(p[1]) for p in parts); gp=46; w=(1700-gp*(len(parts)-1))/n; x=110; i=0
    for pn,chs in parts:
        for nm in chs:
            on=max(0,1-abs(pos-i)); done=i<pos-.5
            c=tuple(int((INK if done else DIM)[k]*(1-on)+AC[k]*on) for k in range(3))
            d.rectangle([x,y,x+w-8,y+4+int(4*on)],fill=c+(int(a*(255 if on>.3 else 200 if done else 150)),))
            ca=int(a*(255 if on>.3 else 225 if done else 185)); d.text((x,y+16),nm[0],font=F(JB,25),fill=c+(ca,)); (nm[0]!=nm[1]) and d.text((x,y+50),nm[1],font=F(SR,18),fill=c+(int(ca*.9),)); x+=w; i+=1
        x+=gp
SP={}
def strip(parts,i):   # 本編の間ずっと、画面の一番上に出す細い線と章の名前
    if i in SP: return SP[i]
    im=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(im); ch=[c for _,cs in parts for c in cs]; w=W/len(ch)
    for k in range(len(ch)): d.rectangle([k*w+(2 if k else 0),0,(k+1)*w-2,5],fill=(AC+(255,)) if k==i else (INK+(170,)) if k<i else (120,118,110,130))
    t=f'{i+1}  {ch[i][0]}'; f=F(JB,24); e=ch[i][1]; ex=64+f.getlength(t)+14
    for dx,dy in((1,1),(2,2),(0,2)): d.text((64+dx,15+dy),t,font=f,fill=(0,0,0,170))
    d.text((64,15),t,font=f,fill=INK+(235,)); (e!=ch[i][0]) and d.text((ex,21),e,font=F(SR,17),fill=INK+(190,)); p=O+f'_strip_{i}.png'; im.save(p); SP[i]=p; return p
def bridge(out,parts,prev,i,q,prevf,bg,nextf):
    idx=[(pi,c) for pi,(_,cs) in enumerate(parts) for c in cs]; pi,name=idx[i]; new=prev is None or idx[prev][0]!=pi
    b0=.35; b1=b0+(.45 if new else .15); pt=1.7 if new else 0; s=b1+pt; D=s+3.7; N=round(D*FPS)
    p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-crf','17','-preset','veryfast','-pix_fmt','yuv420p',out],stdin=subprocess.PIPE,stderr=open(out+'.log','w'))
    xe=(150+F(JB,82).getlength(q[0]))/W; g=(1-np.clip((np.linspace(0,1,W)[None,:,None]-xe*.8)/(1.05-xe*.8+.25),0,1))*.62*np.clip(1.12-abs(np.linspace(0,1,H)[:,None,None]-.54)*.7,0,1); v=np.clip((np.linspace(0,1,H)[:,None,None]-.55)/.45,0,1)*.62; shade=(1-g)*(1-v)*.92
    dark=Image.new('RGB',(W,H),(12,14,12)); A=prevf or dark; B=nextf; bg=Image.fromarray((np.asarray(bg,np.float32)*shade).astype(np.uint8))
    for k in range(N):
        t=k/FPS; a=ss(0,b0,t)
        if t<s: im=Image.blend(A,dark,a)
        else:
            z=1+.035*(t-s)/(D-s); w,h=W/z,H/z; pic=bg.resize((W,H),Image.BILINEAR,box=((W-w)/2,(H-h)/2,(W+w)/2,(H+h)/2)); im=Image.blend(dark,pic,ss(0,.45,t-s))
        L=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(L); out_=1-ss(D-.35,D-.1,t)
        if new:   # 部の始まり：暗い画面に、部の名前だけ
            q0=ss(b1,b1+.35,t); up=ss(s-.1,s+.4,t); z=int(84-46*up); y=470-250*up; c=int(255*q0*out_)
            d.text((110,y-50+12*up),f'PART {pi+1}',font=F(MB,30),fill=AC+(c,)); d.text((110,y),parts[pi][0][0],font=F(JB,z),fill=INK+(c,)); d.text((112,y+z*1.35),parts[pi][0][1],font=F(SR,int(38-12*up)),fill=INK+(int(c*.8),))
        ra=ss(b1,b1+.3,t)*out_; row(d,parts,(prev if prev is not None else i)+(i-(prev if prev is not None else i))*ss(s-.1,s+.45,t),800,ra)
        ta=ss(s+.15,s+.5,t)*out_; dx=(1-ss(s+.15,s+.6,t))*-24
        if ta>0:
            A1=int(255*ta); d.rectangle([110,452,116,700],fill=AC+(A1,)); d.text((146+dx,440),str(i+1),font=F(MB,56),fill=AC+(A1,)); nx=146+dx+F(MB,56).getlength(str(i+1))+24; d.text((nx,450),name[0],font=F(JB,38),fill=AC+(A1,)); (name[0]!=name[1]) and d.text((nx+F(JB,38).getlength(name[0])+18,457),name[1],font=F(SR,26),fill=AC+(int(A1*.85),)); d.text((144+dx,524),q[0],font=F(JB,82),fill=INK+(A1,)); d.text((150+dx,642),q[1],font=F(SR,36),fill=INK+(int(A1*.85),))
        im.paste(L,(0,0),L); e=ss(D-.3,D,t); im=Image.blend(im,B,e) if e>0 else im
        p.stdin.write(im.tobytes())
    p.stdin.close(); p.wait(); return D,s
def srt(f):
    ts=lambda s:sum(float(x.replace(',','.'))*m for x,m in zip(s.split(':'),(3600,60,1))); r=[]
    for b in re.split(r'\n\s*\n',open(f,encoding='utf-8-sig').read().strip()):
        l=b.split('\n'); a,z=l[1].split(' --> '); r.append((ts(a),ts(z),'\n'.join(l[2:])))
    return r
if __name__=='__main__':
    sp=importlib.util.spec_from_file_location('m',sys.argv[1]); m=importlib.util.module_from_spec(sp); sp.loader.exec_module(m); C=m.C; TL,HD=5.0,7.0
    fr=lambda n:f'{K}rec/{n}.mp4'; jobs=[]; L=[]; [strip(m.PARTS,c['i']) for c in C]
    with ThreadPoolExecutor(4) as ex, ProcessPoolExecutor(6) as px:
        for n,c in enumerate(C):
            pv=C[n-1] if n else None; e=fr(pv.get('tail',pv['v'])) if pv else None
            if pv:
                d0=dur(e); o=f'{O}t{n}.mp4'; ex.submit(ff,'-ss',f'{d0-TL:.3f}','-i',e,'-i',strip(m.PARTS,pv['i']),'-filter_complex','[0:v][1:v]overlay','-t',TL,'-r',FPS,'-an','-c:v','libx264','-crf','18','-pix_fmt','yuv420p',o); L.append(('t',o,TL,srt(K+'rec/jimaku/'+pv.get('tj',pv['j'])+'.srt'),d0-TL))
            o=f'{O}b{n}.mp4'; st=Image.open(strip(m.PARTS,c['i'])); nf=frame(fr(c['v']),c['t']).convert('RGBA'); nf.alpha_composite(st)
            pf=None
            if pv: pf=frame(e,d0-.1).convert('RGBA'); pf.alpha_composite(Image.open(strip(m.PARTS,pv['i']))); pf=pf.convert('RGB')
            L.append(('b',o,px.submit(bridge,o,m.PARTS,pv['i'] if pv else None,c['i'],c['q'],pf,frame(fr(c['v']),.05),nf.convert('RGB')),c['s'],0))
            o=f'{O}h{n}.mp4'; ex.submit(ff,'-ss',c['t'],'-i',fr(c['v']),'-i',strip(m.PARTS,c['i']),'-filter_complex','[0:v][1:v]overlay','-t',HD,'-r',FPS,'-an','-c:v','libx264','-crf','18','-pix_fmt','yuv420p',o); L.append(('h',o,HD,srt(K+'rec/jimaku/'+c['j']+'.srt'),c['t']))
    T=0; S=[]
    for k,o,d,s,off in L:
        if k=='b':
            d,s0=d.result(); n=len(s or []); a=T+s0+.1; e=T+d-.15
            for i,x in enumerate(s or []): S.append((a+(e-a)*i/n,a+(e-a)*(i+1)/n-.1,x))
        else:
            for a,z,x in s:
                a,z=max(a-off,0),min(z-off,d-.05)
                if z-a>.5: S.append((T+a,T+z,x))
        T+=d
    tc=lambda t:'%02d:%02d:%06.3f'%(t//3600,t%3600//60,t%60)
    os.chdir(O); open('k.srt','w',encoding='utf-8').write('\n'.join(f"{i+1}\n{tc(a)} --> {tc(z)}\n{x}\n".replace('.',',') if 0 else f"{i+1}\n{tc(a).replace('.',',')} --> {tc(z).replace('.',',')}\n{x}\n" for i,(a,z,x) in enumerate(S)))
    open('k.txt','w').write(''.join(f"file '{os.path.basename(x[1])}'\n" for x in L))
    ff('-f','concat','-safe',0,'-i','k.txt','-vf',"subtitles=k.srt:force_style='FontName=Yu Gothic UI Semibold,FontSize=17,Outline=1.4,Shadow=0,MarginV=16'",'-c:v','libx264','-b:v','2300k','-maxrate','5000k','-bufsize','8000k','-preset','medium','-pix_fmt','yuv420p','-movflags','+faststart',sys.argv[2]+'.mp4'); print('長さ',round(T,1),'扉',[round(x[2].result()[0],2) for x in L if x[0]=='b'])
