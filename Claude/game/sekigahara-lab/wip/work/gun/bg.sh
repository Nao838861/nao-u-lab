cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/gun
(cd w_t; for r in "2 3" "4 6"; do bash ../../kai/gpu.sh node tests/skip.mjs skip $r; done > ../r_skip2.txt 2>&1) &
seg(){ for k in 1 2 3; do rm -f mv_$1_$3/*.jpg; bash run.sh w_t mv_$1_$3 $2 .0333333 light 960 0 $4 $5 > r8_$1_$3.txt; grep -q '"err"' r8_$1_$3.txt && break; done; }
(seg nukegake nukegake:7.9635 0 0 2.79; seg nukegake nukegake:7.9635 1 2.8 99; seg toi_deppo toi_deppo:12.0005 0 0 3.49; seg toi_deppo toi_deppo:12.0005 1 3.5 99) &
(seg sakon sakon:9.8335 0 0 3.99; seg sakon sakon:9.8335 1 4 7.99; seg sakon sakon:9.8335 2 8 99; seg shimazu_shoot shimazu_shoot:12.7385 0 0 3.19;  seg shimazu_shoot shimazu_shoot:12.7385 1 3.2 99) &
wait; echo 終わり > r_bg.txt
