.segment "CODE"
.org $8458
; Same order as the original circular buffer, including the X-only count.
 ldy #0
loop:
 lda ($bf),y
 sec
 sbc $c2
 bcc next
 cmp #32
 bcs next
 inc $6c05
 sta $cc
 ora #0
 bne inside
 lda $1a
 and #7
 bne next

inside:
 adc $1c
 tax
 sty $d8
 tya
 clc
 adc #12
 tay
 lda ($bf),y
 cmp #2
 bcc back
 cmp #28
 bcs back
 cmp $94ab,x
 bcc back
 cmp $95ab,x
 bcs back
 sta $cd
 txa
 and #31
 sta $b0
 ldx $c8
 cpx #96
 bcs back
 lda $cc
 sta $6206,x
 lda $cd
 sta $6266,x
 tya
 adc #12
 tay
 lda ($bf),y
 sta $62c6,x
 sta $b8
 inc $c8
 ldy $cd
 lda $37
 bne collision
 jsr $9216
collision:
 lda $b8
 sta $b9
 ldx $cd
 jsr $86c4
back:
 ldy $d8
next:
 iny
 cpy $c1
 bcc loop
 rts
