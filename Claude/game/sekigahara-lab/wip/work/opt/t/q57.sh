. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q56.log; do sleep 2; done; K='[.15,1.75,4,1.25]'
bash run2.sh ../out/jk_c1.txt node jimen.mjs v/T8c c "g05=Q(.75,$K,0,1,.5);g10=Q(.75,$K,0,1,1);g15=Q(.75,$K,0,1,1.5);g10b=Q(.75,$K,-.3,1,1)"
bash run2.sh ../out/jk_f1.txt node jimen.mjs v/T8c f "k2=Q(.75,$K);g05=Q(.75,$K,0,1,.5);g10=Q(.75,$K,0,1,1)"; echo 全部済み
