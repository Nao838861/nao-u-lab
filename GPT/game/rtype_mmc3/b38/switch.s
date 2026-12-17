.segment "CODE"
.org $df71
 lda #32
 sta $01
 sta $8001
 jsr $858f
 jmp $df98
.res $df80-*, $ea
; 波動砲。チャージ光とは別に実行する。
 ldx $3c
 ldy #3
again:
 sty $8e
 jmp $b5f8
.res $df8a-*, $ea
 jsr $b5b4
 jmp $df80
.res $df90-*, $ea
 lda #$eb
 sta $0201
 lda #1
 rts
.res $df98-*, $ea
 lda #44
 sta $01
 sta $8001
 rts
