. ./env.sh; export BASE=l1; until grep -q 全部済み ../out/q87.log; do sleep 1; done
for s in 5 0 4 1; do grep -q "\"scene\": *\"$(python -c "print(['盆地','高い俯瞰','中空','乱戦','騎馬','武将'][$s])" )\"" ../out/kaizou6.jsonl 2>/dev/null || bash run2.sh ../out/k6b_$s.txt node kaizou6.mjs v/LD $s 6; done; echo 全部済み
