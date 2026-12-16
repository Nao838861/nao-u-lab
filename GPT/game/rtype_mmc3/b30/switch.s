.segment "CODE"
.org $bfc5
    jmp $d38d
.res $bfd8-*, $ea
    lda $077b
    .repeat 5,i
    ora $077c+i
    .endrepeat
    beq $bfc5
    jmp $bf3d
