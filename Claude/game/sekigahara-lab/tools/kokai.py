"""公開用の写しを作る： python tools/kokai.py <出力フォルダ>
site/ から、公開に要らない頁（lab*.html）と使っていない絵を外し、.bin を文字にして data/bins.js へ入れる（公開先が .bin を配れるか分からないため）。"""
import sys, os, shutil, base64
L = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); O = os.path.abspath(sys.argv[1]); S = O + '/site'
if os.path.exists(S): shutil.rmtree(S)
shutil.copytree(L + '/site', S, ignore=shutil.ignore_patterns('lab*.html', '*.bin', 'ishida.jpg')); shutil.copytree(L + '/tests', O + '/tests', dirs_exist_ok=True); shutil.copy(L + '/serve.py', O)
b = {n: base64.b64encode(open(f'{L}/site/data/{n}.bin', 'rb').read()).decode() for n in ('head', 'hands')}
open(S + '/data/bins.js', 'w', encoding='utf-8', newline='\n').write('window.__BIN = {\n' + ',\n'.join(f'{k}: "{v}"' for k, v in b.items()) + '\n};\n')
def edit(f, R):
    s = open(S + f, encoding='utf-8', newline='').read()
    for a, c, n in R: assert s.count(a) == n, (f, a, s.count(a)); s = s.replace(a, c)
    open(S + f, 'w', encoding='utf-8', newline='').write(s)
edit('/js/heads.js', [('await (await fetch(url)).arrayBuffer()', '(await bin(url))', 2)])
s = open(S + '/js/heads.js', encoding='utf-8', newline='').read()
s += "\nlet bins; function bin(url) { bins ??= new Promise((ok, ng) => { const e = document.createElement('script'); e.src = 'data/bins.js'; e.onload = ok; e.onerror = () => ng(Error('data/bins.js')); document.head.append(e); }); return bins.then(() => Uint8Array.from(atob(window.__BIN[url.match(/(\\w+)\\.bin/)[1]]), (c) => c.charCodeAt(0)).buffer); }\n"
open(S + '/js/heads.js', 'w', encoding='utf-8', newline='').write(s)
F = [os.path.join(d, f) for d, _, fs in os.walk(S) for f in fs]; print(len(F), 'ファイル', round(sum(map(os.path.getsize, F)) / 1e6, 1), 'MB')
