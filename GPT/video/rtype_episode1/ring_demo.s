.setcpu "6502"
.include "data.inc"
.segment "CODE"
reset:
    sei
    cld
    ldx #$ff
    txs
    inx
    stx $2000
    stx $2001
    stx $4010
    stx $5100
    lda #$83
    sta $5117
    lda #$40
    sta $4017
    bit $2002
    jsr warmup
    jsr warmup
    lda #0
    sta $5105
    sta $5130
    sta $5200
    sta $5204
    sta $00
    sta $06
    lda #2
    sta $5104
    lda #3
    sta $5101
    lda #64
    sta $5120
    lda #$20
    sta $2006
    ldx #0
    stx $2006
    .repeat 4, I
:
    lda names+I*256,x
    sta $2007
    lda attrs+I*256,x
    sta $5c00+I*256,x
    inx
    bne :-
    .endrepeat
    lda #$ff
:
    sta $0200,x
    inx
    bne :-
    lda #$3f
    sta $2006
    stx $2006
:
    lda palette,x
    sta $2007
    inx
    cpx #32
    bne :-
    bit $2002
    lda #$80
    sta $2000
prepare:
    ldx $00
    lda duration,x
    sta $01
    lda spritelo,x
    sta $02
    lda spritehi,x
    sta $03
    lda fnlo,x
    sta $04
    lda fnhi,x
    sta $05
    ldy #83
:
    lda ($02),y
    sta $0200,y
    dey
    bpl :-
    jsr waitvb
    lda #2
    sta $5104
    jsr patch
    ldx $00
    lda bank,x
    sta $5130
    lda #1
    sta $5104
    lda #0
    sta $2003
    lda #2
    sta $4014
    lda #0
    sta $2005
    sta $2005
    lda #$1e
    sta $2001
hold:
    dec $01
    beq next
    jsr waitvb
    jmp hold
next:
    inc $00
    ldx $00
    cpx #COUNT
    bcc prepare
    ldx #LOOPSTEP
    stx $00
    jmp prepare
patch:
    jmp ($0004)
warmup:
    bit $2002
    bpl warmup
    rts
waitvb:
    lda $06
:
    cmp $06
    beq :-
    rts
nmi:
    inc $06
irq:
    rti
palette:
    .byte $2d,$0f,$11,$16, $2d,$0f,$10,$37, $2d,$37,$11,$16, $2d,$0f,$10,$30
    .byte $2d,$07,$16,$38, $2d,$11,$21,$31, $2d,$07,$16,$38, $2d,$07,$16,$38
.segment "VEC"
    .word nmi, reset, irq
