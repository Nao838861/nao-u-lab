; 道中の音楽を更新し、ボス撃破から150フレーム後に画面を切り替える。
.segment "HOOK"
    jsr $8000
    lda $6915
    beq done
    inc $6fff
    lda $6fff
    cmp #150
    bne done
    lda #$b1
    sta $5116
    jmp result
done: rts

.segment "KILL"
    inc $6ffe
    ldx #2
    lda #11
    jmp $90bf

.segment "RESULT"
result:
    sei
    lda #0
    sta $2000
    sta $2001
    sta $5204
    sta $5104
    sta $5101
    sta $5130
    sta $5105
    lda #95
    sta $5127
    sta $512b
    bit $2002
    lda #$3f
    sta $2006
    lda #0
    sta $2006
    ldx #0
palette_loop:
    lda palettes,x
    sta $2007
    inx
    cpx #16
    bne palette_loop
    lda #$20
    sta $2006
    lda #0
    sta $2006
    ldx #0
.repeat 4,P
:
    lda screen+P*256,x
    sta $2007
    inx
    bne :-
.endrepeat
    ; 得点は100点単位。撃破数と破壊済みの砲台を合算する。
    lda $6ffe
    clc
    adc #100
    ldx #20
count_guns:
    ldy $6a3e,x
    beq :+
    clc
    adc #1
:
    dex
    bpl count_guns
    ldx #0
hundreds:
    cmp #100
    bcc tens_start
    sbc #100
    inx
    bne hundreds
tens_start:
    stx $6ffd
    ldx #0
tens:
    cmp #10
    bcc digits
    sbc #10
    inx
    bne tens
digits:
    tay
    lda #$21
    sta $2006
    lda #$b4
    sta $2006
    lda $6ffd
    clc
    adc #1
    sta $2007
    txa
    clc
    adc #1
    sta $2007
    tya
    clc
    adc #1
    sta $2007
    lda #1
    sta $2007
    sta $2007
    lda #0
    sta $2005
    sta $2005
    lda #$0a
    sta $2001
    ldx #0
    stx $6ffc
wait_frame:
    bit $2002
    bpl wait_frame
    jsr $8000
    jsr $e140
    and #$10
    tax
    beq released
    lda $6ffc
    beq restart
released:
    stx $6ffc
    jmp wait_frame
restart:
    jmp $e000
palettes:
    .byte $0f,$01,$21,$31, $0f,$06,$28,$30
    .byte $0f,$00,$10,$30, $0f,$01,$21,$31
screen: .incbin "screen.bin"
