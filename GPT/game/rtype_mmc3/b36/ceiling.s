.segment "CODE"
.org ORIGIN
 lda $d2
 cmp #10
 bcs normal
 ldy $d0
 cpy #123
 bcc normal
 cpy #139
 bcs normal
 ldx $c8
 stx $d8
 jsr dispatch
 lda $da
 and #3
 tax
 lda offsets,x
 sec
 sbc $d8
 sta $d6
 lda #$91
 sta $d7
 ldy $d8
loop:
 lda $6266,y
 cmp #10
 bcs next
 lda $6206,y
 adc $1c
 tax
 lda $adc6,x
 beq next
 tax
 lda $618d,x
 beq next
 lda $61a2,x
 bne next
 dex
 sty $cd
 lda ($d6),y
 sta $b8
 lda $6206,y
 clc
 adc $1c
 and #31
 sta $b0
 lda $6266,y
 tay
 jsr $924e
 ldy $cd
next:
 iny
 cpy $c8
 bcc loop
 rts
normal:
 jmp ORIGINAL
dispatch:
 jmp ($d6)
offsets:
 .byte $a8,$c0,$d8,$f0
