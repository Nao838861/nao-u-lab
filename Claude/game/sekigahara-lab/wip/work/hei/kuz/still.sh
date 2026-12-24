# still.sh <重ね> <名> <秒,秒…> [列]：静止画を出して一覧にする
export TEMP=D:/AI/Nao_u_BOT/GPT/.tmp/claude-tmp; export TMP=$TEMP TMPDIR=$TEMP; cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hei/kuz; mkdir -p still/$2; COMP=$1 bash ../../kai/gpu.sh node render.mjs still still/$2 $3
F=""; for t in ${3//,/ }; do F="$F still/$2/$(printf '%5s' $t | tr ' ' 0).jpg"; done; python ../ken/ichiran.py ../log/$2.jpg ${4:-3} $F
