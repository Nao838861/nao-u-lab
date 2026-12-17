"""B36とB37を実フレーム単位で照合し、MMC5との更新一致とCPU負荷も調べる。"""

import hashlib
import struct
import json
import sys
from pathlib import Path

import numpy as np
from build import pack, base, src, pos
from verify import log


def digest(z):
    return hashlib.sha256(z).hexdigest()


def compare(route, tag, end):
    old = route + "b36" + tag
    if "--repeat" in sys.argv and old == "baseb36laser":
        assert Path("final36.nes").read_bytes() == Path("b36laser.nes").read_bytes()
        old = "basefinal36"
    d = route + "b37" + tag
    for f in ("log.csv", "palette.bin", "oam.bin", "beams.bin", "frames.bin"):
        z = Path(d, f).read_bytes()
        assert z and z == Path(old, f).read_bytes(), (route, tag, f)
    i = 0
    # endFrameから取得できるのは直前の描画。起動直後の1件だけ画像なし。
    for frame in range(6400):
        n = struct.unpack_from("<I", z, i)[0]
        if frame == 0:
            assert n == 0
        else:
            assert n and z[i + 4 : i + 8] == b"\x89PNG"
        i += 4 + n
    assert i == len(z)
    b = log(d)
    r = log(route + "ref")
    assert np.array_equal(r[:end, 3:18], b[:end, 3:18])
    assert b[end - 2, 12] > 0 and b[end - 1, 12] == 0
    v = np.fromfile(d + "/palette.bin", "<u2").reshape(6400, 19)[:, 0]
    same = v[1:][(v[:-1] == v[1:]) & (v[1:] > 0) & (v[1:] < end)]
    a, c = [np.loadtxt(x + "/ppu.csv", int, delimiter=",") for x in (old, d)]
    assert np.array_equal(a[:, [0, 1, 4, 5]], c[:, [0, 1, 4, 5]])
    delta = (c[:, 2] - a[:, 2]) * 341 + c[:, 3] - a[:, 3]
    return dict(
        frame_records_equal=6400,
        png_equal=6399,
        frames_sha256=digest(z),
        kill_update=end,
        kill_frame=int(b[end - 1, 1]) + 1,
        ref_kill_frame=int(r[end - 1, 1]) + 1,
        repeats=same.tolist(),
        ppu_timing_changes=int(np.count_nonzero(delta)),
        ppu_change_dots=[int(delta.min()), int(delta.max())],
    )


def profile(route):
    def read(v):
        name = route + v + "laser"
        d = Path("tim" + name)
        assert (d / "log.csv").read_bytes() == Path(name, "log.csv").read_bytes()
        banks = set((d / "banks.bin").read_bytes())
        seen = sorted(banks.intersection(range(42, 50)))
        assert seen == (list(range(42, 50)) if v == "b36" else [44, 45, 46, 47]), seen
        assert 10 not in banks
        return np.loadtxt(d / "cycles.csv", int, delimiter=",")

    a, b = map(read, ("b36", "b37"))
    assert np.array_equal(a[:, [0, 1, 3]], b[:, [0, 1, 3]])
    stats = {}
    for j, key in enumerate(("batch", "individual")):
        sel = a[:, 3] == j
        x, y = (p[sel, 2] for p in (a, b))
        stats[key] = dict(
            calls=len(x),
            B36_mean=round(float(x.mean()), 1),
            B37_mean=round(float(y.mean()), 1),
            median_delta=float(np.median(y - x)),
        )
    delta = np.bincount(a[:, 0], weights=b[:, 2] - a[:, 2])
    stats.update(
        poses=len(set(b[:, 1])),
        peak_extra_per_update=int(delta.max()),
        total_extra_cycles=int(delta.sum()),
    )
    return stats


result = {}
for tag, sha in base.items():
    p = Path(f"b36{tag}.nes").read_bytes()
    assert digest(p) == sha
    q, space = pack(p)
    assert q == Path(f"b37{tag}.nes").read_bytes()
    free = [b for b in range(64) if q[pos(b, 0) : pos(b + 1, 0)] == b"\xff" * 8192]
    assert free == [10, 42, 43, 48, 49], free
    result[tag] = dict(
        sha256=digest(q),
        banks_free=free,
        bytes=space,
        aa_bytes=sum(space.values()) - space["other"],
        **{
            route: compare(route, tag, end)
            for route, end in [("best", 5477), ("base", 5786)]
        },
    )
if "--images-only" not in sys.argv:
    result["cycles"] = {r: profile(r) for r in ("best", "base")}
    (src / "results37.json").write_text(json.dumps(result, indent=2) + "\n", "utf8")
print(json.dumps(result, indent=2))
