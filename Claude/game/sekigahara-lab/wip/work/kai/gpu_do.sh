#!/bin/bash
# 土台の担当だけが使う優先枠（1つ）。使い方は gpu.sh と同じ
export TEMP=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai/tmp; export TMP=$TEMP TMPDIR=$TEMP; exec timeout 100 "$@"
