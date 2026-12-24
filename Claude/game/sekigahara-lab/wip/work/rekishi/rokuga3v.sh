# v3 の録画。3本並列。足りないコマがあれば最大3回まで撮り直す
O=tmp/v3; mkdir -p $O
R(){ for k in 1 2 3; do n=0; for f in $(seq $3 $(($4-1))); do [ -f $O/$1/$(printf %05d $f).jpg ] && n=$((n+1)); done; [ $n = $(($4-$3)) ] && return; bash ../kai/gpu.sh node toru.mjs $1 $O/$1 michi3.mjs $3 $4 --seg $2 --warm 45 > $O/log_$1_$3.txt 2>&1; done; }
S(){ for a in $(seq $2 $4 $(($3-1))); do b=$(($a+$4)); [ $b -gt $3 ] && b=$3; R $1 $2 $a $b; done; }
A=0dfbd24a91; B=e1a788abb8; C=0779beff8c; D=3f837c7414; E=1fc4bcd790
( S $D 824 1531 80 ) &
( S $D 1649 1966 80; S $A 0 316 160; S $A 1439 1741 160 ) &
( S $E 1874 2160 80; S $B 224 601 150; S $C 509 916 150 ) &
wait; for h in $O/*/; do echo $h $(ls $h | wc -l); done; echo OWARI
