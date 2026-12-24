# kan3.sh <名> <重ねのフォルダ> <終わりの秒> <区間の秒>：足りない区間だけ書き出して、つなぐ（自分の3枠を通す）
export TEMP=D:/AI/Nao_u_BOT/GPT/.tmp/claude-tmp; export TMP=$TEMP TMPDIR=$TEMP; cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hei/kuz; N=$1; export COMP=$2; E=$3; S=$4
n=$(python -c "import math;print(math.ceil($E/$S))" | tr -d '\r')
for r in 1 2 3 4; do k=0; for i in $(seq 1 $n); do grep -q 完 log/r_$N.$i.txt 2>/dev/null && continue; read a b < <(python -c "print(($i-1)*$S,min($E,$i*$S))" | tr -d '\r'); bash ../jibun.sh node render.mjs $a $b seg/$N.$i.mp4 > log/r_$N.$i.txt 2>&1 < /dev/null & k=$((k+1)); [ $((k%3)) = 0 ] && wait; done; wait; done
cat log/r_$N.*.txt | sort | uniq -c | head; bash enc.sh $N $n
