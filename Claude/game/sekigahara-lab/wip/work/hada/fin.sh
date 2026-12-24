cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hada; for p in "l1 s_l1" "l2 s_l2" "f1 s_f1" "f2 s_f2" "x s_x"; do set -- $p; rm -rf $1; bash run2.sh w_d $1 $2.json high 640 800; done; echo 完 > fin.log
