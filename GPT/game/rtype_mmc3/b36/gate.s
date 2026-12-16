.segment "CODE"
.org $aaad
; スクロール停止前から背景と同じ基準で判定する。
 ldy $1c
 cpy #141
 bcc stage
 ; A は更新後の弾の右端。ボスの左端より手前ならバンク切替を省く。
 cmp $6cd8
 bcc store
 lda #58
 sta $01
 sta $8001
 jsr $9ad9
 lda #0
 sta $01
 sta $8001
 ldx $75
 bcs hit
store:
 lda $70
 sta $6145,x
 lda $37
 beq wall
 lda $6146,x
 cmp #57
 bcc wall
 cmp #181
 bcs wall
 tay
 lda $70
 sec
 sbc $6058
 clc
 adc #7
 cmp #31
 bcs skip
 tya
 jmp $d567
skip:
 jmp $d5df
hit:
 jmp $d5da
stage:
 jmp $bfc8
wall:
 jmp $d525
