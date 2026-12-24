. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q81.log; do sleep 1; done
bash run2.sh ../out/kn_K4.txt node kiriren.mjs 'v/K4?vol=1' v4 5:1100:300
bash run2.sh ../out/kn_i1c.txt node kiriren.mjs i1 base2 2:1400:700
bash run2.sh ../out/kn_K4b.txt node kiriren.mjs 'v/K4?vol=1' v4b 2:1400:700
TAG=_kr bash run2.sh ../out/kr_K4.txt node ab.mjs 'v/K4?vol=1' ultra 5,4 1 4; echo 全部済み
