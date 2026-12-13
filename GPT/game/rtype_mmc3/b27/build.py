"""B26から環とボスのCHR競合を除き、実行できる配色候補を出力する。"""

import hashlib
import runpy
from collections import Counter
from pathlib import Path

import numpy as np

root = Path(__file__).resolve().parent
p = bytearray(Path("b26.nes").read_bytes())
assert (
    hashlib.sha256(p).hexdigest()
    == "fc81a844521a029bbb852bdeda968e596530e97c6e7b2ffed50d3a15b0c84f29"
)
# B25のコンパイラで尻尾の全位相を再構成する。生成するB25も元のハッシュで検証。
ctx = runpy.run_path(str(root.parent / "b25" / "build.py"))
at = ctx["at"]
chr3 = np.frombuffer(p, dtype="u1", offset=524304).reshape(256, 64, 16)
original = np.fromfile("b24.nes", dtype="u1")[-262144:].reshape(chr3.shape)


def ring_tables():
    d = at(14, 0)
    for k in range(474):
        pos = p[d + 0x768 + k] + 256 * p[d + 0x942 + k]
        assert 0x8B1C <= pos < 0x8C00 - 14
        yield d + (pos & 8191)


def ring():
    locations = sorted({pos + j for pos in ring_tables() for j in range(15)})
    before = {i: p[i] for i in locations}
    used = (
        set(before.values())
        | set(ctx["pg"].flat)
        | set(p[at(1, 0xA8CB) : at(1, 0xA8CB) + 30])
        | set(range(14))
        | {255}
    )
    overlap = sorted(
        i for i in set(before.values()) if not np.array_equal(chr3[i], original[i])
    )
    assert overlap == [116, 118, 120, 124, 125]
    remap = dict(zip(overlap, range(226, 231)))
    assert not used.intersection(remap.values())
    for src, dst in remap.items():
        chr3[dst] = original[src]
    for i, v in before.items():
        p[i] = remap.get(v, v)
    for i, v in before.items():
        assert np.array_equal(chr3[p[i]], original[v])
    print("ring", remap)


def room():
    nt, _pg = ctx["nt"], ctx["pg"]
    bad = (ctx["pages"]() == 135) & (nt % 64 == 63)
    assert bad.sum() == 40
    assert chr3[135, 63].tobytes() == bytes.fromhex("000000ff000000000000ffffff000000")
    # 本来の空白に戻し、レーザー・泡・尻尾の復元先も帯別の空白に統一する。
    chr3[135, 63] = 0
    ctx["chr3"][135, 63] = 0
    ctx["isblank"][bad] = True
    for y in range(30):
        nt[:, y][bad[:, y]] = ctx["empty"][ctx["band"][y]]
    assert np.all(ctx["blank"]()[bad])
    mask = ctx["blank"]() & ctx["allowed"](ctx["attr"])
    for b, x in [(60, mask[:79]), (61, mask[79:])]:
        z = ctx["packed"](x)
        i = at(b, 0x8400)
        p[i : i + len(z)] = z
    # 各位相とその直後。既存の泡データより後の空きだけに置く。
    phases = np.flatnonzero((bad | np.roll(bad, 1, axis=0)).any(axis=(1, 2)))
    for k in phases:
        code, cost = ctx["machine"](list(ctx["deltas"](k)))
        b, pos = ctx["slot_for"](code)
        i = at(b, pos)
        assert b != 2 and p[i : i + len(code)] == b"\xff" * len(code), (
            b,
            pos,
            len(code),
        )
        p[i : i + len(code)] = code
        for j, v in enumerate([b, pos & 255, pos >> 8]):
            p[at(4, (j + 1) * 157 + k)] = v
        print("phase", k, "bank", b, "cycles", cost)
    assert not np.any((ctx["pages"]() == 135) & (nt % 64 == 63))


ring()
room()


def palette(name, blue, red):
    q = p.copy()
    for i in [at(0, 2), at(0, 10), at(4, 0x829E), at(4, 0x82A6)]:
        assert q[i] == 0x11
        q[i] = blue
    for i in [at(0, 3), at(0, 11)]:
        assert q[i] == 0x16
        q[i] = red
    # 環の区間は元からある反射用OBJの同じ8×8内で、色3に芯を戻せる。
    # OAMの追加はない。対空は従来通りBGの単色のみ。
    if name == "b27":
        ref = Path("ref.nes").read_bytes()[16 + 736 * 1024 :]
        for j in range(3):
            data = ref[(59 + j) * 4096 : (60 + j) * 4096]
            tile = Counter(data[i : i + 16] for i in range(0, 4096, 16)).most_common(1)[
                0
            ][0]
            if j == 2:  # 水平のOBJはBGより1行上
                tile = tile[1:8] + b"\0" + tile[9:] + b"\0"
            for page in (3, 7):
                start = 524304 + 1024 * page + 16 * (16 + j)
                assert q[start : start + 16] == bytes(8) + tile[8:]
                assert all(a & b == a for a, b in zip(tile, tile[8:]))
                q[start : start + 16] = tile
    elif blue != 0x11:
        assert q[at(3, 0x973F)] == 3
        q[at(3, 0x973F)] = 0
    assert len(q) == 786448 and q[4:7] == bytes([32, 32, 0x41])
    Path(name + ".nes").write_bytes(q)
    print(name, hashlib.sha256(q).hexdigest())


palette("fixed11", 0x11, 0x16)
palette("blue21", 0x21, 0x16)
palette("cyan2c", 0x2C, 0x26)
palette("pale31", 0x31, 0x26)
palette("b27", 0x21, 0x26)
