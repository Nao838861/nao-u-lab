. ./env.sh; export BASE=l1
bash tsunagi.sh v/LG u2 30 95
for k in 1 2 3 4; do L=$(python - <<'P'
import json,os
f='../out/takasa.jsonl'; d={json.loads(l)['h'] for l in open(f)} if os.path.exists(f) else set(); print(','.join(str(h) for h in (8,18,90) if h not in d))
P
); [ -z "$L" ] && break; bash run2.sh ../out/tkc_$k.txt node takasa.mjs v/LG $L; done
bash tsunagi.sh v/LG uF 30 95 1; bash tsunagi.sh v/LG u4 30 95 "" .75,.83,.91,1; bash tsunagi.sh v/LG d2 30 95
for v in R0 R1; do [ -s ../out/ab_v_${v}_rt/2.rgb ] || TAG=_rt bash run2.sh ../out/rt_$v.txt node ab.mjs v/$v ultra 3,2 1 1; done; echo 全部済み
