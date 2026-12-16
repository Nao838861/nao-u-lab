.segment "CODE"
.org ORIGIN
; 既存の7列×6行の候補範囲に、敵が居る可能性があるとき。
check:
 and $d6
 beq direct
 lda $da
 and #3
 asl
 tax
 lda $8038,x
 sta $d6
 lda $8039,x
 sta $d7
 ldx $c8
 bpl filter
; 敵がいないとき。画面右端・下壁からはみ出さなければ一括出力だけで済む。
direct:
 jmp $92fd

fast:
 ldx $c8
 ldy $d0
 lda $d2
 cmp $8600,y
 bcs filter
 lda $d3
 cmp #26
 bcc dispatch
 jmp $946c
dispatch:
 jmp ($d6)
filter:
 stx $d8
 jsr dispatch
 ; 出力順は先頭から。移動元と移動先を分けて、判定用タイル番号は元の順から取る。
 lda $da
 and #3
 tax
 lda offsets,x
 sec
 sbc $d8
 sta $d6
 lda #$91
 sta $d7
 ldy $d8
loop:
 lda $6206,y
 cmp #32
 bcs next
 adc $1c
 tax
 lda $6266,y
 cmp $95ab,x
 bcs next
 txa
 and #31
 tax
 lda $63ae,x
 beq keep
 stx $b0
 ldx $6266,y
 and $63ce,x
 beq keep
 sta $bd
 ; $d9はもう一発の対空の発射位置。退避には元の行番号の作業領域を使う。
 sty $cd
 lda ($d6),y
 sta $b9
 ldy $b0
 lda $bd
 jsr $86cf
 ldy $cd
keep:
 cpy $d8
 beq same
 ldx $d8
 lda $6206,y
 sta $6206,x
 lda $6266,y
 sta $6266,x
 lda $62c6,y
 sta $62c6,x
same:
 inc $d8
next:
 iny
 cpy $c8
 bcc loop
 lda $d8
 sta $c8
 rts
offsets:
 .byte $a8,$c0,$d8,$f0
