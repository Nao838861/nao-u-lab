cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hei/ken; export TEMP=D:/AI/Nao_u_BOT/GPT/.tmp/claude-tmp; export TMP=$TEMP TMPDIR=$TEMP; k=0
for d in old/*/; do n=$(basename $d); node $d/tools/sim_test.mjs > r_$n.txt 2>&1 & k=$((k+1)); [ $((k%4)) = 0 ] && wait; done; wait
