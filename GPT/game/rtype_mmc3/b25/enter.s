.segment "CODE"
.org $8d30
 bit $2002
 lda #$20
 sta $2006
 ldx #0
 stx $2006
 ; Both nametables in forced blank.
 .repeat 2,N
 .repeat 4,J
 ldx #0
: .repeat 8,I
 .if N=0
 lda $82a8+256*J+I,x
 .else
 lda $9000+256*J+I,x
 .endif
 sta $2007
 .endrepeat
 txa
 clc
 adc #8
 tax
 bne :-
 .endrepeat
 .endrepeat
 lda #$3f
 sta $2006
 ldx #0
 stx $2006
: lda $8298,x
 sta $2007
 inx
 cpx #16
 bne :-
 lda #$3f
 sta $2006
 lda #$1d
 sta $2006
 lda #$18
 jsr $ffb8
 ldx #35
: lda $8274,x
 sta $600f,x
 dex
 bpl :-
 lda #0
 ldx #0
: sta $7c00,x
 sta $7d00,x
 sta $7700,x
 inx
 bne :-
 ldx #63
: sta $7f00,x
 dex
 bpl :-
 jsr $ff45
 lda #2
 sta $06
 lda #0
 rts
