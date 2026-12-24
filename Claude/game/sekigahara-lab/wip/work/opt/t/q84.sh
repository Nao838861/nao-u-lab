. ./env.sh; export BASE=l1; until grep -q 全部済み ../out/q83.log; do sleep 1; done
bash run2.sh ../out/kz_a.txt node kaizou_ugoki.mjs v/LC auto 90 180
for s in 3,5 2,0 1,4; do bash run2.sh ../out/k6_${s%%,*}.txt node kaizou6.mjs v/LC $s; done; echo 全部済み
