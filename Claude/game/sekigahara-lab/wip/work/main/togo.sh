#!/bin/bash
# 統合： bash togo.sh <新しい写しの名前> <差分.py …>   w_int を複製し、順に当て、止まった差分を報告する
W=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/main; K=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai; export PYTHONUTF8=1 PYTHONDONTWRITEBYTECODE=1
BASE=${BASE:-w_int}; N=$W/$1; shift; [ -e "$N" ] && { echo "既にある: $N"; exit 1; }; cp -r $W/$BASE $N; cd $N
for p in "$@"; do A=$K; q=$(dirname "$p"); [ -e "$q/ed.py" ] && [ -d "${p%.py}_files" ] && A=$(cygpath -m "$q"); cp -r site site_keep_tmp; if python "$p" $A > ../togo.log 2>&1; then echo "合 $p"; else echo "否 $p"; tail -2 ../togo.log | cut -c1-400; rm -r site; mv site_keep_tmp site; continue; fi; rm -r site_keep_tmp; done
for f in site/js/*.js; do node --check $f || echo "NG $f"; done
