.segment "CODE"
.org $8000
 lda $8300,y
 sta $d0
 lda $8350,y
 sta $d1
 lda $1c
 sec
 sbc #135
 sta $de
 lda #0
 sta $d2
 sta $d5
 lda $76fd
 eor #128
 sta $76fd
 sta $d4
 tax
 lda $632d
 beq exit
 ldy $c8
 beq exit
 lda $37
 beq loop
 jmp $a500
exit: jmp old
loop:
 dey
 lda $62c6,y
 cmp #59
 bcc early
 cmp #62
 bcc ink
early: jmp skip
ink:
 ora $d4
 sta $d6
 sty $d9
 lda $6266,y
 cmp #4
 bcc early
 cmp #26
 bcs early
 sta $d7
 lda $6206,y
 clc
 adc $de
 eor #32
 tay
 lda $8200,y
 sta $da
 lda $82c0,y
 ldy $d7
 cmp #128
 bcs prev
 ora $83a0,y
 tay
 lda ($d0),y
 and $da
 beq resume
 ldy $d7
 bne tracked
prev:
 and #127
 ora $83a0,y
 tay
 lda $8160,y
 and $da
 beq resume
 lda $d7
 ora #32
 sta $d7
 tay
tracked:
 lda $83c0,y
 sta $d3
 lda $81b8,y
 ldy $d9
 clc
 adc $6206,y
 clc
 adc $de
 tay
 lda ($d2),y
 cmp $d6
 beq resume
 eor #128
 sta $da
 lda $d6
 sta ($d2),y
 cmp $da
 bne changed
back:
 tya
 sta $7400,x
 lda $d7
 sta $7500,x
 inx
resume:
 ldy $d9
skip:
 cpy #0
 beq old
 jmp loop
old:
 stx $76fe
 lda $d4
 eor #128
 tay
 lda $76fc
 sta $d8
 stx $76fc
 cpy $d8
 beq commit
restore:
 lda $7500,y
 tax
 lda $7400,y
 sty $d9
 tay
 lda $83c0,x
 sta $d3
 lda ($d2),y
 beq next
 eor $d4
 bpl next
 lda #0
 sta ($d2),y
 stx $d7
 txa
 and #31
 tax
 lda $8240,x
 jsr emit
next:
 ldy $d9
 iny
 cpy $d8
 bne restore
commit:
 ldx $d5
 stx $76ff
 lda $9f40,x
 sta $76fa
 lda $9fa0,x
 sta $76fb
 lda #127
 sta $de
 rts
changed:
 stx $db
 sty $dc
 lda $d6
 and #127
 sec
 sbc #59
 asl
 asl
 asl
 asl
 asl
 sta $da
 lda $d7
 and #31
 ora $da
 tax
 lda $8260,x
 jsr emit
 ldy $dc
 ldx $db
 jmp back
emit:
 ldx $d5
 sta $7200,x
 lda $d7
 lsr
 lsr
 lsr
 ora #32
 sta $7100,x
 tya
 sta $7000,x
 inc $d5
 rts
