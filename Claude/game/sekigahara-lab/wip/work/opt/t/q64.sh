. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q61.log; do sleep 1; done
bash run2.sh ../out/tj_d_v4.txt node taau4.mjs v/TA v4 .75 d 96
bash run2.sh ../out/tj_ac_v4.txt node taau4.mjs v/TA v4 .75 ac
echo 全部済み
