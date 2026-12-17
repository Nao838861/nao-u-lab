.segment "CODE"
.org $912e
 ldx #0
 ldy #3
 lda $6ce1
 sta $7e
 .repeat 10,i
 .scope
 cpy $6048+i
 bne skip
 lda $6052+i
 cmp #248
 bcs skip
 lda #i
 cmp $7e
 beq skip
 sta $6cf0,x
 inx
skip:
 .endscope
 .endrepeat
 rts
