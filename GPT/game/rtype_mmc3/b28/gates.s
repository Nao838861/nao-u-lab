.segment "CODE"
.org $bf1b
    lda #$86
    sta $8000
    lda $05
    cmp #1
    bne sprites
    jsr save_tail
sprites:
    lda #57
    sta $01
    sta $8001
    jsr $8000
    lda #0
    sta $01
    sta $8001
    jmp $bf16
.assert * <= $bf40,error
.res $bf50-*, $ea
    lda #$86
    sta $8000
    lda #4
    sta $8001
    jmp $9c70
.res $bf60-*, $ea
    lda #50
    sta $8001
    jmp $9808
save_tail:
    lda #58
    sta $01
    sta $8001
    ldx $39
    lda $9800,x
    sta $d0
    lda $989d,x
    sta $d1
    ldy #37
copy:
    lda ($d0),y
    sta $7f80,y
    dey
    bpl copy
    rts
.res $bf90-*, $ea
; JMP pair + 12 cycles matches JSR/RTS + 3 NOPs on both live paths.
    ldx $1c
    cpx #$8d
    bcc early
    lda #12
    ldx $607a
    bne blasts
    nop
    nop
    nop
    jmp $ac98
early:
    .repeat 6
    nop
    .endrepeat
    jmp $ac98
blasts:
    lda #232
    jmp $ac98
