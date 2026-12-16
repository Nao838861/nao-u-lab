"""各案の実測画面を可逆圧縮。色を切り替えた結果を全画素照合する。"""

import base64
import json
import os
import zlib
from pathlib import Path

import numpy as np
from capture import starts
from PIL import Image
from variants import palettes

home = Path(os.getenv("MESEN_HOME", "D:/HomeBrew/Mesen"))
rgb = [
    x & 0xFFFFFF
    for x in json.loads((home / "settings.json").read_text("utf-8-sig"))["Nes"][
        "UserPalette"
    ]
]
lut = np.full(1 << 24, 255, dtype="u1")
lut[rgb] = np.arange(64)
indices = {
    k: np.array([*range(64), b, r], dtype="u1") for k, (b, r) in palettes.items()
}


def screen(tag, n):
    with Image.open(f"best{tag}/{n}.png") as im:
        assert im.size == (256, 240)
        q = lut[np.frombuffer(im.tobytes("raw", "BGRX"), "<u4") & 0xFFFFFF]
        assert q.max() < 64
        return q


def pack(start):
    buf = bytearray()
    for n in range(start, start + 96):
        buf.extend(screen("ref", n))
        for w in "123":
            frames = {k: screen(k + w, n) for k in palettes}
            a = frames["sky"].copy()
            diff = a != frames["ice"]
            a[diff & (a == 0x21)] = 64
            a[diff & (a == 0x26)] = 65
            for k, q in frames.items():
                assert np.array_equal(indices[k][a], q), (
                    k,
                    w,
                    n,
                    np.unique(q[indices[k][a] != q]),
                )
            buf.extend(a)
    return base64.b64encode(zlib.compress(buf, 4)).decode()


if __name__ == "__main__":
    clips = {}
    for start in starts:
        clips[start] = pack(start)
        print(start, len(clips[start]), flush=True)
    Path("clips.json").write_text(
        json.dumps({"clips": clips, "rgb": rgb, "palettes": palettes}), "utf8"
    )
