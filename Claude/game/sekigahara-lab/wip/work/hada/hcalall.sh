cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hada; export PYTHONUTF8=1
for r in 1 2; do python hj.py >/dev/null; bash atn.sh; for i in $1; do bash hcal.sh $i; done; done; python hj.py >/dev/null; bash atn.sh; echo 完 $1
