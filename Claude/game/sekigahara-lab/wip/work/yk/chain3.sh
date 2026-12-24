cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/yk; G="bash ../kai/gpu.sh"; export PYTHONUTF8=1 PYTHONDONTWRITEBYTECODE=1; YY=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/yk
r(){ n=$1; shift; for k in 1 2; do $G "$@" > log_$n.txt 2>&1; c=$?; echo "$n $c $(date +%T)" >> chain.txt; [ $c = 0 ] && break; done; }
r po node w0/tests/pv_sheet.mjs img/pvo 0.6 light 39.6 40.9 640
r skip node w1/tests/skip.mjs skip 0-2
r hn node t/pr.mjs $YY/w1 t/hash.js
r h00 node t/pr.mjs $YY/w00 t/hash.js
r ab node w1/tests/ab_ms.mjs $YY/w0,$YY/w1 high
r w0 node t/vid.mjs $YY/w1 vid2 44476 10 high 1 0 100
r w1 node t/vid.mjs $YY/w1 vid2 44476 10 high 1 100 200
r w2 node t/vid.mjs $YY/w1 vid2 44476 10 high 1 200 300
echo END2 >> chain.txt
