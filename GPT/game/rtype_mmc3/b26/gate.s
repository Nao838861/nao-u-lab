.segment "CODE"
.org $927f
; d0 = left world column, d2 = first row, d3 = left screen column.
; First reject any pose that could touch terrain or a turret.
 ldy $d0
 cpy #166
 bcs slow
 cpy $d5
 bcc slow
 lda $d3
 cmp #26
 bcs slow
 lda $1c
 eor $c3
 and #31
 bne slow
 lda $d2
 cmp $855a,y
 bcc slow
 cmp $8600,y
 bcs slow
 tay
 lda $63ce,y
 ora $63cf,y
 ora $63d0,y
 ora $63d1,y
 ora $63d2,y
 ora $63d3,y
 beq fast
 sta $d6
 lda $d0
 and #31
 tax
 lda $63ae,x
 .repeat 3
 ldy $8490,x
 ora $63ae,y
 ldx $8490,y
 ora $63ae,x
 .endrepeat
 and $d6
 beq fast
slow:
 lda $da
 and #3
 asl
 tax
 lda $8030,x
 sta $d6
 lda $8031,x
 sta $d7
 jmp ($d6)
fast:
 lda $da
 and #3
 asl
 tax
 lda $8038,x
 sta $d6
 lda $8039,x
 sta $d7
 ldx $c8
 jmp ($d6)
