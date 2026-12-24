# 群衆AI 第2段：控えの列・総崩れの移り変わり・障害物の場（陣幕・川・幹）。写しの根で  python p230.py <kai のフォルダ>
import sys, os, shutil
K = sys.argv[1]; sys.path.insert(0, K); from ed import J
here = os.path.dirname(os.path.abspath(__file__)); shutil.copytree(os.path.join(here, 'p230_files'), '.', dirs_exist_ok=True)

t = J('troops')
t.R("import { FENCEGLSL } from './fence.js';", "import { FENCEGLSL } from './fence.js';\nimport { makeObst, OBGLSL } from './obst.js';")
# ── 総崩れ：走る向きと、走り出してからの時間を渡す
t.R("    foot=start+vec2(sin(heading),cos(heading))*runAge*(aFoot>=0.0?1.30:mix(4.2,5.4,seed));",
    "    foot=start+vec2(sin(heading),cos(heading))*runAge*(aFoot>=0.0?1.30:mix(4.2,5.4,seed));\n    gRun=vec4(sin(heading),cos(heading),runAge,aFoot>=0.0?1.30:mix(4.2,5.4,seed));")
t.R("vec2 aSlot; float aRank,aCohort,aFoot,vExit,gRout=0.;", "vec2 aSlot; float aRank,aCohort,aFoot,vExit,gRout=0.; vec4 gRun=vec4(0);")
t.R("${W.DEMGLSL} ${W.RELIEFGLSL} ${FENCEGLSL}", "${W.DEMGLSL} ${W.RELIEFGLSL} ${FENCEGLSL} ${OBGLSL}")
t.R("bool snap=uFresh>.5||s1.x<=0.,hold=false,duel=false;", "bool snap=uFresh>.5||s1.x<=0.,hold=false,duel=false,rear=false; vec2 gRear=vec2(0); float lag=fract(seed*23.7);")
# ── 立つ所の直し（陣幕の内外・川）。一騎打ちの場所は幕から離す
t.R("        yaw+=a.z*(uCrowd>.5?", "        if(dot(D0.zw,D0.zw)<.2) f+=D0.xy; if(!(st.x>.3&&dot(D0.zw,D0.zw)>.2)) f=obGoal(f,snap?f:s0.xz,yaw,st.w>.5,type,seed,act);\n        yaw+=a.z*(uCrowd>.5?")
t.R("+dc*((floor(idx/3.)-1.)*5.1+(h2-.5)*1.4); float pre", "+dc*((floor(idx/3.)-1.)*5.1+(h2-.5)*1.4); c=obOut(c,3.4); float pre")
# ── 一騎打ちの輪へ入る者・抜ける者は、着くまで隊列の兵と同じ足で歩く
t.R("            else { clip=DB[du]; ct=8.; hold=true; ex*=1.-smoothstep(P-1.1,P-.1,t); }",
    "            else { clip=DB[du]; ct=8.; hold=true; ex*=1.-smoothstep(P-1.1,P-.1,t); }\n            if(uCrowd>.5&&!snap){ bool on=abs(s2.x-clip)<.4&&s2.z>.1; float Ld=length(f-s0.xz); if(!on&&(Ld>2.*S||(t>t0+.9&&t<t0+8.))){ duel=hold=false; rear=uFresh<.5; near=1.2*S; clip=Ld>2.*S?-1.:set>4.5?${F1(CL.kGuard)}:${F1(CL.yGuard)}; ct=now; } } // 技の途中からは加わらない")
# ── 控えの列：一人ずつの間合いと、動き出しの遅れ（1.8秒の中の自分の番でだけ歩き出す）
t.R("f=M+dir*(14.6+(4.5-aSlot.y)*.95+(seed-.5)*1.1)+(D1.z<.5?1.:-1.)*lat*(aSlot.x*1.08+(fract(seed*9.7)-.5)*.5);",
    "rear=true; gRear=vec2(1.,atan(-dir.x,-dir.y)); f=M+dir*(14.6+(4.5-aSlot.y)*.95+(seed-.5)*(uCrowd>.5?1.9:1.1))+(D1.z<.5?1.:-1.)*lat*(aSlot.x*1.08+(fract(seed*9.7)-.5)*(uCrowd>.5?.9:.5)); ")
t.R("else { f+=dir*17.; yaw=", "else { rear=true; gRear=vec2(1.,atan(-dir.x,-dir.y)); f+=dir*17.; yaw=")
# ── 総崩れ：いた所から、そのままの速さで逃げに移る。隊列の持ち場へは戻らない
t.R("      bool fnc=uFn.z!=0.&&!snap&&!duel&&!hold;",
    "      bool run=gRout>0.&&uCrowd>.5&&!snap; if(rear&&gRear.x!=0.) f=obGoal(f,snap?f:s0.xz,gRear.y,false,type,seed,1.); if(run){ vec2 h=gRun.xy,e=f-s0.xz; float al=dot(e,h); clip=-1.; near=1.2*S; duel=hold=false; f=gRun.z>0.?s0.xz+(e-h*al)*min(1.,2.5/max(length(e-h*al),.01))+h*clamp(al,gRun.w/1.6,9.):s0.xz; } bool obs=uOb.w>.5&&!snap&&!duel&&!hold; vec4 ob=obs?obAt(s0.xz):vec4(0); if(obs&&ob.z>=100.){ if(run){ vec2 h=normalize(f-s0.xz+1e-4),w=obVia(ob,s0.xz,s0.xz+h*26.)-s0.xz; f=s0.xz+w*min(1.,length(f-s0.xz)/max(length(w),.01)); } else f=obVia(ob,s0.xz,f); }\n      bool fnc=uFn.z!=0.&&!snap&&!duel&&!hold;")
t.R("&&aCohort>=0.&&gRout<=0.&&near>0.&&dt>1e-5", "&&aCohort>=0.&&near>0.&&dt>1e-5")
t.R("if(fnc&&dt>1e-5) p=fnBlock(p00,p); float v=", "if(dt>1e-5){ if(fnc) p=fnBlock(p00,p); if(obs&&(ob.z<50.||ob.z>=100.)) p=obBlock(ob,p00,p,horse?2.2:.62); } float v=")
t.R("planted=clip>=0.&&s2.z>.35&&L<1.5*S; vec2 u=L>1e-4?d/L:fwd; float al=dot(fwd,u),want=planted||L<(v0<.15*S?.45:.10)*S?0.",
    "planted=clip>=0.&&s2.z>.35&&L<(rear?1.+1.4*lag:1.5)*S; vec2 u=L>1e-4?d/L:fwd; float al=dot(fwd,u),want=planted||L<(v0<(rear?.06:.15)*S?(rear?fract(now/1.8+seed*13.)<.14?.5+1.3*lag:1e4:.45):.10)*S?0.")
# ── 徒の速さを向きつきで持ち越す。進む向き（体の向きからの角）を、徒では使っていない o1.x の 2 より下に入れる
t.R("float v1=v0+clamp(want-v0,-5.*S*rel*dt,3.2*S*rel*dt); vec2 go=mix(u,fwd,smoothstep(1.,2.2,v0/S)*.85); go/=max(length(go),.001); p+=go*min(v1*dt,max(L,v0*dt*.5)); acc=(v1-v0)/dt; lean=mix(lean,clamp(acc*.030,-.22,.26),1.-exp(-dt*7.)); bank=0.;",
    "float va=y0+(s1.x<1.99?(2.-s1.x-.02)/.9*6.2832-PI:0.); vec2 vv=v0*vec2(sin(va),cos(va)),dv=u*want-vv; float dl=length(dv); vv+=dv*min(1.,(want<v0?max(6.*S*rel,1.9*v0):4.*S*rel)*dt/max(dl,1e-4)); float v1=length(vv); p+=vv*dt; acc=(v1-v0)/dt; lean=mix(lean,clamp(acc*.030,-.22,.26),1.-exp(-dt*7.));")
t.R("float ty=L>1.3*S||v0>.9*S&&L>.6*S?atan(d.x,d.y):yaw; y0+=clamp(wrapA(ty-y0)*5.,-3.2,3.2)*min(dt,.2);",
    "float ty=v1>.9*S?atan(vv.x,vv.y):L>1.3*S?atan(d.x,d.y):yaw; y0+=clamp(wrapA(ty-y0)*5.,-3.6,3.6)*min(dt,.2); bank=v1>.02?-.02-(wrapA(atan(vv.x,vv.y)-y0)+PI)/6.2832*.9:0.;")
t.R("lean=mix(lean,clamp(acc*.030,-.22,.26),snap?1.:1.-exp(-dt*7.)); bank=0.;\n        float ty=yaw;", "lean=mix(lean,clamp(acc*.030,-.22,.26),snap?1.:1.-exp(-dt*7.)); bank=0.; float dm=L>1e-4&&mv>1e-5?atan(d.x,d.y):1e3;\n        float ty=yaw;")
t.R("&&duel) y0=y0+clamp(wrapA(yaw-y0),-dt*9.,dt*9.);", "&&duel) y0=y0+clamp(wrapA(yaw-y0),-dt*9.,dt*9.); if(dm<99.) bank=-.02-(wrapA(dm-y0)+PI)/6.2832*.9;")
t.R("L*4.5,mix(uVmax*(1.+max(0.,L-16.)*.10),5.2+max(0.,L-5.)*2.2,fr))", "L*(uCrowd>.5?3.:4.5),uCrowd>.5?3.9*S:mix(uVmax*(1.+max(0.,L-16.)*.10),5.2+max(0.,L-5.)*2.2,fr))")
t.R("{ ...TU, uCount: { value: 0 }, tS0: { value: null }, tS1: { value: null }, tS2: { value: null }, uCrowd:", "{ ...TU, ...OBS.U, uCount: { value: 0 }, tS0: { value: null }, tS1: { value: null }, tS2: { value: null }, uCrowd:")
t.R("  const pose = new Pass(`\n", "  const OBS = T.obst = makeObst({ W, T });\n  const pose = new Pass(`\n")
# ── テクスチャは1つのシェーダーで16枚まで。大将の位置は数が少ないので、テクスチャから uniform の配列へ移して場の1枚分を空ける
t.R("uniform sampler2D tInst,tFight,tLead,tDuel,", "uniform vec4 uLeadP[64]; uniform sampler2D tInst,tFight,tDuel,")
t.R("texelFetch(tLead,ivec2(k,0),0)", "uLeadP[k]")
t.R("uCrowd: { value: 1 },", "uCrowd: { value: 1 }, uLeadP: { value: new Float32Array(256) },")
t.R("T.agents?.reset(); P2.forEach(", "pose.u.uLeadP.value = lead.subarray(0, 256); T.agents?.reset(); P2.forEach(")
t.R("} else if(f+=dot(D0.zw,D0.zw)<.2?D0.xy:vec2(0),st.y>.3&&type==1)", "} else if(st.y>.3&&type==1)")
# ── 幕の内に旗本のいない据えた本陣（三成）には、いちばん近い旗本の組を側に付ける。倒れた者は幕から離して置く
t.R("    // 控えの隊は、味方の戦う帯に重ならない所まで下がって立つ。", "    for (const u of T.natural && !T.staged ? SIM.units : []) { const h = OBS.of?.[u.id]; if (!h || !u.fixedHQ || u.moving || u.routView || u.status === 'rout' || u.status === 'gone') continue; let b = null, bd = 90; for (const g of u.cohorts) { if (g.band !== 'honjin' || !(g.n > 20) || g.phase === 'contact' || g.phase === 'rout' || pairOf.has(g.id)) continue; const d = Math.hypot(g.x - h[0], g.z - h[1]) - (OBS.side?.[u.id] === g.id ? 25 : 0); if (d < bd) { bd = d; b = g; } } (OBS.side ??= {})[u.id] = b?.id; if (b) { duel[b.id * 8] = h[0] - b.x; duel[b.id * 8 + 1] = h[1] - b.z; } }\n    // 控えの隊は、味方の戦う帯に重ならない所まで下がって立つ。")
t.R("|| g.company.unit.status === 'gone' || g.company.unit.status === 'rout') continue; const L = F[side(g)];", "|| g.company.unit.status === 'gone' || g.company.unit.status === 'rout' || OBS.side?.[g.company.unit.id] === g.id) continue; const L = F[side(g)];")
t.R("T.addCorpse = (x, z, yaw, color) => {", "T.addCorpse = (x, z, yaw, color) => { { const w = T.obst?.clear(x, z, 1.9); if (w) [x, z] = w; }")
# ── 陣幕の場所を場へ渡す
t.R("    const S = state.scale, L = [], VIS = [], jm = [], fires = [];", "    const S = state.scale, L = [], VIS = [], jm = [], fires = []; OBS.camps = []; OBS.of = {}; OBS.stamp++;")
t.R("for (const k of [-.5, .5]) { const f = W2(hu + hw * k, hv + hd + 1.5);", "{ const o = W2(hu, hv); OBS.camps.push([o[0], o[2], fx, fz]); OBS.of[unit.id] = [o[0], o[2]]; } for (const k of [-.5, .5]) { const f = W2(hu + hw * k, hv + hd + 1.5);")
# ── 自分の陣幕にいる旗本か（tFight の w）
t.R("fight[i + 2] += ((!c && g.phase === 'march'", "{ const h = g.band === 'honjin' && OBS.of[g.company.unit.id]; fight[i + 3] = h && (OBS.side?.[g.company.unit.id] === g.id || Math.hypot(g.x - h[0], g.z - h[1]) < 14) && g.company.unit.status !== 'rout' && Math.hypot(g.x - g.px, g.z - g.pz) < .5 ? 1 : 0; } fight[i + 2] += ((!c && g.phase === 'march'")
# ── 大将も陣幕の口から出入りする
t.R("tx = camp ? home[0] : g.px + (g.x - g.px) * a, tz = camp ? home[1] : g.pz + (g.z - g.pz) * a;", "tg = camp ? home : [g.px + (g.x - g.px) * a, g.pz + (g.z - g.pz) * a], [tx, tz] = camp ? home : OBS.clear(tg[0], tg[1], 3) ?? tg;")
t.R("const want = L < .3 * s ? 0 :", "const w = OBS.via(l.fx, l.fz, tx, tz), wx = w ? w[0] - l.fx : dx, wz = w ? w[1] - l.fz : dz, wl = w ? Math.max(.01, Math.hypot(wx, wz)) : L; const want = L < .3 * s ? 0 :")
t.R("const k = L > 1e-4 ? Math.min(1, l.fv * dt / L) : 0; l.fx += dx * k; l.fz += dz * k;", "const k = wl > 1e-4 ? Math.min(1, l.fv * dt / wl) : 0; l.fx += wx * k; l.fz += wz * k;")
t.R("T.runPose = (r, dt = 0, rate = 0) => { const u = pose.u;", "T.runPose = (r, dt = 0, rate = 0) => { const u = pose.u; if (T.natural && !T.staged) OBS.bake(); OBS.off = !T.natural; u.uOb.value.w = T.natural && !T.staged && OBS.ms ? 1 : 0;")
t.save()

a = J('agents')
a.R("G.nearF = !!T.fence && !A.stage && !A.keep && T.fence.near(G.x, G.z, 55);", "G.nearF = !A.stage && !A.keep && !!T.walls?.near(G.x, G.z, 55); G.camp = fight()[g.id * 4 + 3] > .5;")
a.R("const FE = (G) => G?.nearF ? T.fence : null,", "const FE = (G) => G?.nearF ? T.walls : null, /* 竹矢来・陣幕・幹（obst.js） */ spot = (G, a, h, yaw) => FE(G)?.goal(h[0], h[1], yaw, G.camp, a.type, a.seed, G.v, a.x || h[0], a.z || h[1]) ?? h,")
a.R("  function home(G, a) { const h = home0(G, a); if (G.contact || G.brk || G.g.phase === 'contact') return h; const D = duel(), i = G.g.id * 8; if (!D[i + 2] && !D[i + 3]) { h[0] += D[i]; h[1] += D[i + 1]; } return h; }",
    "  function home(G, a) { const h = home0(G, a); if (G.brk) return h; if (G.contact || G.g.phase === 'contact') return spot(G, a, h, G.rank); const D = duel(), i = G.g.id * 8; if (!D[i + 2] && !D[i + 3]) { h[0] += D[i]; h[1] += D[i + 1]; } return spot(G, a, h, G.rank); }")
a.R("!(G.nearF && T.fence.dist(x, z) < 3.4)", "!(G.nearF && T.walls.dist(x, z) < 3.4)")
a.R("(T.fence.wall(a.x, a.z, a.dx, a.dz) || T.fence.wall(b.x, b.z, b.dx, b.dz))", "(T.walls.wall(a.x, a.z, a.dx, a.dz) || T.walls.wall(b.x, b.z, b.dx, b.dz))")
a.R("return clearOf(G, G.mx + G.dx * d + G.dz * L, G.mz + G.dz * d - G.dx * L, BAND - 1 + row * 4); }", "return spot(G, a, clearOf(G, G.mx + G.dx * d + G.dz * L, G.mz + G.dz * d - G.dx * L, BAND - 1 + row * 4), atan2(-G.dx, -G.dz)); }")
a.save()
