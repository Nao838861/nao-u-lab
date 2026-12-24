#!/bin/bash
# 自分（hei）の仕事は同時に3本まで。枠が取れたら、共通の gpu.sh へ渡す。Chrome の作業フォルダは prof/<番号> に作らせ、終わったら消す
B=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hei; S=$B/slots
while [ $(df -m /d | tail -1 | awk '{print $4}') -lt 900 ]; do sleep 20; done
while :; do for i in 1 2 3; do if mkdir $S/$i 2>/dev/null; then echo $$ > $S/$i/pid; export HEI_PROF=$B/prof/p$$; trap "rm -f $S/$i/pid; rmdir $S/$i 2>/dev/null; for k in 1 2 3 4 5; do rm -rf $B/prof/p$$ 2>/dev/null; [ -d $B/prof/p$$ ] || break; sleep 1; done" EXIT; bash D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai/gpu.sh "$@"; exit $?; fi; p=$(cat $S/$i/pid 2>/dev/null); if [ -n "$p" ] && ! kill -0 $p 2>/dev/null; then rm -f $S/$i/pid; rmdir $S/$i 2>/dev/null; fi; done; sleep 2; done
