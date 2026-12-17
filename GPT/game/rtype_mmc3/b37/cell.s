.segment "CODE"
; A=判定用タイル、X,Y=セルの相対座標。$d5 <= X < $d1。
; 右端を最後に調べると、通過時のC=0をY加算にも使える。
.macro cell draw
.local skip
 pha
 txa
 clc
 adc $d0
 cmp $d5
 bcc skip
 cmp $d1
 bcs skip
 tax
 tya
 adc $d2
 cmp $94ab,x
 bcc skip
 cmp $95ab,x
 bcs skip
 tay
 pla
 jmp draw
skip:
 pla
 rts
.endmacro
cell $8040
cell $9430
.if LOWER
 cell $96b0
.endif
