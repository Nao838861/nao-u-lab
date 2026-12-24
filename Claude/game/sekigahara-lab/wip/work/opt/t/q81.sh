. ./env.sh; for k in $(seq 1 200); do grep -qa 終了 ../out/kn_K2b.txt && break; sleep 1; done
export BASE=i1
bash run2.sh ../out/kn_K3.txt node kiriren.mjs 'v/K3?vol=1' v3 5:1100:300
TAG=_kr bash run2.sh ../out/kr_K3.txt node ab.mjs 'v/K3?vol=1' ultra 5,4 1 4
bash run2.sh ../out/kn_K3b.txt node kiriren.mjs 'v/K3?vol=1' v3 4:1400:800,2:1400:700
bash run2.sh ../out/tj_ac_v5c.txt node taau4.mjs v/TB v5 .75 ac
export BASE=j1; for i in 0,1,2 3,4 5; do TAG=_kiru bash run2.sh ../out/kiru_JC_${i%%,*}.txt node ab.mjs v/JC ultra $i 1 1; done
export BASE=i1; TAG=_lq2 bash run2.sh ../out/lq2_P6body_1b.txt node ab.mjs v/P6body ultra 1 1 1; echo 全部済み
