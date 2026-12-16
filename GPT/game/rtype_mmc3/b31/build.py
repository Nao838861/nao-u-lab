"""B30-Pack のボスの空き区画だけ反射レーザー用の色を使えるようにする。"""

import hashlib
import sys
from collections import defaultdict
from pathlib import Path

import edge
import lane
import numpy as np

src = Path(__file__).resolve().parent
sys.path.insert(0, str(src.parent / "b30-pack"))
from transfer import pos, tables


def read(rom, b, a, n):
    i = pos(b, a)
    return rom[i : i + n]


def put(rom, b, a, data):
    assert 0x8000 <= a < 0xC000 and a % 8192 + len(data) <= 8192
    i = pos(b, a)
    rom[i : i + len(data)] = data


def poses(rom):
    """転送命令を実行順に復元し、157姿勢の表示タイルと属性値を取り出す。"""
    pg = np.frombuffer(read(rom, 4, 0x8274, 36), "u1").astype(int)
    nt = np.frombuffer(read(rom, 4, 0x82A8, 1024), "u1").astype(int)
    chrdata = np.frombuffer(rom, "u1", offset=524304).reshape(256, 64, 16)
    bands = np.searchsorted([4, 6, 10, 15, 18, 21, 25, 27], np.arange(30), side="right")
    states = []
    transfers = list(tables(rom))[:157]
    for frame in range(314):
        code = transfers[frame % 157][-1]
        reg = [None] * 3
        cursor = 0
        j = 0
        while code[j] != 96:
            op, v = code[j : j + 2]
            if op in (169, 162, 160):
                reg[[169, 162, 160].index(op)] = v
                j += 2
                continue
            addr = v + 256 * code[j + 2]
            v = reg[[141, 142, 140].index(op)]
            j += 3
            if addr == 0x2006:
                cursor = ((cursor << 8) | v) & 65535
            elif addr == 0x2007:
                nt[cursor - 8192] = v
                cursor += 1
            else:
                pg[addr - 0x600F] = v
        if frame < 157:
            continue
        t = nt[:960].reshape(30, 32)
        pages = pg[bands[:, None] * 4 + t // 64]
        black = ~chrdata[pages, t % 64].any(axis=2)
        states.append((t.copy(), pages, black, nt[960:].copy()))
    return [np.array(q) for q in zip(*states)]


def update_attrs(p, orig, attrs):
    """変更のある位相のみ書き込みを追加。元の属性書き込みと同一番地なら値も更新。"""
    put(p, 4, 0x8668, attrs[1].astype("u1").tobytes())
    old = list(tables(p))
    parts = []
    holes = []
    for j, (refs, b, a, z) in enumerate(old[:157]):
        holes.append((b, a, a + len(z)))
        delta = set(np.flatnonzero(attrs[j] != attrs[j - 1]))
        # B30の色変更は転送先頭の15バイト。隣接する2ビットも同じバイトに入る。
        if not np.array_equal(orig[j], orig[j - 1]):
            assert z[:6] == bytes.fromhex("a9238d0620a9") and z[6] >= 192
            delta.add(z[6] - 192)
            z = z[15:]
        prefix = bytearray()
        for i in sorted(delta):
            prefix += bytes(
                [
                    169,
                    35,
                    141,
                    6,
                    32,
                    169,
                    192 + i,
                    141,
                    6,
                    32,
                    169,
                    attrs[j, i],
                    141,
                    7,
                    32,
                ]
            )
        parts.append((refs, bytes(prefix) + z))
    # B26のfast_posesに確保された末尾の空き。10番は未使用のまま。
    for b, a, end in [
        (42, 0x8BB6, 0x8E00),
        (42, 0x8E8D, 0x9200),
        (43, 0x900E, 0x9200),
        (44, 0x9E48, 0xA000),
    ]:
        assert read(p, b, a, end - a) == b"\xff" * (end - a)
        holes.append((b, a, end))
    slots = []
    for b, a, end in sorted(holes):
        put(p, b, a, b"\xff" * (end - a))
        if slots and slots[-1][0] == b and slots[-1][2] == a:
            slots[-1][2] = end
        else:
            slots.append([b, a, end])
    for refs, z in sorted(parts, key=lambda it: -len(it[1])):
        slot = min(
            (s for s in slots if s[2] - s[1] >= len(z)), key=lambda s: s[2] - s[1]
        )
        b, a, _ = slot
        put(p, b, a, z)
        for i, v in zip(refs, (b, a & 255, a >> 8)):
            p[i] = v
        slot[1] += len(z)
    assert list(tables(p))[157:] == old[157:]


def update_masks(p, extra):
    for b, n, first in [(60, 79, 0), (61, 78, 79)]:
        offsets = read(p, b, 0x83A4, 22)
        # B30-Packの分岐・ページまたぎを保持。異なる姿勢が同じ表を
        # 参照している場合に限り、空きにコピーして分ける。
        free = {60: [0x9A40, 0x9A90, 0x9B40, 0x9B90], 61: [0x973C, 0x978C]}[b]
        entries = defaultdict(dict)
        for i in range(n):
            a = p[pos(b, 0x8300 + i)] + 256 * p[pos(b, 0x8350 + i)]
            v = bytearray(read(p, b, a, 80))
            for y, x in np.argwhere(extra[first + i]):
                v[offsets[y - 4] + x // 8] |= 1 << (x % 8)
            entries[a].setdefault(bytes(v), []).append(i)
        for start, variants in entries.items():
            for j, (v, indices) in enumerate(variants.items()):
                a = start if j == 0 else free.pop()
                if j:
                    assert start % 256 <= 176 and a % 256 <= 176
                    assert read(p, b, a, 80) == b"\xff" * 80
                put(p, b, a, v)
                for i in indices:
                    p[pos(b, 0x8300 + i)] = a & 255
                    p[pos(b, 0x8350 + i)] = a >> 8


def build(tag, dest):
    p = bytearray(Path(tag + ".nes").read_bytes())
    assert hashlib.sha256(p).hexdigest() in (
        "ee0062c614cc4ee9c1b5beed75b25c2cd79afe35c7006eed2b9df47eb8f42f7e",
        "d51f2ebcab0f79ddfd1234fa66e1022022e24126f60592627009eee50d73c0ad",
    )
    t, pg, black, original = poses(p)
    attrs = original.copy()
    extra = np.zeros_like(black)
    for y in range(4, 26, 2):
        for x in range(0, 32, 2):
            index = y // 4 * 8 + x // 4
            shift = (x & 2) + 2 * (y & 2)
            active = black[:, y : y + 2, x : x + 2].all((1, 2)) & (
                ((original[:, index] >> shift) & 3) == 2
            )
            attrs[active, index] |= 1 << shift
            extra[active, y : y + 2, x : x + 2] = True
    update_masks(p, extra)
    update_attrs(p, original, attrs)
    assert all(np.array_equal(a, b) for a, b in zip(poses(p), (t, pg, black, attrs)))
    edge.install(p, black, read, put)
    lane.install(p, read, put)
    assert p[524304:] == Path(tag + ".nes").read_bytes()[524304:]
    assert read(p, 10, 0x8000, 8192) == b"\xff" * 8192
    Path(dest + ".nes").write_bytes(p)
    print(dest, extra.sum(), hashlib.sha256(p).hexdigest())


if __name__ == "__main__":
    build("pickpack", "b31laser")
    build("b30pack", "b31std")
