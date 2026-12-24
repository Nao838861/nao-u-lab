# doga/p240_75：75%（TAAU）で細部が薄くなった画と、直した画。元の生データから 4K PNG・切り抜き・数字を作る
import os,numpy as np; from PIL import Image,ImageDraw,ImageFont
T='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/'; O=T+'out/taau/'; D=T+'doga/p240_75/'; os.makedirs(D,exist_ok=True); F=ImageFont.truetype('C:/Windows/Fonts/meiryob.ttc',26)
V=[('n','100% native'),('v2','75% v2'),('v3','75% v3'),('v5','75% v5 (final)')]
def L(k,n):
    f=f'{O}{k}_n.png' if n=='n' else f'{O}{k}_{n}.rgb'
    return np.asarray(Image.open(f).convert('RGB')) if n=='n' else np.fromfile(f,np.uint8).reshape(2160,3840,3)[::-1]
R=[]
for k,nm in (('c','hiki_chukuu'),('a','yori_busho')):
    im={}
    for v,_ in V:
        if not (v=='n' or os.path.exists(f'{O}{k}_{v}.rgb')): continue
        im[v]=L(k,v); Image.fromarray(im[v]).save(f'{D}{nm}_{ {"n":"100"}.get(v,"75_"+v)}.png')
    np.save(T+f'out/doga_{k}.npy',np.array([0]))
    # 地面・兵の中で、native の細かさがある所を自動で選ぶ
    g=im['n'].astype(np.float32).mean(2); h=np.abs(4*g[1:-1,1:-1]-g[:-2,1:-1]-g[2:,1:-1]-g[1:-1,:-2]-g[1:-1,2:]); d=np.abs(im['v2'].astype(np.float32).mean(2)-g)[1:-1,1:-1]; b=lambda x:x[:2100,:3780].reshape(35,60,63,60).mean((1,3)); H=b(h); print(nm,'細かさの多い升',[tuple(int(q)*60 for q in divmod(int(i),63)) for i in np.argsort(H.ravel())[::-1][:6]])
