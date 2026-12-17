"""最高装備の更新3055～3077。赤いロボットの上段2枚が横8枚に入るか比較する。"""

from pathlib import Path
import base64
import struct
import numpy as np

src = Path(__file__).resolve().parent
out = src / "capture"
out.mkdir(exist_ok=True)
updates = range(3055, 3078)


def load(d):
    oam = np.fromfile(d + "/oam.bin", "u1").reshape(-1, 64, 4).astype(int)
    ids = np.fromfile(d + "/palette.bin", "<u2").reshape(-1, 19)[:, 0]
    png = {}
    with open(d + "/frames.bin", "rb") as f:
        prev = 0
        for i in ids:
            data = f.read(struct.unpack("<I", f.read(4))[0])
            if prev in updates and prev not in png:
                png[prev] = base64.b64encode(data).decode()
            prev = int(i)
    return oam, png


def robot(q):
    ix = np.flatnonzero((q[:, 0] < 239) & (q[:, 1] >= 0xBC) & (q[:, 1] <= 0xCC))
    assert len(ix) == 15 and q[ix[:3], 1].tolist() == [0xBC, 0xBD, 0xBE]
    rows = []
    for i in ix[1:3]:
        dy = q[i, 0] + np.arange(8) - q[:i, 0, None]
        rows.append(int((((dy >= 0) & (dy < 8)).sum(axis=0) < 8).sum()))
    return q[ix], int(ix[0]), rows


left, right = map(load, ["bestref", "bestb37laser"])
assert (
    Path("bestb36laser/oam.bin").read_bytes()
    == Path("bestb37laser/oam.bin").read_bytes()
)
frames = []
for n in updates:
    parts = []
    for oam, png in (left, right):
        q, idx, rows = robot(oam[n - 1])
        assert rows == ([8, 8] if oam is left[0] and n % 2 else [0, 0])
        parts.append(q)
        if len(parts) == 1:
            frames.append(f"<section><h2>更新 {n}</h2>")
        frames.append(
            f'<figure><img alt="更新{n}" src="data:image/png;base64,{png[n]}"><figcaption>ロボット先頭のOAM番号 {idx}　上段2枚の通過行数 {rows[0]} / 8、{rows[1]} / 8</figcaption></figure>'
        )
    assert np.array_equal(*parts)
    frames.append("</section>")

html = """<!doctype html><html lang="ja"><meta charset="utf-8">
<title>赤いロボットの表示順 | MMC5・B37</title>
<style>
body{background:#10151b;color:#eee;font:16px system-ui;max-width:1040px;margin:2rem auto;padding:0 1rem}
h1{font-size:1.45rem}p,figcaption{color:#ccd4df;line-height:1.7}figure{margin:0}
header,section{display:grid;grid-template-columns:1fr 1fr;gap:12px}
header{position:sticky;top:0;background:#10151b;padding:12px 0;color:#84e3dc}
h2{grid-column:1/-1;font-size:1rem;margin:14px 0 0}img{width:100%;image-rendering:pixelated}
</style><h1>赤いロボットの上段が欠ける場面</h1>
<p>最高装備・同じゲーム更新の初回表示。自機の左にいるロボットの上段2枚（$BD、$BE）に注目。
横8枚の制限を通過する走査線をOAMから集計。15枚の絵番号、座標、属性は両版で一致。
MMC5は23更新中12回、B37は0回、上段2枚がともに8行すべて通過した。</p>
<header><strong>MMC5　PRG736</strong><strong>MMC3　B37 Blue</strong></header>"""
(out / "Flicker.html").write_text(html + "".join(frames) + "</html>", "utf8")
print("23 updates checked")
