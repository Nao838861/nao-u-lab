.segment "CODE"
.org $8448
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
 tax
 bne inside
 lda $1a
 and #7
 bne next
inside:
 adc $1c
 tax
 sty $d8
 tya
 adc #12
 tay
 lda ($bf),y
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
 sta $b9
 inc $c8
 lda $37
 bne collision
 ldy $cd
 cpy #10
 bcc turret
 cpy #20
 bcc collision
 cpy #23
 bcs collision
turret:
 jsr $9227
collision:
 ldx $cd
 ldy $b0
 lda $63ae,y
 and $63ce,x
 beq back
 jsr $86cf
back:
 ldy $d8
next:
 iny
 cpy $c1
 bcc loop
 rts
