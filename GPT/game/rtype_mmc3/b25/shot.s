.segment "CODE"
.org $a5f4
; Y<24, ordinary shot or bit projectile.
 cpx #248
 bcs done
 sta $0201,x
 lda #0
 sta $0202,x
 lda $6146,y
 sec
 sbc #4
 sta $0200,x
 sta $71
 lda $6145,y
 sec
 sbc #7
 sta $0203,x
 txa
 clc
 adc #4
 tax
 lda $6147,y
 cmp #5
 bne done
 cpx #248
 bcs done
 lda $6145,y
 sec
 sbc #15
 bcc done
 sta $0203,x
 lda $6145,y
 and #8
 eor #8
 cmp #1
 lda $71
 sbc #0
 ; Y of the second sprite is decremented when bit 3 is set
 sta $0200,x
 lda #0
 sta $0202,x
 lda #$e8
 sta $0201,x
 txa
 clc
 adc #4
 tax
done:
 jmp $b28b
