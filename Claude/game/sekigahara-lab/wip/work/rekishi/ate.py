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
for h in ['c59916d284','e1a788abb8','da14568302']:
    p=B/h/'sekigahara/js/main.js'
    try: ed(p,old+[('play.gameT += dt * sp;','play.gameT = window.__target ?? (play.gameT + dt * sp);',1),('const running = play.playing && !waitingForNext && !SIM.over;','const running = play.playing && (window.__manual || !waitingForNext) && !SIM.over;',1),('while (SIM.t < play.gameT && !waitingForNext &&','while (SIM.t < play.gameT && (window.__manual || !waitingForNext) &&',1),('if (waitingForNext) play.gameT = SIM.t;','if (waitingForNext && !window.__manual) play.gameT = SIM.t;',1),('window.__ready = true;','window.__ready = true;'+G%',play,seek,setPlaying',1)])
    except AssertionError as e: print('未対応',e)
T=[('let target = sceneClockTarget(elapsed, advance);','let target = window.__target ?? sceneClockTarget(elapsed, advance);',1)]
for h in ['0779beff8c','70eb6a6cfd']:
    p=B/h/'sekigahara/js/main.js'
    try: ed(p,old+T+[('window.__ready = true;','window.__ready = true;'+G%',play,seek,setPlaying',1)])
    except AssertionError as e: print('未対応',e)
for d in sorted(B.glob('*/sekigahara-lab')):
    p=d/'site/js/main.js'
    try: ed(p,T+[('  draw(dt, a, renderRate);\n','  window.__pre?.(); draw(dt, a, renderRate);\n',1)])
    except AssertionError as e: print('未対応',e)
