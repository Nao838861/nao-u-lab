. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q74.log; do sleep 1; done
bash run2.sh ../out/tj_ac_v5b.txt node taau4.mjs v/TB v5 .75 ca; echo 全部済み
