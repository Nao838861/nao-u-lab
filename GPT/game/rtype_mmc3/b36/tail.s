.segment "CODE"
.org $9f8b
; 入力は元の移動区間。$79が右端、$7aが左端。
 lda $70
 sec
 sbc $6cd1
 bcc miss
 sta $79
 ldy $6cd4
 cmp $974e,y
 bcc miss
 lda $6146,x
 sec
 sbc #11
 cmp $993a,y
 bcc miss
 cmp $99d7,y
 bcs miss
 sta $71
 lda $6145,x
 sec
 sbc $6cd1
 bcs :+
 lda #0
:
 sta $7a
 lda $9800,y
 sta $db
 lda $989d,y
 sta $dc
 ; 着弾座標を正本と合わせるため根元から最初の接触を選ぶ。
 ldy #1
loop:
 lda $71
 sec
 sbc ($db),y
 cmp #10
 bcs next
 tax
 dey
 lda ($db),y
 sta $72
 clc
 adc $9acf,x
 cmp $7a
 bcc resume
 lda $72
 sec
 sbc $9ac5,x
 cmp $79
 bcc hit
 beq hit
resume:
 iny
next:
 iny
 iny
 cpy #39
 bne loop
miss:
 clc
 rts
hit:
 jmp SPAWN
