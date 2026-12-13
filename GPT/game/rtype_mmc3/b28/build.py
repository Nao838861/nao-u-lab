"""B27 の勝利時描画とノイズのみ更新。MMC5 側の OAM から爆発の部品を再構成。"""

import hashlib
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np

root = Path(__file__).resolve().parent
p = bytearray(Path("b27.nes").read_bytes())
r = Path("ref.nes").read_bytes()
assert (
    hashlib.sha256(p).hexdigest()
    == "f7effb3360d652cfec5d67b3f8d7b84b67198cb052adb0cce5bf94132375300b"
)
assert (
    hashlib.sha256(r).hexdigest()
    == "a5f7ca633d9624f63366f4c151b101dfd0f4c9019bcb1f2c1d7e5ba1fae01c9d"
)


def at(b, a):
    return 16 + b * 8192 + (a & 8191)


def put(b, a, v):
    if isinstance(v, str):
        v = bytes.fromhex(v)
    i = at(b, a)
    assert (a & 8191) + len(v) <= 8192
    p[i : i + len(v)] = v


def asm(name, b, start, size):
    Path(name + ".cfg").write_text(
        f"MEMORY {{ ROM: start=${start:04x}, size=${size:04x}, file=%O; }}\nSEGMENTS {{ CODE: load=ROM,type=ro; }}\n"
    )
    shutil.copyfile(root / (name + ".s"), name + ".s")
    subprocess.run(["ca65", name + ".s", "-o", name + ".o"], check=True)
    subprocess.run(
        ["ld65", "-C", name + ".cfg", name + ".o", "-o", name + ".bin"], check=True
    )
    data = Path(name + ".bin").read_bytes()
    print(name, len(data), size)
    if b != 1:
        assert set(p[at(b, start) : at(b, start) + len(data)]) == {255}
    put(b, start, data)


def pointers(label, prefix, indices):
    return "".join(
        label
        + suffix
        + ": .byte "
        + ",".join(op + prefix + str(n) for n in indices)
        + "\n"
        for op, suffix in [("<", "lo"), (">", "hi")]
    )


def table(prefix, rows, stop):
    return "".join(
        f"{prefix}{i}: .byte " + ",".join(map(str, [*a, stop])) + "\n"
        for i, a in enumerate(rows)
    )


q = np.fromfile(Path(sys.argv[1]) / "ending.bin", "u1").reshape(256, 2470)
assert np.all(q[:, 4] == np.arange(256))
oam = q[:, 2214:].reshape(256, 64, 4)
alt = (
    np.fromfile(Path(sys.argv[2]) / "ending.bin", "u1")
    .reshape(256, 2470)[:, 2214:]
    .reshape(256, 64, 4)
)
nt = q[:, 134:1158]


def groups(frame):
    groups = []
    for y, t, a, x in frame.tolist():
        if y >= 240 or t < 128 or t == 227:
            continue
        if t in (128, 129, 133, 139, 150, 185, 217, 234, 235, 244, 252) and a == 1:
            groups.append([])
        groups[-1].append((t, a, x, y))
    for g in groups:
        _, _, x, y = g[0]
        yield x, y, tuple((t, a, (u - x) % 256, (v - y) % 256) for t, a, u, v in g)


# OAM 末尾で切れたパターンは最長の共通形に戻す。右端でクリップした絵は区別。
frames = [[]] + [
    [g for g in groups(oam[i]) if not (i >= 112 and g[0] < 140)] for i in range(1, 158)
]
# 自機のアニメで使う枚数が変わる。尻尾の火花が始まるまでは、
# 同じ並びの末尾をもう片方の入力で補完し、実行時に空き枠で切る。
for i in range(1, 112):
    short, long = sorted(
        [frames[i], list(groups(alt[i]))], key=lambda rows: sum(len(g[2]) for g in rows)
    )

    def flatten(rows):
        return [
            (t, a, (x + dx) % 256, (y + dy) % 256)
            for x, y, pat in rows
            for t, a, dx, dy in pat
        ]

    assert flatten(long)[: len(flatten(short))] == flatten(short)
    frames[i] = long
patterns = sorted(
    {pat for frame in frames for x, y, pat in frame}, key=lambda p: (-len(p), p)
)
pool = []
scenes = {}
order = []
for frame in frames:
    row = []
    for x, y, pat in frame:
        full = next(k for k in patterns if k[: len(pat)] == pat)
        if full not in pool:
            pool.append(full)
        row.extend([pool.index(full), x, y])
    order.append(scenes.setdefault(tuple(row), len(scenes)))
assert len(pool) < 128 and max(map(len, pool)) < 64
Path("blasts.inc").write_text(
    pointers("list", "f", order)
    + pointers("pat", "p", range(len(pool)))
    + table("f", scenes, 255)
    + table("p", ([v for tile in pat for v in tile] for pat in pool), 0)
)
# MMC5 の NT 座標を MMC3 の固定スクロールに合わせる。
# 頭・胴体の崩れる順を保持し、CHR の分割境界は近傍で補う。尻尾は実行時の座標を用いる。
when = {}
for i in range(89, 150):
    for a in np.flatnonzero(nt[i] != nt[i - 1]):
        x, y = (int(a) - 7) % 32, int(a) // 32
        if x >= 14 and 4 <= y <= 25:
            when[x, y] = i
writes = [[] for _ in range(61)]
for y in range(4, 26):
    for x in range(14, 32):
        nearest = min(when, key=lambda pos: (pos[0] - x) ** 2 + (pos[1] - y) ** 2)
        age = when[nearest]
        if x <= 20 and y >= 18:
            age = max(age, 113 + (21 - x) * 2)
        j = min(range(61), key=lambda i: (len(writes[i]) >= 27, abs(i + 89 - age)))
        addr = 0x2000 + y * 32 + x
        writes[j].extend(
            [addr >> 8, addr & 255, 128 if y < 10 else 64 if y < 21 else 192]
        )
assert max(map(len, writes)) <= 27
Path("erase.inc").write_text(pointers("", "a", range(61)) + table("a", writes, 0))
chr3 = np.frombuffer(p, "u1", offset=524304).reshape(256, 64, 16)
chr3[232:234] = np.frombuffer(r[0x178810:0x179010], "u1").reshape(2, 64, 16)
chr3[233, 35] = chr3[13, 35]  # 自機の $e3
slots = [
    (6, 128, [55, 56, 57]),
    (10, 15, [5, 9, 10]),
    (13, 16, [3, 4, 5]),
    (17, 17, [2, 3, 4]),
    (21, 94, [26, 27, 36]),
    (27, 18, [1, 2, 9]),
    (31, 19, [4, 6, 7]),
]
for i, (slot, src, tiles) in enumerate(slots):
    chr3[234 + i] = chr3[src]
    chr3[234 + i, tiles] = 0
chr3[241] = chr3[125]
chr3[241, np.any(chr3[125] != chr3[135], axis=1)] = 0
Path("slots.inc").write_text(
    "".join(
        f"SLOT{i}={slot}\n"
        for i, slot in enumerate([s[0] for s in slots] + [15, 19, 23])
    )
)
Path("flash.bin").write_bytes(bytes(1 if v == 17 else 0 for v in q[1:27, 2187]))
Path("noise.bin").write_bytes(r[at(61, 0x8321) : at(61, 0x8353)])
asm("gates", 1, 0xBF1B, 0xE5)
asm("sprites", 57, 0x8000, 0xB5C)
asm("erase", 50, 0x9808, 0x7F8)
asm("collapse", 4, 0x9C70, 0x390)
asm("sound", 2, 0x9D00, 0x300)
put(1, 0xAC92, "4c 90 bf")
put(63, 0xFED1, "4c 50 bf")
put(63, 0xFF27, "ea ea")
put(2, 0x9C17, "d0 0a")
put(2, 0x9C23, "4c 00 9d")
assert len(p) == 786448
Path("b28.nes").write_bytes(p)
print(hashlib.sha256(p).hexdigest())
