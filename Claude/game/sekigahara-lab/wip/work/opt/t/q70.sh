. ./env.sh; export BASE=j1; until grep -q 全部済み ../out/q69.log; do sleep 1; done
bash run2.sh ../out/pal_n.txt node pal_n.mjs v/JP 1,3,0,5
TAG=_kiru bash run2.sh ../out/kiru_JA_0.txt node ab.mjs v/JA ultra 5,2 1 4
bash run2.sh ../out/tobi_JP.txt node tobi.mjs j1 v/JP
echo 全部済み
