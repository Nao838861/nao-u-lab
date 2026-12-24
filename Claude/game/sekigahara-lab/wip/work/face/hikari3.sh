# bash hikari3.sh <id…>  下描き → 光を解く。一つでも描けなければ、その人は解かずに「失敗」と出す
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face; . ./env.sh; python hikari3.py make "$@" || exit 1; ng=0
for i in "$@"; do ok=1; for k in 0 1 2 3; do o=fit/x/base_${i}_$k; m=$(date +%s); for t in 1 2 3; do bash ../kai/gpu.sh node hlab.mjs n22 show $o.jpg $o.json 12 480 558 > $o.log 2>&1 && break; echo "$i $k 描き直し $t"; done; [ -s $o.jpg ] && [ $(stat -c %Y $o.jpg) -ge $m ] || ok=0; done
if [ $ok = 1 ]; then python hikari3.py solve $i || ng=1; else echo "$i 失敗"; ng=1; fi; done; exit $ng
