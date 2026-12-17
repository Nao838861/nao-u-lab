"""B38の尻尾と泡の差分命令を読み、空きOAMに出す補助タイルを作る。"""

import hashlib
import sys
from collections import Counter
from pathlib import Path

import numpy as np

src = Path(__file__).resolve().parent
sys.path.insert(0, str(src.parent / "b31"))
from edge import asm

from build import pos, poses, tables

bases = {
    "laser": "01c1c6ee4f72ca6bea3e722289d176a62f9475f769860ece7cbe649ea47d1a00",
    "uniform": "da0279d2916dfa2e6aa332ffa9d41486e7f354b73e6d17c6d61f627b70969ba4",
}
# ボス用CHRのうちB36でBG化したコアの絵など。撃破後は専用CHRに切り替わる。
free = bytes.fromhex(
    "80 83 86 88 8b 8f 91 93 94 98 9a 9e a0 a2 a4 a8 aa ae b0 b2 b4 b6 ba bc c0 c2 c4 c6 c8 cc ce d1 d2 d4 d5"
)


def fields(p):
    out = np.zeros((5, 122, 30, 32), "u1")
    for j, (_, _, _, code) in enumerate(list(tables(p))[157:]):
        path, age = divmod(j, 122)
        if age:
            out[path, age] = out[path, age - 1]
        regs = {}
        addr = 0
        i = 0
        while code[i] != 96:
            op = code[i]
            val = code[i + 1]
            if op >= 160:
                regs[{169: 141, 162: 142, 160: 140}[op]] = val
                i += 2
            else:
                assert code[i + 2] == 32 and val in (6, 7)
                if val == 6:
                    addr = (addr * 256 + regs[op]) & 65535
                else:
                    out[path, age].flat[addr - 8192] = (
                        regs[op] if regs[op] >= 192 else 0
                    )
                    addr += 1
                i += 3
    assert not out[:, 121].any()
    return out


def decode(p):
    raw = np.frombuffer(p, "u1", offset=524304).reshape(256, 64, 16)
    c = np.unpackbits(raw.reshape(256, 64, 2, 8, 1), axis=-1)
    return c[:, :, 0] + 2 * c[:, :, 1]


def build(raw):
    p = bytearray(raw)
    t, pg, black, a = poses(p)
    ch = decode(p)
    tiles = ch[pg, t % 64]
    f = fields(p)
    sel = (~black).any(0) & (f > 0).any((0, 1))
    sel[:11] = False
    coords = np.argwhere(sel)
    masks = f[:, :, sel]

    def put(b, addr, data):
        n = pos(b, addr)
        p[n : n + len(data)] = data

    ids = iter(free)

    def put_tile(z):
        i = next(ids)
        d = np.packbits(np.vstack([z & 1, (z >> 1) & 1]), axis=1)
        put(64 + 12 // 8, (12 % 8) * 1024 + (i - 128) * 16, d.tobytes())
        return i

    # 泡は上下左右の反転を共有。輪郭はBGそのもの。配色は同じ輪郭の多数決。
    counts = Counter(masks.flatten())
    colors = {}
    keys = {}
    for v in sorted(set(counts) - {0}):
        z = ch[125, v - 192]
        assert set(np.unique(z)) <= {0, 1, 3}
        variants = [z, z[:, ::-1], z[::-1], z[::-1, ::-1]]
        flip = min(range(4), key=lambda i: (variants[i] > 0).tobytes())
        z = variants[flip]
        key = (z > 0).tobytes()
        keys[v] = key, flip * 64
        score = colors.setdefault(key, np.zeros((8, 8), int))
        score += np.where(z == 3, 1, np.where(z == 1, -1, 0)) * counts[v]
    sprites = {
        k: put_tile(
            np.where(np.frombuffer(k, "?").reshape(8, 8), np.where(score >= 0, 3, 2), 0)
        )
        for k, score in colors.items()
    }
    ids1 = bytearray(64)
    flags = bytearray(64)
    for v, (k, flip) in keys.items():
        ids1[v - 192] = sprites[k]
        flags[v - 192] = flip | 0x21
    # 顎下の赤い肉は尻尾と同じ色で固定。動的属性の他の3区画は保持。
    p[pos(4, 0x8668) + 29] |= 2
    for k, (_, bank, addr, z) in enumerate(list(tables(p))[:157]):
        if z.startswith(bytes.fromhex("a9238d0620a9dd8d0620a9")):
            p[pos(bank, addr) + 11] |= 2
    # 目玉は元の補助スプライトと同じ範囲をマスク化。尾が覆わない部分は
    # 属性1,3のどちらも同じ青になる色番号2を使う。顎側の先端の白化は赤に寄せる。
    glass = np.zeros((240, 256), bool)
    for i, x, y in [
        (247, 183, 97),
        (248, 183, 105),
        (215, 178, 96),
        (217, 178, 104),
        (216, 186, 96),
    ]:
        glass[y : y + 8, x : x + 8] |= ch[13, i - 192] > 0
    seg = np.frombuffer(p, "u1", 157 * 38, pos(58, 0)).reshape(157, 19, 2).astype(int)
    mode = np.frombuffer(p, "u1", 157, pos(4, 0)).astype(int)
    for y, x in [(12, 22), (12, 23), (13, 22), (13, 23), (8, 19), (9, 18), (9, 19)]:
        base = tiles[0, y, x]
        for page, idx in set(zip(pg[:, y, x], t[:, y, x])):
            use = (pg == page) & (t == idx)
            keys = np.flatnonzero(use[:, y, x])
            assert int(use.sum()) == len(keys)
            z = ch[page, idx % 64].copy()
            if y < 10:
                z[(base != 3) & (z == 3)] = 1
            else:
                yy, xx = np.indices((8, 8))
                sx, sy = seg[mode[keys]].reshape(-1, 2).T
                dist = (xx + 8 * x - sx[:, None, None]) ** 2 + (
                    yy + 8 * y - 16 - sy[:, None, None]
                ) ** 2
                covered = (dist.reshape(len(keys), 19, 8, 8).min(axis=1) <= 22).all(
                    axis=0
                )
                iris = glass[8 * y : 8 * y + 8, 8 * x : 8 * x + 8] & (base != 0)
                z[iris & ~covered] = 2
                z[iris & covered] = 3
            pflat = 524304 + int(page) * 1024 + int(idx % 64) * 16
            p[pflat : pflat + 16] = np.packbits(
                np.vstack([z & 1, z >> 1]), axis=1
            ).tobytes()
    # 右の縁は従来の2枚を前面へ。先端が右まで届く姿勢だけ背面に戻す。
    assert p[pos(29, 0x8760) : pos(29, 0x8760) + 2] == bytes.fromhex("2907")
    p[pos(29, 0x8761)] = 2
    p[pos(29, 0x8D61) + 7 : pos(29, 0x8D61) + 9] = bytes([2, 2])
    # 変色する属性区画のうち、全姿勢で動かない明部だけを抽出する。
    patches = []
    for y, x in [(22, 14), (24, 16), (24, 18)]:
        pal = (a[:, y // 4 * 8 + x // 4] >> ((x & 2) + 2 * (y & 2))) & 3
        assert set(pal) == {1, 3}
        for j in (y, y + 1):
            for i in (x, x + 1):
                fixed = (tiles[:, j, i] == 3).all(0)
                if fixed.any():
                    patches.append(
                        (
                            int(fixed.sum()),
                            pal == 3,
                            bytes([j * 8 - 1, put_tile(fixed.astype("u1") * 3), i * 8]),
                        )
                    )
    patches.sort(key=lambda x: -x[0])
    print("CHR", len(sprites), len(patches), sum(r[0] for r in patches))
    marks = bytearray([0])
    gloss = []
    for j in range(157):
        row = (
            b"".join(data for _, active, data in patches if active[(j + 1) % 157])
            + b"\0"
        )
        if row not in marks:
            marks += row
        gloss.append(marks.index(row))
    assert len(marks) < 256
    # 同じ位置に尻尾が乗る姿勢をまとめて候補順を共有する。
    # 平均で28画素を超える隙間があるセルを優先し、同条件なら下から補う。
    groups = {}
    for k in range(157):
        groups.setdefault(black[k, sel].tobytes(), []).append(k)
    rows = []
    for j in range(157):
        k = (j + 1) % 157
        active = np.flatnonzero(~black[k, sel])
        group = groups[black[k, sel].tobytes()]
        coverage = np.count_nonzero(tiles[group][:, sel], axis=(2, 3)).mean(0)
        row = sorted(active, key=lambda i: (coverage[i] >= 36, -coords[i, 0]))
        rows.append(bytes(map(int, row)) + b"\xff")

    def pool(strings):
        data = bytearray()
        for row in sorted(set(strings), key=lambda z: (-len(z), z)):
            if row not in data:
                data += row
        return data

    lists = pool(rows)
    sources = [(0, b"")]
    mapping = []
    for r in masks.transpose(0, 2, 1).reshape(-1, 122):
        seq = r.tobytes()
        item = (
            (len(seq) - len(seq.lstrip(b"\0")), seq.strip(b"\0"))
            if r.any()
            else sources[0]
        )
        if item not in sources:
            sources.append(item)
        mapping.append(sources.index(item))
    streams = pool(row for _, row in sources)
    print(len(lists), len(sources), len(streams), len(marks))
    code = []

    def emit(name, vals):
        code.append(name + ":")
        for i in range(0, len(vals), 24):
            code.append(".byte " + ",".join(map(str, vals[i : i + 24])))

    def ptr(label, target, offsets):
        for symbol, end in [("<", "L"), (">", "H")]:
            emit(label + end, [f"{symbol}({target}+{i})" for i in offsets])

    # 今回表示するのは次のNMIの姿勢。尾の先端のくぼみは中心から左4・上2。
    tip = put_tile(
        np.array(
            [
                [int(i) for i in row]
                for row in (
                    "00033000",
                    "03333300",
                    "03111330",
                    "31111330",
                    "31111300",
                    "31111300",
                    "03333000",
                    "00330000",
                )
            ],
            "u1",
        )
    )
    code.append(f"tip = {tip}")
    tips = seg[np.roll(mode, -1), -1]
    emit("tipX", tips[:, 0] - 5)
    emit("tipY", tips[:, 1] + 11)
    assert not any(gloss[22:128])
    emit("gloss", gloss[:22])
    emit("late", gloss[128:])
    emit("marks", marks)
    ptr("list", "lists", [lists.index(s) for s in rows])
    emit("lists", lists)
    emit("paths", [f"{s}(mapdata+{i * len(coords)})" for s in "<>" for i in range(5)])
    emit("mapdata", mapping)
    emit("first", [i for i, _ in sources])
    emit("length", [len(s) for _, s in sources])
    ptr("stream", "streams", [streams.index(s) for _, s in sources])
    emit("streams", streams)
    emit("xpos", coords[:, 1] * 8)
    emit("ypos", coords[:, 0] * 8 - 1)
    emit("tile", ids1)
    emit("attr", flags)
    Path("patch39.inc").write_text("\n".join(code) + "\n", "ascii")
    data = asm("patch39", (src / "patch.s").read_text("utf8"), 0x8000)
    print("bank42", len(data))
    assert len(data) <= 8192 and p[pos(42, 0) : pos(43, 0)] == bytes([255]) * 8192
    put(42, 0x8000, data)
    assert p[pos(1, 0xAC0B) : pos(1, 0xAC12)] == bytes.fromhex("a90085018d0180")
    assert p[pos(1, 0xA80E) : pos(1, 0xA811)] == bytes.fromhex("4c008e")
    # $a811 は旧版の泡座標更新の跡。バンク57の $8e00 に移動済み。
    put(1, 0xAC0B, bytes.fromhex("4c11a8"))
    put(1, 0xA811, bytes.fromhex("a92a 8501 8d0180 200080 a900 8501 8d0180 4c12ac"))
    assert len(p) == 786448 and p[:16] == raw[:16]
    return p


if __name__ == "__main__":
    for tag, sha in bases.items():
        raw = Path("b38" + tag + ".nes").read_bytes()
        assert hashlib.sha256(raw).hexdigest() == sha
        rom = build(raw)
        Path("b39" + tag + ".nes").write_bytes(rom)
        print(tag, hashlib.sha256(rom).hexdigest())
