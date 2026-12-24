G=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai/gpu.sh; cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/map
until grep -q "^== in skip.mjs long" t_in.txt; do sleep 5; done
for a in "1-2" "3-4" "5-6" "6-9"; do echo "== skip $a"; bash $G node in/tests/skip.mjs skip $a 2>&1 | cut -c1-260; echo "終了 ${PIPESTATUS[0]}"; done
echo "== jump"; bash $G node in/tests/jump.mjs 2>&1 | cut -c1-300; echo "終了 ${PIPESTATUS[0]}"
