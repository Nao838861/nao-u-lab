# python hikaku_sabun.py <名前> [id] [写し=n2]   肖像と、同じカメラで描いた 3D の差を一度に出す → kiroku/<id>/<名前>/
#  1_hanbun.jpg 半分ずつの重ね ／ 2_koutai.mp4 0.5秒ごとの交互 ／ 3_sen_mm.jpg 線のずれの色分け ／ 4_meian.jpg 低周波の明暗と色の差 ／ hyou.json 部位別の表 ／ ichiran.jpg まとめ
import json,sys,subprocess,os,math
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/';name=sys.argv[1];i=sys.argv[2] if len(sys.argv)>2 else 'sakon';root=sys.argv[3] if len(sys.argv)>3 else 'n2'
K=2;W,H=480*K,558*K;out=F+f'kiroku/{i}/{name}/';os.makedirs(out,exist_ok=True);J=lambda p:json.load(open(p,encoding='utf-8'))
def run(a): r=subprocess.run(a,capture_output=True,text=True,encoding='utf-8');return r.stdout+r.stderr
O=J(F+'fit/fit.json');G=J(F+'fit/guide.json')[i]
if root in('n3','n6','n7','n22'): print(run(['python',F+'sync3.py',root])) # 測る前に、新しい顔を写しへ入れる
print(run(['node',F+'fit/ev.mjs',F+root+'/site/js/kao.js',F+'fit/fit.json',i,out+'sen.json'])[-900:]);E=J(out+'sen.json')[i]
if root in('n3','n6','n7','n22'):
    import light3;sp,light=light3.spec(i,O[i]['c1']);json.dump([sp],open(out+'spec.json','w'));print(run(['bash',F+'../kai/gpu.sh','node',F+'hlab.mjs',F+root,'show',out+'3d.jpg',out+'spec.json','1',str(W),str(H)])[-800:])
else:
    light=dict(la=-14,key=2.9,amb=1.15,ly=1.0,gnd='#8a6a48')
    if os.path.exists(F+'fit/light.json'): light.update(J(F+'fit/light.json').get(i,{}))
    json.dump([dict(id=i,yaw=0,pitch=0,cam=O[i]['c1'],**light,o={})],open(out+'spec.json','w'));print(run(['bash',F+'../kai/gpu.sh','node',F+'lab.mjs',F+root,out+'3d.jpg',out+'spec.json','1',str(W),str(H)])[-800:])
p=Image.open(F+f'pc/{i}.jpg').convert('RGB').resize((W,H),Image.LANCZOS);m=Image.open(out+'3d.jpg').convert('RGB');p.save(out+'0_shozo.jpg',quality=92)
ft=ImageFont.truetype('C:/Windows/Fonts/meiryo.ttc',24)
NAME={'uL':'上まぶた','uR':'上まぶた','dL':'下まぶた','dR':'下まぶた','iL':'虹彩','iR':'虹彩','bL':'眉','bR':'眉','aL':'鼻','aR':'鼻','ba':'鼻','se':'合わせ目','up':'唇の縁','lo':'唇の縁','co':'輪郭','fL':'法令線','fR':'法令線','jw':'下顎の縁','ea':'耳','cm':'顎紐','cf':'顎紐','cb':'顎紐'}
SKIP={'hr','sb','kn','cr','far','pp','ti'}
def line(im,L,col,w=2,only=None):
    big=im.resize((W*2,H*2),Image.LANCZOS);d=ImageDraw.Draw(big);q=K*2
    for k,v in L.items():
        if k in('kn','cr','far','pp','ti') or not isinstance(v,list) or not v: continue
        if k[0]=='i': d.ellipse([(v[0]-v[2])*q,(v[1]-v[2])*q,(v[0]+v[2])*q,(v[1]+v[2])*q],outline=col,width=w*2)
        else:
            P=[(x*q,y*q) for x,y in v]
            if k in('bL','bR'): P.append(P[0])
            d.line(P,fill=col,width=w*2,joint='curve')
    return big.resize((W,H),Image.LANCZOS)
# ① 半分ずつ（顔の中央線で縦に、もう一つは横に）
x0=int(G['ti'][0][0]*K+90*K*.5);h1=p.copy();h1.paste(m.crop((W//2,0,W,H)),(W//2,0));h2=p.copy();h2.paste(m.crop((0,H//2,W,H)),(0,H//2));bl=Image.blend(p,m,.5)
S=Image.new('RGB',(W*3,H));[S.paste(a,(k*W,0)) for k,a in enumerate((h1,h2,bl))];S.save(out+'1_hanbun.jpg',quality=90)
# ② 交互
for k,a in enumerate((p,m)): a.save(out+f'_f{k}.png')
run(['ffmpeg','-y','-loop','1','-t','0.5','-i',out+'_f0.png','-loop','1','-t','0.5','-i',out+'_f1.png','-filter_complex','[0][1]concat=n=2:v=1,fps=30,loop=5:30:0,format=yuv420p','-c:v','libx264','-crf','18',out+'2_koutai.mp4'])
# ③ 線のずれ：肖像の線の各点から、3D の線までの mm
sc=O[i]['c1'][3]
def segd(q,L):
    b=1e9
    for a,c in zip(L,L[1:]):
        u,v=c[0]-a[0],c[1]-a[1];t=max(0,min(1,((q[0]-a[0])*u+(q[1]-a[1])*v)/(u*u+v*v or 1)));b=min(b,math.hypot(q[0]-a[0]-u*t,q[1]-a[1]-v*t))
    return b
def dens(L,n=6): return [[a[0]+(c[0]-a[0])*t/n,a[1]+(c[1]-a[1])*t/n] for a,c in zip(L,L[1:]) for t in range(n)]+[L[-1]]
col=lambda d:(int(255*min(1,d/1.5)),int(255*max(0,min(1,(4-d)/2.5))),40) if d<4 else (255,0,200)
T={};im=Image.blend(p,Image.new('RGB',(W,H),'black'),.45).resize((W*2,H*2),Image.LANCZOS);d=ImageDraw.Draw(im);L3=E['lines']
for k,v in G.items():
    if k in SKIP or k not in L3 or not L3[k]: continue
    if k[0]=='i':
        if k=='iR' and 'uR' not in G: continue
        e=[math.hypot(v[0]-L3[k][0],v[1]-L3[k][1])/sc*1000,abs(v[2]-L3[k][2])/sc*1000];T.setdefault(NAME[k],[]).append(max(e));q=K*2;d.ellipse([(v[0]-v[2])*q,(v[1]-v[2])*q,(v[0]+v[2])*q,(v[1]+v[2])*q],outline=col(max(e)),width=5);continue
    A=dens(v+[v[0]] if k in('bL','bR') else v);B=L3[k]+([L3[k][0]] if k in('bL','bR') else [])
    D=[segd(q,B)/sc*1000 for q in A];T.setdefault(NAME[k],[]).extend(D)
    for a,c,e in zip(A,A[1:],D): d.line([(a[0]*4,a[1]*4),(c[0]*4,c[1]*4)],fill=col(e),width=7)
im=im.resize((W,H),Image.LANCZOS)
tab={k:dict(tyuo=round(float(np.median(v)),2),p90=round(float(np.percentile(v,90)),2)) for k,v in T.items()}
d=ImageDraw.Draw(im)
for n,(k,v) in enumerate(tab.items()): d.text((10,8+n*30),f"{k} {v['tyuo']} / {v['p90']} mm",font=ft,fill=col(v['tyuo']),stroke_width=2,stroke_fill='black')
im.save(out+'3_sen_mm.jpg',quality=90)
# ④ 低周波の明暗と色：顔の中（輪郭＋下顎の縁＋こめかみ）だけを 32×32 へぼかす
M=Image.new('L',(480,558));dm=ImageDraw.Draw(M);C=G['co'][:G['far'][1]] if 'far' in G else G['co'];J2=G.get('jw',[]);tp=G.get('hr',[[C[0][0],C[0][1]-80],[J2[-1][0] if J2 else C[-1][0],C[0][1]-80]])
sb=G.get('sb',[]);dm.polygon([tuple(q) for q in [*tp[:6],*(sb[:5] if sb else []),*reversed(J2),*reversed(C)]],fill=255)
a=np.asarray(p.resize((480,558),Image.LANCZOS)).astype(float)/255;b=np.asarray(m.resize((480,558),Image.LANCZOS)).astype(float)/255;w=np.asarray(M).astype(float)/255
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);a,b=lin(a),lin(b)
bb=M.getbbox();N=32
def low(c):
    x0,y0,x1,y1=bb;c=c[y0:y1,x0:x1];q=w[y0:y1,x0:x1];h,z=q.shape;R=np.full((N,N),np.nan);
    for y in range(N):
        for x in range(N):
            s=np.s_[h*y//N:max(h*y//N+1,h*(y+1)//N),z*x//N:max(z*x//N+1,z*(x+1)//N)];k=q[s].sum()
            if k>q[s].size*.4: R[y,x]=(c[s]*q[s]).sum()/k
    return R
Y=lambda c:c@np.array([.2126,.7152,.0722]);la,lb=low(Y(a)),low(Y(b));g=np.nanmean(la)/np.nanmean(lb);da=np.log2((lb*g+.004)/(la+.004))
ca,cb=[np.stack([low(q[...,k]) for k in range(3)],-1) for q in(a,b)];ch=lambda c:c/(c.sum(-1,keepdims=True)+1e-6);dc=np.linalg.norm(ch(cb)-ch(ca),axis=-1)
def heat(R,f):
    x0,y0,x1,y1=bb;q=np.zeros((N,N,3),np.uint8)
    for y in range(N):
        for x in range(N): q[y,x]=f(R[y,x]) if not np.isnan(R[y,x]) else (0,0,0)
    z=Image.new('RGB',(W,H));z.paste(Image.fromarray(q).resize(((x1-x0)*K,(y1-y0)*K),Image.BICUBIC),(x0*K,y0*K));return z
f1=lambda v:(255,int(255*(1-min(1,v/1.5))),int(255*(1-min(1,v/1.5)))) if v>0 else (int(255*(1-min(1,-v/1.5))),int(255*(1-min(1,-v/1.5))),255)
gr=lambda R:heat(R,lambda v:(int(255*min(1,(v/np.nanmax(la))**.45)),)*3)
f2=lambda v:(int(255*min(1,v/.2)),int(120*min(1,v/.2)),int(60*(1-min(1,v/.2))));S=Image.new('RGB',(W*4,H));cells=[gr(la),gr(lb*g),heat(da,f1),heat(dc,f2)]
for k,q in enumerate(cells): S.paste(q,(k*W,0));ImageDraw.Draw(S).text((k*W+10,8),['肖像 32×32 輝度','3D 32×32 輝度（露出合わせ後）','差 赤=3Dが明るい 青=暗い','色度の差'][k],font=ft,fill='white')
S.save(out+'4_meian.jpg',quality=90)
tab['明暗の差(段,RMS)']=round(float(np.sqrt(np.nanmean(da**2))),3);tab['色度の差(RMS)']=round(float(np.sqrt(np.nanmean(dc**2))),4);tab['露出の倍率']=round(float(g),3);json.dump(dict(tab=tab,cam=O[i]['c1'],light=light,da=np.where(np.isnan(da),None,da.round(3)).tolist()),open(out+'hyou.json','w',encoding='utf-8'),ensure_ascii=False)
for k in(0,1): os.replace(out+f'_f{k}.png',out+f'_f{k}_{"shozo" if k==0 else "3d"}.png')
# まとめ：肖像｜3D｜半分｜線（白=肖像 緑=3D）｜線のずれ｜明暗の差
g2=line(line(m,G,'white',1),L3,(80,255,120));S=Image.new('RGB',(W*3,H*2));[S.paste(a,(k%3*W,k//3*H)) for k,a in enumerate((p,m,h1,g2,im,cells[2]))];S.save(out+'ichiran.jpg',quality=88);S.resize((1920,1488),Image.LANCZOS).save(F+'fit/z.jpg',quality=88)
print(' '.join(f"{k} {v['tyuo']}/{v['p90']}" if isinstance(v,dict) else f'{k} {v}' for k,v in tab.items()))
