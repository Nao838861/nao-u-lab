cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/mo2; export PYTHONUTF8=1
cp shin/_mae5.js shin/motion.js; python te5.py shin/motion.js && python te6.py shin/motion.js || exit 1
(timeout 100 node nigiri.mjs shin/motion.js > n1.txt 2>&1 & timeout 100 node tobi.mjs shin/motion.js 40 > t5.txt 2>&1 & timeout 100 node haka.mjs shin/motion.js ato6.json > h6.txt 2>&1; wait); cat n1.txt; cut -c1-150 t5.txt; sed -n 2,14p h6.txt; grep "手首\|肘\|肩" h6.txt | tail -8
