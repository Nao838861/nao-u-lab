cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/map
q(){ o=$1; shift; for i in 1 2 3; do bash ../kai/gpu.sh node "$@" > $o 2>&1; e=$?; echo "終了 $e" >> $o; [ $e = 75 ] || break; done; }
case $1 in
 a) q t_long_in.txt long_in.mjs long; q t_long_ib.txt long_ib.mjs long;;
 b) q t_jump.txt in/tests/jump.mjs;;
 c) q t_pv2.txt ib/tests/pv_sheet.mjs $PWD/pv_ib2 1 light 26 30 640; q t_pv3.txt ib/tests/pv_sheet.mjs $PWD/pv_ib2 1 light 2 6 640;;
esac
