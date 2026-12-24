# 頭の形が変わった後の、測り直し〜肌の図〜光の強さまで： bash zenbu.sh "sakon ishida …"
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hada; export PYTHONUTF8=1
bash hmall.sh "$1"; for i in $1; do python hs3.py $i && python hk.py $i; done
for r in 1 2; do python hj.py >/dev/null; bash atn.sh; for i in $1; do bash hcal.sh $i; done; done; python hj.py >/dev/null; bash atn.sh; cp hikari/hikari.json ../face/kiroku/hikari.json; echo 完
