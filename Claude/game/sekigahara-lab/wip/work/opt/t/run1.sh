# 前の自分のブラウザが閉じるのを待ち、枠を取って走らせる。bash run1.sh <出力> <コマンド…>
o=$1; shift; for k in 1 2 3; do bash D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai/gpu.sh "$@" > $o 2>&1; c=$?; [ $c -ne 75 ] && break; done; echo "終了 $c $(date +%T)" >> $o
