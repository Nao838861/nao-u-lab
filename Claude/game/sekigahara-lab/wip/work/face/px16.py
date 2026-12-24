p='n2/site/js/kao.js';s=open(p,encoding='utf-8').read()
a="s = 1 - st(5.5, 2.5, q.D) * .006 /";assert s.count(a)==1
s=s.replace(a,"s = 1 - (st(5.5, 2.5, q.D) * .006 + st(-3, -12, q.D) * .022) /")
open(p,'w',encoding='utf-8',newline='\n').write(s)
