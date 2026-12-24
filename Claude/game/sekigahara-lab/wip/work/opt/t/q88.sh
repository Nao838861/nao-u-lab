. ./env.sh; until grep -q 全部済み ../out/q89.log; do sleep 1; done
for w in "105 145" "290 330"; do set -- $w; bash tsunagi.sh v/LD k2 $1 $2; bash tsunagi.sh v/LD kF $1 $2 1; bash tsunagi.sh v/LD k4 $1 $2 '' .75,.83,.91,1; done; echo 全部済み
