# 宇喜多の総崩れ：秀家の寄りでは周りの兵が崩れて退き、引いた画では崩れが前の備から次の備へ少しずつ移る。写しの根で python p190.py <scratchpad>
import sys; S=sys.argv[1]; sys.path.insert(0,S)
from ed import *
# ───── battle.js：備ごと・組ごと・一人ごとに、崩れる刻をずらす
b=J('battle'); NL='\r\n' if '\r\n' in b.t else '\n'; b.t=b.t.replace('\r\n','\n')
# 一人ずつの足取り：崩れた組は、組の中でも一人ずつ間を置いて走り出し、列の間が開いていく
b.R("""      const cs=Math.cos(g.rankYaw), sn=Math.sin(g.rankYaw);
      const enemy=contact?""","""      const cs=Math.cos(g.rankYaw), sn=Math.sin(g.rankYaw), fled=g.fled>0?g.fled:0, loose=Math.min(1,fled/45);
      const enemy=contact?""")
b.R("""        const x=paths[k]=paths[k+2], z=paths[k+1]=paths[k+3];
        let dx=g.x+cs*p.x+sn*p.z-x, dz=g.z-sn*p.x+cs*p.z-z;""","""        const x=paths[k]=paths[k+2], z=paths[k+1]=paths[k+3];
        let qx=p.x, qz=p.z;
        if (fled) { // 総崩れ：走り出しは一人ずつ。離れるほど横にも縦にもばらける
          const r=noise(i,g.id+53), r2=noise(i,g.id+71);
          if (fled<r*r*(g.hasty?9:26)) { settled=false; continue; }
          qx=p.x*(1+1.1*loose)+(r2-0.5)*20*loose; qz=p.z*(1+1.4*loose)+(r-0.5)*32*loose;
        }
        let dx=g.x+cs*qx+sn*qz-x, dz=g.z-sn*qx+cs*qz-z;""")
# 組ごとの足取り
b.R("""      const assigned = g.assigned === S.t && !withdrawing && !u.order.disengage;""","""      // 総崩れの隊では、刻が来た組から離脱する。それまでの組は持ち場に残り、前列は戦い続ける
      const fleeing = g.leaveAt !== undefined && u.status === 'rout' && u.order.type === 'flee';
      if (fleeing) g.fled = S.t < g.leaveAt ? 0 : (g.fled || 0) + dt;
      const running = fleeing && g.fled > 0;
      const assigned = g.assigned === S.t && !withdrawing && !u.order.disengage && !running;""")
b.R("""      const tx = g.fallbackPoint?.x ?? (assigned ? g.aimX : c.x + cs * lx + sn * lz);
      const tz = g.fallbackPoint?.z ?? (assigned ? g.aimZ : c.z - sn * lx + cs * lz);""","""      let tx = g.fallbackPoint?.x ?? (assigned ? g.aimX : c.x + cs * lx + sn * lz);
      let tz = g.fallbackPoint?.z ?? (assigned ? g.aimZ : c.z - sn * lx + cs * lz);
      if (running) { const way = Math.atan2(u.order.x - g.x, u.order.z - g.z) + (g.stray - 0.5) * 0.8; tx = g.x + Math.sin(way) * 60; tz = g.z + Math.cos(way) * 60; }
      else if (fleeing && !assigned) { tx = g.x; tz = g.z; }""")
b.R("const pace=u.individualSteps?1.16:","const pace=running?1.14+0.24*g.stray:u.individualSteps?1.16:")
b.R("""        else if (g.phase !== 'return' || arrived) g.phase = assigned || !arrived ? 'march' : 'hold';
      }""","""        else if (g.phase !== 'return' || arrived) g.phase = assigned || !arrived ? 'march' : 'hold';
      }
      if (running) g.phase = 'march';""")
# 石田の孤立は、最後の備が崩れてから伝える。知らせが宇喜多の場面に割り込まない
b.R("""    if (!southOpen(S) || !start) return false;""","""    if (!southOpen(S) || !start || S.t < (U(S, 'ukita').dismayAt ?? 0) - 36) return false;""")
b.R("Math.hypot(u.x - start.x, u.z - start.z) >= 1600);","Math.hypot(u.x - start.x, u.z - start.z) >= 1500); // 備が順に崩れる分だけ早く始め、石田勢の崩れる刻をそろえる")
# 総崩れの順
b.R("""function updateGroup(S, g) {""","""// 総崩れになっても、残った備は一度には崩れない。前の備から後ろの備へ、刻（秒）を置いて伝わる
const FOLLOW = { ukita: { middle: 42, support: 62, rear: 80 } };
// 隊列は端と前列の組から解ける。span 秒かけて全ての組が離れ、大将に近い組ほど後まで残る
function unravel(S, u, span, hold = 0) {
  u.goAt = S.t + hold;
  const at = bodyAngle(u.face), fx = Math.sin(at), fz = Math.cos(at), live = u.cohorts.filter(g => g.n);
  const rel = live.map(g => { const dx = g.x - u.x, dz = g.z - u.z; return { g, side: Math.abs(dx * fz - dz * fx), ahead: dx * fx + dz * fz }; });
  const wide = Math.max(1, ...rel.map(q => q.side)), deep = Math.max(1, ...rel.map(q => Math.abs(q.ahead)));
  for (const { g, side, ahead } of rel) {
    const roll = (Math.sin(g.id * 12.9898) * 43758.5453) % 1; g.stray = Math.abs(roll); g.hasty = !!u.command;
    const core = 1 - (u.command ? Math.hypot(g.x - u.x, g.z - u.z) / Math.hypot(wide, deep) * 1.3 : Math.max(side / wide, Math.max(0, ahead) / deep));
    g.leaveAt = S.t + span * Math.max(0, Math.min(1, 0.55 * core + 0.12 * (1 - ahead / deep) + 0.36 * g.stray - 0.06));
  }
}

function updateGroup(S, g) {""")
b.R("""    for (const part of present) {
      if (!isBroken(part)) rout(S, part, 'collapse');
      else if (part.order.type === 'fallBack') part.order = part.order.exit;
    }""","""    for (const part of present) {
      const wait = FOLLOW[g.id]?.[part.id.slice(g.id.length + 1)];
      if (!isBroken(part)) { if (wait) { part.followAt = S.t + wait; g.dismayAt = S.t + 156; } else rout(S, part, 'collapse'); }
      else if (part.order.type === 'fallBack') { part.order = part.order.exit; if (FOLLOW[g.id]) unravel(S, part, 48); }
    }""")
b.R("""  if (present.length === 0) g.status = 'gone';""","""  for (const part of present) if (S.t >= part.followAt && !isBroken(part)) rout(S, part, 'collapse');
  // 周りの隊へ動揺が広がるのは、最後の備が崩れ始めてから
  if (S.t >= g.dismayAt && !g.dismayed) { g.dismayed = true; for (const part of g.parts) if (part.followAt) dismay(S, part); }
  if (present.length === 0) g.status = 'gone';""")
b.R("""  u.speed = 1.5;
  S.emit('rout:' + u.id""","""  u.speed = 1.5;
  if (FOLLOW[u.group?.id] && u.order.type === 'flee') unravel(S, u, u.command ? 20 : 48, u.command ? 84 : 8);
  S.emit('rout:' + u.id""")
b.R("""  // 周囲の味方の動揺
  for (const f of S.units) {""","""  if (!u.followAt) dismay(S, u);
}

// 周囲の味方の動揺
function dismay(S, u) {
  for (const f of S.units) {""")
b.R("""    if (u.status !== 'rout' && !u.noRout && (u.morale""","""    if (u.status !== 'rout' && !u.noRout && !(S.t < u.followAt) && (u.morale""")
b.R("""      moveToward(u, o.x, o.z, u.speed, dt);
      const out =""","""      u.held = S.t < u.goAt; if (!u.held) moveToward(u, o.x, o.z, u.speed, dt); // 秀家は、家臣に止められてしばらくその場に残る
      const out =""")
# 東軍は、崩れた備をしばらく追ってから笹尾山へ向かう
b.R("""  if (u.side === 'E' && (former === ukita""","""  if (u.side === 'E' && former?.followAt && isBroken(former) && former.status !== 'gone' && S.t < former.followAt + 30) return former;
  if (u.side === 'E' && (former === ukita""")
b.t=b.t.replace('\n',NL); b.save()
# ───── agents.js：崩れは組ごと。寄りでは近習だけが主君を囲んで残る
a=J('agents')
a.R("g.company.unit.order?.type === 'flee', broke","g.company.unit.order?.type === 'flee' && g.fled !== 0 /* 0＝まだ持ち場に残っている組 */, broke")
a.R("a.fl = now + rnd(0, 1) ** 1.6 * 2.6; a.lot","a.fl = now + rnd(0, 1) ** 1.6 * (G.g.fled === undefined ? 2.6 : 6); a.back = G.g.fled !== undefined && a.type !== 4 && a.type !== 6 && random() < .24 ? now + rnd(4, 14) : 0; a.lot")
a.R("(a.type === 6 ? .5 : a.type === 4 ? .02 : .06)) {","(a.type === 6 ? .5 : a.type === 4 ? .02 : .06) && !(A.still && hypot(a.x - TU.shotSubject.value.x, a.z - TU.shotSubject.value.y) < 9)) {")
a.R("    const w = y + a.fa * sin(now * .5 + a.seed * 40); if (G.g","""    if (a.back > now) { const h = home(G, a), v = hypot(h[0] - a.x, h[1] - a.z); a.look = (a.look ?? rnd(-3, 0)) + dt; if (a.look > 3.4) a.look = rnd(-2.6, -.8); goto(a, h[0] + G.brk[0] * 7 + a.fa * 8, h[1] + G.brk[1] * 7 - a.fa * 8, min(a.look > 0 ? 2.3 : 4.6, 1.4 + G.v + v * .4), a.look > 0 ? y + PI + a.fa : null); return; } // 振り返り、敵を見ながら下がる者
    const w = y + a.fa * sin(now * .5 + a.seed * 40); if (G.g""")
a.R("  // 崩れた敵を追う。","""  // 崩れる陣で話す大将のそばには、止めようとする近習だけが残る。顔と台詞をふさがないよう、背中と脇を囲む
  let guards = null; function retainers() {
    const l = A.still && A.actor !== undefined ? T.leads.find((q) => q.x && hypot(q.x - TU.shotSubject.value.x, q.z - TU.shotSubject.value.y) < 1.5) : null, on = l && l.u.goAt !== undefined && l.u.status === 'rout';
    if (!on) { if (guards) { for (const a of guards.L) a.by = null; guards = null; } return; } if (guards?.l === l && guards.L.every(up)) return; if (guards) for (const a of guards.L) a.by = null;
    const near = all.filter((a) => up(a) && melee(a) && a.G && side(a.G.g) === l.u.side && !a.mate).sort((p, q) => hypot(p.x - l.x, p.z - l.z) - hypot(q.x - l.x, q.z - l.z)).slice(0, 5), y0 = l.u.march.look[1];
    guards = { l, L: near }; [[2.05, 2.0], [-2.05, 2.2], [2.75, 3.1], [-2.8, 2.8], [1.75, 4.4]].forEach(([w, d], i) => { const a = near[i]; if (!a) return; stop(a); a.st = 'form'; a.set = 0; a.by = { w: y0 + w, d: d * S / 1.6 }; a.act = rnd(.2, 2.4); }); }
  function retain(a) { const l = guards.l, x = l.x + sin(a.by.w) * a.by.d, z = l.z + cos(a.by.w) * a.by.d, L = hypot(x - a.x, z - a.z), y = atan2(l.x - a.x, l.z - a.z); if (L > .5) goto(a, x, z, L > 3 ? 4.2 : 1.8, L > 3 ? null : y); else stay(a, y); }
  // 崩れた敵を追う。""")
a.R("      if (G.brk) { routed(G, a, dt);","      if (a.by) { retain(a); moveMan(a, dt); continue; }\n      if (G.brk) { routed(G, a, dt);")
a.R("    // GPU へ渡す\n" if "    // GPU へ渡す\n" in a.t else "    // GPU へ渡す\r\n","    retainers();\n    // GPU へ渡す\n" if "    // GPU へ渡す\n" in a.t else "    retainers();\r\n    // GPU へ渡す\r\n")
a.R("a.type === 6 && s.z > 1.92 ? 1.7 : .4) -","a.type === 6 && s.z > 1.92 ? 1.7 : .4) + (a.st === 'rout' ? a.type === 6 ? 1.6 : .8 : 0) /* 走って横切る者と旗で、話す大将の顔をふさがない */ -")
a.R("if (A.still) { a.up = 1; return; }","if (A.still && a.st !== 'rout') { a.up = 1; return; }")
a.save()
# ───── troops.js：引いた画でも、崩れた組の旗は次々に倒れる
t=J('troops')
t.R("else if(type==4&&hs>.985){ clip=${F1(CL.hRear)}; ct=t4; }","""else if(type==4&&hs>.985){ clip=${F1(CL.hRear)}; ct=t4; }
        if(type==6&&fract(seed*31.7)<.7){ float fl=-texelFetch(cohortMap,ivec2((g%64)*3+2,g/64),0).w; if(fl>0.){ ct=(fl-2.*(1.-cohortAlpha)-24.*fract(seed*7.9))/5.; if(ct>0.){ if(!snap) f=s0.xz; yaw=s0.w; clip=${F1(CL.dNob)}; hold=true; ex*=1.-smoothstep(9.,12.,ct); } } }""")
# p174（大将を旗本の組の中に置く）が当たっている時：秀家は組と一緒に退かず、止められている間はその場にいる
k="    const camp = !g || (u.fixedHQ && !u.moving && u.status !== 'rout'), tx ="
if k in t.t: t.R(k,"    if (u.held && Math.hypot(l.fx - home[0], l.fz - home[1]) < 80) { l.fv = 0; return [l.fx, l.fz]; }\n"+k)
t.save()
# ───── main.js：台詞の後、崩れが次の備へ移っていく間を引いた画で見せる
m=J('main'); NL='\r\n' if '\r\n' in m.t else '\n'; m.t=m.t.replace('\r\n','\n')
m.R("""    data[i+11]=0;
""","""    data[i+11]=g.fled>0?-g.fled:0; // 負の値＝総崩れで走り出してからの秒。旗持ちが旗を捨てる
""")
m.R("    if (finished.event.id === 'ukita_flee' && cameraScene?.event","    if (finished.event.id === 'ukita_flee' && !watchCollapse(finished.event) && cameraScene?.event")
m.R("  const talk = talks[0];\n  if (openingOrder.includes","""  const talk = talks[0];
  if (activeScene.collapse) return Math.min(requested, from + elapsed * activeScene.collapse); // 崩れが伝わる様子を、走る人の速さで見せる
  if (openingOrder.includes""")
m.R("  if (impactVeil && !(","  if (impactVeil && !(performance.now() < veilUntil) && !(")
m.R("function updateSouthernShot() {","""// 秀家の台詞の後は、崩れが前の備から次の備へ移っていくのを、説明を出したまま引いて見せる
let veilUntil = 0;
const COLLAPSE = { sec: 20, rate: 5 };
function watchCollapse(e) {
  const army = SIM.byId.ukita, left = army.parts.filter(p => p.followAt > SIM.t && !isBroken(p));
  if (!left.length || !activeScene || cameraScene?.event !== e || !play.autoCam || manualCamera || draggingMap || movementKeys.size) return false;
  activeScene.collapse = COLLAPSE.rate; activeScene.trimmed = true;
  activeScene.readyAt = activeScene.paceUntil = performance.now() + COLLAPSE.sec * 1000;
  cameraScene.shot = 'collapse'; cameraScene.guide = null;
  frameCollapse(army); return true;
}
// 残っている備の手前、低めの空から、奥の備の崩れと追う東軍を見る。画はゆっくり引いていく
function frameCollapse(army) {
  const pair = ['middle', 'rear'].map(k => SIM.byId['ukita_' + k]).filter(p => p && p.status !== 'gone'), pick = pair.length ? pair : army.parts;
  const cx = pick.reduce((s, p) => s + p.x, 0) / pick.length, cz = pick.reduce((s, p) => s + p.z, 0) / pick.length;
  const at = (dx, h, dz) => new THREE.Vector3(cx + dx, heightAt(cx + dx, cz + dz) + h, cz + dz);
  const c = cameraScene.collapse = { p0: at(-168, 58, 84), t0: at(14, 2, -26), p1: at(-160, 84, 158), t1: at(4, 2, -34), from: performance.now() + 2200, until: activeScene.readyAt };
  flyCam(c.p0, c.t0, 2.2);
  world.veil.value.w = 1; impactVeil = true; veilUntil = performance.now() + 1100; // 引き始めも、手前の木と旗竿を除いたままにする
}
function driftCollapse() {
  const c = cameraScene.collapse, k = THREE.MathUtils.smootherstep(performance.now(), c.from, c.until + 2500);
  camera.position.lerpVectors(c.p0, c.p1, k); controls.target.lerpVectors(c.t0, c.t1, k);
  // 崩れ始めた備と、まだ踏みとどまる備を示す
  const parts = ['ukita_middle', 'ukita_rear'].map(id => SIM.byId[id]).filter(p => p?.followAt), next = parts.find(p => !isBroken(p)), last = parts.filter(isBroken).at(-1), mid = p => p && (Cohorts.center(p) ?? p);
  cameraScene.guide = { front: mid(last), exit: mid(next) };
  $('front-guide').textContent = '崩れ始めた備'; $('exit-guide').textContent = 'まだ踏みとどまる備';
}
function updateSouthernShot() {""")
m.R("  if (cameraScene.shot === 'rout' && activeScene && cameraScene.routAt) {","  if (cameraScene.collapse && activeScene) driftCollapse();\n  else if (cameraScene.shot === 'rout' && activeScene && cameraScene.routAt) {")
m.t=m.t.replace('\n',NL); m.save()
print('p190 済')
