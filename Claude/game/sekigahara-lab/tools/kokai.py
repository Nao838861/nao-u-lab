"""公開用の写しを作る： python tools/kokai.py <出力フォルダ>
site/ から、公開に要らない頁（lab*.html）と使っていない絵を外し、.bin を文字にして data/bins.js へ入れる（公開先が .bin を配れるか分からないため）。"""
import sys, os, shutil, base64, subprocess
L = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); O = os.path.abspath(sys.argv[1]); S = O + '/site'
if os.path.exists(S): shutil.rmtree(S)
shutil.copytree(L + '/site', S, ignore=shutil.ignore_patterns('lab*.html', '*.bin', '*.lod', '*.mp4', 'ishida.jpg')); shutil.rmtree(S + '/kaisetsu/v', ignore_errors=True)  # 解説動画は YouTube に置く。写しには見出しの画だけ
shutil.copytree(L + '/tests', O + '/tests', dirs_exist_ok=True); shutil.copy(L + '/serve.py', O)
subprocess.run(['node', L + '/tools/motion_bake.mjs', '--check', L + '/site'], check=True)  # 動きの表が motion.js と合っているか。違えばここで止まる
b = {n: base64.b64encode(open(f'{L}/site/data/{n}.bin', 'rb').read()).decode() for n in ('head', 'hands', 'motion')}
b['hero-mid'] = base64.b64encode(open(L + '/site/data/hero-mid.lod', 'rb').read()).decode()  # 近い兵の LOD。無くても動くが、元の細かい形のままになって重い
open(S + '/data/bins.js', 'w', encoding='utf-8', newline='\n').write('window.__BIN = {\n' + ',\n'.join(f'"{k}": "{v}"' for k, v in b.items()) + '\n};\n')
open(S + '/js/bin.js', 'w', encoding='utf-8', newline='\n').write("""// 公開用の写し。バイナリは data/bins.js に文字で入っている
export const checked = true;
let bins; export function bin(name) { bins ??= new Promise((ok, ng) => { const e = document.createElement('script'); e.src = 'data/bins.js'; e.onload = ok; e.onerror = () => ng(Error('data/bins.js')); document.head.append(e); }); return bins.then(() => { const s = atob(window.__BIN[name]), a = new Uint8Array(s.length); delete window.__BIN[name]; for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return a.buffer; }); }
""")
F = [os.path.join(d, f) for d, _, fs in os.walk(S) for f in fs]; print(len(F), 'ファイル', round(sum(map(os.path.getsize, F)) / 1e6, 1), 'MB')
