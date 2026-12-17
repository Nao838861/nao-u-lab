.segment "CODE"
.org $dd82
 lda $1f
 clc
 adc #8
 sta $0203
 lda $20
 sec
 sbc #5
 sta $0200
 jmp $df90
