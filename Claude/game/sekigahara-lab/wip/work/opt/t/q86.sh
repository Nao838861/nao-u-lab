. ./env.sh; export BASE=l1; until grep -q 全部済み ../out/q85.log; do sleep 1; done
for v in l1 v/L42 'v/LC?taau=0'; do TAG=_kl2 bash run2.sh ../out/kl2_$(echo $v | tr -dc 'A-Za-z0-9').txt node ab.mjs "$v" ultra 2 1 1; done; echo 全部済み
