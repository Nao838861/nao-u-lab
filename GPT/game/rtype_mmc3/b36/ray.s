.segment "CODE"
.org $8731
 lda $6cdc
 ora $607a
 beq :+
 jmp done
:
 stx $6cdf
 lda $68e0
 asl
 asl
 asl
 sec
 sbc #54
 sta $6cdd
 lda $c6
 asl
 asl
 asl
 sec
 sbc #16
 sta $6cde
 ; 2セルの判定マスクに付けた各1ビット。最大番号の有効方向で
 ; 接点が右端なら、節を走査せずそのまま座標を使える。
 lda $6cdf
 ldy $6cd6
 cpy #8
 bcc lower
 lsr
 lsr
 lsr
 and #$17
 bpl testedge
lower:
 and #$47
testedge:
 cmp #8
 bcc scan
 and #7
 ldx $68e2
 cmp limit,x
 bcs scan
 lda #7
 jmp position
limit:
 .byte 2,4,8
scan:
 lda #58
 jsr $bf86
 ldx $68e2
 lda $8d99,x
 sta $6cdf
 ldy #0
loop:
 lda $7f81,y
 sec
 sbc $6cde
 clc
 adc #4
 cmp #17
 bcs next
 asl
 asl
 asl
 asl
 tax
 lda #$8a
 adc #0
 sta $dc
 lda $7f80,y
 sec
 sbc $6cdd
 clc
 adc #4
 cmp #16
 bcs next
 sta $db
 txa
 ora $db
 tax
 lda $dc
 cmp #$8a
 bne last
 lda $8f00,x
 jmp test
last:
 lda $909d,x
test:
 and $6cdf
 bne found
next:
 iny
 iny
 cpy #38
 bne loop
done:
 lda #3
 ldx $c4
 sec
 rts
found:
 lda $7f80,y
 sec
 sbc $6cdd
 bcs :+
 lda #0
:
 cmp #8
 bcc :+
 lda #7
:
position:
 tax
 clc
 adc $6cdd
 clc
 adc $6cd1
 sta $6cda
 lda $68e2
 beq straight
 cmp #1
 beq diagonal
 txa
 eor #7
 jmp yset
diagonal:
 txa
 jmp yset
straight:
 lda #4
yset:
 clc
 adc $6cde
 clc
 adc #16
 sta $6cdb
 lda #12
 sta $6cdc
 bne done
