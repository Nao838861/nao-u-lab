cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/motion/w_mo; mkdir -p ../gf
for c in d0A d0B d1A d1B d3A d4A d4B d8A d8B kataRun kcRun kFlinch kShout kWary kSlash; do node tools/grip_fix.mjs site/js/motion.js ../gf/$c.json $c & done; wait
