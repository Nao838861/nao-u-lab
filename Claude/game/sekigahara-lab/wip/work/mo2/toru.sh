# bash toru.sh <mae|ato> <hi|mo> <from> <to> <名前>
O=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/mo2; G=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai/gpu.sh; cd $O/$1; mkdir -p seg; J="window.__mo=1"; [ $2 = hi ] && J="window.__hi=1"
for i in 1 2 3; do bash $G node rec.mjs $3 $4 seg/$5.mp4 --w=960 --js="$J" > seg/$5.txt 2>&1; grep -q 完 seg/$5.txt && break; done; echo $1 $5 $(tail -1 seg/$5.txt)
