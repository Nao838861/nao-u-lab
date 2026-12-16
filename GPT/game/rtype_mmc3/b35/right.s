.segment "CODE"
.org $946c
; 壁・敵と重ならず右端だけを越える場合はXだけを確認する。
 stx $d8
 jsr dispatch
 ldy $d8
find:
 lda $6206,y
 cmp #32
 bcs remove
 iny
 cpy $c8
 bcc find
 rts
remove:
 tya
 tax
next:
 iny
 cpy $c8
 bcs done
 lda $6206,y
 cmp #32
 bcs next
 sta $6206,x
 lda $6266,y
 sta $6266,x
 lda $62c6,y
 sta $62c6,x
 inx
 bne next
done:
 stx $c8
 rts
dispatch:
 jmp ($d6)
