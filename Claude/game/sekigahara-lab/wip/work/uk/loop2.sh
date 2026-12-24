O=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/uk; cd $O; mkdir -p v6; rm -f nothing 2>/dev/null
for i in $(seq 1 14); do
  [ -e stop2 ] && break
  N=$(python -I -c "
import os
O='$O/v6/'
m=[k for k in range(0,768) if not os.path.exists(O+'%05d.jpg'%k)]
e=[k for k in m if k%2==0]; print(e[0] if e else m[0] if m else -1)"); [ "$N" = "-1" ] && break
  bash ../kai/gpu.sh node uks.mjs $O/h1 $O/v6 49080 $N 768 high 1280 2 > q$i.txt 2>&1; echo "$i $N $(date +%H:%M) $(ls v6 | wc -l) $(tail -1 q$i.txt)" >> loop2.txt
done; echo END >> loop2.txt
