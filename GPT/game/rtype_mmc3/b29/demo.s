.segment "CODE"
.org $9808
age=$7fb0
high=$7fb1
    bit $2002
    lda #$88
    sta $2000
    ldx age
    lda high
    beq room
    cmp #1
    bne :+
    jmp moving
:
    jmp results
room:
    cpx #150
    bne :+
    jsr palette
:   cpx #162
    bcc :+
    jmp scroll
:
    ; Transfer one new column in the nametable across the right edge.
    lda #$8c
    sta $2000
    lda #$20
    sta $2006
    txa
    sec
    sbc #150
    sta $2006
    tax
    .repeat 30,i
    lda strip+i*12,x
    sta $2007
    .endrepeat
    lda #$88
    sta $2000
    cpx #8
    bcs :+
    lda #$23
    sta $2006
    txa
    asl
    asl
    asl
    ora #$c0
    sta $2006
    lda #0
    .repeat 3
    sta $2007
    .endrepeat
:   ldx age
scroll:
    txa
    sec
    sbc #219
    bcs divide
    lda #0
    beq display
moving:
    cpx #196
    bcc :+
    jsr blank
    jmp dark
:   cpx #148
    bcc :+
    txa
    sec
    sbc #148
    and #15
    bne :+
    jsr palette
:   txa
    clc
    adc #37
    cmp #184
    bcc divide
    lda #184
divide:
    lsr
display:
    pha
    .repeat 2,i
    lda #$82+i
    sta $8000
    lda #242+i
    sta $8001
    .endrepeat
    lda #$84
    sta $8000
    pla
    tax
    cmp #48
    lda #244
    bcc :+
    lda #246
:   sta $8001
    tay
    lda #$85
    sta $8000
    iny
    tya
    sta $8001
    lda #$89
    bne show
dark:
    ldx #0
    lda #$88
show:
    bit $2002
    sta $2000
    stx $2005
    lda #0
    sta $2005
    jmp $b104

palette:
    lda #$3f
    sta $2006
    lda #0
    sta $2006
    lda #$0f
    sta $2007
    sta $2007
    lda #$10
    cpx #150
    beq :+
    lda #$00
    cpx #164
    bcc :+
    lda #$0f
:   sta $2007
    lda #$37
    cpx #150
    beq :+
    lda #$27
    cpx #164
    bcc :+
    lda #$17
    cpx #180
    bcc :+
    lda #$07
:   sta $2007
    jmp resetaddr
blank:
    cpx #196
    bne :+
    lda #$3f
    sta $2006
    lda #0
    sta $2006
    lda #$0f
    .repeat 16
    sta $2007
    .endrepeat
    jsr resetaddr
:   cpx #228
    bcs done
    txa
    sec
    sbc #196
    lsr
    lsr
    lsr
    ora #$20
    sta $2006
    txa
    .repeat 5
    asl
    .endrepeat
    sta $2006
    lda #0
    .repeat 32
    sta $2007
    .endrepeat
done:
    rts
resetaddr:
    lda #$3f
    sta $2006
    lda #0
    sta $2006
    sta $2006
    sta $2006
    rts

results:
    lda #$82
    sta $8000
    lda #248
    sta $8001
    lda high
    cmp #3
    bcc active
    jmp dark
active:
    cpx #4
    bne digits
    lda #$20
    sta $2006
    lda #$e9
    sta $2006
    ldy #0
:   lda words,y
    sta $2007
    iny
    cpy #15
    bcc :-
    lda #$21
    sta $2006
    lda #$88
    sta $2006
:   lda words,y
    sta $2007
    iny
    cpy #26
    bcc :-
    lda #$3c
    bne tint
digits:
    cpx #150
    beq actual
    bcs fade
    cpx #8
    bcc wait
    txa
    and #3
    bne wait
    txa
    lsr
    lsr
    sec
    sbc #2
    sta $15
    asl
    asl
    adc $15
    tay
    jsr number
    .repeat 5
    lda spin,y
    sta $2007
    iny
    .endrepeat
wait:
    jmp dark
fade:
    cpx #226
    bcc wait
    beq fade1
    cpx #233
    beq fade2
    cpx #240
    beq fade3
    cpx #247
    bne wait
    lda #$0f
    bne tint
fade1:
    lda #$2c
    bne tint
fade2:
    lda #$1c
    bne tint
fade3:
    lda #$0c
tint:
    pha
    lda #$3f
    sta $2006
    lda #3
    sta $2006
    pla
    sta $2007
    jsr resetaddr
    jmp dark

; Score in hundreds. MMC5 bank 59 $ad2c, relocated counter $0316 -> $0790.
actual:
    jsr number
    lda $0790
    clc
    adc #50
    ldx #0
    bcc :+
    ldx #2
    adc #55
:   cmp #100
    bcc :+
    sbc #100
    inx
    bne :-
:   inx
    stx $2007
    ldx #1
:   cmp #10
    bcc :+
    sbc #10
    inx
    bne :-
:   stx $2007
    adc #1
    sta $2007
    lda #1
    sta $2007
    sta $2007
    jmp dark
number:
    lda #$21
    sta $2006
    lda #$94
    sta $2006
    rts
words: .incbin "words.bin"
spin: .incbin "spin.bin"
strip: .incbin "strip.bin"
