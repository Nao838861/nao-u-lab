. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q76.log; do sleep 1; done
bash run2.sh ../out/kn_K2.txt node kiriren.mjs 'v/K2?vol=1' v2 5:1100:300,4:1400:800
bash run2.sh ../out/kn_i1b.txt node kiriren.mjs i1 base2 4:1400:800,2:1400:700
bash run2.sh ../out/kn_K2b.txt node kiriren.mjs 'v/K2?vol=1' v2b 4:1400:800,2:1400:700
TAG=_kr bash run2.sh ../out/kr_K2.txt node ab.mjs 'v/K2?vol=1' ultra 5,4 1 4
TAG=_lq bash run2.sh ../out/kr_K2n.txt node ab.mjs v/K2 ultra 2 1 1; echo 全部済み
