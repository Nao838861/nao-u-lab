# p224：毎コマ何万回も呼ぶ Math.hypot を平方根の式に替える（V8 の hypot は桁あふれを防ぐ処理で遅い）。名札の文字は変わった時だけ書く
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
# agents.js は触らない：hypot と sqrt の丸めの違いが兵の位置に積もり、中空の場面で兵の立ち位置が変わる疑いがあるため（out/p224_old_agents.py が元の版）
t=J('troops')
t.R("const POSE_GLSL = `","const hyp = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);\nconst POSE_GLSL = `")
t.t=t.t.replace("Math.hypot(","hyp("); t.save()
m=J('main')
m.R("function paceLimit() {","const hyp = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);\nfunction paceLimit() {")
m.R("const v = Math.hypot(g.x - g.px, g.z - g.pz) / SIM_DT; if (v < .05) continue;","const v = hyp(g.x - g.px, g.z - g.pz) / SIM_DT; if (v < .05) continue;")
m.R("const d = Math.hypot(g.x - c.x, y - c.y, g.z - c.z) / troops.loose","const d = hyp(g.x - c.x, y - c.y, g.z - c.z) / troops.loose")
m.R("const y = c.y - clearance(), w = e[3]","const w = e[3]")
m.R("L = []; let all = 0; troops.loose =","L = [], y = c.y - clearance(); let all = 0; troops.loose =")
m.R("const d = Math.hypot(x - c.x, z - c.z); if (d - r < best * .25) best = Math.min(best, Math.max(2, Math.hypot(d,","const d = hyp(x - c.x, z - c.z); if (d - r < best * .25) best = Math.min(best, Math.max(2, hyp(d,")
m.R("  L.n.textContent = st === 'gone' ?","  const txt = st === 'gone' ?")
m.R(": '潰走') : Math.round(u.n).toLocaleString();",": '潰走') : Math.round(u.n); if (txt !== L.txt) { L.txt = txt; L.n.textContent = txt.toLocaleString(); }")
m.R("  L.el.classList.toggle('next-lead', nextLead === u.id);","  if (L.next !== (nextLead === u.id) || L.nextKey !== key) { L.nextKey = key; L.next = nextLead === u.id; L.el.classList.toggle('next-lead', L.next); }")
m.R("  if (L.title.textContent !== title) {","  if (L.t0 !== title) { L.t0 = title;")
m.R("  L.bar.style.width = (Math.max(0, u.n / u.n0) * 100).toFixed(0) + '%';","  const bw = (Math.max(0, u.n / u.n0) * 100).toFixed(0) + '%'; if (bw !== L.bw) L.bar.style.width = L.bw = bw;")
m.save()
