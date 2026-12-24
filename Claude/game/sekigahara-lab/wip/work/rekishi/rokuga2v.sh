# v2 の録画。3本並列。足りないコマがあれば最大3回まで撮り直す
O=tmp/v2; mkdir -p $O
R(){ for k in 1 2 3; do n=0; for f in $(seq $3 $(($4-1))); do [ -f $O/$1/$(printf %05d $f).jpg ] && n=$((n+1)); done; [ $n = $(($4-$3)) ] && return; bash ../kai/gpu.sh node toru.mjs $1 $O/$1 michi2.mjs $3 $4 --seg $2 --warm 45 > $O/log_$1_$3.txt 2>&1; done; }
A=0dfbd24a91; B=e1a788abb8; C=70eb6a6cfd; D=3f837c7414; E=1fc4bcd790
( R $D 630 630 710; R $D 630 710 790; R $D 630 790 870; R $D 1275 1275 1355; R $D 1275 1355 1435; R $D 1275 1435 1515; ) &
( R $D 870 870 950; R $D 870 950 1030; R $D 870 1030 1110; R $D 870 1110 1171; R $D 1275 1515 1576; R $A 0 0 165; R $A 0 165 331; R $A 1080 1080 1220; R $A 1080 1220 1366; ) &
( R $E 1485 1485 1565; R $E 1485 1565 1645; R $E 1485 1645 1725; R $E 1485 1725 1800; R $B 240 240 380; R $B 240 380 526; R $C 435 435 580; R $C 435 580 721; ) &
wait; for h in $O/*/; do echo $h $(ls $h | wc -l); done; echo OWARI
