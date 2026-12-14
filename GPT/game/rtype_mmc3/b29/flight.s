.segment "CODE"
.org $8980
    lda $05
    bne :+
    sta $7fb0
    sta $7fb1
:   jmp $8000
.res $8990-*, $ea
    lda $21
    and #16
    sta $21
    lda $05
    cmp #255
    beq :+
    inc $05
:   lda $7fb1
    cmp #3
    bcc :+
    jmp $fbd5
:
    inc $7fb0
    bne :+
    inc $7fb1
:   lda $7fb1
    bne steer
    lda $7fb0
    cmp #147
    bcc done
steer:
    lda $7fb0
    and #1
    beq done
    .repeat 2,i
    .scope
    lda $1f+i
    cmp #118+i*23
    beq next
    bcc add
    dec $1f+i
    jmp next
add:
    inc $1f+i
next:
    .endscope
    .endrepeat
done:
    rts
