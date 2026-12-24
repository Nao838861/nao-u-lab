. ./env.sh; export BASE=j1; until grep -q 全部済み ../out/q73.log; do sleep 1; done
for i in 0,1,2 3,4; do TAG=_kiru bash run2.sh ../out/kiru_JA_b${i%%,*}.txt node ab.mjs v/JA ultra $i 1 1; done
bash run2.sh ../out/tobi_JP2.txt node tobi.mjs j1 v/JP; echo 全部済み
