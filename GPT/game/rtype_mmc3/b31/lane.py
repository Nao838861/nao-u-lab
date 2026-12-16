"""背景色が合わない道中のセルをスプライトで補う。反射の判定列は変えない。"""

from edge import asm, src


def install(p, read, put):
    old = (src.parent / "b26" / "road.s").read_text("utf8")
    v = asm("road", old, 0x9E00)
    assert v == read(p, 40, 0x9E00, len(v))
    # 反射は59～61のみ。BGを使える場合は従来の差分描画を優先。
    road = old.replace(
        " cmp #255\n beq skip\n sty $da",
        " cmp #255\n bne fits\nblocked:\n jsr $9a40\n jmp skip\nfits:\n sty $da",
    )
    road = road.replace(" lda $80c0,x\n beq skip", " lda $80c0,x\n beq blocked")
    z = asm("road", road, 0x9E00)
    assert len(z) <= 512
    put(p, 40, 0x9E00, z)
    z = asm(
        "partial",
        """
.segment "CODE"
.org $9a40
 ldy $d9
 lda $62c6,y
 cmp #59
 bcc done
 ldx $3c
 cpx #252
 bcs done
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
 sta $0203,x
 lda $62c6,y
 adc #20
 sta $0201,x
 lda $dc
 asl
 asl
 asl
 sec
 sbc #1
 sta $0200,x
 lda #3
 sta $0202,x
 inx
 inx
 inx
 inx
 stx $3c
done:
 rts
""",
        0x9A40,
    )
    # 列参照を行わない行26の予約領域。
    assert read(p, 40, 0x80DA, 2) == bytes(2)
    assert read(p, 40, 0x9A40, len(z)) == b"\xff" * len(z)
    put(p, 40, 0x9A40, z)
    s = (src.parent / "b26" / "reflect.s").read_text("utf8")
    z = asm("reflect", s, 0x8458)
    assert read(p, 3, 0x8458, len(z)) == z
    # ワールド列は0～197。地形の上下限だけで既に2 <= y < 28が保証される。
    assert min(read(p, 3, 0x94AB, 198)) >= 2 and max(read(p, 3, 0x95AB, 198)) <= 28
    s = s.replace(" cmp #2\n bcc back\n cmp #28\n bcs back\n", "")
    s = s.replace(" ora #0\n", " tax\n").replace(
        " sty $d8\n tya\n clc\n", " sty $d8\n tya\n"
    )
    # $86c4の先頭と同じ判定を呼び出し側に展開し、該当しない場合のJSR/RTSを省く。
    assert read(p, 3, 0x86C4, 11) == bytes.fromhex("a4b0 b9ae63 3dce63 d001 60")
    s = s.replace(
        " jsr $86c4", " ldy $b0\n lda $63ae,y\n and $63ce,x\n beq back\n jsr $86cf"
    )
    s = s.replace(
        " ldy $cd\n lda $37\n bne collision", " lda $37\n bne collision\n ldy $cd"
    )
    code = asm("reflect", s, 0x8458)
    assert len(code) <= len(z)
    put(p, 3, 0x8458, code)
