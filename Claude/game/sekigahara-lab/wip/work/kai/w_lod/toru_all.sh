cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai/w_lod; . ../../face/env.sh
g(){ timeout 600 bash ../gpu.sh node tori.mjs "$@" 2>&1 | cut -c1-300; }
O='"t":9.7,"nodof":1,"o":[-2862.84,-199.46,9.18385]'
C=$O',"q":"high","min":1.2,"cams":[[0,[9,2.2,-13],[0,1.2,12],38],[0.35,[4,10,-34],[0,1,14],38],[0.65,[0,45,-95],[0,0,30],38],[1,[0,260,-520],[0,0,60],38]],"n":330'
s(){ for k in 1 2 3; do [ -n "$(find raw/$1/$(printf %04d $(($4-1))).jpg -mmin -60 2>/dev/null)" ] && break; g b30221ea09 raw/$1 "{$C,\"tint\":$2,\"f0\":$3,\"f1\":$4}"; done; }
( s pull 0 0 110; s pull 0 110 220; s pull 0 220 330; s tint 1 0 110 ) &
( s tint 1 110 220; s tint 1 220 330; g b30221ea09 raw/cull "{$O,\"q\":\"high\",\"min\":1.2,\"cams\":[[0,[4,10,-34],[0,1,14],38]],\"stills\":[0],\"cull\":1}"; g b30221ea09 raw/head "{$O,\"play\":1,\"q\":\"high\",\"min\":1.2,\"cams\":[[0,[14,3.2,-22],[0,1.2,10],38],[1,[2,2.6,-18],[-2,1.2,14],38]],\"n\":160}" ) & wait; echo 完
