. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q78.log; do sleep 1; done
bash run2.sh ../out/tj_ac_v5c.txt node taau4.mjs v/TB v5 .75 ac; echo 全部済み
