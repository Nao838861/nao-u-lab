# 顔の担当の最新の js と解を写して、兜を当てる
cd /d/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai/w_kabuto; export PYTHONUTF8=1; mkdir -p moto; for i in 1 2 3 4 5 6; do cp ../../face/n2/site/js/*.js moto/; cp moto/kao.js moto/_k.mjs; cp moto/lords.js moto/_l.mjs; node --check moto/_k.mjs 2>/dev/null && node --check moto/_l.mjs 2>/dev/null && { cp moto/*.js s/js/; echo 写した; break; }; sleep 10; done; cp ../../face/fit/fit.json s/fit.json; cp mune.json s/; python p212.py s && python - <<'P'
import io
p='s/js/lords.js';s=io.open(p,encoding='utf-8',newline='').read();a="p.setXYZ(i, p.getX(i) * .94, 1.462 + (p.getY(i) - 1.44) * .93, p.getZ(i) * .94); }";assert s.count(a)==1
if '__K =' not in s:s=s.replace(a,a+' window.__K = hs.map((g) => [g.attributes.position.count, g.userData.part]);')
io.open(p,'w',encoding='utf-8',newline='').write(s)
P
