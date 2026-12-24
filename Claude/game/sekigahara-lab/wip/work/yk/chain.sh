cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/yk; Y=$PWD; G="bash ../kai/gpu.sh"; export PYTHONUTF8=1 PYTHONDONTWRITEBYTECODE=1
r(){ n=$1; shift; for k in 1 2 3; do $G "$@" > log_$n.txt 2>&1; c=$?; echo "$n $c $(date +%T)" >> chain.txt; [ $c = 0 ] && break; done; }
YY=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/yk
r snew node w1/tests/snap.mjs img/new2 t/s5.json high 1600
r sold node w0/tests/snap.mjs img/old2 t/s5.json high 1600
r v0 node t/vid.mjs $YY/w1 vid 44476 10 high 1 0 100
r v1 node t/vid.mjs $YY/w1 vid 44476 10 high 1 100 200
r v2 node t/vid.mjs $YY/w1 vid 44476 10 high 1 200 300
r pn node w1/tests/pv_sheet.mjs img/pvn 0.6 light 39 42 640
r po node w0/tests/pv_sheet.mjs img/pvo 0.6 light 39 42 640
r skip node w1/tests/skip.mjs skip 0-2
r ab node w1/tests/ab_ms.mjs $YY/w0,$YY/w1 high
r hn node t/pr.mjs $YY/w1 t/hash.js
r ho node t/pr.mjs $YY/w0 t/hash.js
echo end >> chain.txt
