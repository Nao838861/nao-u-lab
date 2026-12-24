# flows.sh <写し> <出力の頭> : 四場面の通し
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/gun/$1
bash ../../kai/gpu.sh node tests/flow.mjs ../$2_nuke 7:57 32 1 light 960 > ../r_$2_nuke.txt 2>&1 &
bash ../../kai/gpu.sh node tests/flow.mjs ../$2_toi 11:59 34 1 light 960 > ../r_$2_toi.txt 2>&1 &
bash ../../kai/gpu.sh node tests/flow.mjs ../$2_shi 12:44 28 1 light 960 > ../r_$2_shi.txt 2>&1 &
wait
