. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q79.log; do sleep 1; done
TAG=_lq2 bash run2.sh ../out/lq2_P6body_1b.txt node ab.mjs v/P6body ultra 1 1 1; echo 全部済み
