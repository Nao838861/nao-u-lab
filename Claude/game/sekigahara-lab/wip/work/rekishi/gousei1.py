# 版ごとの連番を、画面を横切る線でつないで1本にする
import subprocess,sys
from PIL import Image,ImageDraw,ImageFont
O='tmp/v1/';N=1230;W,H=1920,1080;HW=36
B=lambda s:ImageFont.truetype('C:/Windows/Fonts/NotoSansJP-Bold.otf',s)
M=lambda s:ImageFont.truetype('C:/Windows/Fonts/BIZ-UDGothicB.ttc',s)
V=[('0dfbd24a91',0,'2026-11-28 15:05','最初の版: 地面はテクスチャ1枚、兵は box の組み合わせ、静止した布陣',['地面 4020×2571 テクスチャ1枚 + Lambert ／ 空 2色の gradient ／ 影なし','兵 170,168 人 ／ 足軽(長柄) 126 三角形 ／ 樹木 147,166 本 × 34〜36 三角形']),
 ('da14568302',390,'2026-11-29 01:03','兵を一人ずつ歩かせる（隊形を板のように回さない）',['向き・足踏み・行軍を vertex shader で兵ごとに計算 ／ 影なし','地面 + 1024×1024 detail texture ／ 樹木 147,451 本 × 80〜88 三角形']),
 ('70eb6a6cfd',575,'2026-12-06 12:19','隊形を 432隊・4,241組 に分け、田の畦と水路を描く',['足軽(長柄) 138 三角形 ／ 樹木 156,036 本 ／ 影なし','地面のマスク 4020×2571 を3枚（地目・畦・水）']),
 ('4d5def1899',735,'2026-12-23 22:45','deferred shading へ書き換え（この間の途中の版は記録なし）',['shadow map 4096² × 4 cascade、PCSS 12 taps ／ GTAO ／ TAA ／ volumetric 44 step','兵 LOD0 6,152〜13,648 三角形 ／ 樹木 458,545 本']),
 ('a6bfb7bcf9',945,'2026-12-24 15:43','__A__',['__B__','__C__'])]
import json
for i,t in json.load(open('moji.json',encoding='utf8')).items(): V[int(i)]=(*V[int(i)][:3],t[0],t[1:])
def layer(v):
    im=Image.new('RGBA',(W,H),(0,0,0,0));g=Image.new('L',(1,H),0)
    for y in range(H-330,H): g.putpixel((0,y),int(190*((y-(H-330))/330)**.8))
    im.putalpha(g.resize((W,H)));d=ImageDraw.Draw(im);x=64
    d.text((x,H-222),v[2],font=B(46),fill=(255,255,255,255));d.text((x+20+d.textlength(v[2],font=B(46)),H-206),v[0],font=M(26),fill=(255,255,255,170))
    d.text((x,H-158),v[3],font=B(34),fill=(255,236,190,255))
    for k,t in enumerate(v[4]): d.text((x,H-104+k*38),t,font=M(27),fill=(255,255,255,235))
    return im
L=[layer(v) for v in V]
def fr(k,f): return Image.alpha_composite(Image.open(f'{O}{V[k][0]}/{f:05d}.jpg').convert('RGBA'),L[k]).convert('RGB')
def one(f):
    k=max(i for i,v in enumerate(V) if f>=v[1]-HW) if f else 0
    c=V[k][1]
    if k and f<c+HW:
        u=(f-(c-HW))/(2*HW);u=u*u*(3-2*u);x=round(u*W);a,b=fr(k-1,f),fr(k,f)
        a.paste(b.crop((0,0,x,H)),(0,0));ImageDraw.Draw(a).rectangle((x-2,0,x+1,H),fill=(255,255,255));return a
    return fr(k,f)
if len(sys.argv)>2:
    for f in sys.argv[2].split(','): one(int(f)).save(f'tmp/g_{int(f):05d}.jpg',quality=90)
else:
    from concurrent.futures import ProcessPoolExecutor
    p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','30','-i','-','-c:v','libx264','-preset','slow','-crf','21','-maxrate','5600k','-bufsize','11200k','-pix_fmt','yuv420p','-movflags','+faststart',sys.argv[1] if len(sys.argv)>1 else 'ararashi_v1.mp4'],stdin=subprocess.PIPE)
    if __name__=='__main__':
        from concurrent.futures import ThreadPoolExecutor
        with ThreadPoolExecutor(8) as ex:
            for s in range(0,N,64):
                for im in ex.map(one,range(s,min(N,s+64))): p.stdin.write(im.tobytes())
        p.stdin.close();print('ffmpeg',p.wait())
