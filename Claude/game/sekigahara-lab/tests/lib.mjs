import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';
import http from 'http';import fs from 'fs';import path from 'path';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png'};
export async function open(dir,query='',w=1280,h=720){
 const srv=http.createServer((q,r)=>{const f=path.join(dir,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end()}else{r.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});r.end(d)}})}).listen(0);
 const port=srv.address().port;
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const p=await b.newPage({viewport:{width:w,height:h}});
 p.on('console',m=>{const t=m.text();if(m.type()!='debug'&&!/GPU stall|swiftshader/i.test(t))console.log('['+m.type()+']',t.slice(0,1800))});p.on('pageerror',e=>{setTimeout(()=>process.exit(1),500);console.log('ERR',e.stack?.slice(0,900)||e)});
 await p.route('https://cdn.jsdelivr.net/npm/three@0.187.0/**',r=>r.fulfill({path:'node_modules/three/'+r.request().url().split('three@0.187.0/')[1],contentType:'text/javascript'}));
 await p.route(/fonts\.g/,r=>r.abort());
 await p.addInitScript(()=>{window.__manual=1});await p.goto(`http://localhost:${port}/${query}`,{waitUntil:'commit'});
 return {b,p,srv,close:async()=>{await b.close();srv.close()}};
}
