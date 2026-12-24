# seg.sh <版> <場面>：90コマずつ撮る。失敗は1回だけやり直す
for a in 0 90; do for k in 1 2; do bash run.sh s_$1_$2_$a rec.mjs $1 $1$2 $2 $a $((a+90)); grep -q 'exit 0' log/s_$1_$2_$a.txt && break; done; done
