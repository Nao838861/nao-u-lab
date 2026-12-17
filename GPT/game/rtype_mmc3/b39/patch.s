.segment "CODE"
.org $8000
; ボス戦のOAMを作り終えてから、残りだけを使う。$11は次のNMIで進む。
 ldx $3c
 cpx #252
 bcs done
 ldy $11
 lda $63f4
 beq accents
 cmp #121
 bcs accents
 lda $37
 beq accents
 lda $6cd0
 cmp #5
 bcs accents
 jsr fill
 ldy $11
accents:
 ; 目と顎を横切るときも尾の先の色を保つ。既存の着弾エフェクトが優先。
 cpx #252
 bcs done
 lda tipX,y
 clc
 adc $6cd1
 bcs lights
 sta $0203,x
 lda tipY,y
 sta $0200,x
 lda #tip
 sta $0201,x
 lda #3
 sta $0202,x
 inx
 inx
 inx
 inx
lights:
 cpy #22
 bcc early
 cpy #128
 bcc done
 lda late-128,y
 jmp ready
early:
 lda gloss,y
ready:
 beq done
 tay
copy:
 cpx #252
 bcs done
 lda marks,y
 beq done
 sta $0200,x
 lda marks+1,y
 sta $0201,x
 lda #1
 sta $0202,x
 lda marks+2,y
 clc
 adc $6cd1
 bcs off
 sta $0203,x
 inx
 inx
 inx
 inx
off:
 iny
 iny
 iny
 bne copy
done:
 stx $3c
 rts
; タイルごとに泡の軌道と経過更新から元の絵を引く。背景より背面。
fill:
 lda listL,y
 sta $db
 lda listH,y
 sta $dc
 ldy $6cd0
 lda paths,y
 sta $d0
 lda paths+5,y
 sta $d1
 ldy #0
loop:
 lda ($db),y
 bmi end
 sty $d2
 tay
 lda ($d0),y
 beq next
 tay
 lda $63f4
 sec
 sbc first,y
 cmp length,y
 bcs next
 sta $d6
 lda streamL,y
 sta $d7
 lda streamH,y
 sta $d8
 ldy $d6
 lda ($d7),y
 beq next
 tay
 lda tile-192,y
 sta $0201,x
 lda attr-192,y
 sta $0202,x
 ldy $d2
 lda ($db),y
 tay
 lda xpos,y
 sta $0203,x
 lda ypos,y
 sta $0200,x
 inx
 inx
 inx
 inx
 cpx #252
 bcs end
next:
 ldy $d2
 iny
 bne loop
end:
 rts
.include "patch39.inc"
