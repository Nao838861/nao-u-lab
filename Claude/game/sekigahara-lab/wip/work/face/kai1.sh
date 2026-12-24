# bash kai1.sh <名前> <id…>   書き込み → 比較（kiroku/<id>/<名前>/）→ 並び fit/n_<id>.jpg
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face; . ./env.sh; n=$1; shift
cp fit/x/troops_n22_np.js n22/site/js/troops.js; python fit/put2.py > /dev/null; python fit/puth.py; node --check n2/site/js/kao.js || exit 1
for i in "$@"; do python hikaku_sabun.py $n $i n22 > fit/x/hs_$i.log 2>&1; echo "$i $(tail -1 fit/x/hs_$i.log | cut -c1-420)"; cp n2/site/js/kao.js fit/fit.json fit/guide.json fit/sc.json fit/kata.json kiroku/$i/$n/; python narab.py $i $n; done
