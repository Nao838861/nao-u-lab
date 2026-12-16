"""B33の対空レーザーの弧を整え、道中のBG差分転送を短縮する。"""

import hashlib
from pathlib import Path

import numpy as np

BASES = {
    "laser": "d6632c73be2f540d4c2b682ac71e1de9c16759410aa4b7ec661a4a87986b14fb",
    "uniform": "9f04be4b940d5945dcee9fc9f695c8991e3f874aac6eba9368639c2c059df6f9",
}
START = 16 + 512 * 1024 + 255 * 1024


def entries(p, n):
    # バンク3の32コマ。各エントリは相対X、相対Y、BGタイル番号。
    j = 16 + 3 * 8192 + p[30395 + n] + 256 * p[30427 + n] - 0x8000
    while p[j] != 255:
        assert 27144 <= j < 28921 and 2 <= p[j + 2] <= 40
        yield j
        j += 3


def smooth():
    # 1行ずつ、着色するドットのX座標を列挙。2は青、3は赤。
    s = np.zeros((41, 8, 8), "u1")

    def lines(t, c, pat):
        for y, cols in enumerate(pat):
            for x in cols:
                s[t, y, int(x)] = c

    # 小さい弧は中心を画素の間に置き、上下で色を交換。
    for t, c in [(22, 2), (17, 3)]:
        lines(t, c, ["", "", "", "", "567", "234567", "01234", "01"])
    for t, c in [(24, 2), (13, 3)]:
        lines(t, c, ["", "", "", "", "012", "012345", "34567", "67"])
    for a, t in [(22, 19), (17, 15), (24, 20), (13, 11)]:
        s[t] = np.where(s[a, ::-1], 5 - s[a, ::-1], 0)
    # 交点では中央の青い線を2ドット幅に保つ。
    lines(16, 3, ["01", "12", "23", "2"])
    lines(16, 2, ["67", "56", "45", "345", "34", "34", "34", "34"])
    s[36] = s[16, :, ::-1]
    s[23] = s[16, ::-1, ::-1]
    # 12は端の余分な点を消すために透明にしておく。
    lines(10, 2, ["", "", "", "", "", "", "", "0"])
    lines(34, 3, ["", "", "", "", "", "", "", "7"])
    lines(32, 2, ["0"])
    lines(32, 3, ["7"])
    lines(40, 3, ["0"])
    lines(40, 2, ["7"])
    lines(38, 3, ["", "", "", "", "", "", "", "0"])
    lines(38, 2, ["", "", "", "", "", "", "", "7"])
    # 伸び始め
    lines(6, 2, ["12", "12", "23", "23", "23", "34", "34", "34"])
    lines(8, 3, ["01", "12", "12", "23", "23", "34", "34", "34"])
    s[7] = s[6, ::-1]
    s[7, 1:] = np.where(s[7, 1:], 3, 0)
    s[9][s[8, ::-1] != 0] = 2
    s[8, -1] = s[6, -1]
    lines(2, 2, ["23", "23", "34"])
    lines(3, 3, ["", "", "", "", "", "", "23", "23"])
    # 最初の大きい弧
    lines(27, 2, ["", "", "4567", "1234567", "0123", "0"])
    lines(35, 2, ["", "", "", "", "7", "567", "456", "34"])
    lines(33, 2, ["23", "12", "01", "01", "0"])
    lines(30, 2, ["45", "56", "67", "67", "7"])
    lines(4, 2, ["", "", "", "0", "01", "01", "12", "12"])
    lines(18, 2, ["12", "12", "23", "234", "34", "34", "34", "34"])
    lines(18, 3, ["67", "56", "45", "5"])
    lines(14, 2, ["34", "34", "34", "34", "45", "45", "56", "67"])
    lines(14, 3, ["", "", "", "", "23", "23", "12", "12"])
    for p, t in [(27, 21), (35, 39)]:
        s[t] = s[p, :, ::-1]
    for p, t in [(27, 26), (21, 29), (35, 28), (39, 37), (33, 31), (30, 25), (4, 5)]:
        s[t] = np.where(s[p, ::-1], 3, 0)
    return s


def adjust(n, x, y, t, pose):
    # 左端で、別の弧の途中を使ったために枝分かれする部分だけ透明にする。
    if x == 0 and ((t == 25 and n not in (15, 16)) or t in (30, 3, 2, 35, 28)):
        return 12
    if (n == 1 and t in (2, 3)) or (n == 4 and t == 2):
        return 12
    if t == 34:
        return 12
    if t == 10:
        # 角の1ドットは隣の弧に合わせる。先にある次の弧の色を混ぜない。
        if (x + 1, y, 17) in pose:
            return 34
        if (
            (x - 1, y, 24) in pose
            or (x - 1, y, 14) in pose
            or ((x - 1, y, 23) in pose and (x, y + 1, 19) in pose)
        ):
            return 10
        return 12
    return t


DRAW = {12: 0x9430, 34: 0x96B0}


def program(p, n):
    # B33 は配置表を展開したコードを実行。音楽データと同じバンクなのでポインタからたどる。
    base = 16 + 8192 * (42 + n // 4)
    ptr = base + 0x30 + (n % 4) * 2
    pc = base + int.from_bytes(p[ptr : ptr + 2], "little") - 0x8000
    for j in entries(p, n):
        assert (p[pc + 4], p[pc + 18], p[pc + 31]) == tuple(p[j : j + 3])
        assert p[pc + 29 : pc + 33] == bytes([0xA8, 0xA9, p[j + 2], 0x20])
        yield pc
        pc += 35
    assert p[pc] == 0x60


def fast_cells(p, d, base, n, pose):
    # 地形・敵と重ならない場合はX/Y/絵をまとめて出力する別ルーチンを通る。
    ptr = base + 0x38 + 2 * (n % 4)
    pc = base + int.from_bytes(p[ptr : ptr + 2], "little") - 0x8000

    def stores(ts):
        out = bytearray()
        for t in sorted(set(ts)):
            out.extend((0xA9, t))
            for i, v in enumerate(ts):
                if v == t:
                    out.extend((0x9D, 0xC6 + i, 0x62))
        return out

    old = stores([t for x, y, t in pose])
    new = stores([adjust(n, x, y, t, pose) for x, y, t in pose])
    tail = bytes([0x8A, 0x18, 0x69, len(pose), 0x85, 0xC8, 0x60])
    j = p.index(old + tail, pc, pc + 512)
    xy = p[pc:j]
    assert (
        xy.startswith(bytes.fromhex("a5 d3 18 69"))
        and xy.count(bytes.fromhex("a5 d2 18 69")) == 1
    )
    # 一括経路はXが0～25、Yが10～19の範囲。座標に足す最大値は6。
    # ADC後のキャリーは常に0。後続のCLCを2個省き、6、7コマ目の追加のLDAを収める。
    xy = xy.replace(bytes.fromhex("a5 d2 18 69"), bytes.fromhex("a5 d2 69"))
    code = xy + new + tail[:1] + tail[2:]
    assert len(code) <= j + len(old + tail) - pc
    d[pc : j + len(old + tail)] = code.ljust(j + len(old + tail) - pc, b"\xff")


def queue(d):
    # 道中のBG差分転送。旧処理はYを退避し、高位アドレスを得るために
    # Y=$80|行に変更してから復元していた。Xには既に同じ行がある。
    # $7FA0 + $80 + 行 = $8020 + 行。Yは列のまま次のセルへ渡す。
    base = 16 + 40 * 8192 - 0x8000
    pos = base + 0x9ECB
    assert d[pos : pos + 7] == bytes.fromhex("84 da 20 30 9f a4 da")
    code = bytes.fromhex("""
 b9 00 9c 1d 20 80 85 d7
 bd 00 80 19 00 9d a6 d5 9d 00 71
 a5 d7 9d 00 70 a5 d6 09 c0 9d 00 72
 e6 d5 4c d2 9e
 """)
    start = base + 0x9FD3
    assert d[start : start + len(code)] == bytes([255]) * len(code)
    d[start : start + len(code)] = code
    d[pos : pos + 7] = bytes.fromhex("4c d3 9f ff ff ff ff")


def build(p):
    d = bytearray(p)
    queue(d)
    s = smooth()[2:41]
    d[START + 32 : START + 41 * 16] = np.packbits(
        np.stack([s & 1, s >> 1], axis=1)
    ).tobytes()
    for n in range(32):
        slots = list(entries(p, n))
        pose = [tuple(p[j : j + 3]) for j in slots]
        base = 16 + 8192 * (42 + n // 4)
        fast_cells(p, d, base, n, pose)
        for pc, (x, y, t) in zip(program(p, n), pose, strict=True):
            tile = adjust(n, x, y, t, pose)
            if t == tile:
                continue
            # $B8/$B9は従来の当たり判定用。$62C6,Xへの書き込みだけを定数化。
            src = p[base + 64 : base + 124]
            assert (
                src[:2] == b"\x85\xb8"
                and src[26:31] == bytes.fromhex("a5 b8 9d c6 62")
                and src[-1] == 0x60
            )
            code = src[:26] + bytes([0xA9, tile]) + src[28:]
            dest = DRAW[tile]
            pos = base + dest - 0x8000
            assert p[pos : pos + len(code)] == bytes([255]) * len(code)
            assert p[pc + 33 : pc + 35] == bytes.fromhex("40 80")
            d[pos : pos + len(code)] = code
            d[pc + 33 : pc + 35] = dest.to_bytes(2, "little")
    assert len(d) == len(p) == 786448
    return d


if __name__ == "__main__":
    for tag, sha in BASES.items():
        p = Path(f"b33{tag}.nes").read_bytes()
        if hashlib.sha256(p).hexdigest() != sha:
            raise ValueError(tag)
        d = build(p)
        Path(f"b34{tag}.nes").write_bytes(d)
        print(tag, hashlib.sha256(d).hexdigest())
