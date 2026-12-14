"""両経路のゲーム更新、OAM、ラスタータイミングとクリア画面を検査。"""

import hashlib
import json
import sys
from pathlib import Path

import numpy as np

old = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(".")


def csv(path):
    return np.loadtxt(path, int, delimiter=",")


def demo(d):
    return np.fromfile(d / "demo.bin", "u1").reshape(771, 2407)


rom = Path("b29.nes").read_bytes()
chr3 = np.frombuffer(rom, dtype="u1", offset=524304).reshape(256, 64, 16)
assert len(rom) == 786448 and rom[4:7] == bytes([32, 32, 65])


def beams(path, ids, log):
    o = (
        np.fromfile(path / "oam.bin", "u1", count=1700 * 256)
        .reshape(1700, 64, 4)
        .astype(int)
    )
    seen = (
        (o[:, :, 0] < 240) & (o[:, :, 1] >= 80) & (o[:, :, 1] <= 82) & (o[:, :, 2] == 3)
    )
    count = seen.sum(axis=1)
    blocked = []
    clipped = []
    # スプライトの描画順、走査線あたり8枚、左端8ドットのマスクを考慮。
    # 前景スプライトによるピクセル単位の隠れは数えない。
    for i in ids:
        found = False
        onscreen = False
        for k in np.flatnonzero(seen[i]):
            y, t, _attr, x = o[i, k]
            mask = np.unpackbits(chr3[7, t - 64, 8:]).reshape(8, 8)
            pix = mask[:, max(0, 8 - x) : 256 - x].any(1)
            onscreen |= bool(pix.any())
            before = ((y - o[i, :k, 0])[:, None] + np.arange(8)) % 256
            found |= bool((pix & ((before < 8).sum(0) < 8)).any())
        if not found and onscreen:
            blocked.append(int(i + 1))
        if count[i] and not onscreen:
            clipped.append(int(i + 1))
    return {
        "empty": int(sum(count[ids] == 0)),
        "incomplete": int(sum(count[ids] < log[ids, 22])),
        "scanline_blocked": blocked,
        "left_edge": clipped,
    }


def check(mode, n, pad):
    d = Path(mode + "b29")
    b = old / (mode + "b28")
    ref = Path(mode + "ref")
    a, prev, src = [csv(v / "log.csv")[:n] for v in (d, b, ref)]
    assert np.array_equal(a[:, 0], np.arange(1, n + 1))
    assert np.array_equal(a[:, 3], np.fromfile(pad, "u1")[:n])
    assert np.array_equal(src[:, 3:18], a[:, 3:18])
    assert np.array_equal(prev[:, 3:23], a[:, 3:23]) and np.array_equal(
        prev[:, 24:], a[:, 24:]
    )
    assert (
        not a[:, [7, 14, 16]].any()
        and not a[:-1, 13].any()
        and a[-1, 13] == 1
        and not a[-1, 12]
    )
    ids = np.flatnonzero((a[:, 6] < 496) & (a[:, 26] > 0) & (a[:, 22] > 0))
    before = beams(b, ids, prev)
    after = beams(d, ids, a)
    assert not after["empty"] and not after["scanline_blocked"]
    assert after["left_edge"] == before["left_edge"]
    assert after["incomplete"] < before["incomplete"]
    v = csv(d / "ppu.csv")
    assert np.all((v[:, 2] >= 241) & (v[:, 2] <= 260))
    trace = csv(d / "irq.csv")
    ticks = (trace[:, 2] * 341 + trace[:, 3]).reshape(-1, 8, 4)
    assert np.all(trace[:, 1].reshape(-1, 32) == trace[::32, 1, None])
    diff = (
        ticks
        - (np.array([32, 48, 80, 120, 144, 168, 200, 216]) - 1)[None, :, None] * 341
    )
    # 上5境界でまず使うスロットはR4,R3。下3境界はR5。
    key = np.concatenate([diff[:, :5, 1:3].ravel(), diff[:, 5:, 0].ravel()])
    assert min(key) >= 248 and max(key) < 325
    q = demo(d)
    r = demo(ref)
    assert np.array_equal(q[700, 37:39], [118, 141])
    assert q[700, -1] == r[700, -1]
    score = 5000 + 100 * int(q[700, -1])
    assert q[700, 762:767].tolist() == [int(t) + 1 for t in f"{score:05}"]
    assert np.array_equal(q[700, 762:767] + 63, r[700, 762:767])
    assert np.array_equal(q[700, 591:606] + 63, r[700, 591:606])
    assert np.array_equal(q[700, 750:761] + 63, r[700, 750:761])
    return {
        "updates": n,
        "publish_frames": [int(u[-1, 1]) + 1 for u in (src, prev, a)],
        "beam_updates": len(ids),
        "B28": before,
        "B29": after,
        "irq_frames": len(diff),
        "key_switch_dots": [int(min(key)), int(max(key))],
        "kills": int(q[700, -1]),
        "score": score,
    }


out = {
    "sha256": hashlib.sha256(rom).hexdigest(),
    "best": check("best", 5477, "max.pad"),
    "base": check("base", 5786, "final0.pad"),
}
print(out)
Path("results.json").write_text(json.dumps(out, indent=2) + "\n")
