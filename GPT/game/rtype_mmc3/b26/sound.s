.segment "CODE"
.org $9c00
; Music cue by camera, PRG736 bank 28
 lda #1
 ldx $1b
 cpx #4
 bcc selected
 bne boss
 ldx $1a
 cpx #$9b
 bcc selected
boss:
 lda #2
 ldx $607a
 beq selected
 lda #3
selected:
 cmp $93
 bne change
 jmp $8053
change:
 jmp $8004
.res $9c30-*, $ea
; Per-note timer / duty, X = 6 on pulse 1, 8 on pulse 2
 ldy $61f3,x
 beq silent
 lda $9a00,y
 cmp $61e7,x
 beq same
 sta $61e7,x
 pha
 sty $ac
 ldy $816a,x
 pla
 sta $4003,y
 lda #0
 sta $4001,y
 ldy $ac
same:
 lda $9900,y
 pha
 lda $9b00,y
 ldy $816a,x
 sta $4002,y
 pla
 sta $4000,y
 rts
silent:
 ldy $816a,x
 lda #$30
 sta $4000,y
 rts
