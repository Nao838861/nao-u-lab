cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face; rm -f fit/x/$1.done; python fit/sheet2.py $1 $2 $3 > fit/x/$1.log 2>&1; date +%T >> fit/x/$1.log; echo 1 > fit/x/$1.done
