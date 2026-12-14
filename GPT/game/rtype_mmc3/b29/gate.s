.segment "CODE"
.org $bfb1
    lda #57
    sta $01
    sta $8001
    jsr $8990
    lda #0
    sta $01
    sta $8001
    jmp $adb0
.res $bfd0-*, $ea
    lda #51
    sta $8001
    jmp $9808
.res $bff0-*, $ea
; Keep the first switch later on the three boundaries using slot 3.
    cpx #24
    bcc done
    jsr done
done:
    rts
