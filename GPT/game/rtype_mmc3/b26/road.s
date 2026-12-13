.segment "CODE"
.org $9e00
 lda #0
 sta $76ff
 lda $1c
 cmp #62
 bcs active
 ldx $18
 lda #0
 sta $7300,x
 sta $7400,x
 sta $7500,x
 sta $7e00,x
 cpx #240
 bcs :+
 sta $7600,x
:
 sta $7700,x
 sta $7800,x
 sta $7900,x
 sta $7a00,x
 sta $7b00,x
 sta $7c00,x
 sta $76fc
 sta $76fe
 sta $76fd
 sta $76f9
 rts
active:
 cmp #142
 bcc :+
 rts
:
 lda $6001
 cmp #255
 beq :++
 lda #255
 ldx #14
: sta $6000,x
 dex
 bpl :-
:
 lda #0
 sta $d2
 sta $d5
 lda $76fd
 eor #64
 sta $76fd
 sta $d4
 sta $db
 lda $6327
 ora $6328
 ora $632d
 beq old
 lda $c8
 beq old
 cmp #64
 bcc :+
 lda #63
:
 sta $d8
 ldy #0
loop:
 sty $d9
 ldx $6266,y
 stx $dc
 lda $80a0,x
 sta $d0
 lda $80c0,x
 beq skip
 sta $d1
 lda $62c6,y
 sta $d6
 lda $6206,y
 clc
 adc $1c
 tay
 lda ($d0),y
 beq new
 ; Nonzero cache entries hold a one-based index in the previous/current list.
 tax
 eor $d4
 and #64
 beq skip
 lda #0
 sta $7cff,x
 lda $7dff,x
 cmp $d6
 beq keep
 ldx $dc
new:
 txa
 ora #128
 sta $d3
 lda ($d2),y
 cmp #255
 beq skip
 sty $da
 jsr emit
 ldy $da
keep:
 ldx $db
 lda $dc
 sta $7d00,x
 tya
 sta $7d80,x
 lda $d6
 sta $7e00,x
 inx
 stx $db
 txa
 sta ($d0),y
skip:
 ldy $d9
 iny
 cpy $d8
 bne loop
old:
 ldy $76fe
 lda $db
 sta $76fe
 lda $d4
 eor #64
 sta $d8
 cpy $d8
 beq ready
restore:
 dey
 ldx $7d00,y
 beq next
 sty $d9
 lda $7d80,y
 tay
 lda $80a0,x
 sta $d0
 lda $80c0,x
 sta $d1
 lda #0
 sta ($d0),y
 txa
 ora #128
 sta $d3
 lda ($d2),y
 sta $d6
 jsr emitbg
 ldy $d9
next:
 cpy $d8
 bne restore
 jmp ready
emit:
 lda $d6
 ora #192
 sta $d7
 jmp queue
emitbg:
 sta $d7
queue:
 lda $8000,x
 ora $9d00,y
 ldx $d5
 sta $7100,x
 lda $9c00,y
 ldy $d3
 ora $7fa0,y
 sta $7000,x
 lda $d7
 sta $7200,x
 inc $d5
 rts
ready:
 ldx $d5
 ; Bank 41 writes in reverse order. The spill from last frame goes first.
 ldy $76f9
 beq cap
carryover:
 dey
 lda $7080,y
 sta $7000,x
 lda $7180,y
 sta $7100,x
 lda $7280,y
 sta $7200,x
 inx
 cpy #0
 bne carryover
cap:
 ldy #0
 cpx #54
 bcc publish
spill:
 dex
 lda $7000,x
 sta $7080,y
 lda $7100,x
 sta $7180,y
 lda $7200,x
 sta $7280,y
 iny
 cpx #54
 bcs spill
publish:
 sty $76f9
 stx $76ff
 lda $8040,x
 sta $76fa
 lda $8140,x
 sta $76fb
 lda $34
 ora $76fc
 beq done
 lda $27
 and #3
 beq attr
 cpx #41
 bcs defer
 bcc send
attr:
 cpx #35
 bcs defer
send:
 lda #1
 sta $34
 lda #0
 sta $76fc
done:
 rts
defer:
 lda #0
 sta $34
 lda #1
 sta $76fc
 rts
