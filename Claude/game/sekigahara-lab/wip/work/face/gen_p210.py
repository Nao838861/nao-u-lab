# w2 と統合版の差から p210.py を作る（行単位の塊を、前後の文脈なしで一意になるまで広げる）
import difflib,io,os,shutil
O=io.open('../main/w_int/site/js/lords.js',encoding='utf-8',newline='').read().splitlines(True);N=io.open('w3/site/js/lords.js',encoding='utf-8',newline='').read().splitlines(True)
S=''.join(O);out=[]
for t,a,b,c,d in difflib.SequenceMatcher(None,O,N,autojunk=False).get_opcodes():
    if t=='equal': continue
    pre=post=0
    while a==b and pre==0 or S.count(''.join(O[a-pre:b+post]))!=1: 
        if a-pre>0: pre+=1
        else: post+=1
    out.append((''.join(O[a-pre:b+post]),''.join(O[a-pre:a]+N[c:d]+O[b:b+post])))
os.makedirs('p210_files',exist_ok=True);shutil.copyfile('w3/site/js/kao.js','p210_files/kao.js')
s='''# 武将の顔・髪型・髭・忍緒と、本多忠勝の専用の兜。写しの根で  python p210.py <ed.py のあるフォルダ>
# 触るファイル：site/js/lords.js（差し替え）、site/js/kao.js（新規）
import sys,os,shutil
sys.path.insert(0,sys.argv[1]); from ed import J
here=os.path.dirname(os.path.abspath(__file__)); j=J('lords'); crlf='\\r\\n' in j.t
def r(a,b):
    if crlf: a,b=a.replace('\\r\\n','\\n').replace('\\n','\\r\\n'),b.replace('\\r\\n','\\n').replace('\\n','\\r\\n')
    else: a,b=a.replace('\\r\\n','\\n'),b.replace('\\r\\n','\\n')
    j.R(a,b)
'''
for a,b in out: s+='r(%r,\n  %r)\n'%(a,b)
s+="shutil.copyfile(os.path.join(here,'p210_files','kao.js'),'site/js/kao.js'); j.save(); print('p210 を当てた')\n"
io.open('p210.py','w',encoding='utf-8',newline='\n').write(s);print(len(out),'か所',len(s))
