. ./env.sh; export BASE=l1; until grep -q 全部済み ../out/q83.log; do sleep 1; done
bash run2.sh ../out/k6_3.txt node kaizou6.mjs v/LD 3,5
bash run2.sh ../out/kz_a.txt node kaizou_ugoki.mjs v/LD auto 90 180
for s in 2,0 1,4; do bash run2.sh ../out/k6_${s%%,*}.txt node kaizou6.mjs v/LD $s; done
for i in 0,1 3,4 5; do TAG=_kl bash run2.sh ../out/kl_LE_${i%%,*}.txt node ab.mjs v/LE ultra $i 1 1; done
[ -s ../out/ab_v_L42_kl/5.rgb ] || TAG=_kl bash run2.sh ../out/kl_L42_5.txt node ab.mjs v/L42 ultra 5 1 1
for v in l1 v/L42 v/LE 'v/LD?taau=0'; do TAG=_kl2 bash run2.sh ../out/kl2_$(echo $v | tr -dc 'A-Za-z0-9').txt node ab.mjs "$v" ultra 2 1 1; done
bash run2.sh ../out/hyou.txt node hyou.mjs v/L42 3,2; echo 全部済み
