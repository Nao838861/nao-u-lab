# D: の下の新しい本体の複製へ当て直す（変わるファイルだけ元へ戻してから）
S=C:/Users/owner/AppData/Local/Temp/claude/f0b8bf49ffe7937b/a2dc6aa1-8db8-43e1-bac9-6c7656aa7f23/scratchpad; M=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/map
cp $S/w_map/site/js/outer.js $S/p200_files/site/js/; cp $S/w_map/tools/bake_outer.py $S/p200_files/tools/
for p in "$S/map_base $S/w_map" "$M/newbase $M/new"; do set -- $p; for f in site/js/world.js site/js/main.js site/js/engine.js site/index.html CLAUDE.md; do cp $1/$f $2/$f; done; (cd $2 && PYTHONUTF8=1 python $S/p200.py $S); done
