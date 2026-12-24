. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q51.log; do sleep 2; done
A='n=Q(0);sei=Q(0);t0=Q(.75);k1=Q(.75,[.04,1.75,2.3,1.25]);k2=Q(.75,[.15,1.75,4,1.25]);g2=Q(.75,[.15,1.75,2.3,2]);lb=Q(.75,undefined,-.5);all=Q(.75,[.04,1.75,4,2],-.3)'
bash run2.sh ../out/ji_c.txt node jimen.mjs v/T8b c "$A"; bash run2.sh ../out/ji_f.txt node jimen.mjs v/T8b f "$A"; echo 全部済み
