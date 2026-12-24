cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/yk; G="bash ../kai/gpu.sh"; export PYTHONUTF8=1 PYTHONDONTWRITEBYTECODE=1; YY=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/yk
until grep -q '^end' chain.txt; do sleep 2; done
r(){ n=$1; shift; for k in 1 2 3; do $G "$@" > log_$n.txt 2>&1; c=$?; echo "$n $c $(date +%T)" >> chain.txt; [ $c = 0 ] && break; done; }
r h00 node t/pr.mjs $YY/w00 t/hash.js
r w0 node t/vid.mjs $YY/w1 vid2 44476 10 high 1 0 100
r w1 node t/vid.mjs $YY/w1 vid2 44476 10 high 1 100 200
r w2 node t/vid.mjs $YY/w1 vid2 44476 10 high 1 200 300
echo END2 >> chain.txt
