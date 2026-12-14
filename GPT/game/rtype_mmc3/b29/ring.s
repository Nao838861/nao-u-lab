.segment "CODE"
.org $9f7e
    ; Fill the free end of OAM first. Only borrow slots if it is full.
    cpx #252
    bcc free
    pha
    stx $3c
    ldx $d0
    bne probe
    lda $18
    and #1
    asl
    asl
    ; The shifted index is 0 or 4, with carry clear.
    adc #80
    tax
probe:
    cpx #252
    bcs full
    lda $201,x
    cmp #$59
    bcc skip
    cmp #$c7
    bcc accept
    cmp #$f3
    bcs accept
skip:
    txa
    clc
    adc #8
    tax
    bcc probe
full:
    pla
    pla
    pla
    rts
accept:
    txa
    clc
    adc #8
    bcc :+
    lda #252
:   sta $d0
    pla
    jmp put
free:
    stx $d1
    cpx #32
    bcc put
    pha
    tya
    bne keep
    lda $c8
    cmp #4
    bcs keep
    ; Keep one tile of a short beam in the first eight OAM entries.
    .repeat 4,j
    lda $21c+j
    sta $200+j,x
    .endrepeat
    ldx #28
keep:
    pla
put:
    sta $203,x
    rts
