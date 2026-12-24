#!/bin/bash
# ブラウザを使うコマンドは必ずこれを通す： bash gpu.sh <コマンド …>  同時に3つまで。空きを待ってから動かす。一回100秒で打ち切る
K=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai; export TEMP=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai/tmp; export TMP=$TEMP; export TMPDIR=$TEMP
end=$((SECONDS+420)); while [ $SECONDS -lt $end ]; do for i in 1 2 3 4 5 6 7 8 9; do d=$K/slots/s$i; if mkdir $d 2>/dev/null; then U=$K/tmp/u$$_$RANDOM; mkdir -p $U; export TEMP=$U TMP=$U TMPDIR=$U; trap "rmdir $d 2>/dev/null; sleep 1; rm -rf $U 2>/dev/null || { sleep 4; rm -rf $U 2>/dev/null; }" EXIT; timeout 100 "$@"; exit $?; fi; if [ -n "$(find $d -maxdepth 0 -mmin +4 2>/dev/null)" ]; then rmdir $d 2>/dev/null; fi; done; sleep 3; done; echo "GPU の空きが無かった"; exit 75
