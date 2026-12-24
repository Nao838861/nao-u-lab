# 目当ての行が chain.txt に出るまで待つ
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/yk; until grep -q "^$1" chain.txt; do sleep 3; done; cat chain.txt; date
