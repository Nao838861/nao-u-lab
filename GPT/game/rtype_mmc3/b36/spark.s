.segment "CODE"
.org $8e26
 lda $6cdc
 beq end
 dec $6cdc
 ldx $3c
 cmp #9
 bcs point
 cpx #$e8
 bcs end
 lda $6cda
 sec
 sbc #8
 cmp #240
 bcs end
 sta $6cdd
 lda $6cdb
 sec
 sbc #9
 sta $6cde
 lda $6cdc
 cmp #4
 lda #$54
 bcs :+
 lda #$55
:
 sta $6cdf
 ldy #0
quad:
 lda $6cde
 cpy #2
 bcc :+
 clc
 adc #8
:
 sta $0200,x
 lda $6cdf
 sta $0201,x
 lda flips,y
 sta $0202,x
 asl
 asl
 lda $6cdd
 bcc :+
 clc
 adc #8
:
 sta $0203,x
 inx
 inx
 inx
 inx
 iny
 cpy #4
 bne quad
 stx $3c
end:
 rts
flips:
 .byte 3,67,131,195
point:
 cpx #$f8
 bcs end
 lda $6cda
 sec
 sbc #4
 cmp #248
 bcs end
 sta $0203,x
 lda $6cdb
 sec
 sbc #5
 sta $0200,x
 lda #$53
 sta $0201,x
 lda #3
 sta $0202,x
 txa
 clc
 adc #4
 sta $3c
 rts
