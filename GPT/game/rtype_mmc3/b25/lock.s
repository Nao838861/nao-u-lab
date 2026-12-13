.segment "CODE"
.org $a500
; X = row, Y = beam cell or low byte of VRAM address
 stx $db
 ldy $c8
loop:
 dey
 bmi finish
 lda $62c6,y
 cmp #59
 bcc loop
 cmp #62
 bcs loop
 ora $d4
 sta $d6
 ldx $6266,y
 cpx #4
 bcc loop
 cpx #26
 bcs loop
 sty $d9
 lda $6206,y
 tay
 beq resume
 lda $81ff,y
 sta $da
 lda $82bf,y
 ora $83a0,x
 tay
 lda ($d0),y
 and $da
 beq resume
 lda $83c0,x
 sta $d3
 ldy $d9
 lda $81b8,x
 clc
 adc $6206,y
 clc
 adc #31
 tay
 lda ($d2),y
 cmp $d6
 beq resume
 eor #128
 cmp $d6
 bne changed
back:
 lda $d6
 sta ($d2),y
 txa
 ldx $db
 sta $7500,x
 tya
 sta $7400,x
 inc $db
resume:
 ldy $d9
 jmp loop
finish:
 lda $76fc
 sta $d8
 ldx $db
 stx $76fc
 lda $d4
 eor #128
 tay
 cpy $d8
 beq commit
restore:
 ldx $7500,y
 lda $83c0,x
 sta $d3
 sty $d9
 lda $7400,y
 tay
 lda ($d2),y
 beq next
 eor $d4
 bpl next
 lda #0
 sta ($d2),y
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
 lda $d6
 and #127
 cmp #60
 bcc down
 beq up
 lda $82a0,x
 bne draw
up:
 lda $8280,x
 bne draw
down:
 lda $8260,x
draw:
 stx $d7
 jsr emit
 ldx $d7
 jmp back
emit:
 ldx $d5
 sta $7200,x
 lda $d3
 sec
 sbc #88
 sta $7100,x
 tya
 sta $7000,x
 inc $d5
 rts
