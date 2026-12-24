. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q70.log; do sleep 1; done
bash run2.sh ../out/tj_ac_v5.txt node taau4.mjs v/TB v5 .75 ca
bash run2.sh ../out/tj_d_v5.txt node taau4.mjs v/TB v5 .75 d 96
echo 全部済み
