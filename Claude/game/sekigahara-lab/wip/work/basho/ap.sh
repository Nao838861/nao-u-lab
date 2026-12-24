# bash ap.sh <先> : w_f3 の複製に p260 を当てて確かめる
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/basho; rm -rf $1; mkdir $1; cp -r ../main/w_f3/. $1/; (cd $1; python ../p260.py D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai) 2>&1 | tail -2 | cut -c1-300; n=ok; for f in $1/site/js/*.js; do node --check --input-type=module < $f 2>/dev/null || { n=NG; echo NG $f; }; done; echo $1 check $n
