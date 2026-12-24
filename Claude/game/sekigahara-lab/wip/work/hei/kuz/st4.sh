cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hei; rm -f kuz/H4t/*
for v in $1; do OUT=H4t bash ../kai/gpu.sh node kuz/rec4.mjs $v $((v+1)) > log/h4_$v.txt 2>&1 & done; wait; cat $(for v in $1; do echo log/h4_$v.txt; done); python kuz/mon.py log/h4.jpg 3 900 $(ls kuz/H4t/*.jpg)
