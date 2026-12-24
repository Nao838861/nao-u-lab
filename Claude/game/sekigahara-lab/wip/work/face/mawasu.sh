# bash mawasu.sh <回名> <本編の出力> <id…>：p215 を作り直して本編と検査の光の両方で描く
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face; . ./env.sh; n=$1; o=$2; shift 2
python gen_p215.py && cp n30/mae/*.js n30/site/js/ && cp n31/site/img/hada_map.jpg n30/site/img/ && (cd n30; python ../p215.py); for f in kao lords troops; do cp n30/site/js/$f.js fit/x/chk_$f.mjs; node --check fit/x/chk_$f.mjs && echo ok $f; done
bash ../kai/gpu.sh node kao.mjs n30 $o g_j1a.json > fit/x/$o.log 2>&1; echo "本編 $? 異常 $(tr '\0' ' ' < fit/x/$o.log | grep -a -c 'PAGEERR\|CONSOLE\|Error')"
bash ../kai/gpu.sh node hlab.mjs n22 show fit/kaku_0.jpg fit/x/kaku_0.json 6 420 470 > fit/x/kaku_0.log 2>&1; echo "叫び $?"
bash kai1.sh $n "$@" > fit/x/kai_$n.log 2>&1; ls kiroku/*/${n}_narabi.jpg; echo 終わり
