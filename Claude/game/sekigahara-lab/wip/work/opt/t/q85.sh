. ./env.sh; export BASE=l1; until grep -q 全部済み ../out/q84.log; do sleep 1; done
bash run2.sh ../out/hyou.txt node hyou.mjs v/L42 3,2; echo 全部済み
