"""B31に生存時だけ見える砲台の台座を戻す。"""

import hashlib
import sys
from pathlib import Path

src = Path(__file__).resolve().parent
sys.path.insert(0, str(src.parent / "b31"))
from edge import asm


def at(b, a):
    return 16 + 8192 * b + (a & 8191)


def build(tag, out):
    p = bytearray(Path(tag + ".nes").read_bytes())
    base = Path("b24.nes").read_bytes()
    assert (
        hashlib.sha256(base).hexdigest()
        == "bca1373f1f0ccfc03b94022951bdea3b4cfbaf18f4da0afd407c0b395ff6eb2b"
    )
    assert hashlib.sha256(p).hexdigest() in (
        "4f0b728e627db6831f826546825e976b27a37ab9e055cd3e102c6a35ac63e45e",
        "20aa8186033b59151f9bbd6c035a40da924d6fdb18ef91900c5c0bbc617cb933",
    )
    pages = p[at(1, 0xA8CB) : at(1, 0xA8CB) + 30]

    def cell(x, y):
        return 16 + p[16 + 0x248 + x] + 256 * (p[16 + 0x310 + x] - 128) + y

    def addr(y, t):
        return 524304 + pages[y] * 1024 + 16 * (t % 64)

    def gfx(rom, y, t):
        a = addr(y, t)
        return bytes(rom[a : a + 16])

    def replace(x, y, t):
        # 初期NTとスクロール途中の列転送を同じタイルにする。
        b = at(50 + x // 32, 0)
        i = b + 32 + (x % 32) * 2
        j = b + int.from_bytes(p[i : i + 2], "little") - 0x8000 + 11 + 5 * y
        a = cell(x, y)
        assert p[j] == p[a] and p[j + 1 : j + 4] == bytes.fromhex("8d0720")
        assert p[at(40, y * 256 + x)] == 255
        p[j] = p[a] = t

    # 各砲台は2列以内。先頭の床砲台はB30でも下絵を変更していない。
    boxes = [
        None,
        (38, 4),
        (41, 4),
        (70, 5),
        (73, 5),
        (76, 4),
        (78, 4),
        (81, 4),
        (84, 4),
        (86, 4),
        (89, 4),
        (97, 7),
        (97, 21),
        (100, 7),
        (100, 21),
        (124, 4),
        (126, 4),
        (129, 4),
        (132, 4),
        (134, 5),
        (137, 5),
    ]
    cells = {
        (x + i, y + j)
        for box in boxes[1:]
        for x, y in [box]
        for i in range(2)
        for j in range(1 if y == 4 else 2)
    }
    old = bytes(p)
    replacements = {}
    for y in sorted({v for _, v in cells}):
        xs = sorted(x for x, v in cells if v == y)
        # 同じCHRページを読む他の列と隣接行、レーザー復元用の絵は保護する。
        used = {
            p[cell(x, j)] % 64
            for j in range(2, 28)
            if pages[j] == pages[y]
            for x in range(200)
            if (x, j) not in cells and p[cell(x, j)] < 192
        }
        free = sorted(set(range(64)) - used)

        def find(t, data, exact=True, *, y=y, used=used, free=free):
            k = next((i for i in sorted(used) if gfx(p, y, i) == data), None)
            if k is None and free:
                k = t % 64 if t % 64 in free else free[0]
                free.remove(k)
                used.add(k)
                a = addr(y, k)
                p[a : a + 16] = data
            if k is None:
                assert not exact and y == 4
                # 第4行は空きが少ない。撃破後の黒い配線だけを近い既存絵に寄せる。
                k = min(
                    (i for i in sorted(used) if not any(gfx(p, y, i)[8:])),
                    key=lambda i: sum(
                        (a ^ b).bit_count() for a, b in zip(data, gfx(p, y, i))
                    ),
                )
            return (t & 192) + k

        for x in xs:
            t = old[cell(x, y)]
            original = base[cell(x, y)]
            assert t < 192 and original // 64 == t // 64
            data = gfx(base, y, original)
            replace(x, y, find(original, data))
        for x in xs:
            t = old[cell(x, y)]
            replacements[x, y] = find(t, gfx(old, y, t), False)
    for x in range(200):
        for y in range(2, 28):
            if p[cell(x, y)] >= 192:
                continue
            expected = base if (x, y) in cells else old
            assert gfx(p, y, p[cell(x, y)]) == gfx(expected, y, expected[cell(x, y)]), (
                x,
                y,
            )

    def patch(bank, a, code, expected):
        i = at(bank, a)
        assert len(code) <= len(expected) and p[i : i + len(expected)] == expected
        p[i : i + len(code)] = code

    # 旧列読み出し処理はB10で$aba2へ移動済み。$adc6の分岐と$ade6以降は保持。
    hook = asm(
        "basekill",
        """
.segment "CODE"
.org $adc9
init:
 lda #0
 sta $76f8
 jmp $d310
kill:
 txa
 beq done
 ldx $76f8
 sta $72d0,x
 inc $76f8
 tax
done:
 lda #12
 sta $61a3,x
 rts
""",
        0xADC9,
    )
    patch(
        1,
        0xADC9,
        hook,
        bytes.fromhex("018d018020009ea90385018d018020eb96a90085018d01804c11bf"),
    )
    patch(1, 0xA9A8, bytes.fromhex("20c9ad"), bytes.fromhex("2010d3"))
    patch(1, 0xADC0, bytes.fromhex("4cd1ad"), bytes.fromhex("a90c9d"))
    dispatch = asm(
        "dispatch",
        """
.segment "CODE"
.org $d2c1
 lda $76ff
 ora $76f8
 beq restore
run:
 lda #41
 sta $8001
 jsr $800c
restore:
 lda #0
 sta $8001
 lda #$80
 sta $8000
 jmp $dd60
""",
        0xD2C1,
    )
    # JSR・RTSを末尾ジャンプに集約。転送なしでもバンク0復帰の6サイクルを
    # 通して、消去待ちのないときのNMIをレーザーの有無によらずB31に合わせる。
    before = bytes.fromhex(
        "2038b0eaea2060dda906e0fcd002a9028d0180a9818d0080a51cc960a9089002a90a4c90bf"
    )
    patch(
        1, 0xAC70, bytes.fromhex("2038b02400") + before[8:] + bytes([234]) * 3, before
    )
    patch(
        62,
        0xD2C1,
        dispatch,
        bytes.fromhex("adff76f00da9298d0180200080a9008d0180a9808d008060eaeaeaeaeaeaea"),
    )
    # 1回のVBlankにつき最大1基。列転送や長いレーザー転送に重ねない。
    clear = asm(
        "clearpad",
        """
.segment "CODE"
.org $800c
 ldx $76f8
 bne pending
 jmp ($76fa)
pending:
 lda $0e
 bne laser
 lda $76ff
 cmp #49
 bcs laser
 dex
 stx $76f8
 ldy $72d0,x
 lda #$88
 sta $2000
 lda $87b0,y
 sta $2006
 lda $87d0,y
 sta $2006
 lda $87f0,y
 sta $2007
 lda $8810,y
 sta $2007
 lda $8830,y
 beq laser
 sta $2006
 lda $8850,y
 sta $2006
 lda $8870,y
 sta $2007
 lda $8890,y
 sta $2007
laser:
 lda $76ff
 beq end
 jmp ($76fa)
end:
 rts
""",
        0x800C,
    )
    patch(41, 0x800C, clear, bytes([255]) * 244)
    rows = [[0] * 8]
    for x, y in boxes[1:]:
        assert x % 32 != 31
        row = []
        for j in [y, y + 1]:
            if (x, j) not in cells:
                row.extend([0] * 4)
                continue
            a = 0x2000 + ((x & 32) << 5) + 32 * j + (x % 32)
            row.extend([a >> 8, a & 255, replacements[x, j], replacements[x + 1, j]])
        rows.append(row)
    for i, col in enumerate(zip(*rows)):
        patch(41, 0x87B0 + 32 * i, bytes(col), bytes([255]) * len(col))
    assert p[at(10, 0) : at(11, 0)] == b"\xff" * 8192
    Path(out + ".nes").write_bytes(p)
    print(out, hashlib.sha256(p).hexdigest())


if __name__ == "__main__":
    build("b31laser", "b32laser")
    build("b31std", "b32std")
