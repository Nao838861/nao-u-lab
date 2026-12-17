.segment "CODE"
.org $cdec
 ; スクロール停止($37)より先にボス部屋($06)へ入る。登場中も着弾を更新。
 lda $06
 beq stage
 lda $607c
 beq live
death:
 jsr $dd82
 sta $0202
 lda #4
 sta $3c
 bne boss
live:
 jsr $df8a
 jsr $dd2b
boss:
 jsr $a8ac
 jsr $b20a
 jsr $fdd9
 lda $606c
 beq done
 lda $6058
 sta $61ce
 lda #$77
 sta $61cf
 lda #$eb
 sta $61d0
 lda #1
 sta $61d1
 jmp $d363
done:
 rts
stage:
 lda #$86
 sta $00
 sta $8000
 lda #44
 sta $01
 sta $8001
 jsr $96b0
 lda #0
 sta $01
 sta $8001
 rts
.res $ce47-*, $ea
; 終盤の自機描画で空きが少ないときだけ1枚単位で上限を確認。
 lda #52
 jsr $df9a
 jsr $9bca
 lda #29
 jmp $df9a
.res $ce54-*, $ea
; 反射と対空の短い区間を含む道中の自機・フォース。リングは別途。
 lda #29
 sta $01
 sta $8001
 jsr $8a00
 jmp $df98
.res $ce61-*, $ea
 lda #52
 sta $01
 sta $8001
 jsr $9b30
 jmp $df98
