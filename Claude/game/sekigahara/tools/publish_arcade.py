"""関ヶ原と城下町の試作を、公開リポジトリ agentic-arcade へ出す。

使い方:
  python tools/publish_arcade.py                      # 同期だけ（差分は arcade 側で確認）
  python tools/publish_arcade.py --push -m "変更内容"  # 同期して commit・push

1. tools/build.py で index.html を作り直す。
2. 公開に要るファイルだけを <arcade>/sekigahara/ と <arcade>/sengoku_town/ へ写す。
   開発用の js/（城下町が読む terrain.js を除く）、tools/、img/review/ は出さない。
3. 公開先にあって今回の一覧にないファイル（古い途中経過の再生データなど）は消す。
"""
import argparse, filecmp, json, os, re, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SEKI = os.path.normpath(os.path.join(HERE, '..'))
TOWN = os.path.normpath(os.path.join(SEKI, '..', 'sengoku_town'))
DEFAULT_ARCADE = r'D:\AI\agentic-arcade'


def seki_files():
    html = open(os.path.join(SEKI, 'index.html'), encoding='utf-8').read()
    m = re.search(r'const replayFiles=(\[.*?\]);', html)
    replays = [p['path'] for p in json.loads(m.group(1))] if m else []
    if not replays:
        print('注意: 途中経過の再生データが index.html に埋め込まれていない（シーク時に再計算になる）')
    files = ['index.html', 'style.css', 'js/terrain.js',
             'data/dem.js', 'data/ground.js', 'data/ground_detail.js', 'data/card_relief.js', 'data/geo.js']
    files += replays
    files += ['img/faces/' + f for f in sorted(os.listdir(os.path.join(SEKI, 'img', 'faces')))]
    return files


TOWN_FILES = ['index.html', 'style.css', 'js/town.js']


def mirror(src_root, files, dst_root):
    """files を dst_root へ写し、dst_root 内の一覧外のファイルを消す。変わった数を返す。"""
    changed = 0
    keep = set()
    for rel in files:
        src = os.path.join(src_root, rel)
        if not os.path.isfile(src):
            sys.exit(f'見つからない: {src}')
        dst = os.path.join(dst_root, rel)
        keep.add(os.path.normcase(os.path.normpath(dst)))
        if os.path.isfile(dst) and filecmp.cmp(src, dst, shallow=False):
            continue
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copyfile(src, dst)
        changed += 1
    for base, _, names in os.walk(dst_root):
        for n in names:
            p = os.path.join(base, n)
            if os.path.normcase(os.path.normpath(p)) not in keep:
                os.remove(p)
                print('削除:', os.path.relpath(p, dst_root))
                changed += 1
    for base, dirs, names in os.walk(dst_root, topdown=False):
        if base != dst_root and not os.listdir(base):
            os.rmdir(base)
    return changed


def git(arcade, *args):
    return subprocess.run(['git', '-C', arcade, *args], check=True, text=True,
                          capture_output=True, encoding='utf-8').stdout


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--arcade', default=DEFAULT_ARCADE)
    ap.add_argument('--push', action='store_true')
    ap.add_argument('-m', '--message', default='')
    a = ap.parse_args()
    if a.push and not a.message:
        sys.exit('--push には -m "変更内容" が要る')
    if not os.path.isdir(os.path.join(a.arcade, '.git')):
        sys.exit(f'公開リポジトリがない: {a.arcade}')

    subprocess.run([sys.executable, os.path.join(HERE, 'build.py')], check=True)
    n = mirror(SEKI, seki_files(), os.path.join(a.arcade, 'sekigahara'))
    n += mirror(TOWN, TOWN_FILES, os.path.join(a.arcade, 'sengoku_town'))
    print(f'同期: 変更 {n} 件')
    if not a.push:
        return
    git(a.arcade, 'pull', '--ff-only', '-q')
    git(a.arcade, 'add', '-A', '--', 'sekigahara', 'sengoku_town')
    if not git(a.arcade, 'diff', '--cached', '--name-only').strip():
        print('公開先に差分なし')
        return
    git(a.arcade, 'commit', '-q', '-m', a.message)
    git(a.arcade, 'push', '-q')
    print('push:', git(a.arcade, 'log', '--oneline', '-1').strip())


if __name__ == '__main__':
    main()
