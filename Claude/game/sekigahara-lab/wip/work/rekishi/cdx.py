# Codex の作業記録(zst)から、版の hash が commit の出力として出る箇所と、その時のモデル名だけを読む（本文は出さない・書き出さない）
import re,glob,sys,os,ctypes as C
L=C.CDLL('C:/Windows/System32/archiveint.dll')
for n in ('archive_read_new','archive_error_string'): getattr(L,n).restype=C.c_void_p
L.archive_read_data.restype=C.c_ssize_t;L.archive_read_data.argtypes=[C.c_void_p,C.c_void_p,C.c_size_t]
def rd(p):
    a=C.c_void_p(L.archive_read_new());L.archive_read_support_filter_all(a);L.archive_read_support_format_raw(a)
    if L.archive_read_open_filename_w(a,C.c_wchar_p(p),C.c_size_t(1<<20)): return None
    e=C.c_void_p();o=[]
    if L.archive_read_next_header(a,C.byref(e))==0:
        b=C.create_string_buffer(1<<22)
        while (n:=L.archive_read_data(a,b,1<<22))>0:o.append(b.raw[:n])
    L.archive_read_free(a);return b''.join(o).decode('utf8','ignore')
H=sys.argv[1:]
F=[p for d in __import__('os').environ.get('DAYS','11/28 11/29').split() for p in glob.glob(f'C:/Users/owner/.codex/sessions/2026/{d}/*.zst')]
bad=0
for p in F:
    t=rd(p)
    if not t: bad+=1;continue
    ms=None
    for h in H:
        m=re.search(r'\[[^\]\n"]{1,80} '+h[:7]+r'[0-9a-f]*\]',t)
        if not m: continue
        if ms is None: ms=[(x.start(),x.group(1)) for x in re.finditer(r'"model":\s*"([^"]+)"',t)]
        ls=t.rfind('\n',0,m.start())+1;ts=re.search(r'"timestamp":\s*"([^"]+)"',t[ls:ls+300]);b=[v for s,v in ms if s<m.start()]
        print(h,'記録',os.path.basename(p)[8:27],'出力の時刻(UTC)',ts and ts.group(1)[:19],'その時のモデル',b[-1] if b else None,'記録全体',sorted({v for _,v in ms}))
print(len(F),'本を読んだ。開けない:',bad)
