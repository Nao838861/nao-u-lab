import re
s=open('k/_mkpatch.py',encoding='utf8').read()
s=s.replace("B='end_out/base'","B='base'").replace("D:/AI/Nao_u_BOT/Claude/game/sekigahara-lab/","D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/main/w_int/")
open('k/_mkpatch.py','w',encoding='utf8').write(s)
