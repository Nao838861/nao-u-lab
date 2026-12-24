cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face; . ./env.sh
python -c "
import json;a=json.load(open('g_h1.json'));s=dict(next(x for x in a if x.get('ms')));json.dump([dict(s,name='t%d'%k) for k in range(4)],open('fit/x/ab.json','w'))"
for r in 1 2 3; do for n in n26 n24; do bash ../kai/gpu.sh node kao.mjs $n fit/x/ab_$n fit/x/ab.json > fit/x/ab.log 2>&1; echo "$n 枠$(ls ../kai/slots | wc -l) $(grep 時間 fit/x/ab.log | sed 's/.*下から2割//' | tr '\n' '|')"; done; done; echo 完
