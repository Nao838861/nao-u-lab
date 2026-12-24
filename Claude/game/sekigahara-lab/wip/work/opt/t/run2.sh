# 自分のブラウザは一度に一つ。鍵を取ってから run1.sh と同じことをする
L=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/t/lock; until mkdir $L 2>/dev/null; do sleep 1; done; trap "rmdir $L" EXIT; bash run1.sh "$@"
