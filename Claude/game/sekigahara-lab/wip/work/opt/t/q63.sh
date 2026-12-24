. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q62.log; do sleep 1; done
for s in 0 1 2 3 4 5; do bash run2.sh ../out/lb_$s.txt node lodbun.mjs v/P6 $s; done; echo 全部済み
