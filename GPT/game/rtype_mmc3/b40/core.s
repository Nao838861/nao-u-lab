.segment "CODE"
.org $9e1a
; $6cd9 の上位は次に出す姿勢、下位は転送済みの姿勢。
; 開閉と被弾を一緒に1更新遅らせ、MMC5の表示にそろえる。
 lda $6cd9
 lsr
 lsr
 lsr
 lsr
 tax
 lda $63f0
 cmp #4
 bcc :+
 ldy $3a
 beq :+
 clc
 adc #3
:
 asl
 asl
 asl
 asl
 ora index,x
 ldy $6cd9
 sta $6cd9
 tya
 and #15
 cmp index,x
 bne :+
 ldx $63f4
 rts
:
 txa
 asl
 asl
 asl
 asl
 tax
 bit $2002
 ; 右と下の静止タイル、反射レーザーの通る左下は転送しない。
 .repeat 3,row
 lda #>($21d7+32*row)
 sta $2006
 lda #<($21d7+32*row+(row=2))
 sta $2006
 .repeat 3-(row=2),col
 lda $9f00+row*4+col+(row=2),x
 sta $2007
 .endrepeat
 .endrepeat
 .repeat 2,row
 lda #$23
 sta $2006
 lda #($de+8*row)
 sta $2006
 lda $9f0c+row,x
 sta $2007
 .endrepeat
done:
 ldx $63f4
 rts
index:
 .byte 0,1,2,3,4,5,6,7,8,9
