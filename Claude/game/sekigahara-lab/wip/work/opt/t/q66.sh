. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q65.log; do sleep 1; done
bash run2.sh ../out/pal_2b.txt node tog.mjs v/P43 pal 2,1 ultra 1 6 1
bash run2.sh ../out/pal_5b.txt node tog.mjs v/P43 pal 5,3 ultra 2 6 1
echo 全部済み
