# 取り出した写し（v/）にだけ、撮影用の口を足す。元の版は ate 前の *.orig に残す。描画の中身は変えない
import pathlib,shutil
B=pathlib.Path(__file__).parent/'v'
def ed(p,subs):
    o=p.with_suffix('.js.orig')
    if not o.exists(): shutil.copy(p,o)
    s=o.read_text(encoding='utf8')
    for a,b,n in subs:
        c=s.count(a); assert c==n,(str(p),a[:60],c); s=s.replace(a,b)
    p.write_text(s,encoding='utf8',newline='')
G="\nwindow.__loop=loop; window.__g={camera,controls,scene,renderer,heightAt,ll2xz,T3:THREE%s};\n"
old=[('clock.getDelta()','(window.__dt ?? clock.getDelta())',1),('  requestAnimationFrame(loop);\n','  if (!window.__manual) requestAnimationFrame(loop);\n',1),('  renderer.render(scene, camera);\n','  window.__pre?.(); scene.userData.sky.position.copy(camera.position); renderer.render(scene, camera);\n',1)]
ed(B/'0dfbd24a91/sekigahara/js/main.js',old+[('window.__ready = true;','window.__ready = true;'+G%'',1)])
SW=("  if (updateStubble) updateStubble(","  window.__pre?.(); if (updateStubble) updateStubble(",1)
for h in ['c59916d284','e1a788abb8']:
    p=B/h/'sekigahara/js/main.js'
    try: ed(p,old+[SW][:h[0]=='e']+[('play.gameT += dt * sp;','play.gameT = window.__target ?? (play.gameT + dt * sp);',1),('window.__ready = true;','window.__ready = true;'+G%',play,seek,setPlaying',1)]+[('const running = play.playing && !waitingForNext && !SIM.over;','const running = play.playing && (window.__manual || !waitingForNext) && !SIM.over;',1)][:h[0]=='e'])
    except AssertionError as e: print('未対応',e)
for h in ['da14568302']:
    p=B/h/'sekigahara/js/main.js'
    try: ed(p,old+[SW]+[('play.gameT += dt * sp;','play.gameT = window.__target ?? (play.gameT + dt * sp);',1),('const running = play.playing && !waitingForNext && !SIM.over;','const running = play.playing && (window.__manual || !waitingForNext) && !SIM.over;',1),('while (SIM.t < play.gameT && !waitingForNext &&','while (SIM.t < play.gameT && (window.__manual || !waitingForNext) &&',1),('if (waitingForNext) play.gameT = SIM.t;','if (waitingForNext && !window.__manual) play.gameT = SIM.t;',1),('window.__ready = true;','window.__ready = true;'+G%',play,seek,setPlaying',1)])
    except AssertionError as e: print('未対応',e)
T=[('let target = sceneClockTarget(elapsed, advance);','let target = window.__target ?? sceneClockTarget(elapsed, advance);',1)]
for h in ['0779beff8c','70eb6a6cfd','37d40c6484']:
    p=B/h/'sekigahara/js/main.js'
    if h[0]=='0': old2=old[:2]+[('  if (updateStubble) updateStubble(camera.position.x, camera.position.y, camera.position.z);\n  updateRetreatGuide();\n  renderer.render(scene, camera);\n','  window.__pre?.(); if (updateStubble) updateStubble(camera.position.x, camera.position.y, camera.position.z);\n  updateRetreatGuide();\n  window.__pre?.(); scene.userData.sky.position.copy(camera.position); renderer.render(scene, camera);\n',1)]
    else: old2=old
    try: ed(p,old2+T+([SW] if h[0]=='7' else [])+[('window.__ready = true;','window.__ready = true;'+G%',play,seek,setPlaying',1)])
    except AssertionError as e: print('未対応',e)
for d in sorted(B.glob('*/sekigahara-lab')):
    p=d/'site/js/main.js'
    try: ed(p,T+[('  draw(dt, a, renderRate);\n','  window.__pre?.(); draw(dt, a, renderRate);\n',1)])
    except AssertionError as e: print('未対応',e)
# 最初の2版は家康の陣の位置が後の版と84m違う。同じ兵を比べるため、写しの座標だけを後の版（陣跡標柱の位置）に合わせる
import re
for h in ['0dfbd24a91','c59916d284','e1a788abb8']:
    p=B/h/'sekigahara/js/units.js';o=p.with_suffix('.js.orig')
    if not o.exists(): shutil.copy(p,o)
    s,n=re.subn(r"(id: 'ieyasu'.*?)lon: [\d.]+, lat: [\d.]+",r"\g<1>lon: 136.488411, lat: 35.365395",o.read_text(encoding='utf8'),count=1);print(h,'家康の陣',n);p.write_text(s,encoding='utf8',newline='')
# 公開用に1枚へ束ねた版（d905961df7）は index.html の中に本体がある
p=B/'d905961df7/sekigahara/index.html';o=p.with_suffix('.html.orig')
if not o.exists(): shutil.copy(p,o)
s=o.read_text(encoding='utf8')
for a,b in [old[0][:2],old[1][:2],('  if (updateStubble) updateStubble(camera.position.x, camera.position.y, camera.position.z);\n  updateRetreatGuide();','  window.__pre?.(); if (updateStubble) updateStubble(camera.position.x, camera.position.y, camera.position.z);\n  updateRetreatGuide();'),T[0][:2],('window.__ready = true;','window.__ready = true;'+G%',play,seek,setPlaying')]:
    print('d905',s.count(a),a[:40].strip());s=s.replace(a,b)
p.write_text(s,encoding='utf8',newline='')
