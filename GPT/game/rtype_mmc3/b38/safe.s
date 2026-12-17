.segment "CODE"
.org $8b3e
 cpx #$ad
 bcc :+
 jmp $ce47
: lda $8960,y
 sta $7e
 lda $896c,y
 sta $7f
 jmp ($7e)
.res $8b54-*, $ea
; ビット。2個目でも同じ姿勢番号を使う。
 sty $82
.res $8b56-*, $ea
 ldy $82
 cpx #$e9
 bcs slow
 lda $827d,y
 sta $7e
 lda $8285,y
 sta $7f
 jmp ($7e)
slow:
 lda low,y
 sta $7e
 lda high,y
 sta $7f
 jmp $ddff
low: .byte $f5,$06,$17,$28,$39,$4a,$5b,$6c
high: .byte $81,$82,$82,$82,$82,$82,$82,$82
