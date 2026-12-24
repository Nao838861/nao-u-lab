# go.sh <記録名> <コマンド…> 空きが無ければ繰り返す
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/crowd2; n=$1; shift; for k in 1 2 3; do bash ../kai/gpu.sh node "$@" > log2/$n.txt 2>&1; r=$?; echo "exit $r $(date +%T)" >> log2/$n.txt; [ $r = 0 ] && break; done
