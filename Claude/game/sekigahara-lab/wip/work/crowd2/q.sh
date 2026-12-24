# 前後を1本ずつ、合わせて2本まで
O=p231_files/tests/crowd_obst.mjs
for v in $1; do bash go.sh k1$v $O kamae,ishida,otani w_$v; bash go.sh k2$v $O ukita,ieyasu,taisen w_$v; bash go.sh k3$v $O kuzure,o1,o2,o3 w_$v; bash go.sh kr$v w_$v/tests/crowd_robust.mjs w_$v new; bash go.sh kc$v w_$v/tests/crowd.mjs cr_$v pull,fast new; bash go.sh kd$v w_$v/tests/crowd.mjs cr_$v stop,descent new; done
