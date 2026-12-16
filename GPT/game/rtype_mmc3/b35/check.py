"""同じ入力の更新単位でゲーム状態、描画候補、実画面を比較する。"""

import hashlib
import json
import struct
import sys
from pathlib import Path

import numpy as np
import tail_check

from build import BASES, build, src

sys.path.insert(0, str(src.parent / "b31"))
from verify import beams, log, screen


def images(d):
    # endFrameで読み取れる画面は直前のDMAの結果。再表示がある場合も
    # 同じDMA番号で最初に表示された画像を取って比較する。
    m = np.fromfile(d + "/palette.bin", "<u2").reshape(-1, 19)
    with open(Path(d, "frames.bin"), "rb") as f:
        last = prev = 0
        for j in m[:, 0]:
            p = f.read(struct.unpack("<I", f.read(4))[0])
            if prev != last and p:
                yield int(prev), p
            last, prev = prev, j


def timing(tag, end):
    a = log(tag)
    m = np.fromfile(tag + "/palette.bin", "<u2").reshape(6400, 19)
    v = m[:, 0]
    repeated = v[1:][(v[1:] == v[:-1]) & (v[1:] > 0) & (v[1:] < end)]
    return {
        "kill_frame": int(a[end - 1, 1]) + 1,
        "repeated": len(repeated),
        "repeat_ids": repeated.tolist(),
    }


def inspect(route, tag):
    old, new, ref = route + "b34" + tag, route + "b35" + tag, route + "ref"
    a, b, r = map(log, [old, new, ref])
    end = 5477 if route == "best" else 5786
    common = min(len(a), len(b))
    assert np.array_equal(a[:common, 2:], b[:common, 2:]) and np.array_equal(
        a[:common, 0], b[:common, 0]
    )
    assert np.array_equal(b[:end, 3:18], r[:end, 3:18])
    assert b[end - 1, 12] == 0 and b[end - 2, 12] > 0
    assert (
        Path(old, "oam.bin").read_bytes()[: common * 256]
        == Path(new, "oam.bin").read_bytes()[: common * 256]
    )
    v, w = beams(old)[:common], beams(new)[:common]
    assert np.array_equal(v[:, :8], w[:, :8])
    for x, y in zip(v, w, strict=True):
        k = int(x[7])
        for j in [8, 104, 200]:
            assert np.array_equal(x[j : j + k], y[j : j + k])
    diff = []
    count = 0
    for (i, p), (j, q) in zip(images(old), images(new)):
        assert i == j
        count += 1
        if p == q:
            continue
        ys, xs = np.where(screen(p) != screen(q))
        if len(xs):
            diff.append([i, len(xs), int(ys.min()), int(ys.max())])
    # 画面切替ではDMAの表示番号が飛ぶ。前後で欠番も一致することは上で確認。
    assert count == common - 3
    assert all(
        y0 == y1 == 200 and size <= 7 and 4100 < i < 4200 for i, size, y0, y1 in diff
    )
    return {
        "updates": common,
        "kill_update": end,
        "B34": timing(old, end),
        "B35": timing(new, end),
        "MMC5_kill_frame": int(r[end - 1, 1]) + 1,
        "images": count,
        "diffs": diff,
        "warnings": [
            s
            for s in Path(new, "mesen.log").read_text().splitlines()
            if "Uninitialized" in s
        ],
    }


if __name__ == "__main__":
    result = {}
    for tag, sha in BASES.items():
        p, q = [Path("b" + n + tag + ".nes").read_bytes() for n in ["34", "35"]]
        assert hashlib.sha256(p).hexdigest() == sha and q == build(p)
        assert p[524304:] == q[524304:] and p[:16] == q[:16] and len(p) == 786448
        row = result[tag] = {"sha256": hashlib.sha256(q).hexdigest()}
        for route in ("best", "base"):
            m = row[route] = inspect(route, tag)
            print(
                tag,
                route,
                m["B35"],
                m["images"],
                len(m["diffs"]),
                m["diffs"][:4],
                flush=True,
            )
        if tag == "laser":
            result["tail_cases"] = tail_check.test(p, q)
    Path("results35.json").write_text(json.dumps(result, indent=2) + "\n", "utf8")
