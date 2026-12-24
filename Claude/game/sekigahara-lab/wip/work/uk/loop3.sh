O=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/uk; cd $O; mkdir -p v7; N=40
for i in 1 2 3 4 5; do bash ../kai/gpu.sh node uks.mjs $O/h1 $O/v7 49080 $N 770 high 1280 20 > s$i.txt 2>&1; M=$(grep -a '^次' s$i.txt | awk '{print $2}'); [ -n "$M" ] && N=$M; echo "$i $(date +%H:%M) $N" >> loop3.txt; [ $N -ge 770 ] && break; done; echo END >> loop3.txt
