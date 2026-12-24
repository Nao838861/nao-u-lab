# 試験用の写しだけに当てる：three.js の番号作り（generateUUID）が乱数列を進めないようにし、物の数が違う版どうしでも乱数をそろえる
import sys,re; d=sys.argv[1]; src='D:/AI/Nao_u_BOT/Claude/game/matsuyama-prototype/shared/three.module.js'
s=open(src,encoding='utf8').read(); assert "REVISION = '160'" in s
i=s.index('function generateUUID'); j=s.index('return',i); b=s[i:j]; assert b.count('Math.random()')==4; s=s[:i]+b.replace('Math.random()','__uu()')+s[j:]
s="let __us = 9; const __uu = () => { __us = (__us * 16807) % 2147483647; return __us / 2147483647; };\n"+s; open(d+'/site/three_t.js','w',encoding='utf8',newline='').write(s)
p=d+'/site/index.html'; h=open(p,encoding='utf8',newline='').read(); u='https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js'; n=h.count('"'+u+'"'); assert n>=1; h=h.replace('"'+u+'"','"./three_t.js"'); open(p,'w',encoding='utf8',newline='').write(h); print(d,n)
