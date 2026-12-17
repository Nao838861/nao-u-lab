.segment "CODE"
.org $96b0
; $6ce0..2 は優先枠の探索開始位置、選択結果、通常枠の走査位置。
; $6ce3,4 はレーザー用のため使わない。
cursor=$6ce0
chosen=$6ce1
index=$6ce2
count=$6ce5
offset=$6ce6
ring=$6ce7
list=$6cf0
ship=$ce54
bullets=$ce61
wave=$df80
 jmp stage
 jmp advance

stage:
 lda #$ff
 sta chosen
 lda #0
 sta ring
 lda $607c
 beq alive
 jsr $dd82
 sta $0202
 lda #4
 sta $3c
 jmp afterShip
alive:
 lda $18
 lsr
 bcc player
 and #1
 beq itemFirst
 jsr priority
 jsr item
 jmp player
itemFirst:
 jsr item
 jsr priority
player:
 jsr $b5b4
 jsr hasWave
 beq before
 lda $18
 and #3
 cmp #2
 beq before
 jsr wave
before:
 lda $18
 and #3
 cmp #1
 beq afterShip
 jsr drawShip
afterShip:
 ; リング区間では自弾を前に出し、先頭の敵用の4枚を予約する。
 lda $1c
 cmp #61
 bcs late
 lda $1b
 bne early
 lda $1a
 cmp #74
 bcc late
early:
 jsr $b20a
 inc ring
 lda #$ff
 sta $6bc6
 lda $6ba8
 beq late
 lda $6bb9
 cmp #1
 beq late
 lda $3c
 cmp #$f0
 bcs late
 sta $6bc6
 clc
 adc #16
 sta $3c
late:
 lda $18
 lsr
 bcs :+
 jsr item
: jsr bullets
 lda $18
 lsr
 bcc :+
 jsr normal
: jsr $b2d6
 lda ring
 bne :+
 jsr $b20a
: lda $18
 lsr
 bcs :+
 jsr normal
: lda ring
 beq :+
 jsr $df71
: lda $607c
 bne done
 lda $18
 and #3
 cmp #1
 bne :+
 jsr drawShip
: lda $18
 and #3
 cmp #2
 bne done
 jsr hasWave
 beq done
 lda $3c
 cmp #$f8
 bcs done
 jmp wave
done:
 rts
item:
 lda $616e
 ora $6172
 ora $6176
 beq done
 jmp drawItems
hasWave:
 lda $6147
 ora $614a
 ora $614d
 ora $6150
 and #6
 rts
drawShip:
 lda $607b
 beq :+
 lda $18
 and #4
 bne done
: jmp ship

; MMC5 bank25 $afde。種類5か、優先属性が有効な敵を巡回し、1体だけ描く。
priority:
 ldx $3c
 cpx #$48
 bcs done
 ; 不在のフレームでは巡回不要。出現中で候補になり得るものだけ拾う。
 .repeat 9,i
 .scope
 lda $6048+i
 beq skip
 cmp #5
 beq found
 lda $60ba+i
 bne found
skip:
 .endscope
 .endrepeat
 lda $6051
 bne found
 rts
found:
 ldy cursor
 lda #10
 sta $89
look:
 lda $6048,y
 beq tryNext
 cmp #5
 beq checkX
 lda $60ba,y
 beq tryNext
checkX:
 lda $6052,y
 cmp #8
 bcc tryNext
 cmp #248
 bcs tryNext
 sty chosen
 lda next,y
 sta cursor
 lda #$98
 sta $8a
 lda #1
 sta $89
 jmp $dfa0
tryNext:
 lda next,y
 tay
 dec $89
 bne look
 rts

; MMC5 bank25 $b817。10枠中、種類3に該当する位置だけ別順にする。
normal:
 ldx $3c
 cpx #248
 bcs done2
 lda $18
 lsr
 lda #$f8
 bcc :+
 lda #$98
: sta $8a
 ldy $88
 lda next,y
 sta $88
 sta index
 lda #10
 sta $89
 lda #0
 sta count
 lda $19
 cmp #2
 bcc build
 cmp #6
 bcc first
 cmp #9
 bcs first
build:
 jsr $912e
 cpx #2
 bcc first
 stx count
 lda $18
 lsr
 tay
 lda lo-2,x
 sta $7e
 lda hi-2,x
 sta $7f
 lda ($7e),y
 bcc setOffset
 clc
 adc half-2,x
 cmp count
 bcc setOffset
 sbc count
setOffset:
 sta offset
first:
 ldx $3c
 ldy index
 jmp visit
done2:
 rts
advance:
 ldy index
again:
 lda next,y
 tay
visit:
 cpx $8a
 bcs finish
 lda $6048,y
 ora $6066,y
 beq skipSlot
 cpy chosen
 beq skipSlot
 sty index
 lda count
 beq draw
 lda $6048,y
 cmp #3
 bne draw
 lda $6052,y
 cmp #248
 bcs draw
 ldy offset
 lda list,y
 iny
 cpy count
 bcc :+
 ldy #0
: sty offset
 tay
draw:
 jmp $dfa0
skipSlot:
 dec $89
 bne again
finish:
 jmp $e149
next:
 .byte 1,2,3,4,5,6,7,8,9,0
half:
 .byte 1,1,2,2,3,3,4,4,5
lo:
 .repeat 9,k
 .byte <(modulo+k*128)
 .endrepeat
hi:
 .repeat 9,k
 .byte >(modulo+k*128)
 .endrepeat
modulo:
 .incbin "modulo38.bin"
.include "items38.inc"
