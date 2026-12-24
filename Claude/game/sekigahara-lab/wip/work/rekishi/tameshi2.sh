V="0dfbd24a91 e1a788abb8 70eb6a6cfd 3f837c7414 1fc4bcd790"; n=0
for h in $V; do bash ../kai/gpu.sh node toru.mjs $h tmp/$2/$h $1 ${3:-240} 1801 --step ${4:-240} --w 960 --h 540 --warm 20 > tmp/$2_$h.txt 2>&1 & n=$((n+1)); [ $n = 3 ] && wait; done; wait; grep -ahE "PAGEERR|空き" tmp/$2_*.txt
python ichiran.py tmp/$2.jpg 5 480 $(for f in $(ls tmp/$2/0dfbd24a91); do for h in $V; do echo tmp/$2/$h/$f; done; done)
