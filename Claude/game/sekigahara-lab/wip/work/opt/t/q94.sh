. ./env.sh; export BASE=l1; until grep -q 全部済み ../out/q93.log; do sleep 1; done
for k in 1 2 3 4 5 6 7; do L=$(python - <<'P'
import json,os
f='../out/takasa.jsonl'; d={json.loads(l)['h'] for l in open(f)} if os.path.exists(f) else set(); print(','.join(str(h) for h in (45,8,18,2.2,4,6,12,28,90) if h not in d))
P
); [ -z "$L" ] && break; bash run2.sh ../out/tkb_$k.txt node takasa.mjs v/LD $L; done
for n in u2 d2; do bash tsunagi.sh v/LD $n 0 110; done; for n in uF dF; do bash tsunagi.sh v/LD $n 0 110 1; done; for n in u4 d4; do bash tsunagi.sh v/LD $n 0 110 "" .75,.83,.91,1; done; echo 全部済み
