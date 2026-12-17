.segment "CODE"
.org $b330
 ; A=台座のX。砲口の向きと描画座標で読み取りを共用する。
 cpx #$f8
 bcs full
 lda $6179,y
 sec
 sbc #4
 sta $0203,x
 lda $1f
 clc
 adc #10
 sec
 sbc $6179,y
 bcc right
 sta $86
 lda #$41
 bne dir
right:
 eor #255
 adc #1
 sta $86
 lda #1
dir:
 sta $85
 lda $af80,y
 cmp #100
 bcc :+
 lda $85
 ora #$80
 sta $85
 lda $af80,y
: sec
 sbc #5
 sta $0200,x
 lda $20
 sec
 sbc $af80,y
 bcs :+
 eor #255
 adc #1
: sta $87
 lsr
 cmp $86
 lda #$f0
 bcs write
 lda $86
 lsr
 cmp $87
 lda #$f1
 bcc write
 lda #$f2
write:
 sta $0201,x
 lda $61b8,y
 cmp #10
 bcs :+
 and #2
 beq :+
 inc $85
: lda $85
 sta $0202,x
 txa
 clc
 adc #4
 tax
 jmp $b3ae
full:
 jmp $b3b2
