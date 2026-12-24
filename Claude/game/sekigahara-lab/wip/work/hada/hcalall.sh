cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hada; export PYTHONUTF8=1
A="yoshiharu wakisaka ogawa mori kikkawa kuroda ii gamo shimazu"; B="toyohisa konishi ukita ishida ieyasu fukushima kobayakawa todo honda"
for r in 1 2; do python hj.py >/dev/null; bash atn.sh; (for i in $A; do bash hcal.sh $i; done) & (for i in $B; do bash hcal.sh $i; done) & wait; done; python hj.py >/dev/null; bash atn.sh; echo 完
