# 枠が空くまで何度でも待つ。bash go.sh <出力> <コマンド…>
o=$1; shift; for k in 1 2 3 4 5 6; do bash D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai/gpu.sh "$@" > $o 2>&1; [ $? -ne 75 ] && break; done; echo "終了 $(date +%T)" >> $o
