. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q58.log; do sleep 1; done; K='[.04,1.75,4,2]'
bash run2.sh ../out/jl_c1.txt node jimen.mjs v/T8c c "A05=Q(.75,$K,-.3,1,.5);A10=Q(.75,$K,-.3,1,1);A20=Q(.75,$K,-.3,1,2)"
bash run2.sh ../out/jl_f1.txt node jimen.mjs v/T8c f "all=Q(.75,$K,-.3);A05=Q(.75,$K,-.3,1,.5);A10=Q(.75,$K,-.3,1,1)"; echo 全部済み
