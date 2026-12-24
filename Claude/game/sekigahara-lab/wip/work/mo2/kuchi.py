import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read(); a="abs(th - PI) < 1.75"; assert s.count(a)==1
open(p,'w',encoding='utf-8',newline='\n').write(s.replace(a,"abs(((th % (2 * PI)) + 2 * PI) % (2 * PI) - PI) < 1.75"))
