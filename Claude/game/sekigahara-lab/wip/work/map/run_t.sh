# 検査を gpu.sh 経由で一つずつ流す
G=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai/gpu.sh; cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/map
for a in "skip 0-1" "skip 2-3" "skip 4-5" "skip 6-6" "long"; do echo "== $1 skip.mjs $a"; bash $G node $1/tests/skip.mjs $a 2>&1 | cut -c1-260; echo "終了 ${PIPESTATUS[0]}"; done
