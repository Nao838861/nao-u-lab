. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q63.log; do sleep 1; done
bash run2.sh ../out/tj_d_v4.txt node taau4.mjs v/TA v4 .75 d 96
bash run2.sh ../out/tj_ac_v4.txt node taau4.mjs v/TA v4 .75 ac
bash run2.sh ../out/kiri_5.txt node tog.mjs v/K1 vol 5 ultra 3 6 1
bash run2.sh ../out/kiri_2.txt node tog.mjs v/K1 vol 2 ultra 3 6 1
echo 全部済み
