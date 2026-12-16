.segment "CODE"
.org $9a74
; 反射光が尻尾に当たった時だけ、消滅演出と共有する節座標バッファを使う。
 ldx $6cd4
 lda $9800,x
 sta $db
 lda $989d,x
 sta $dc
 ldy #37
:
 lda ($db),y
 sta $7f80,y
 dey
 bpl :-
 jmp $d1b8
impact:
 ldy $6cdc
 bne done
 cmp $7a
 bcs :+
 lda $7a
:
 clc
 adc $6cd1
 sta $6cda
 lda $71
 clc
 adc #11
 sta $6cdb
 lda #12
 sta $6cdc
done:
 sec
 rts
