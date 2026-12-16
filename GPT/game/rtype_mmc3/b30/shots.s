.segment "CODE"
.org $9900
; B29's six projectile slots, in the same OAM order. Y is caller-owned.
    tya
    pha
    ldx $3c
    .repeat 6,i
    .scope
    lda $611b+7*i
    beq next
    cpx #248
    bcs finish
    ldy #i
    jsr emit
next:
    .endscope
    .endrepeat
finish:
    stx $3c
    pla
    tay
    rts
emit:
    lda $60a3,y
    cmp #2
    bcs :+
    rts
:   sbc #2
    sta $0203,x
    lda $60a9,y
    sec
    sbc #4
    sta $0200,x
    lda $077b,y
    cmp #1
    beq launcher
    bcc plain
    cmp #2
    beq pellet
    lda offsets,y
    tay
    jsr robot
    jmp done
pellet:
    lda offsets,y
    tay
    lda $611b,y
    cmp #4
    lda #$e4
    bcs store
    lda #$eb
    bne store
plain:
    lda #$e9
store:
    sta $0201,x
    lda #1
done:
    sta $0202,x
    inx
    inx
    inx
    inx
    rts
launcher:
    ; Same left-edge clipping as PRG736 bank 25 $ae6e.
    lda $0203,x
    cmp #2
    bcc :+
    sbc #2
    sta $0203,x
:   lda offsets,y
    tay
    lda $078e
    ora $37
    beq angle
    lda #$d6
    sta $0201,x
    lda $611a,y
    and #$80
    ora #$40
    jmp done
angle:
    ; Preserve both signs of vy. The horizontal speed selects one
    ; of three threshold columns at $ae3d in the reference.
    lda $611a,y
    pha
    lda $6119,y
    eor #$ff
    sec
    sbc #2
    cmp #3
    bcc :+
    lda #2
:   tay
    pla
    bpl down
    eor #$ff
    clc
    adc #1
    cmp limits,y
    bcc flat
    cmp limits+3,y
    bcc up1
    cmp limits+6,y
    bcc up2
    lda #$4e
    bne up
up2:
    lda #$4d
    bne up
up1:
    lda #$4c
    bne up
flat:
    lda #$4b
up:
    sta $0201,x
    lda #1
    bne done
down:
    cmp limits+9,y
    bcc flat
    cmp limits+12,y
    bcc down1
    cmp limits+15,y
    bcc down2
    cmp limits+18,y
    bcc down3
    lda #$4f
    bne flip
down3:
    lda #$4e
    bne flip
down2:
    lda #$4d
    bne flip
down1:
    lda #$4c
flip:
    sta $0201,x
    lda #$81
    jmp done
offsets:
    .byte 0,7,14,21,28,35
limits:
    .incbin "angles.bin"
robot:
    ; PRG736 $b131 uses a second OAM entry for the exhaust.
    ; Relocate projectile data, scratch bytes and local lookup addresses.
    .incbin "robot.bin"
