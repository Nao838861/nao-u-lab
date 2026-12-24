# bash mawasu.sh <名前>  （形は計算済み）比較を描き、寄りと並びと値を出す。裏で回す
cp fit/x/troops_n22_sakon.js n22/site/js/troops.js; NOFIT=1 bash sk.sh $1 > fit/x/sk_$1.log 2>&1; [ -s kiroku/sakon/$1/3d.jpg ] || { echo 描けず; grep -v '^$' fit/x/hs.log | tail -2 | cut -c1-200; exit 1; }
cmp n2/site/js/kao.js n22/site/js/kao.js && echo 反映済み; python mepair.py $1; cp fit/zz.jpg fit/me_$1.jpg; python nara.py $1; cp fit/zz.jpg fit/nara_$1.jpg; python shiki.py $1; grep "顎の下\|上まぶた" fit/x/sk_$1.log | cut -c1-400; python bunkai.py $1 | grep "==\|眉\|目	"; python shirome.py $1
bash ../kai/gpu.sh node lab.mjs n22 fit/sk8_$1.jpg fit/sk8.json 4 480 540 > fit/x/lab.log 2>&1; ls fit/sk8_$1.jpg
