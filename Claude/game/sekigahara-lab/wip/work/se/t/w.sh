# w.sh <できるはずの物> <記録> <コマンド…>  物ができるまで順番を待ち直す（最大4回）
cd /d/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/se; o=$1; l=$2; shift 2; for i in 1 2 3 4; do bash ../kai/gpu.sh "$@" > $l 2>&1; r=$?; [ -e $o ] && { echo "済 $o $r"; exit; }; done; echo "だめ $o $r"
