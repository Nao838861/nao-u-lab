.segment "CODE"
.org $9ee4
 ; $dc9a と $dcc7 の11枚。右端のクリップかOAM上限が必要なら従来の処理へ。
 sta $7e
 lda $80
 cmp #240
 bcs fallback
 txa
 clc
 adc #44
 bcs fallback
 cmp $8a
 bcc fast
 beq fast
fallback:
 lda $7e
 jmp $e0ff
fast:
 lda $80
 sta $020b,x
 sta $0217,x
 sta $0223,x
 clc
 adc #2
 sta $0207,x
 adc #6
 sta $020f,x
 sta $021b,x
 sta $0227,x
 sta $0203,x
 adc #8
 sta $0213,x
 sta $021f,x
 sta $022b,x
 lda $81
 sta $0208,x
 sta $020c,x
 sta $0210,x
 clc
 adc #8
 sta $0214,x
 sta $0218,x
 sta $021c,x
 clc
 adc #5
 sta $0200,x
 clc
 adc #3
 sta $0220,x
 sta $0224,x
 sta $0228,x
 lda #1
 sta $0202,x
 sta $0206,x
 lda #3
 sta $020e,x
 sta $0212,x
 lda #0
 .repeat 11,i
 .if i=2 .or i>=5
 sta $0202+4*i,x
 .endif
 .endrepeat
 lda #$59
 sta $0201,x
 lda #$5f
 sta $0205,x
 .repeat 4,i
 lda #$7b+i
 sta $0209+4*i,x
 .endrepeat
 lda #$80
 sta $021d,x
 lda #$81
 sta $0221,x
 lda $7e
 cmp #$9a
 beq poseA
 lda $81
 sta $0204,x
 lda #$84
 sta $0219,x
 lda #$85
 sta $0225,x
 lda #$86
 bne last
poseA:
 lda $80
 clc
 adc #6
 sta $0203,x
 lda $81
 clc
 adc #1
 sta $0204,x
 lda #$7f
 sta $0219,x
 lda #$82
 sta $0225,x
 lda #$83
last:
 sta $0229,x
 txa
 clc
 adc #44
 tax
 cpx $8a
 bcs :+
 jmp $e139
: jmp $e149
