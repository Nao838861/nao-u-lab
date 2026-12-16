"""発射時刻の差を除外し、同じ位置・同じ姿勢での色差を測る。"""

import json

import numpy as np
from pack import rgb
from scipy.ndimage import gaussian_filter
from variants import Path, at, decode, glyph, masks, palettes, ref, tile

colors = np.array([(c >> 16, c >> 8 & 255, c & 255) for c in rgb], dtype=float)


def poses():
    table = ref[at(30, 0) : at(30, 0) + 8192]
    arcs = np.zeros((4, 32, 80, 80), dtype="u1")
    for n in range(32):
        j = table[0x921 + n] + 256 * table[0x946 + n] - 0xC000
        while table[j] < 128:
            x, y, t = table[j : j + 3]
            j += 3
            x, y = 8 + 8 * x, 8 + 8 * y
            arcs[:, n, y : y + 8, x : x + 8] = [glyph(t), *masks[t][1:]]
    yield "arc", arcs, 0x2D
    for orient, t in zip(("diagonal", "horizontal"), (59, 61)):
        k = tile(255, t)
        shapes = [glyph(t)]
        for w in (1, 2, 3):
            shapes.append(decode(Path(f"sky{w}.nes").read_bytes()[k : k + 16]))
        grid = np.eye(6, dtype="u1") if t == 59 else np.ones((1, 6), dtype="u1")
        beam = np.array([np.pad(np.kron(grid, s), 4) for s in shapes])[:, None]
        for bg in (0x0F, 0x2D):
            yield orient + ("_black" if bg == 15 else "_gray"), beam, bg


def score(images, bg, sigma):
    def smooth(a):
        return gaussian_filter(a, (0, sigma, sigma, 0))

    src = smooth(colors[[bg, 0x16, 0x11, 0x3C]][images[0]])
    scale = np.linalg.norm((src - colors[bg]).ravel())
    out = {}
    for name, (b, r) in palettes.items():
        tgt = colors[[bg, 0, b, r]]
        out[name] = [
            round(100 * np.linalg.norm((smooth(tgt[m]) - src).ravel()) / scale, 2)
            for m in images[1:]
        ]
    return out


def check():
    summary = {}
    for path, kill in (("best", 5477), ("base", 5786)):

        def data(tag, f, path=path):
            return Path(path + tag, f).read_bytes()

        for f in ("log.csv", "ppu.csv", "oam.bin", "palette.bin"):
            assert data("pick", f) == data("sky3", f), (path, f)
        if path == "best":
            for k in palettes:
                for w in "123":
                    for f in ("log.csv", "ppu.csv", "oam.bin"):
                        assert data(k + w, f) == data("sky3", f), (k, w, f)
        a, b = [
            np.loadtxt(path + t + "/log.csv", delimiter=",", dtype=int)[:kill]
            for t in ("ref", "pick")
        ]
        assert len(a) == kill and np.array_equal(a[:, 3:18], b[:, 3:18])
        assert a[-2, 12] > 0 and a[-1, 12] == 0
        summary[path] = {
            "kill": kill,
            "MMC5": int(a[-1, 1] + 1),
            "MMC3": int(b[-1, 1] + 1),
        }
    return summary


if __name__ == "__main__":
    result = {"timing": check()}
    for mode, s in (("raw", 0), ("sRGB", 0.9), ("linear", 0.9)):
        if mode == "linear":
            q = colors / 255
            colors = np.where(q <= 0.04045, q / 12.92, ((q + 0.055) / 1.055) ** 2.4)
        result[mode] = {k: score(images, bg, s) for k, images, bg in poses()}
        for k, v in result[mode].items():
            print(
                mode,
                k,
                min((m, p, i + 1) for p, row in v.items() for i, m in enumerate(row)),
                v["sky"],
            )
    Path("scores.json").write_text(json.dumps(result, indent=2) + "\n", "utf8")
