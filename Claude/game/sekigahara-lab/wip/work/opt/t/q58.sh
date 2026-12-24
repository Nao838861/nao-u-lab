. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q57.log; do sleep 2; done; for i in 2 1 3; do bash run2.sh ../out/uchi3_$i.txt node uchi3.mjs i1 $i 5; done; echo 全部済み
