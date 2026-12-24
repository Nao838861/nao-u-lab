. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q61.log; do sleep 1; done
bash run2.sh ../out/pal_2.txt node tog.mjs v/P43 pal 2 ultra 4 6 1
bash run2.sh ../out/pal_1.txt node tog.mjs v/P43 pal 1 ultra 4 6 1
bash run2.sh ../out/pal_3.txt node tog.mjs v/P43 pal 3 ultra 4 6 1
bash run2.sh ../out/hlod_5.txt node tog.mjs v/P45 hlod 5 ultra 3 6 1
bash run2.sh ../out/hlod_2.txt node tog.mjs v/P45 hlod 2 ultra 3 6 1
echo 全部済み
