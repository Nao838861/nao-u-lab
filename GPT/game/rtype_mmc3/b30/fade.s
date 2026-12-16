.segment "CODE"
.org $fdf2
    lda $1b
    beq start
    cmp #4
    bcc gray
    lda $1a
    cmp #19
    bcc gray
    cmp #35
    bcc teal
black:
    lda #0
    beq set
start:
    lda $1a
    cmp #44
    bcc black
    cmp #62
    bcs :+
    lda #1
    bne set
:   cmp #78
    bcc teal
gray:
    lda #3
    bne set
teal:
    lda #2
set:
    cmp $03
    beq done
    tax
    lda #$86
    sta $8000
    lda #52
    sta $8001
    jmp $9808
done:
    rts
