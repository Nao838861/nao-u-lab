# js/motion.js から直した版を作り直す： bash zenbu.sh   （順番を変えない）
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/mo2; export PYTHONUTF8=1
[ -f shin/_mae5.js ] || exit 1
cp shin/_mae5.js shin/motion.js; for q in te5 te6 te7 uma3 $(ls hito_*.py 2>/dev/null | sed 's/.py//'); do python $q.py shin/motion.js || exit 1; done
[ "$1" = nobake ] || node nigiri_bake.mjs shin
