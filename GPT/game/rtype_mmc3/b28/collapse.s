.segment "CODE"
.org $9c70
.include "slots.inc"
    ldx $05
    cpx #150
    bcc active
    jmp $ff2f
active:
    cpx #26
    bcc init
    jmp prepare
init:
    cpx #0
    beq setup
    jmp flash
setup:
    .repeat 10,i
        .if i<7
        lda #234+i
        .else
        lda #241
        .endif
        sta $600f+.ident(.sprintf("SLOT%d",i))
    .endrepeat
    ; Remove beams at the two upper CHR boundaries before the first flash.
    bit $2002
    lda #$88
    sta $2000
    .repeat 2,k
        lda #$20
        sta $2006
        lda #$85+k*64
        sta $2006
        lda #128
        .repeat 9
            sta $2007
        .endrepeat
    .endrepeat
flash:
    lda $9e00,x
    cmp $7ff1
    beq unchanged
    sta $7ff1
    tax
    bit $2002
    .repeat 3,k
    lda #$3f
    sta $2006
    lda #5+4*k
    sta $2006
    lda dark+k*2,x
    sta $2007
    lda middle+k*2,x
    sta $2007
    lda light+k*2,x
    sta $2007
    .endrepeat
    lda #$3f
    sta $2006
    lda #0
    sta $2006
    sta $2006
    sta $2006
unchanged:
    jmp $b0bc
prepare:
    lda $7ff0
    cmp #16
    bcs ready
    jmp $fedd
ready:
    cpx #89
    bcc hold
    jmp $bf60
hold:
    jmp $b0bc
dark: .byte $16,$11,$07,$11,$16,$11
middle: .byte $21,$3c,$16,$3c,$21,$3c
light: .byte $37,$30,$26,$30,$26,$30
.res $9e00-*, $ff
    .incbin "flash.bin"
