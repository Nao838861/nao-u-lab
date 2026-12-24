# 基準の写しに差分を順に当てる。bash mk.sh <出力> <p220 p221 …>
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt; o=$1; shift; mkdir -p $o; cp -r ${BASE:-base4k}/. $o/; cd $o; for p in "$@"; do python ../$p.py ../../kai || exit 1; done; for f in site/js/*.js; do cp $f ../out/_c$o.mjs; node --check ../out/_c$o.mjs || echo "NG $f"; done; echo "$o: $@"
