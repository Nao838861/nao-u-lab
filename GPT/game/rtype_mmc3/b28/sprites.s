.segment "CODE"
.org $8000
; Keep ship / Force and remove spent shots that shared R1 with the blast.
    ldx #0
    ldy #0
    lda $3c
    cmp $02
    bcc scan
    sta $02
scan:
    cpy $3c
    beq draw
    lda $201,y
    bpl keep
    cmp #$e3
    bne skip
keep:
    .repeat 4,i
    lda $200+i,y
    sta $200+i,x
    .endrepeat
    inx
    inx
    inx
    inx
skip:
    iny
    iny
    iny
    iny
    bne scan
draw:
    ldy $05
    cpy #158
    bcs done
    lda listlo,y
    sta $d0
    lda listhi,y
    sta $d1
    ldy #0
next:
    lda ($d0),y
    bmi done
    sta $d6
    iny
    lda ($d0),y
    sta $d4
    iny
    lda ($d0),y
    sta $d5
    iny
    sty $d9
    ldy $d6
    lda patlo,y
    sta $d2
    lda pathi,y
    sta $d3
    ldy #0
piece:
    cpx #252
    bcs done
    lda ($d2),y
    beq advance
    sta $201,x
    iny
    lda ($d2),y
    sta $202,x
    iny
    lda ($d2),y
    clc
    adc $d4
    sta $203,x
    iny
    lda ($d2),y
    clc
    adc $d5
    sta $200,x
    iny
    inx
    inx
    inx
    inx
    bne piece
advance:
    ldy $d9
    jmp next
done:
    lda $05
    cmp #112
    bcc finish
    cmp #158
    bcs finish
    sec
    sbc #112
    and #$fe
    tay
    lda #5
    sta $d8
spark:
    cpx #252
    bcs finish
    cpy #38
    bcs prev
    lda $7f81,y
    clc
    adc #11
    sta $200,x
    lda $7f80,y
    sec
    sbc #4
    sta $203,x
    lda #1
    sta $202,x
    lda #234
    cpy #36
    bcs put
    lda $d8
    cmp #5
    lda #234
    bcc put
    lda #128
put:
    sta $201,x
    inx
    inx
    inx
    inx
prev:
    dey
    dey
    bmi finish
    dec $d8
    bne spark
finish:
    stx $3c
    rts
.include "blasts.inc"
