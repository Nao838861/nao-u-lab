# v3 の合成。版の作り手の名前を日付の横に出し、替わる所だけ大きく出す。文字の置き方は kai/w_ki/site/js/ki/ui.js（木の動画 v2）に合わせる
# python gousei3.py（終わり方2通り × 字幕なし/日本語字幕） / python gousei3.py x コマ,… [a|moto]（確認用の静止画）
import json,subprocess,sys
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from functools import lru_cache
from dai3 import D
I=json.load(open('tmp/iti3.json'));O='tmp/v3/';LS,LP,LF=150,216,24;W,H=1920,1080;HW=45
INK=(243,239,228);AC=(255,179,92);DIM=(243,239,228,140)
P='C:/Windows/Fonts/'
@lru_cache(None)
def F(k,s): return ImageFont.truetype(P+{'b':'segoeuib.ttf','s':'seguisb.ttf','m':'consolab.ttf','j':'NotoSansJP-Bold.otf'}[k],s)
ss=lambda a,b,x:(lambda v:v*v*(3-2*v))(min(1,max(0,(x-a)/(b-a))))
num=lambda v:f'{round(v):,}'
def Ji(v): return D['jimaku']+D['owari'][v]['jimaku']
def NS(v): return D['owari'][v]['N']+LS+(LP+LF if D['owari'][v]['pull'] else 0)
def srt(v,k,p):
    t=lambda s:'%02d:%02d:%02d,%03d'%(s//3600,s%3600//60,s%60,round(s%1*1000)%1000)
    open(p,'w',encoding='utf8',newline='\n').write('\n'.join(f'{i+1}\n{t(j[0])} --> {t(j[1])}\n{j[k]}\n' for i,j in enumerate(Ji(v))))
def yoko(u):  # 境目の線。真ん中で0.6秒止め、左右の同じ兵・同じ山を見比べられるようにする
    s=lambda v:v*v*(3-2*v)
    return .5*s(u/.4) if u<.4 else .5 if u<.6 else .5+.5*s((u-.6)/.4)
senx=lambda c,f:yoko(min(1,max(0,(f-(c-HW))/(2*HW))))*W
def tooru(c,p): # 線が指す物の上を通り過ぎるコマ
    return next(f for f in range(c-HW,c+HW+1) if senx(c,f)>I[p][f][0]+20 or f==c+HW)
def T(d,x,y,t,k,s,c=INK,al='ls'): d.text((x,y),t,font=F(k,s),fill=c,anchor=al)
def wid(d,t,k,s): return d.textlength(t,font=F(k,s))
def card(d,x,y,w,h,a=.74,bar=True):
    d.rectangle((x,y,x+w,y+h),fill=(14,16,13,int(255*a)))
    if bar: d.rectangle((x,y,x+4,y+h),fill=AC)
def usu(L,a,fn): # 半透明で重ねる
    if a<=.003: return L
    s=Image.new('RGBA',(W,H),(0,0,0,0));fn(ImageDraw.Draw(s))
    if a<1: s.putalpha(s.getchannel('A').point(lambda v:int(v*a)))
    return Image.alpha_composite(L,s)
def pic(k,f): return Image.open(f'{O}{D["cut"][k][1]}/{f:05d}.jpg').convert('RGB')
def one(f,v='a'):
    N=D['owari'][v]['N']
    if f>=N+LS:  # 締め：いまの合戦。最後は止めて黒へ
        n=f-N-LS;im=Image.open(f'{O}pull/{min(n,LP-1):05d}.jpg').convert('RGB');c=D['cut'][-1]
        def g(d):
            t=f'{c[2]}  2026-{c[3][:5]}';w1=wid(d,t,'m',28);w2=wid(d,c[4],'s',30);card(d,64,56,w1+w2+84,56,.72);T(d,90,94,t,'m',28,AC);T(d,90+w1+28,94,c[4],'s',30)
        L=usu(im.convert('RGBA'),min(ss(0,9,n),1-ss(LP-20,LP-4,n)),g).convert('RGB');k=ss(0,8,n)*(1-ss(LP,LP+LF-2,n))
        return L if k>=1 else L.point(lambda q:int(q*k))
    if f>=N:
        a=ss(N,N+12,f);b=ss(N+LS-8,N+LS-1,f) if D['owari'][v]['pull'] else 0;im=pic(len(D['cut'])-1,N-1).convert('RGBA')
        def sh(d):
            d.rectangle((0,0,W,H),fill=(10,12,10,219));T(d,110,130,'From Day 1 to Day 27','b',52);d.rectangle((110,156,1810,159),fill=AC)
            for i,(p,q,r) in enumerate(D['sheet']): y=218+i*68;T(d,110,y,p,'b',32,AC);T(d,440,y,q,'s',30);q2=r.rsplit('  ',1) if r else 0;q2 and (T(d,1640,y,q2[0],'s',28,INK,'rs'),T(d,1810,y,q2[1],'m',26,(150,147,140),'rs'))
        L=usu(im,a,sh).convert('RGB');return L.point(lambda q:int(q*(1-b))) if b>0 else L
    C=D['cut'];k=max(i for i,c in enumerate(C) if i==0 or f>=c[0]-HW);c=C[k][0];wipe=k and f<c+HW
    if wipe:
        x=round(senx(c,f));im=pic(k-1,f)
        if x: im.paste(pic(k,f).crop((0,0,x,H)),(0,0))
    else: im=pic(k,f)
    L=im.convert('RGBA')
    if wipe:
        lab=lambda i:C[i][2]+('  '+C[i][3][6:] if C[k][2]==C[k-1][2] else '')
        def g(d):
            d.rectangle((x-2,0,x+1,H),fill=INK)
            for i,r in ((k,1),(k-1,0)):
                w=max(wid(d,lab(i),'m',34),wid(d,C[i][4],'s',28))+36
                if (x if r else W-x)>w+20:
                    X=x-14-w if r else x+14;card(d,X,250,w,96,.74,False);T(d,X+18,290,lab(i),'m',34,AC if r else INK);T(d,X+18,330,C[i][4],'s',28)
        L=usu(L,1,g)
    V=C[k]
    if f<120 or (V[5] and V[0]+HW+4<=f<V[0]+HW+79):  # 作り手が替わる所だけ大きく
        s0,s1=(0,120) if f<120 else (V[0]+HW+4,V[0]+HW+79)
        def g(d):
            w=max(wid(d,V[4],'b',76),560);card(d,W-64-w-72,420,w+72,176,.66);T(d,W-100,512,V[4],'b',76,INK,'rs');T(d,W-100,566,f'{V[2]}   2026-{V[3]}','m',32,AC,'rs')
        L=usu(L,min(ss(s0,s0+9,f),1-ss(s1-10,s1,f)),g)
    kie=1-ss(N-10,N-1,f)
    for a,b,n,na,me in D['midashi']:
        if a<=f<b:
            q=ss(60,75,f-a);z=round(58+(36-58)*q)
            def g(d):
                w=max(wid(d,na,'s',28)+126+30,wid(d,me,'b',z)+60);h=62+z*1.36;card(d,64,56,w,h,.72);T(d,90,97,n,'m',30,AC);T(d,194,97,na,'s',28);T(d,90,102+z*1.16,me,'b',z)
                if not wipe:
                    t=f'{V[2]}  2026-{V[3][:5]}';w1=wid(d,t,'m',28);card(d,64,56+h+8,w1+wid(d,V[4],'s',30)+84,50,.72);T(d,90,56+h+43,t,'m',28,AC);T(d,90+w1+28,56+h+43,V[4],'s',30)
            L=usu(L,(ss(0,9,f-a) if a==120 else 1)*kie,g)
    for a,b,p,q0,big,small in D['fuda']:
        st=a if q0 is None else tooru(a,p)
        en=next((tooru(c2[0],p) for c2 in C[1:] if c2[0]-HW<=b<=c2[0]+HW and b==c2[0]),b)
        if st<=f<en:
            px,py=I[p][f]
            if isinstance(q0,list): u=ss(0,24,f-st);t0=f'{num(q0[0])} → ';t=t0+num(q0[0]+(q0[1]-q0[0])*u)+' tris'
            else: t=big
            def g(d):
                w=max(wid(d,t0+num(q0[1])+' tris' if isinstance(q0,list) else t,'m',46),wid(d,small,'s',28))+44;migi=max(I[p][z][0] for z in range(st,min(en,2160)))+190+w<W-64;X=max(px+190,80) if migi else px-190-w;Y=min(max(py-230,364),720)
                d.line((px,py,X if X>px else X+w,Y+52),fill=AC,width=3);d.ellipse((px-7,py-7,px+7,py+7),fill=AC);card(d,X,Y,w,104,.76);T(d,X+22,Y+50,t,'m',46,AC);T(d,X+22,Y+88,small,'s',28)
            L=usu(L,min(ss(0,8,f-st),1-ss(en-8,en,f)) if q0 is None else ss(0,5,f-st)*(1-ss(en-8,en,f)),g)
    return L.convert('RGB')
def ji(im,f,v='a'):
    for a,b,ja,_ in Ji(v):
        if a<=f/30<b:
            d=ImageDraw.Draw(im);R=ja.split('\n');y=1046-58*len(R)
            for i,t in enumerate(R): d.text((W/2,y+i*58),t,font=F('j',42),fill=(255,255,255),anchor='ma',stroke_width=4,stroke_fill=(0,0,0))
    return im
def job(a): return one(*a)
if __name__=='__main__':
    for v,n in (('a',''),('moto','_moto')): srt(v,2,f'ararashi_v3{n}_ja.srt');srt(v,3,f'ararashi_v3{n}_en.srt')
    if len(sys.argv)>1:
        v=sys.argv[3] if len(sys.argv)>3 else 'a'
        for f in sys.argv[2].split(','): ji(one(int(f),v),int(f),v).save(f'tmp/h3_{v}_{int(f):05d}.jpg',quality=90)
    else:
        from concurrent.futures import ProcessPoolExecutor
        X=lambda p:subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','30','-i','-','-c:v','libx264','-preset','medium','-crf','20','-maxrate','4M','-bufsize','8M','-pix_fmt','yuv420p','-movflags','+faststart',p],stdin=subprocess.PIPE)
        Q={'a':(X('ararashi_v3.mp4'),X('ararashi_v3_ja.mp4')),'moto':(X('ararashi_v3_moto.mp4'),X('ararashi_v3_moto_ja.mp4'))}
        M=D['owari']['a']['N']-10
        def put(v,f,im): Q[v][0].stdin.write(im.tobytes());Q[v][1].stdin.write(ji(im,f,v).tobytes())
        with ProcessPoolExecutor(6) as ex:
            for f,im in enumerate(ex.map(job,[(f,'a') for f in range(M)],chunksize=6)): put('a',f,im.copy());put('moto',f,im)
            for v in Q:
                for f,im in zip(range(M,NS(v)),ex.map(job,[(f,v) for f in range(M,NS(v))],chunksize=6)): put(v,f,im)
        for q in Q['a']+Q['moto']: q.stdin.close();print(q.args[-1],q.wait())
