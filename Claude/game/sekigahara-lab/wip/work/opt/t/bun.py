# p232 の切り分け：元の画（base）との差。base2 は最後にもう一度元へ戻した画＝比べ方そのものの揺れ。python bun.py [場面,…]
import sys,os,numpy as np
O='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/bun/'; N=['盆地','中空','乱戦','騎馬','開戦','武将']
L=lambda f:np.fromfile(O+f+'.rgb',np.uint8).astype(np.int16)
for s in (sys.argv[1].split(',') if len(sys.argv)>1 else '012345'):
    for ph in '01':
        if not os.path.exists(f'{O}{s}_{ph}_base.rgb'): continue
        b=L(f'{s}_{ph}_base'); r=[]
        for v in ['shadow','body','both','base2']:
            if not os.path.exists(f'{O}{s}_{ph}_{v}.rgb'): continue
            d=np.abs(L(f'{s}_{ph}_{v}')-b); m=(d.astype(np.float32)**2).mean(); r.append(f"{v} {10*np.log10(65025/m) if m else 999:.1f}dB 最大{d.max()} 8超{(d.reshape(-1,3).max(1)>8).mean()*100:.3f}%")
        print(N[int(s)],'姿勢'+ph,'｜'.join(r))
