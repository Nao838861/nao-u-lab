.segment "CODE"
.org $8053
 ; 直前のCMP #26でC=0。列番号を衝突マスクと転送先で共用。
 lda $6206,y
 adc $de
 sta $db
 eor #32
 tay
 lda $8200,y
 sta $da
 lda $82c0,y
 ldy $d7
 cmp #128
 bcs prev
 ora $83a0,y
 tay
 lda ($d0),y
 and $da
 bne right
 jsr $9ed0
 jmp $80c6
right:
 ldy $d7
 bne tracked
prev:
 and #127
 ora $83a0,y
 tay
 lda $8160,y
 and $da
 bne left
 jsr $9ed6
 jmp $80c6
left:
 lda $d7
 ora #32
 sta $d7
 tay
tracked:
 lda $83c0,y
 sta $d3
 lda $81b8,y
 clc
 adc $db
 tay
 lda ($d2),y
 cmp $d6
 beq $80c6
 eor #128
 sta $da
 lda $d6
 sta ($d2),y
 cmp $da
 bne $8125
 tya
 sta $7400,x
 lda $d7
 sta $7500,x
 inx
