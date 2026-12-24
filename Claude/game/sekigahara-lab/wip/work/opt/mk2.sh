# js だけの軽い写しを作って差分を当てる。bash mk2.sh <出力（新しい名前）> <p220 …>
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt; o=v/$1; shift; [ -e $o ] && { echo "既にある $o"; exit 1; }; mkdir -p $o/site; cp -r ${BASE:-f3}/site/js $o/site/js; cp ${BASE:-f3}/site/index.html $o/site/; cd $o
for p in "$@"; do python D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/$p.py D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai 2>&1 | tail -3 | cut -c1-300; done
mkdir -p ../../out/chk; for f in site/js/*.js; do cmp -s $f ../../${BASE:-f3}/$f && continue; cp $f ../../out/chk/x.mjs; node --check ../../out/chk/x.mjs > ../../out/chk/e.txt 2>&1 || { echo "NG $f"; head -5 ../../out/chk/e.txt | cut -c1-200; }; done; echo "$o: $*"
