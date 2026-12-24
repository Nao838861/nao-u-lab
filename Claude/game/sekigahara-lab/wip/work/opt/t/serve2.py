# 版の site を配り、無い物は基準（f3）から配る。python serve2.py <版> <基準> <口>
import http.server,os,sys
V,B=[os.path.join(p,'site') for p in sys.argv[1:3]]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.bin':'application/octet-stream'}
    def translate_path(self,p):
        q=super().translate_path(p); r=os.path.relpath(q,V); return q if os.path.exists(q) and not (r=='.' and not os.path.exists(os.path.join(V,'index.html'))) else os.path.join(B,r)
    def end_headers(self): self.send_header('Cache-Control','no-store'); super().end_headers()
    def log_message(self,*a): pass
http.server.ThreadingHTTPServer(('127.0.0.1',int(sys.argv[3])),lambda *a,**k:H(*a,directory=V,**k)).serve_forever()
