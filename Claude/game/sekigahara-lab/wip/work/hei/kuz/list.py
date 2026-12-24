import json,os
L={n:sorted(f for f in os.listdir(n) if f[0]=='i') for n in('Z','Rt','K','I','Kg','Ug') if os.path.isdir(n)}; json.dump(L,open('list.json','w'))
