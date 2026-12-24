. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q72.log; do sleep 1; done
Z=5:1100:300,4:1400:800,2:1400:700
bash run2.sh ../out/kn_i1.txt node kiriren.mjs i1 base $Z
bash run2.sh ../out/kn_K1.txt node kiriren.mjs 'v/K1?vol=1' vol $Z; echo 全部済み
