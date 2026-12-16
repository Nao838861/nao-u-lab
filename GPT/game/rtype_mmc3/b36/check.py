"""Mesenによる描画・入力・弾・再表示の比較。"""

import json
import hashlib
import struct
import runpy
from pathlib import Path
from build import build, BASES, src
import numpy as np
from verify import log, beams, screen


def frames(d):
    # endFrameで読み出す画像はひとつ前のDMAの結果。
    v = np.fromfile(d + "/palette.bin", "<u2").reshape(6400, 19)[:, 0]
    with open(d + "/frames.bin", "rb") as f:
        prev = last = 0
        for i in v:
            p = f.read(struct.unpack("<I", f.read(4))[0])
            if prev != last and p:
                yield int(prev), p
            last, prev = prev, i


def timing(d, end):
    v = np.fromfile(d + "/palette.bin", "<u2").reshape(6400, 19)[:, 0]
    same = v[1:][(v[:-1] == v[1:]) & (v[1:] > 0) & (v[1:] < end)]
    return dict(
        kill_frame=int(log(d)[end - 1, 1]) + 1, repeats=len(same), ids=same.tolist()
    )


def verify(route, tag, end):
    old, new, ref = [route + t for t in ["b35" + tag, "b36" + tag, "ref"]]
    a, b, r = map(log, [old, new, ref])
    assert np.array_equal(b[:end, 3:18], r[:end, 3:18])
    assert np.array_equal(a[:3706, 3:], b[:3706, 3:])
    assert b[end - 2, 12] > 0 and b[end - 1, 12] == 0
    assert (
        Path(old, "oam.bin").read_bytes()[: 3706 * 256]
        == Path(new, "oam.bin").read_bytes()[: 3706 * 256]
    )
    for x, y in zip(beams(old)[:3706], beams(new)[:3706], strict=True):
        assert np.array_equal(x[:8], y[:8])
        for i in [8, 104, 200]:
            assert np.array_equal(x[i : i + x[7]], y[i : i + y[7]])
    stage = 0
    for (i, u), (j, v) in zip(frames(old), frames(new)):
        if i >= 3706:
            break
        assert i == j
        if u != v:
            assert np.array_equal(screen(u), screen(v)), (i, j)
        stage += 1
    ppu = np.loadtxt(new + "/ppu.csv", int, delimiter=",")
    return dict(
        kill_update=end,
        B35=timing(old, end),
        B36=timing(new, end),
        MMC5_frame=int(r[end - 1, 1]) + 1,
        stage_images_identical=stage,
        render_scanline_range=[int(ppu[:, 2].min()), int(ppu[:, 2].max())],
        warnings=[
            s
            for s in Path(new, "mesen.log").read_text().splitlines()
            if "Uninitialized" in s
        ],
    )


def trace(route, end):
    # 弾スロットの割当は違うため、種類と画面座標の多重集合を比べる。
    def active(row, types):
        return sorted((x, y, k) for x, y, k in row[:30].reshape(10, 3) if k in types)

    paths = ["trace" + route + t for t in ("ref", "b35laser", "b36laser")]
    r, a, b = [
        np.fromfile(d + "/shot.bin", "u1").reshape(-1, 33)[3706:end] for d in paths
    ]
    assert len(b) == len(r) == len(a) == end - 3706
    out = {}
    for name, types in (
        ("normal", [1]),
        ("wave", [2, 3, 4]),
        ("bit", [5]),
        ("type6", [6]),
    ):
        ref = [active(u, types) for u in r]
        diff = [
            sum(s != active(t, types) for s, t in zip(ref, rows)) for rows in (a, b)
        ]
        assert diff[1] == 0
        out[name] = dict(
            active=sum(bool(s) for s in ref), B35_diff=diff[0], B36_diff=diff[1]
        )
    assert np.array_equal(r[:, 32], b[:, 32])
    hit = r[:, 32] > 0
    assert np.array_equal(r[hit, 30:], b[hit, 30:])
    out["impacts"] = int(sum(r[:, 32] == 11))
    for d, t in [(paths[0], 207), (paths[2], 83)]:
        oam = np.fromfile(d + "/oam.bin", "u1").reshape(-1, 64, 4)[3706:end].astype(int)
        registered = visible = 0
        for i in np.flatnonzero(hit | np.r_[False, r[:-1, 32] == 1]):
            m = oam[i]
            ids = np.flatnonzero((m[:, 0] < 240) & (m[:, 1] >= t) & (m[:, 1] <= t + 2))
            registered += int(bool(len(ids)))
            visible += int(
                any(
                    ((m[:j, 0] <= y) & (m[:j, 0] + 8 > y)).sum() < 8
                    for j in ids
                    for y in range(m[j, 0], m[j, 0] + 8)
                )
            )
        out["MMC5_OAM" if t == 207 else "B36_OAM"] = dict(
            registered=registered, at_least_one_scanline=visible
        )
    return out


def check_head(old, p):
    # 胴体、尻尾の全姿勢と反射レーザーで使用中のタイルを上書きしない。
    poses = runpy.run_path(str(src.parent / "b31" / "build.py"))["poses"]
    nt, pages, _, _ = poses(old)
    assert np.all(nt[:, 14:18, 23:27] == nt[0, 14:18, 23:27])
    assert np.all(pages[:, 14, 23:27] == 16) and np.all(pages[:, 15:18, 23:27] == 17)
    before, after = (
        np.frombuffer(z, "u1", offset=524304).reshape(256, 64, 16) for z in (old, p)
    )
    changes = {}
    for page in (16, 17):
        slots = set(
            (np.where(np.any(before[page] != after[page], axis=1))[0] + 64).tolist()
        )
        assert slots.isdisjoint(nt[pages == page]) and slots.isdisjoint(
            {64, 65, 66, 67, 68, 69, 90, 91, 100}
        )
        changes[page] = len(slots)
    return changes


if __name__ == "__main__":
    result = {}
    ref = Path("ref.nes").read_bytes()
    for tag, sha in BASES.items():
        old = Path(f"b35{tag}.nes").read_bytes()
        p = Path(f"b36{tag}.nes").read_bytes()
        assert hashlib.sha256(old).hexdigest() == sha and build(old, ref) == p
        assert len(p) == 786448 and p[16 + 81920 : 16 + 90112] == bytes([255]) * 8192
        data = result[tag] = dict(sha256=hashlib.sha256(p).hexdigest())
        data["head_tiles"] = check_head(old, p)
        for route, end in (("best", 5477), ("base", 5786)):
            data[route] = verify(route, tag, end)
            print(tag, route, data[route]["B36"], flush=True)
    result["shots"] = {
        route: trace(route, end)
        for route, end in [("best", 5477), ("base", 5786), ("wave", 5200)]
    }
    Path("results36.json").write_text(json.dumps(result, indent=2) + "\n", "utf8")
