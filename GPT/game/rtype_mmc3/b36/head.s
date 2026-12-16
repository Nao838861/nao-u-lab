.segment "CODE"
.org $9e1a
 ; NMI。前回転送した姿勢と異なる時だけ4行を連続転送する。
 lda $63f0
 cmp $6cd9
 bne :+
 ldx $63f4
 rts
:
 sta $6cd9
 asl
 asl
 asl
 asl
 tax
 bit $2002
 .repeat 4, row
 lda #>($21d7+32*row)
 sta $2006
 lda #<($21d7+32*row)
 sta $2006
 .repeat 4, col
 lda $9f00+row*4+col,x
 sta $2007
 .endrepeat
 .endrepeat
skip:
 ldx $63f4
 rts
