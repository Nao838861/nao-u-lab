# 解いた光（hada/hikari/hikari.json）→ 描画の指定。無ければ左近の光の向きを代わりに使う
import os,sys,json
def spec(i,cam,**k):
    B='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hada';c=os.getcwd();os.chdir(B);sys.dont_write_bytecode=True;sys.path.insert(0,B)
    try:
        import hr;H=hr.Hk();q='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/fit/hikari3.json';J=json.load(open(q)) if os.path.exists(q) else {};h=J.get(i) or H.get(i) or H['sakon'];return dict(id=i,cam=cam,L=hr.L(h),mode=0,**{"me":1,**k}),h
    finally: os.chdir(c)
