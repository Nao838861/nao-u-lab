"""実際の表示フレームを更新番号で揃え、3版を見比べる。"""

import base64
import json
import struct
from pathlib import Path

import numpy as np
from check import oam, robot, root, src

out = src / "capture"
out.mkdir(exist_ok=True)
scenes = [
    ("赤いロボット", 3055, 3077),
    ("リング", 875, 900),
    ("混雑時", 1848, 1872),
    ("ロボット出現前後", 3034, 3054),
]
wanted = {n for _, a, b in scenes for n in range(a, b + 1)}


def load(d):
    ids = np.fromfile(d / "palette.bin", "<u2").reshape(-1, 19)[:, 0]
    stats = robot(oam(d))
    images = {}
    # endFrame の画像は直前の DMA の内容。再表示があれば先頭の画像を使う。
    with (d / "frames.bin").open("rb") as f:
        prev = 0
        for i in ids:
            p = f.read(struct.unpack("<I", f.read(4))[0])
            if prev in wanted and prev not in images:
                caption = ""
                if 3055 <= prev <= 3077:
                    _, idx, m = stats[prev - 3055]
                    a, b = m[1:3].sum(axis=1)
                    caption = f"先頭 OAM #{idx}　上段の表示行数　{a}/8・{b}/8"
                assert p.startswith(b"\x89PNG")
                images[prev] = [base64.b64encode(p).decode(), caption]
            prev = int(i)
    assert images.keys() == wanted
    return images


data = [load(d) for d in (Path("bestref"), Path("bestb37laser"), root / "bestb38laser")]
diff = json.loads((src / "results38.json").read_text("utf8"))["best"]["order38"][
    "active_order_diffs"
]
html = """<!doctype html>
<html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>スプライトの表示順 ｜ B38</title>
<style>
*{box-sizing:border-box}body{background:#10141c;color:#eef2fa;font:16px/1.6 system-ui;margin:auto;max-width:1616px;padding:1.6rem}
header,.bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
h1{font-size:1.45rem;margin:0 auto 0 0}small,figcaption,p{color:#b9c4d7}p{margin:.6em 0 1em}b,output,strong{color:#78e8cd}
button,select{color:inherit;border:1px solid #52617a;background:#1c2635;border-radius:6px;font:inherit;padding:.33em .8em;cursor:pointer}
button:hover{background:#344056}#play{background:#78e8cd;color:#111820;font-weight:700}
main{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:18px}
figure{margin:0}img{display:block;width:100%;image-rendering:pixelated;background:black;margin:8px auto}
input{flex:1;accent-color:#78e8cd;min-width:150px}output,figcaption{font-variant-numeric:tabular-nums}
#note{color:#ffbe71}figcaption{font-size:.92rem}
@media(max-width:780px){body{padding:12px}main{gap:4px}figure,figcaption{font-size:.75rem}}
</style>
<header><h1>スプライトの表示順　<b>B38</b></h1><small>STAGE 1　 /　最高装備・同一入力</small></header>
<p>赤いロボットの上段2枚に注目。横8枚の制限内に2枚とも全行入ったのは、23更新中、MMC5とB38で12回、B37で0回です。</p>
<div class="bar"><select id="scene" aria-label="場面"></select><button id="back" aria-label="前の更新">◀</button>
<button id="play">再生</button><button id="next" aria-label="次の更新">▶</button>
<output></output><input aria-label="ゲーム更新" type="range"><select id="rate" aria-label="再生速度"><option value="6">6 更新/秒</option><option value="2">2 更新/秒</option><option value="30">30 更新/秒</option></select></div>
<main><figure>MMC5　PRG736<img alt="MMC5"><figcaption></figcaption></figure>
<figure>MMC3　B37<img alt="B37"><figcaption></figcaption></figure>
<figure><strong>MMC3　B38</strong><img alt="B38"><figcaption></figcaption></figure></main>
<p id="note"></p>
<small>← → でコマ送り。各版で同じゲーム更新が最初に表示された画面を並べています。実時間での点滅は通し動画で確認できます。</small>
<script>
"""
html += (
    "const frames="
    + json.dumps(data)
    + ", scenes="
    + json.dumps(scenes)
    + ", diff="
    + json.dumps(diff)
    + ";\n"
)
html += """
const el=s=>document.querySelector(s), slider=el('input'), scene=el('#scene'), play=el('#play');
let timer;
function draw(){
 const n=+slider.value;
 el('output').textContent='更新 '+n;
 document.querySelectorAll('figure').forEach((f,i)=>{
  const [png,cap]=frames[i][n];
  f.querySelector('img').src='data:image/png;base64,'+png;
  f.querySelector('figcaption').textContent=cap;
 });
 el('#note').textContent=diff.includes(n)?'この更新ではMMC5とB38で描画対象の敵・爆発のリストに差があります。':'';
}
function step(d){const x=+slider.value+d;slider.value=x>+slider.max?slider.min:x<+slider.min?slider.max:x;draw()}
function stop(){clearInterval(timer);timer=null;play.textContent='再生'}
function run(){stop();timer=setInterval(()=>step(1),1000/+el('#rate').value);play.textContent='停止'}
scenes.forEach(([s],i)=>scene.add(new Option(s,i)));
scene.onchange=()=>{stop();const [,a,b]=scenes[scene.value];slider.min=a;slider.max=b;slider.value=a;draw()};
play.onclick=()=>timer?stop():run();
el('#rate').onchange=()=>{if(timer)run()};
slider.oninput=()=>{stop();draw()};
el('#back').onclick=()=>{stop();step(-1)};
el('#next').onclick=()=>{stop();step(1)};
document.onkeydown=e=>{if(e.target.tagName==='SELECT'||!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();stop();step(e.key==='ArrowLeft'?-1:1)};
scene.onchange();
</script></html>"""
(out / "Flicker.html").write_text(html, "utf8")
