. ./env.sh; export BASE=l1
for s in 0 5 2; do bash run2.sh ../out/kumo_$s.txt node tog.mjs l1 kumo,hosu $s ultra 3 4 0; done; echo 全部済み
