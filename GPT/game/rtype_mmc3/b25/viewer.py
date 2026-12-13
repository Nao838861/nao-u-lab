"""同じゲーム更新で比較するローカル閲覧用ページ。表示は実際の等速AVIから抜いた画像。"""

import csv, json
from pathlib import Path
import numpy as np
from PIL import Image


def points(t):
    d = Path("images") / t
    with (d / "match.csv").open() as f:
        return {int(q["update"]): int(q["first_dma_frame"]) for q in csv.DictReader(f)}


a, b = map(points, ("ref", "b25"))
n = []
for i in sorted(a.keys() & b.keys()):
    l, r = [np.asarray(Image.open(f"images/{t}/{i}.png")) for t in ("ref", "b25")]
    n.append([i, a[i], b[i], int(np.any(l != r, axis=2).sum())])
assert len(n) == 63
with open("samples.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["update", "mmc5", "mmc3", "different_pixels"])
    w.writerows(n)
Path("compare.html").write_text(
    """<!doctype html><html lang=ja><meta charset=utf-8>
<meta name=viewport content="width=device-width,initial-scale=1">
<title>R-Type 1面　PRG736 と B25</title>
<style>
body{background:#10141b;color:#e8edf0;font:16px system-ui;max-width:1120px;margin:24px auto;padding:0 14px}
header{display:flex;gap:14px;align-items:center;flex-wrap:wrap}h1{font-size:22px}p{line-height:1.65;color:#bbc7d5}
section{display:grid;grid-template-columns:1fr 1fr;gap:10px}img,video{width:100%;image-rendering:pixelated;background:black}
button,select{background:#233349;border:1px solid #537197;color:white;padding:7px 12px;border-radius:5px;cursor:pointer;margin:4px}button:hover{background:#405679}
input{width:100%;accent-color:#67c5f9}b{color:#92ddff}h3{font-size:16px;margin:10px 0}
</style>
<header><h1>R-Type　1面</h1><b>最高装備ルート　同一入力</b></header>
<nav id=jumps></nav>
<section><div><h3>MMC5　PRG736　<b id=l></b></h3><img id=left alt=MMC5></div>
<div><h3>MMC3　B25　<b id=r></b></h3><img id=right alt=MMC3></div></section>
<input type=range min=0 max=62 id=bar aria-label=比較位置>
<header><div><button id=prev>←</button><select id=pick aria-label=更新番号></select><button id=next>→</button></div><b id=stat></b></header>
<p>上は同じ更新のスプライトを最初に転送した表示コマ。色を含む画面全体の差を集計。左右キーで63組を移動できます。更新3706はMMC5、3707はB25で転送がなく、等速動画の3816・3817コマ目に黒画面が入ります。</p>
<h3>実時間比較　左がMMC5、右がMMC3</h3>
<video controls preload=metadata src="MMC5-MMC3.mp4"></video>
<p>両方とも起動から等速。音声はB25。ボス撃破の更新5477は左が5528コマ目、右が5702コマ目です。撃破後の入力はニュートラルです。</p>
<script>
const rows=DATA,$=s=>document.getElementById(s)
function show(i){
 i=Math.max(0,Math.min(rows.length-1,+i))
 const [j,x,y,p]=rows[i]
 $('l').textContent=x+' コマ目'
 $('r').textContent=y+' コマ目'
 $('left').src='images/ref/'+j+'.png'
 $('right').src='images/b25/'+j+'.png'
 $('stat').textContent='表示差 '+(y-x)+' コマ　RGB差 '+p.toLocaleString()+' / 61,440 画素'
 $('bar').value=$('pick').value=i
}
rows.forEach(([n],i)=>$('pick').add(new Option('更新 '+n,i)))
for(const [k,n] of Object.entries({'上下の敵':1422,'Lv3 対空':1700,'最高装備':2250,'反射':3200,'部屋切替':3708,'胴体登場':4100,'泡':4700,'撃破直前':5476})){
 const b=document.createElement('button')
 b.textContent=k
 b.onclick=()=>show(rows.findIndex(t=>t[0]==n))
 $('jumps').append(b)
}
$('bar').oninput=$('pick').onchange=e=>show(e.target.value)
$('next').onclick=()=>show(+$('bar').value+1)
$('prev').onclick=()=>show(+$('bar').value-1)
document.onkeydown=e=>{if(e.target.matches('select,input,video'))return
 if(e.key==='ArrowRight')$('next').click()
 if(e.key==='ArrowLeft')$('prev').click()}
show(rows.findIndex(t=>t[0]===4100))
</script></html>""".replace("DATA", json.dumps(n)),
    encoding="utf8",
)
