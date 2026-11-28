"""dev.html（js/*.js をモジュールとして読む開発用）から、JS を埋め込んだ index.html を作る。
index.html は file:// で直接開ける（ローカルファイルのモジュール読み込みはブラウザが禁止するため）。"""
import os, re, json, hashlib, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
rd = lambda p: open(os.path.join(R, p), encoding='utf-8').read()
def strip(src):
    src = re.sub(r"^import \{[^}]*\} from '\./[a-z]+\.js';\n", '', src, flags=re.M)
    return re.sub(r'^export ', '', src, flags=re.M)
units = '\n'.join(strip(rd('js/' + f)) for f in ['units.js', 'checkpoints.js', 'footsteps.js', 'skirmish.js', 'cohorts.js', 'sim.js', 'march.js', 'skirmishview.js', 'scenario.js', 'lines.js', 'maps.js', 'terrain.js', 'officers.js', 'episodes.js', 'zukan.js'])
main = strip(rd('js/main.js'))
# 戦況・地形・足運び・途中記録の形式が変わったら、古い出荷用の記録を使わない。
digest = hashlib.sha256()
for f in ['units', 'sim', 'cohorts', 'scenario', 'march', 'footsteps', 'checkpoints']:
    digest.update(rd('js/' + f + '.js').encode())
for start, end in [('const M = window.DEM_META', '// ───────────────── レンダラ'),
                   ('function initialMarch(', 'function drawFallen('),
                   ('function captureReplayPoint(', 'let seekVersion'),
                   ('function evInfo(', 'let dispatchTimer')]:
    digest.update(main[main.index(start):main.index(end, main.index(start))].encode())
digest.update(rd('data/dem.js').encode())
signature = digest.hexdigest()
if '--signature' in sys.argv:
    print(signature)
    sys.exit(0)
manifest_path = os.path.join(R, 'data/replay/manifest.json')
if os.path.isfile(manifest_path):
    manifest = json.loads(rd('data/replay/manifest.json'))
    if manifest['signature'] == signature and all(os.path.isfile(os.path.join(R, e['path'])) for e in manifest['points']):
        main = main.replace('const replayFiles=[];', 'const replayFiles=' + json.dumps(manifest['points']) + ';')
html = rd('dev.html').replace('<script type="module" src="js/main.js"></script>',
    '<!-- 生成物: tools/build.py が js/units.js と js/main.js を埋め込む。編集は js/ 側で -->\n<script type="module">\n' + units + '\n' + main + '\n</script>')
assert '<script type="module">' in html
open(os.path.join(R, 'index.html'), 'w', encoding='utf-8').write(html)
print('index.html', len(html))
