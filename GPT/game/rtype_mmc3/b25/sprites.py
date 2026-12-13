"""B24 の sptest24.py と同じタイル分類。転送前のOAMとDMA日のパレットを使う。"""

from pathlib import Path
import numpy as np
from collections import Counter, defaultdict


def chrdata(tag):
    data = Path(tag + ".nes").read_bytes()
    return np.frombuffer(data, "u1", offset=16 + 16384 * data[4]).reshape(-1, 64, 16)


def load_oam(tag):
    d = Path("base" + tag)
    a = np.fromfile(d / "palette.bin", "u1").reshape(-1, 38)
    pal = {int.from_bytes(bytes(v[:2]), "little"): bytes(v[22:]) for v in a}
    return (
        np.fromfile(d / "oam.bin", "u1").reshape(-1, 64, 4).astype(int),
        pal,
        chrdata(tag),
    )


def poses(src, j, low, high):
    a, pal, chrset = src
    scan = np.zeros(248, int)
    for y, t, p, x in a[j - 1]:
        if y >= 239:
            continue
        scan[y : y + 8] += 1
        k = (low if t < 128 else high) + (t % 128) // 64
        off = (p & 3) * 4 + 1
        yield (
            t,
            (
                x,
                y,
                p,
                chrset[k, t % 64].tobytes(),
                pal[j][off : off + 3],
                (scan[y : y + 8] <= 8).tobytes(),
            ),
        )


def audit_sprites():
    ref = load_oam("ref")
    rom = load_oam("b25")
    state = np.loadtxt("baseb25/log.csv", int, delimiter=",")
    counts = defaultdict(lambda: [0] * 5)
    for j in range(1, 5786):
        if j not in rom[1] or j not in ref[1]:
            continue
        lvl = state[j - 1, 8]
        v0 = 6 if lvl < 3 else 2
        v1 = 8 if j < 2520 else (10 if state[j - 1, 6] < 1130 else 12)
        u0 = 262 if lvl < 3 else 504
        u1 = 762 if j < 2520 else (506 if j < 3707 else 986)
        if 1113 <= j < 1509:
            u1 = 760
        for i0, ii in [
            (2811, 474),
            (2818, 730),
            (2822, 504),
            (2838, 218),
            (2844, 474),
            (2851, 504),
            (2870, 474),
            (2871, 218),
        ]:
            if i0 <= j + 1 < 2876:
                u0 = ii
        entries = list(poses(rom, j, v0, v1))
        hits = [Counter(r[:size] for t, r in entries) for size in (3, 4, 5, 6)]
        for t, r in poses(ref, j, u0, u1):
            if 0x11 <= t < 0x49:
                g = "force" + str(lvl)
            elif 0x60 <= t <= 0x7A:
                g = "bit"
            elif t <= 0x10 or t == 0xE3:
                g = "ship"
            elif 0xF0 <= t <= 0xF2 and j < 3707:
                g = "turrets"
            elif 0xF3 <= t and 1113 <= j < 1509:
                g = "wall"
            elif t >= 0xF0 and j >= 3707:
                g = "bossdetails"
            elif 0x59 <= t <= 0x5C or t == 0x5F or 0x7B <= t <= 0x8A:
                g = "early"
            else:
                continue
            counts[g][0] += 1
            for k, c in enumerate(hits):
                key = r[: 3 + k]
                if c[key]:
                    c[key] -= 1
                    counts[g][k + 1] += 1
    return dict(counts)


if __name__ == "__main__":
    print(audit_sprites())
