"""B30の描画用CHRとパレット即値だけを変える比較ROM。"""

import hashlib
from collections import Counter
from pathlib import Path

import numpy as np

palettes = {
    "dark": (0x11, 0x16),
    "sky": (0x21, 0x26),
    "aqua": (0x2C, 0x26),
    "ice": (0x31, 0x36),
    "iris": (0x22, 0x25),
    "mist": (0x3C, 0x35),
}
original = Path("b30.nes").read_bytes()
ref = Path("ref.nes").read_bytes()
assert (
    hashlib.sha256(original).hexdigest()
    == "540e5fcbbda1703fc3717635e9207e15ea72882a6c843c33ad1de63820711eda"
)
assert (
    hashlib.sha256(ref).hexdigest()
    == "a5f7ca633d9624f63366f4c151b101dfd0f4c9019bcb1f2c1d7e5ba1fae01c9d"
)


def at(bank, addr):
    return 16 + 8192 * bank + (addr & 8191)


def tile(pg, t):
    return 524304 + 1024 * pg + 16 * t


def decode(b):
    a = np.unpackbits(np.frombuffer(b, "u1")).reshape(2, 8, 8)
    return a[0] + 2 * a[1]


def encode(a):
    return np.packbits([a & 1, a >> 1]).tobytes()


def get(pg, t):
    i = tile(pg, t)
    return decode(original[i : i + 16])


def glyph(t):
    j = 16 + 736 * 1024 + t * 4096
    return decode(
        Counter(ref[k : k + 16] for k in range(j, j + 4096, 16)).most_common(1)[0][0]
    )


def arcs():
    # 32姿勢をつなぎ、8×8の境界でも隣の芯が分かるようにする。
    table = ref[at(30, 0) : at(30, 0) + 8192]
    b = {t: get(255, t) for t in range(2, 41)}
    white = {t: glyph(t) == 3 for t in b}
    votes = Counter()
    count = Counter()
    for n in range(32):
        j = table[0x921 + n] + 256 * table[0x946 + n] - 0xC000
        parts = []
        line = np.zeros((80, 80), dtype="u1")
        core = np.zeros_like(line)
        while table[j] < 128:
            x, y, t = table[j : j + 3]
            x, y = 8 + 8 * x, 8 + 8 * y
            j += 3
            parts.append((x, y, t))
            line[y : y + 8, x : x + 8] = b[t]
            core[y : y + 8, x : x + 8] = b[t] * white[t]
        # 芯の片側を残す。縦に近い場所は左、横に近い場所は上。
        for x, y, t in parts:
            count[t] += 1
            for v, u in np.argwhere((b[t] != 0) & ~white[t]):
                i, k = y + v, x + u
                c = line[i, k]
                right = core[i, k + 1] == c
                below = core[i + 1, k] == c
                if right or (below and core[i, k - 1] != c):
                    votes[t, v, u] += 1
    masks = {}
    for t, a in b.items():
        assert np.array_equal(a != 0, glyph(t) != 0)
        extra = np.array(
            [
                [2 * votes[t, y, x] >= max(count[t], 1) for x in range(8)]
                for y in range(8)
            ]
        )
        masks[t] = [np.zeros_like(a), a * white[t], a * (white[t] | extra), a]
    return masks


masks = arcs()
# 道中、ボス登場時、ボス固定後。見た目の似た別用途の絵は変更しない。
locations = [
    (255, [59, 60, 61]),
    (128, [55, 56, 57]),
    (15, [5, 9, 10]),
    (16, [3, 4, 5]),
    (17, [2, 3, 4]),
    (94, [26, 27, 36]),
    (18, [1, 2, 9]),
    (19, [4, 6, 7]),
]


def make(aa, reflect, ring, blue, red, boss=None):
    p = bytearray(original)

    def put(page, t, a):
        i = tile(page, t)
        p[i : i + 16] = encode(a)

    for t, m in masks.items():
        put(255, t, m[aa])
    for j in range(3):
        shape = glyph(59 + j)
        center = shape == 3
        flank = np.zeros_like(center)
        if j == 2:
            flank[:-1] = center[1:]
        else:
            flank[:, :-1] = center[:, 1:]
        widths = [np.zeros_like(center), center, center | flank, shape != 0]
        for page, ts in locations:
            t = ts[j]
            assert np.array_equal(get(page, t), 2 * widths[3])
            put(page, t, 2 * widths[reflect])
        for page in (3, 7):
            ori = get(page, 16 + j)
            mask = widths[ring]
            if j == 2:
                mask = np.roll(mask, -1, axis=0)
            assert np.array_equal(
                ori != 0, np.roll(widths[3], -1, axis=0) if j == 2 else widths[3]
            )
            put(page, 16 + j, ori * mask)

    def change(i, old, new):
        assert p[i] == old
        p[i] = new

    for offset in (2, 10):
        change(at(0, offset), 0x21, blue)
    for offset in (3, 11):
        change(at(0, offset), 0x26, red)
    for a in (0x9839, 0x984A):
        change(at(52, a), 0x21, blue)
    for a in (0x983E, 0x984E):
        change(at(52, a), 0x26, red)
    for a in (0x829E, 0x82A6):
        change(at(4, a), 0x21, boss or blue)
    assert len(p) == len(original)
    return p


if __name__ == "__main__":
    Path("none.nes").write_bytes(make(0, 0, 0, 0x21, 0x26))
    Path("pick.nes").write_bytes(make(2, 2, 3, 0x21, 0x26))
    for key, (blue, red) in palettes.items():
        for w in (1, 2, 3):
            p = make(w, w, w, blue, red)
            if key == "sky" and w == 3:
                assert p == original
            Path(f"{key}{w}.nes").write_bytes(p)
    print(
        "arc area",
        [sum(np.count_nonzero(m[w]) for m in masks.values()) for w in (1, 2, 3)],
    )
