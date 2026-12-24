#!/bin/bash
# 本体へ入れる： bash ireru.sh <基準の写し> <新しい写し>   基準との差だけを、三方マージで本体に当てる。衝突したら報告し、そのファイルは書かない
W=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/main; L=D:/AI/Nao_u_BOT/Claude/game/sekigahara-lab; B=$W/$1; N=$W/$2; bad=0
while read -r f; do f=${f#./}; case $f in *__pycache__*|tests/_exp.mjs|tests/_rec.mjs) continue;; esac
  if [ ! -e "$B/$f" ]; then if [ -e "$L/$f" ] && ! cmp -s "$L/$f" "$N/$f"; then echo "衝突(新規) $f"; bad=1; else mkdir -p "$(dirname "$L/$f")"; cp "$N/$f" "$L/$f"; echo "新 $f"; fi
  elif ! cmp -s "$B/$f" "$N/$f"; then if cmp -s "$B/$f" "$L/$f"; then cp "$N/$f" "$L/$f"; echo "入 $f"; elif cmp -s "$N/$f" "$L/$f"; then echo "同 $f"; else cp "$L/$f" $W/_m; if git merge-file -q $W/_m "$B/$f" "$N/$f"; then cp $W/_m "$L/$f"; echo "合 $f"; else echo "衝突 $f"; bad=1; fi; rm -f $W/_m; fi; fi
done < <(cd $N && find . -type f)
(cd $B && find . -type f) | while read -r f; do [ -e "$N/$f" ] || echo "消えた? $f"; done
exit $bad
