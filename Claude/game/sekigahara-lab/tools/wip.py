# 作業途中の物を git に置き、別の PC で元の並びに戻す道具
#   python tools/wip.py save   … 作業場（GPT/.tmp/sekigahara-work）→ wip/（この後 commit・push する）
#   python tools/wip.py load   … wip/ → 作業場。基準の写し（main/w_int、main/w_e1、kai/base）は git の版から作り直す。新しい方のファイルがあれば上書きしない（--force で上書き）
# 入れない物：画像・動画・音・版の写し・焼き直せるリプレイ・大きな中間物（一つ 1.5MB 超）。差分の部品（pNNN_files）だけは 8MB まで入れる
import os, sys, io, shutil, subprocess, tarfile
LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/')
ROOT = subprocess.run(['git', '-C', LAB, 'rev-parse', '--show-toplevel'], capture_output=True, text=True, check=True).stdout.strip()
WORK, WIP = ROOT + '/GPT/.tmp/sekigahara-work', LAB + '/wip'
HOME = 'D:/AI/Nao_u_BOT'  # 差分や道具の中に書いてある絶対パス。clone の場所が違えば load で書き換える
KEEP = {'.py', '.mjs', '.js', '.md', '.sh', '.css', '.html', '.json', '.tpl'}
SKIPREL = {'map/p200', 'map/o1', 'map/o2', 'map/re', 'rekishi/v', 'rekishi/tmp', 'rekishi/still', 'main/rehearsal', 'main/bake_f3', 'map/p200_files', 'face/fit/x', 'hei/kuz/old', 'hei/kuz/Z', 'hei/kuz/pZ', 'hei/kuz/K', 'hei/kuz/pr', 'kai/w_kabuto/ate_n2', 'kai/w_kabuto/ate_w_i1', 'kai/w_kabuto/moto', 'kai/w_kabuto/t1', 'kai/w_kabuto/t2'}  # 古い版
SKIPDIR = {'tmp', 'slots', '__pycache__', 'chrome_prof', 'prof', 'replay', 'old_replay', 'part', 'site_before', 'orig_js', 'out', 'log', 'log2', 'node_modules', '_chk'}
BASES = {'main/w_int': 'e1a8540b2b', 'main/w_e1': 'a6bfb7bcf9', 'main/w_g1': '1fc4bcd790', 'kai/base': '043987af4b'}  # kai/base は、この版に work/_kai_base の2つを重ねた物
EXTRA_OK = {'.jpg', '.png', '.bin', '.npz'}  # 差分の部品と土台の中だけで許す

def pick():
    for d, ds, fs in os.walk(WORK):
        rel = os.path.relpath(d, WORK).replace('\\', '/'); part = any(x.endswith('_files') or x == 'shared' for x in rel.split('/'))
        ds[:] = [x for x in ds if x not in SKIPDIR and not x.startswith('puppeteer_dev') and f'{rel}/{x}' not in SKIPREL and not (not part and not x.endswith('_files') and x != 'shared' and os.path.isdir(f'{d}/{x}/site'))]
        for f in fs:
            p, e = f'{d}/{f}', os.path.splitext(f)[1].lower(); s = os.path.getsize(p)
            if (part and (e in KEEP or e in EXTRA_OK) and s < 8e6) or (e in KEEP and s < (1.5e6 if e != '.json' else 1.2e5)): yield (f if rel == '.' else f'{rel}/{f}'), p

def save():
    want = dict(pick()); n = b = 0
    for r, p in want.items():
        t = f'{WIP}/work/{r}'; a = open(p, 'rb').read(); b += len(a)
        if not os.path.exists(t) or open(t, 'rb').read() != a: os.makedirs(os.path.dirname(t), exist_ok=True); shutil.copy2(p, t); n += 1
    gone = 0
    for d, _, fs in os.walk(f'{WIP}/work'):
        for f in fs:
            p = f'{d}/{f}'
            if os.path.relpath(p, f'{WIP}/work').replace('\\', '/') not in want: os.remove(p); gone += 1
    print(f'wip/work: {len(want)} 個 {b/1e6:.1f}MB（書いた {n}、外した {gone}）')

def load(force):
    n = keep = 0
    for d, _, fs in os.walk(f'{WIP}/work'):
        for f in fs:
            p = f'{d}/{f}'; r = os.path.relpath(p, f'{WIP}/work').replace('\\', '/'); t = f'{WORK}/{r}'; a = open(p, 'rb').read()
            if ROOT != HOME and os.path.splitext(f)[1] in KEEP:
                for x, y in ((HOME, ROOT), ('/d/AI/Nao_u_BOT', '/' + ROOT[0].lower() + ROOT[2:]), (HOME.replace('/', '\\\\'), ROOT.replace('/', '\\\\'))): a = a.replace(x.encode(), y.encode())
            if os.path.exists(t) and open(t, 'rb').read() != a and not force: keep += 1; continue
            os.makedirs(os.path.dirname(t), exist_ok=True); open(t, 'wb').write(a); n += 1
    for r, c in BASES.items():
        t = f'{WORK}/{r}'
        if os.path.exists(t): print('既にある', r); continue
        os.makedirs(t); z = subprocess.run(['git', '-C', ROOT, '-c', 'core.autocrlf=false', 'archive', f'{c}:Claude/game/sekigahara-lab'], capture_output=True, check=True).stdout
        tarfile.open(fileobj=io.BytesIO(z)).extractall(t)
        if r == 'main/w_int': open(f'{t}/CLAUDE.md', 'wb').write(subprocess.run(['git', '-C', ROOT, 'show', '043987af4b:Claude/game/sekigahara-lab/CLAUDE.md'], capture_output=True, check=True).stdout)
        if r == 'kai/base':
            for f in ('main.js', 'troops.js'): shutil.copy2(f'{WIP}/work/_kai_base/{f}', f'{t}/site/js/{f}')
        print('作った', r, c)
    os.makedirs(WORK + '/kai/tmp', exist_ok=True); os.makedirs(WORK + '/kai/slots', exist_ok=True)
    print(f'戻した {n} 個。違う中身が既にあり残した {keep} 個（上書きは --force）')

if len(sys.argv) < 2 or sys.argv[1] not in ('save', 'load'): sys.exit('save か load')
save() if sys.argv[1] == 'save' else load('--force' in sys.argv)
