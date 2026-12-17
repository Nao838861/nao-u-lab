.segment "CODE"
.org $9b30
 ; MMC5 $ae2d の順番 0,1,2,3,4,5,1,4 を先頭にして6枠を一巡。
 ldx $3c
 lda $18
 and #7
 tay
 lda lo,y
 sta $7e
 lda hi,y
 sta $7f
 lda #6
 sta $8e
 jmp ($7e)
lo:
 .lobytes s0,s1,s2,s3,s4,s5,s1,s4
hi:
 .hibytes s0,s1,s2,s3,s4,s5,s1,s4
.macro shot i
 .local skip
 lda $611b+i*7
 beq skip
 cpx #$f8
 bcs finish
 ldy #i
 jsr $995d
skip:
 dec $8e
 beq finish
.endmacro
s0: shot 0
s1: shot 1
s2: shot 2
s3: shot 3
s4: shot 4
s5: shot 5
 jmp s0
finish:
 stx $3c
 rts
