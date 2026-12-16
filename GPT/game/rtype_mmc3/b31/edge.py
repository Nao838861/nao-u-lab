"""壁との境界にあるBGパレット不一致のセルに、背面で反射の線を補う。"""

import subprocess
from pathlib import Path

import numpy as np

src = Path(__file__).resolve().parent


def asm(name, s, addr):
    Path(name + ".s").write_text(s, "utf8")
    Path(name + ".cfg").write_text(
        f"MEMORY {{ ROM: start=${addr:04x}, size=$2000, file=%O; }}\nSEGMENTS {{ CODE: load=ROM,type=ro; }}\n",
        "ascii",
    )
    subprocess.run(["ca65", name + ".s", "-o", name + ".o"], check=True)
    subprocess.run(
        ["ld65", "-C", name + ".cfg", name + ".o", "-o", name + ".bin"], check=True
    )
    return Path(name + ".bin").read_bytes()


def install(p, black, read, put):
    # 左の静止地形、右の可動地形。画面の手前にある壁と尻尾の色は保持。
    left = np.frombuffer(read(p, 4, 0x9000, 960), "u1").reshape(30, 32)
    lmask = np.zeros((30, 32), bool)
    rmask = black.any(axis=0)
    for y in (4, 5, 6, 7, 22, 23, 24, 25):
        lmask[y] = True
        rmask[y, :21] = True

    def packed(m):
        rowids = read(p, 60, 0x83A4, 22)
        out = bytearray(80)
        for y, j in enumerate(rowids, 4):
            out[j : j + 4] = np.packbits(m[y], bitorder="little").tobytes()
        return bytes(out)

    assert left[22, 30] == 192
    # 分岐先は左右から共用。既存キャラより後、背景より奥に置く。
    for b, addr in [(60, 0x9C48), (61, 0x9A40)]:

        def write(a, z, bank=b):
            assert read(p, bank, a, len(z)) == b"\xff" * len(z)
            put(p, bank, a, z)

        write(addr, packed(rmask) + packed(lmask))
        code = asm(
            "patch",
            f"""
.segment "CODE"
.org $9ed0
 lda ${addr:04x},y
 jmp allowed
.org $9ed6
 lda ${addr + 80:04x},y
allowed:
 and $da
 beq skip
 lda $3c
 cmp #252
 bcs skip
 txa
 pha
 ldx $3c
 ldy $d9
 lda $1a
 and #7
 sta $da
 lda $6206,y
 asl
 asl
 asl
 sec
 sbc $da
 bcc done
 cmp #2
 bcc done
 sbc #2
 sta $203,x
 lda $6266,y
 asl
 asl
 asl
 sec
 sbc #1
 sta $200,x
 lda $62c6,y
 clc
 adc #21
 sta $201,x
 lda #$23
 sta $202,x
 inx
 inx
 inx
 inx
 stx $3c
done:
 pla
 tax
skip:
 rts
""",
            0x9ED0,
        )
        assert len(code) <= 86
        write(0x9ED0, code)
        write(0x9F26, bytes((n * 32 - 1) & 255 for n in range(26)))
    # 2つの呼び出し元はB25と一致することを先に確認。
    for name, addr, limit in [("beam", 0x8000, 0x160), ("lock", 0xA500, 0xF3)]:
        s = (src.parent / "b25" / (name + ".s")).read_text("utf8")
        banks = (60, 61) if name == "beam" else (1,)
        old = asm(name, s, addr)
        assert all(read(p, b, addr, len(old)) == old for b in banks)
        if name == "beam":
            s = s.replace(
                " cmp #62\n bcc ink\nearly: jmp skip", " bcs ink\nearly: jmp skip"
            )
            s = s.replace(
                " and $da\n beq resume\n ldy $d7",
                " and $da\n bne rightok\n jsr $9ed0\n jmp resume\nrightok:\n ldy $d7",
            )
            s = s.replace(
                " and $da\n beq resume\n lda $d7",
                " and $da\n bne leftok\n jsr $9ed6\n jmp resume\nleftok:\n lda $d7",
            )
            s = s.replace(" cpy #0\n beq old\n jmp loop", " tya\n beq old\n jmp loop")
            s = s.replace(" lda $7500,y\n tax", " ldx $7500,y").replace(
                " lda $d6\n and #127\n sec", " lda $d6\n sec"
            )
            s = s.replace(" cmp #59\n bcc early\n bcs ink", " cmp #59\n bcs ink")
        else:
            s = s.replace(" cmp #62\n bcs loop\n", "")
            # 固定後の列166～197は全て4..25行の範囲。候補生成時に制限済み。
            assert (
                min(read(p, 3, 0x94AB + 166, 32)) >= 4
                and max(read(p, 3, 0x95AB + 166, 32)) <= 26
            )
            s = s.replace(" cpx #4\n bcc loop\n cpx #26\n bcs loop\n", "")
            s = s.replace(
                " and $da\n beq resume",
                " and $da\n bne on\n jsr $9ed0\n jmp resume\non:",
            )
            s = s.replace(
                " lda $81b8,x\n clc\n adc $6206,y\n clc\n adc #31",
                " lda $9f26,x\n clc\n adc $6206,y",
            )
        z = asm(name, s, addr)
        print(name, len(z))
        assert len(z) <= limit
        for b in banks:
            put(p, b, addr, z)
