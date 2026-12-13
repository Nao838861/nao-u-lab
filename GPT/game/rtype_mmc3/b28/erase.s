.segment "CODE"
.org $9808
    bit $2002
    lda #$88
    sta $2000
    sec
    lda $05
    sbc #89
    tax
    lda lo,x
    sta $15
    lda hi,x
    sta $16
    ldy #0
loop:
    lda ($15),y
    beq tail
    sta $2006
    iny
    lda ($15),y
    sta $2006
    iny
    lda ($15),y
    sta $2007
    iny
    bne loop
tail:
    lda $05
    sec
    sbc #113
    bcc finish
    tax
    and #1
    bne finish
    lda $7f80,x
    lsr
    lsr
    lsr
    sec
    sbc #1
    sta $15
    lda $7f81,x
    lsr
    lsr
    lsr
    tax
    inx
    ldy #3
row:
    lda rowhi,x
    sta $2006
    lda rowlo,x
    ora $15
    sta $2006
    lda blank,x
    sta $2007
    sta $2007
    sta $2007
    inx
    dey
    bne row
finish:
    jmp $b0bc
rowhi:
.repeat 30,i
    .byte >($2000+i*32)
.endrepeat
rowlo:
.repeat 30,i
    .byte <($2000+i*32)
.endrepeat
blank:
.repeat 30,i
    .if i<10
        .byte 128
    .elseif i<21
        .byte 64
    .else
        .byte 192
    .endif
.endrepeat
.include "erase.inc"
