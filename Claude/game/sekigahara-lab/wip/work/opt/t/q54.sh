. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q53.log; do sleep 2; done
for k in c f; do for A in 't0=Q(.75);k1=Q(.75,[.04,1.75,2.3,1.25]);k2=Q(.75,[.15,1.75,4,1.25])' 'g2=Q(.75,[.15,1.75,2.3,2]);lb=Q(.75,undefined,-.5);all=Q(.75,[.04,1.75,4,2],-.3)'; do bash run2.sh ../out/jj_${k}_${A%%=*}.txt node jimen.mjs v/T8b $k "$A"; done; done; echo 全部済み
