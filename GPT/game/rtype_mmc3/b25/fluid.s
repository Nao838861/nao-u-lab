.segment "CODE"
.org $b038
 lda $37
 beq done
 ldx $63f4
 beq done
 lda #4
 sta $8001
 jsr $9c00
 sta $8001
 jsr $b10a
 lda #0
 sta $8001
done:
 jmp $d2c1
