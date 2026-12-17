; アイテム3枠をMMC5と同じ順番で描く。絵の並びはPRG736 $df19から取得。
drawItems:
 lda $18
 lsr
 and #3
 tax
 ldy firstItem,x
 ldx $3c
 lda #3
 sta $8e
nextItem:
 sty $8f
 lda $616e,y
 beq pass
 cmp #6
 bcs pass
 sta $90
 lda $616b,y
 sec
 sbc $1a
 sta $80
 lda $616d,y
 sec
 sbc #9
 sta $81
 ldy $90
 lda itemL-1,y
 sta $7e
 lda itemH-1,y
 sta $7f
 ldy #0
emitItem:
 cpx #248
 bcs itemDone
 lda ($7e),y
 bmi pass
 clc
 adc $81
 sta $0200,x
 iny
 lda ($7e),y
 sta $0201,x
 iny
 lda ($7e),y
 sta $0202,x
 iny
 lda ($7e),y
 cmp #8
 bcc left
 sbc #8
 clc
 adc $80
 bcs off
 bcc on
left:
 ora #$f8
 clc
 adc $80
 bcc off
on:
 sta $0203,x
 txa
 clc
 adc #4
 tax
off:
 iny
 bne emitItem
pass:
 ldy $8f
 lda nextItemSlot,y
 tay
 dec $8e
 bne nextItem
itemDone:
 stx $3c
 rts
firstItem: .byte 0,4,8,0
nextItemSlot: .byte 4,0,0,0,8,0,0,0,0
itemL: .lobytes forms,forms+21,forms+42,forms+63,forms+88
itemH: .hibytes forms,forms+21,forms+42,forms+63,forms+88
forms:
 .incbin "items38.bin"
