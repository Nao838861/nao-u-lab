#!/bin/bash
# shot.sh 写し 出力 表
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face; bash ../kai/gpu.sh node kao.mjs $1 $2 $3 > $2.log 2>&1; echo "終了 $?"; grep -E "PAGEERR|CONSOLE|読込" $2.log | head; date +%T
