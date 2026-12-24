import re
p='render.mjs'; s=open(p,encoding='utf8').read()
a=s.index("const srv = http"); b=s.index("await new Promise((k) => srv.listen")
new='''// 連番は mov/<フォルダ>_<頭の字>.mp4 と並びの表 .json に畳んである。要る所から 45 枚ずつ取り出して返す（ディスクには書かない）
const MV = new Map(), idx = (k) => { let m = MV.get(k); if (!m) { const L = JSON.parse(fs.readFileSync(`mov/${k}.json`, 'utf8')); m = { at: new Map(L.map((v, i) => [v, i])), buf: new Map(), run: new Map() }; MV.set(k, m); } return m; };
const cut = (k, s) => new Promise((ok) => { const p = spawn('ffmpeg', ['-v', 'error', '-ss', String(Math.max(0, (s - .4) / 30)), '-i', `mov/${k}.mp4`, '-frames:v', '45', '-f', 'image2pipe', '-c:v', 'mjpeg', '-q:v', '2', '-pix_fmt', 'yuvj420p', '-']), C = []; p.stdout.on('data', (d) => C.push(d)); p.on('close', () => { const B = Buffer.concat(C), L = []; let i = 0; while ((i = B.indexOf(Buffer.from([255, 216, 255]), i)) >= 0) { const e = B.indexOf(Buffer.from([255, 217]), i); if (e < 0) break; L.push(B.subarray(i, e + 2)); i = e + 2; } ok(L); }); });
const pic = async (f) => { const q = /^\\.\\/(\\w+)\\/(\\w)(\\d+)\\.jpg$/.exec(f), k = q && `${q[1]}_${q[2]}`; if (!q || !fs.existsSync(`mov/${k}.json`)) return null; const m = idx(k), i = m.at.get(q[2] + q[3]); if (i === undefined) return null; if (!m.buf.has(i)) { const s = i - i % 45; if (!m.run.has(s)) m.run.set(s, cut(k, s).then((L) => { if (m.buf.size > 180) m.buf.clear(); L.forEach((b, j) => m.buf.set(s + j, b)); m.run.delete(s); return L; })); return (await m.run.get(s))[i - s]; } return m.buf.get(i); };
const srv = http.createServer(async (q, r) => { const u = q.url.split('?')[0], f = u === '/' ? DR + '/index.html' : /^\\/(comp|ui)\\.js$/.test(u) ? DR + u : '.' + u, d = fs.existsSync(f) ? fs.readFileSync(f) : f.endsWith('.jpg') ? await pic(f).catch(() => null) : null; r.writeHead(d ? 200 : 404, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.json': 'application/json' }[path.extname(f)] ?? 'application/octet-stream' }); r.end(d); }); '''
s=s[:a]+new+s[b:]
open(p,'w',encoding='utf8',newline='').write(s)
def rep(p,L):
    s=open(p,encoding='utf8').read()
    for a,b in L: assert s.count(a)==1,(p,a[:50],s.count(a)); s=s.replace(a,b)
    open(p,'w',encoding='utf8',newline='').write(s)
rep('compk/comp.js',[("dim = n === 'K' ? ss(.2, .8, u) : n === 'I' ? 1 : 0;","dim = window.BG ? 0 : n === 'K' ? ss(.2, .8, u) : n === 'I' ? 1 : 0;"),("x.filter = 'none'; x.lineJoin = 'round';\n","x.filter = 'none'; x.lineJoin = 'round'; if (window.BG) return;\n"),("fin = n === 'I' ? ss(3.7, 4.2, u) : 0;","fin = 0;")])
A="x.globalAlpha = 1; x.filter = dim ? `saturate(${1 - .62 * dim}) brightness(${1 - .32 * dim})` : 'none';"
rep('compk4/comp.js',[(A,"x.globalAlpha = 1; if (window.BG) { x.filter = 'none'; x.drawImage(im, 0, 0, W, H); return n; } "+A[19:])])
rep('compk5/comp.js',[("  if (t < C.a) {","  if (window.BG === 'map') { bg('hiro', 1, .8); return; }\n  if (t < C.a) {"),("x.filter = 'brightness(.8)'; x.drawImage(TT","x.filter = 'none'; x.drawImage(TT")])
