. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q68.log; do sleep 1; done
TAG=_kr bash run2.sh ../out/kr_i1.txt node ab.mjs i1 ultra 5,4 1 4
TAG=_kr bash run2.sh ../out/kr_K1.txt node ab.mjs 'v/K1?vol=1' ultra 5,4 1 4; echo 全部済み
