# 全部当て直して測り、棒人間を描く
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/mo2; export PYTHONUTF8=1
cp shin/motion_te.js shin/motion.js && python uma.py shin/motion.js && python uma2.py shin/motion.js || exit 1
node by.mjs || exit 1
(timeout 100 node haka.mjs shin/motion.js ato5.json > h5.txt 2>&1 & node bou.mjs shin/motion.js 16 b1.json hRun hTrot hCant hWalk; wait)
for c in Run Trot Cant Walk; do python e.py b0.json b1.json h$c e_$c.jpg & done; wait
sed -n 2,14p h5.txt; grep "^馬" h5.txt; tail -1 h5.txt
