.segment "CODE"
.org $9808
    ; Y = pose, X = OAM byte offset. $0771 is the PRG736 hit timer.
    sty $7e
    ldy $6e
    lda $0771,y
    sta $7f
    ldy $7e
    lda $80
    cmp #232
    bcs slow
    txa
    clc
    adc sizes,y
    bcs slow
    cmp $8a
    bcc fast
    bne slow
fast:
    lda hi,y
    pha
    lda lo,y
    pha
    rts
slow:
    ; Preserve the original clipping and partial writes near the OAM limit.
    lda $7f
    sta $d0
    lda datalo,y
    sta $7e
    lda datahi,y
    sta $7f
    ldy #0
loop:
    lda ($7e),y
    bmi done
    clc
    adc $81
    sta $0200,x
    iny
    lda ($7e),y
    sta $0201,x
    iny
    lda ($7e),y
    pha
    lda $d0
    beq normal
    pla
    lda #2
    bne write
normal:
    pla
write:
    sta $0202,x
    iny
    lda ($7e),y
    clc
    adc $80
    bcs off
    sta $0203,x
    inx
    inx
    inx
    inx
    cpx $8a
    bcs done
    bcc next
off:
    lda #$ff
    sta $0200,x
next:
    iny
    bne loop
done:
    rts
.include "poses.inc"
