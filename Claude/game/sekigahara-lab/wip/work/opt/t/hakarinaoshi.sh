# 測り直しはこれ1つ：bash hakarinaoshi.sh [版（v/ の名前）]   ほかの作業が止まっている時に。結果は out/hakari_<日時>/hyou.md
# ① 内部解像度 100%↔75%（6場面） ② p242 切↔入（5場面）。どちらも同じページの中で交互に切り替え、下20%と中央を出す
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/t; . ./env.sh; export BASE=l1; V=${1:-LD}; D=../out/hakari_$(date +%m%d_%H%M); mkdir -p $D; mv ../out/kaizou6.jsonl $D/mae.jsonl 2>/dev/null
for s in 3,5 2,0 1,4; do bash run2.sh $D/k6_${s%%,*}.txt node kaizou6.mjs v/$V $s 6 6; done; mv ../out/kaizou6.jsonl $D/kaizou6.jsonl
for s in 2 1 3 5 4; do bash run2.sh $D/pal_$s.txt node tog.mjs v/$V?taau=0 pal $s ultra 5 6 0; done
python hyou6.py $D > $D/hyou.md; cat $D/hyou.md
