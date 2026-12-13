.segment "CODE"
.org $9d00
    lda #3
    jsr $9c19
    lda $05
    cmp #200
    beq quiet
    bcs done
    and #3
    bne done
    lda $05
    lsr
    lsr
    tax
    lda noise,x
    pha
    and #15
    sta $400e
    pla
    lsr
    lsr
    lsr
    lsr
    ora #$30
    sta $400c
    cpx #0
    bne done
    lda #0
    sta $6202
    sta $61ff
    sta $af
    lda #8
    sta $400f
done:
    rts
quiet:
    lda #$30
    sta $400c
    rts
noise:
    .incbin "noise.bin"
