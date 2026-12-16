.segment "CODE"
.org $872e
 ; 8列のうち、砲台・敵の内側4～11に入るビットをまとめて検査。
 lda $b3
 sec
 sbc $ba
 clc
 adc #3
 cmp #15
 bcs miss
 tay
 lda mask,y
 sta $b6
 ldy $b9
 lda $8978,y
 sta $b1
 lda $89b8,y
 sta $b2
 ldy #0
loop:
 tya
 clc
 adc $b4
 sec
 sbc $bb
 cmp #4
 bcc next
 cmp #12
 bcs next
 lda ($b1),y
 and $b6
 bne hit
next:
 iny
 cpy #8
 bne loop
miss:
 clc
 rts
hit:
 sec
 rts
mask:
 .byte $80,$c0,$e0,$f0,$f8,$fc,$fe,$ff,$7f,$3f,$1f,$0f,$07,$03,$01
