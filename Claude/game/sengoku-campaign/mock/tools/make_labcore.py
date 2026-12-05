"""戦線実験室（BATTLE_LAB_DOT_V6.html）の battle() を、中身を書き換えずに js/labcore.js へ写す。
国マップから使うための入口だけを、下の PATCHES で置き換える（どれも実験室の既存の状況では動きが変わらない）。
実験室が更新されたら、このスクリプトを走らせ直して作り直す。実験室のファイルは編集しない。

  python tools/make_labcore.py [../BATTLE_LAB_DOT_V6.html]
"""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', 'BATTLE_LAB_DOT_V6.html')
OUT = os.path.join(HERE, '..', 'js', 'labcore.js')

html = open(SRC, encoding='utf-8').read()
i0 = html.index('function battle(')
i1 = html.index("if(typeof module!=='undefined')")
body = html[i0:i1].rstrip()

PATCHES = [
    # 1. 戦場の広さを外から渡す（opt.W, opt.H）
    ("function battle(mode='early',profiles={}){", "function battle(mode='early',profiles={},opt={}){"),
    ("const W=1100,H=640,", "const W=opt.W||1100,H=opt.H||640,"),
    # 2. 外から隊を並べる状況 'custom'：既定の配置と初動の台本を使わず、最初から隊の判断（auto）で動く
    ("}else{\nblue=[spawn(", "}else if(mode!=='custom'){\nblue=[spawn("),
    ("if(!opening&&!done.manual&&mode!=='manual')tactic();", "if(!opening&&!done.manual&&mode!=='manual'&&mode!=='custom')tactic();"),
    ("if(mode==='manual'||done.manual)return true;", "if(mode==='manual'||mode==='custom'||done.manual)return true;"),
    # 3. 隊の向き a0 と、隊ごとの能力値 prof
    ("function spawn(name,side,x,y,n,cols,type='foot'){", "function spawn(name,side,x,y,n,cols,type='foot',a0,prof){"),
    ("a:side?Math.PI:0,type,", "a:a0??(side?Math.PI:0),type,"),
    (":{},profiles[side]);", ":{},profiles[side],prof);"),
    # 4. 逃げる方向：隊に retreat=[x,y]（単位ベクトル）があればその向きへ。逃げ切りは opt.escapeAfter 秒か戦場の端
    ("let fx=s.side?1:-1,fy=s.scatter*.31;", "const rv=units[s.u].retreat;let fx=rv?rv[0]:(s.side?1:-1),fy=(rv?rv[1]:0)+s.scatter*.31;"),
    ("if(s.st===2&&(s.side?s.x>W-91:s.x<91)){",
     "if(s.st===2&&(units[s.u].retreat?(s.flee>(opt.escapeAfter||25)||s.x<91||s.x>W-91||s.y<40||s.y>H-40):(s.side?s.x>W-91:s.x<91))){"),
    # 5. 待つ隊（u.stay）は、敵と触れるまで自分から攻めに出ない
    ("if(!ai[u.side]||!u.stats.good)continue;", "if(!ai[u.side]||!u.stats.good||(u.stay&&u.stats.ties===0))continue;"),
    # 6. 外から隊を足すための spawn と、出来事の note を返す
    ("return {W,H,units,soldiers,", "return {spawn,note,W,H,units,soldiers,"),
]
for a, b in PATCHES:
    n = body.count(a)
    if n != 1:
        sys.exit(f'patch not found exactly once ({n}): {a[:60]}')
    body = body.replace(a, b)

head = ('// 戦線実験室 V6（../BATTLE_LAB_DOT_V6.html）の battle() の写し。tools/make_labcore.py で作る。手で編集しない。\n'
        '// 実験室との違いは make_labcore.py の PATCHES（戦場の広さ・外から隊を並べる custom・隊の向きと能力値・逃げる方向・待つ隊・spawn を返す）だけ。\n')
open(OUT, 'w', encoding='utf-8').write(head + 'export ' + body + '\n')
print('wrote', OUT, len(body), 'chars')
