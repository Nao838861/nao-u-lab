import sys; sys.path.insert(0,'../end_out')
from _sub import sub
sub('site/js/main.js',[
 ("eng.haze = 4.6; eng.p.final.u.uWarm.value = 3.4; }","eng.haze = pv.view.haze ?? 4.6; eng.p.final.u.uWarm.value = pv.view.warm ?? 3.4; if (pv.view.low) { f.x = pv.view.low[2]; f.y = pv.view.low[0]; f.z = pv.view.low[1]; } }"),
 ("closeTalk = null; document.body.classList.remove('closetalk'); const l = leadOf(id); return { x: l.x, z: l.z }; }, unlead()","closeTalk = null; document.body.classList.remove('closetalk'); SHARED.shotSubject.value.z = 1.95; /* 旗持ちと馬印も払う */ const l = leadOf(id); return { x: l.x, z: l.z }; }, unlead()"),
])
sub('site/max.css',[("writing-mode: vertical-rl; font-size: min(6.4vh, 5vw);","writing-mode: vertical-rl; white-space: nowrap; font-size: min(6.4vh, 5vw);")])
