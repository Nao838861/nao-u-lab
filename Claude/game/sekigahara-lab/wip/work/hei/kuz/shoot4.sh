# 4章の撮影：足りないコマだけを探して撮る。同時3本
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hei; mkdir -p kuz/H4c
for r in $(seq 1 14); do python - > log/h4_todo.txt <<'P'
import os,json
N=len(json.load(open('kuz/hito_plan.json'))['V']); d='kuz/H4c/'; have={int(f[1:5]) for f in os.listdir(d) if f[0]=='f' and open(d+f,'rb').read()[-2:]==b'\xff\xd9'}; miss=[v for v in range(N) if v not in have]; R=[]
for v in miss:
    c=90 if v<900 else 70
    if R and v==R[-1][1] and R[-1][1]-R[-1][0]<c: R[-1][1]=v+1
    else: R.append([v,v+1])
for a,b in R: print(a,b)
P
 [ -s log/h4_todo.txt ] || break; k=0; while read a b; do b=${b%$'\r'}; bash ../kai/gpu.sh node kuz/rec4.mjs $a $b > log/h4s_$a.txt 2>&1 < /dev/null & k=$((k+1)); [ $((k%3)) = 0 ] && wait; done < log/h4_todo.txt; wait; done; cat log/h4s_*.txt; ls kuz/H4c/*.jpg | wc -l
