. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q58.log; do sleep 1; done; for i in 2 5 3; do bash run2.sh ../out/uchi4_$i.txt node uchi4.mjs i1 $i 4; done; echo 全部済み
