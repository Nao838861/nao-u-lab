.segment "CODE"
.org $b010
 lda $17
 beq latched
 lda $1a
 sec
 sbc #54
 sta $7ff8
latched:
 lda $7ff8
 beq locked
 lda #$89
 bne apply
locked:
 lda #$88
apply:
 sta $2000
 lda $7ff8
 sta $2005
 lda #0
 sta $2005
 jmp $b104
