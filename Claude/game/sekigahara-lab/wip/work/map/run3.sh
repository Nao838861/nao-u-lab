G=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai/gpu.sh; cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/map
for s in "2 6" "26 30" "50 54" "74 78"; do for r in ib in; do echo "$r $s"; bash $G node $r/tests/pv_sheet.mjs D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/map/pv_$r 1 light $s 640 2>&1 | cut -c1-200; echo "終了 ${PIPESTATUS[0]}"; done; done
