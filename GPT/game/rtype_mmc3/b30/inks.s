.segment "CODE"
.org $9808
    ; NMI has its own bank restore at $ad00. Do not touch $01.
    stx $03
    bit $2002
    lda #$88
    sta $2000
    lda #$3f
    sta $2006
    lda #0
    sta $2006
    lda base,x
    sta $2007
    lda #$0f
    sta $2007
    lda $1b
    bne laser
    lda blue,x
    sta $2007
    lda red,x
    sta $2007
    rts
laser:
    lda #$21
    sta $2007
    lda #$26
    sta $2007
    rts
base: .byte $0f,$0f,$0c,$2d
blue: .byte $0f,$01,$0c,$21
red:  .byte $0f,$06,$06,$26
