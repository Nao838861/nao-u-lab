.segment "CODE"
.org $96ef
    lda $607a
    bne end
    lda $632d
    beq end
    lda $6327
    ora $6328
    bne end
    sta $d0
    lda $1a
    and #7
    eor #255
    sta $d2
    ldx $3c
    ldy #0
loop:
    cpy $c8
    bcs save
    cpy #12
    bcs save
    lda $6206,y
    asl
    asl
    asl
    sec
    adc $d2
    bcc skip
    jsr $9f7e
    lda $62c6,y
    clc
    adc #21
    sta $201,x
    lda $6266,y
    asl
    asl
    asl
    adc #255
    sta $200,x
    lda #3
    sta $202,x
    lda $d0
    beq append
    ldx #252
    bne skip
append:
    ldx $d1
    inx
    inx
    inx
    inx
skip:
    iny
    bne loop
save:
    stx $3c
end:
    rts
