# h1 = 本体(HEAD) + p190。検査のため、崩れより前の記録だけを残す
O=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/uk; export PYTHONUTF8=1 PYTHONDONTWRITEBYTECODE=1; cd $O/h1; for f in battle agents troops main; do cp $O/h0/site/js/$f.js site/js/; done; python $O/p190.py $O
python - <<'P'
import re,io,json
p='site/js/main.js'; t=io.open(p,encoding='utf-8',newline='').read(); m=re.search(r'const replayFiles=(\[.*?\]);',t,re.S); K=[x for x in json.loads(m.group(1)) if x['t']<=46800]; t=t.replace(m.group(0),'const replayFiles='+json.dumps(K)+';',1); io.open(p,'w',encoding='utf-8',newline='').write(t)
P
for f in battle agents troops main; do node --check --input-type=module < site/js/$f.js || echo NG $f; done
