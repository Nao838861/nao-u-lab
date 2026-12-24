cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/map; W=$PWD
q(){ o=$1; shift; for i in 1 2 3; do bash ../kai/gpu.sh node "$@" > $o 2>&1; e=$?; echo "終了 $e" >> $o; [ $e = 75 ] || break; done; }
q t_j2_in.txt jump2_in.mjs; q t_j2_ib.txt jump2_ib.mjs
q t_ab1.txt ab3.mjs $W/ib,$W/in high; q t_ab2.txt ab3.mjs $W/in,$W/ib high
