. ./env.sh; export BASE=l1; until grep -q 全部済み ../out/q92.log; do sleep 1; done
bash run2.sh ../out/k6_20.txt node kaizou6.mjs v/LD 0 6 6; bash run2.sh ../out/k6_21.txt node kaizou6.mjs v/LD 2 6 6
bash run2.sh ../out/kn_l1.txt node kiriren.mjs l1 L1 5:1100:300,2:1400:700
bash run2.sh ../out/kn_K5.txt node kiriren.mjs 'v/K5?vol=1' K5 5:1100:300,2:1400:700
for v in 'v/K5?vol=1' ; do TAG=_kr bash run2.sh ../out/kr_K5.txt node ab.mjs "$v" ultra 5,4 1 4; done; TAG=_kr bash run2.sh ../out/kr_L42.txt node ab.mjs v/L42 ultra 5,4 1 4; echo 全部済み
