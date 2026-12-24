cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hei
for r in 1 2 3; do grep -q 大 log/cam_k.txt 2>/dev/null || bash jibun.sh node ken/cam.mjs kouho kuz/Cm 5 > log/cam_k.txt 2>&1; done
for r in 1 2 3; do [ -f kuz/Cn/info.json ] || bash jibun.sh node ken/cam.mjs nagasu kuz/Cn 5 340,420 > log/cam_n.txt 2>&1; done
