import re
def sub(f, pairs):
    s=open(f,encoding='utf8',newline='').read()
    for a,b in pairs:
        p=re.escape(a).replace('\\\n','\r?\n').replace('\n','\r?\n').replace('\r?\r?','\r?')
        m=re.findall(p,s); assert len(m)==1,(f,len(m),a[:90])
        i=s.index(m[0]); e='\r\n' if '\r\n' in (m[0] if '\n' in m[0] else s[i:s.find('\n',i)+1]) else '\n'
        s=s[:i]+b.replace('\n',e)+s[i+len(m[0]):]
    open(f,'w',encoding='utf8',newline='').write(s)
