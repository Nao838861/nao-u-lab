. ./env.sh; export BASE=l1; until grep -q 全部済み ../out/q97.log; do sleep 1; done
for s in 2,5 0,1 3; do bash run2.sh ../out/vk_${s%%,*}.txt node tog.mjs v/M2 volk $s ultra 4 5 0; done
for s in 5,2 0,1; do TAG=_vn bash run2.sh ../out/vkab_${s%%,*}.txt node ab.mjs v/M2 ultra $s 1 1; done; echo 全部済み
