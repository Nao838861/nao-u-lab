O=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/uk; cd $O; mkdir -p v5
bash ../kai/gpu.sh node ukt.mjs $O/wi1 16.8 > t_a2.txt 2>&1; echo "時刻表 $(date +%H:%M)" >> loop.txt
for i in $(seq 1 14); do
  N=$(python -I -c "
import os
O='$O/v5/'
m=[k for k in range(0,780) if not os.path.exists(O+'%05d.jpg'%k)]
e=[k for k in m if k%2==0]; print(e[0] if e else m[0] if m else -1)"); [ "$N" = "-1" ] && break
  bash ../kai/gpu.sh node uks.mjs $O/wi1 $O/v5 49080 $N 780 high 1280 2 > r$i.txt 2>&1; echo "$i $N $(date +%H:%M) $(ls v5 | wc -l) $(tail -1 r$i.txt)" >> loop.txt
done; echo END >> loop.txt
