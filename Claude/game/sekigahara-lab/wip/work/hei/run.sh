# run.sh <記録名> <コマンド…>：gpu.sh を通し、記録は D へ
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hei; n=$1; shift; bash ../kai/gpu.sh node "$@" > log/$n.txt 2>&1; r=$?; echo "exit $r $(date +%T)" >> log/$n.txt
