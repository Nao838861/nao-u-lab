# n1（p210 適用後）と n2 の lords.js の差と、n2 の kao.js から p211.py を作る
import difflib,os,shutil
rd=lambda p:open(p,encoding='utf-8',newline='').read().replace('\r\n','\n')
O=rd('n1/site/js/lords.js').splitlines(True);N=rd('n2/site/js/lords.js').splitlines(True);S=''.join(O);out=[]
for t,a,b,c,d in difflib.SequenceMatcher(None,O,N,autojunk=False).get_opcodes():
    if t=='equal': continue
    pre=post=0
    while (a==b and pre+post==0) or S.count(''.join(O[a-pre:b+post]))!=1:
        if a-pre>0: pre+=1
        else: post+=1
    out.append((''.join(O[a-pre:b+post]),''.join(O[a-pre:a]+N[c:d]+O[b:b+post])))
os.makedirs('p211_files',exist_ok=True);shutil.copyfile('n2/site/js/kao.js','p211_files/kao.js')
s='''# 武将の顔の合わせ込み 2：kao.js の差し替えと、肖像から起こした顎紐（lords.js）。p210 の後に、写しの根で  python p211.py <ed.py のあるフォルダ>
import sys,os,shutil
sys.path.insert(0,sys.argv[1]); from ed import J
here=os.path.dirname(os.path.abspath(__file__)); assert os.path.exists('site/js/kao.js'),'先に p210 を当てる'
j=J('lords'); crlf='\\r\\n' in j.t
def r(a,b):
    if crlf: a,b=a.replace('\\n','\\r\\n'),b.replace('\\n','\\r\\n')
    j.R(a,b)
'''
for a,b in out: s+=f'r({a!r},\n  {b!r})\n'
s+="shutil.copyfile(os.path.join(here,'p211_files','kao.js'),'site/js/kao.js'); j.save(); print('p211 を当てた')\n"
open('p211.py','w',encoding='utf-8',newline='\n').write(s);print(len(out),'か所',len(s),'B')
