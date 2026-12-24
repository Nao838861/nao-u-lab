import http.server,sys
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.bin':'application/octet-stream'}
    def log_message(self,*a): pass
r=sys.argv[2]; http.server.ThreadingHTTPServer(('127.0.0.1',int(sys.argv[1])),lambda *a,**k:H(*a,directory=r,**k)).serve_forever()
