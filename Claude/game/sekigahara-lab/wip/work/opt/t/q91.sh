. ./env.sh; export BASE=l1; until grep -q 全部済み ../out/q90.log; do sleep 1; done
rm -f ../out/takasa.jsonl; for h in 2.2,4,6 8,12,18 28,45,90; do bash run2.sh ../out/tk_${h%%,*}.txt node takasa.mjs v/LD $h; done
bash run2.sh ../out/kz_z.txt node kaizou_ugoki.mjs v/LD k2 0 400; echo 全部済み
