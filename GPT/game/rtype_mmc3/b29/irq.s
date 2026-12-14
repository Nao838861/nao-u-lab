.segment "CODE"
.org $b10d
    ldx $12
    tya
    pha
    txa
    lsr
    lsr
    tay
    txa
    ; X advances in steps of four, so the second LSR cleared carry.
    adc #4
    sta $12
    lda $aff5,y
    sta $c000
    sta $c001
    sta $e001
    jsr $bff0
    .repeat 4,i
        lda #$85-i
        sta $8000
        lda $6012-i,x
        sta $8001
    .endrepeat
    pla
    tay
    jmp $ad64
