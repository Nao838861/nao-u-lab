"""MMC5、B38、B39の同じ更新を実画面のまま並べる。"""

import base64
import json
import sys
from pathlib import Path

from check39 import frames, oam, src

ref = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.cwd()
out = src / "capture"
out.mkdir(exist_ok=True)
scenes = [
    ("目玉とあご", "best", 4426, 4468, 4440, [130, 48, 88, 80]),
    ("泡と尻尾・最高装備", "best", 4550, 4584, 4560, [88, 88, 104, 80]),
    ("泡と尻尾・B24入力", "base", 4550, 4584, 4555, [72, 96, 120, 80]),
    ("下側の触手", "best", 4482, 4510, 4500, [96, 144, 96, 72]),
]
groups = []
for name, r, start, end, initial, box in scenes:
    idx = set(range(start, end + 1))
    before = Path(r + "b38laser")
    after = Path(r + "b39laser")
    ds = [ref / (r + "ref"), before, after]
    captures = [frames(d, idx) for d in ds]
    o = [oam(d) for d in ds]
    rows = []
    for n in range(start, end + 1):
        row = []
        for z, png in zip(o, captures):
            q = z[n - 1]
            drawn = q[q[:, 0] < 239]
            count = sum((drawn[:, 2] & 63) == 33)
            row.append([base64.b64encode(png[n]).decode(), len(drawn), int(count)])
        rows.append(row)
    groups.append([name, start, initial, box, rows])
html = (
    """<!doctype html><html lang="ja"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>B39 ｜ 尻尾と目玉・あご・泡</title>
<style>
*{box-sizing:border-box}body{background:#10151d;color:#e9effa;max-width:1580px;margin:auto;padding:1.5rem;font:16px/1.5 system-ui}
h1{font-size:1.45rem;margin:.1em 0}b,strong,output{color:#89ebda}p,small,figcaption{color:#c1ccda}
nav{display:flex;align-items:center;flex-wrap:wrap;gap:9px;margin:1em 0}select,button{color:inherit;font:inherit;background:#1e2b3c;border:1px solid #475973;border-radius:.45em;padding:6px 12px;cursor:pointer}
button:hover{background:#34445f}#play{background:#89ebda;color:#10151d;font-weight:bold}input{flex:1;accent-color:#89ebda;min-width:150px}
main{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}figure{margin:0;min-width:0}
canvas{width:100%;image-rendering:pixelated;display:block;margin:10px 0;background:#000}output,figcaption{font-variant-numeric:tabular-nums}
@media(max-width:760px){body{padding:.6rem}main{gap:5px}figure{font-size:.77rem}}
</style>
<h1>尻尾が重なる瞬間　<b>B39</b></h1>
<p>目玉の青い縁、あごの赤、尻尾の裏に回る泡の輪郭を同じゲーム更新で比較できます。</p>
<nav><select id="scene" aria-label="場面"></select><button id="prev">◀</button><button id="play">再生</button><button id="next">▶</button>
<output></output><input type="range" aria-label="更新番号"><button id="crop">全体を表示</button>
<select id="rate" aria-label="速度"><option value="6">6 更新/秒</option><option value="2">2 更新/秒</option><option value="30">30 更新/秒</option></select></nav>
<main><figure>MMC5　PRG736<canvas></canvas><figcaption></figcaption></figure>
<figure>MMC3　B38<canvas></canvas><figcaption></figcaption></figure>
<figure><strong>MMC3　B39</strong><canvas></canvas><figcaption></figcaption></figure></main>
<p id="desc"></p><small>← → でコマ送り。表示中の枚数はOAM登録数で、横8枚の制限で消える部分も含みます。比較には各更新の初回表示を使用しています。</small>
<script>
const scenes="""
    + json.dumps(groups)
    + """;
const el=s=>document.querySelector(s), slider=el('input'),scene=el('#scene'),play=el('#play');
let crop=true,timer,seq=0;
function draw(){
 const [,start,,box,rows]=scenes[scene.value],i=+slider.value-start,id=++seq;
 const [x,y,w,h]=crop?box:[0,0,256,240];
 el('output').textContent='更新 '+slider.value;
 document.querySelectorAll('figure').forEach((f,k)=>{
  const [png,total,count]=rows[i][k],img=new Image();
  img.onload=()=>{if(id!==seq)return;const c=f.querySelector('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,x,y,w,h,0,0,w,h)};
  img.src='data:image/png;base64,'+png;
  f.querySelector('figcaption').textContent='画面内 '+total+'枚　背面の泡補助 '+count+'枚';
 });
 el('#desc').textContent=['右の目玉の縁に既存のスプライト2枚を利用。あご下は尻尾と同じ赤に固定しました。','自機とフォースが同じ高さにあり、補助を登録しても一部が消えます。','自機が別の高さにいる場面では、泡の輪郭をより多く補えます。','下側の触手は、明るい部分を空き枠に重ねています。'][scene.value];
}
function stop(){clearInterval(timer);timer=null;play.textContent='再生'}
function step(d){let n=+slider.value+d;slider.value=n>+slider.max?slider.min:n<+slider.min?slider.max:n;draw()}
function run(){stop();timer=setInterval(()=>step(1),1000/+el('#rate').value);play.textContent='停止'}
scenes.forEach(([s],i)=>scene.add(new Option(s,i)));
scene.onchange=()=>{stop();const [,a,n,,rows]=scenes[scene.value];slider.min=a;slider.max=a+rows.length-1;slider.value=n;draw()};
el('#crop').onclick=()=>{crop=!crop;el('#crop').textContent=crop?'全体を表示':'拡大を表示';draw()};
play.onclick=()=>timer?stop():run();
el('#rate').onchange=()=>{if(timer)run()};
slider.oninput=()=>{stop();draw()};
el('#prev').onclick=()=>{stop();step(-1)};
el('#next').onclick=()=>{stop();step(1)};
document.onkeydown=e=>{if(e.target.tagName==='SELECT'||!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();stop();step(e.key==='ArrowLeft'?-1:1)};
scene.onchange();
</script></html>"""
)
(out / "Tail.html").write_text(html, "utf8")
