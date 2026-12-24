# seg.sh <場面> <始め> <終わり> <刻み>：区間ごとに撮る。失敗は2回までやり直す
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hei; n=$1; a=$2; while [ $a -lt $3 ]; do b=$((a+$4)); [ $b -gt $3 ] && b=$3; for q in 1 2 3; do bash ../kai/gpu.sh node kuz/recz.mjs $n $a $b > log/ky_$n.$a.txt 2>&1; grep -q 完 log/ky_$n.$a.txt && break; done; a=$b; done
