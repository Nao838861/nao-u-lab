# run.sh <写し> <出力> <list> <gap> <q> <w> <audio> [t0 t1]
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/gun/$1; bash ../../kai/gpu.sh node tests/gun.mjs ../$2 $3 $4 $5 $6 $7 ${8:-0} ${9:-99} 2>&1 | grep --line-buffered -av "performance w\|parameter .late\|Program Info\|^ *$"
