# 足軽の具足を実物の写真に寄せる：桶側胴、籠手、分かれた草摺、胴乱と口薬入れと早合と火縄、使い込み。鉄砲は右肘を上げる
import sys; S=sys.argv[1]; sys.path.insert(0,S)
from ed import *
h=J('hero')
# ── 腕：足軽は袖を付けず、布の袖の上に小篠と肘金の籠手
h.R("const k = rank ? 6 : 4, wd = rank ? 1.42 : 1.22, r0 = rank ? .124 : .112, y0 = 1.385; for","if (!rank) { footKote(ps, s, x, b, out); return; } const k = 6, wd = 1.42, r0 = .124, y0 = 1.385; for")
h.R("  // 袖印\n" if "  // 袖印\n" in h.t else "  // 袖印\r\n","  sodeMark(ps, s, x, b); }\nfunction sodeMark(ps, s, x, b) { // 袖印\n")
h.R("function armH(ps, s, rank, T) {","""// 足軽の籠手：肩から肘は小さな板の筏、肘は丸い肘金、前腕の篠は共通
function footKote(ps, s, x, b, out) {
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { const a = out + (i - 1) * .56, y0 = 1.315 - j * .047; ps.push(P(sheet(2, 3, (u, v) => { const y = y0 - .037 * v, r = .0735 - .010 * (j + v) / 4, w = (u - .5) * .40, e = .0030 * (1 - (2 * u - 1) ** 4) * (v > .02 && v < .98 ? 1 : .2); return [x * (.985 + .015 * j / 3) + sin(a + w) * (r + e), y, .002 + cos(a + w) * (r + e)]; }), '#2b2825', 0, 0, 0, b[0], { gl: .95 })); }
  ps.push(P(new THREE.SphereGeometry(.030, 14, 8, 0, 2 * PI, 0, PI / 2), '#2b2825', x + s * .052, 1.052, -.018, b[1], { rz: -s * PI / 2, sx: [1, .55, 1], gl: .95 }));
  for (const y of [1.325, 1.118]) ps.push(P(new THREE.TorusGeometry(y > 1.2 ? .073 : .0645, .0034, 6, 24), '#3a2c20', x, y, .002, b[0], { rx: PI / 2 }));
  sodeMark(ps, s, x, b); }
function armH(ps, s, rank, T) {""")
# ── 胴：足軽は桶側胴（滑らかな横矧板を鋲で留める）
h.R("  for (let i = 0; i < 6; i++) { const y = 1.330 - i * .070, w = .172 + .020 * st(.93, 1.26, y), d = .130 + .020 * st(.92, 1.2, y); ps.push(P(lame({ rx: w,","""  if (!rank) for (let i = 0; i < 5; i++) { const y = 1.330 - i * .084, w = .164 + .032 * st(.90, 1.24, y), d = .124 + .030 * st(.90, 1.2, y); ps.push(P(lame({ rx: w, rz: d, cz: .004, a0: -PI, a1: PI, y, h: .094, fl: .005, n: 56 }), W1, 0, 0, 0, spine, { arm: 1, gl: .5, keepUV: true })); for (let j = 0; j < 16; j++) { const a = (j + .5) / 16 * 2 * PI; ps.push(P(new THREE.SphereGeometry(.0040, 6, 3, 0, 2 * PI, 0, PI / 2), '#4a443b', sin(a) * (w + .0055), y - .016, .004 + cos(a) * (d + .0055), spine, { rx: PI / 2, ry: a, gl: .95 })); } }
  else for (let i = 0; i < 6; i++) { const y = 1.330 - i * .070, w = .172 + .020 * st(.93, 1.26, y), d = .130 + .020 * st(.92, 1.2, y); ps.push(P(lame({ rx: w,""")
# ── 草摺：足軽は六間四段。胴との間は揺るぎの糸だけで吊り、間を空ける
h.R("  const N = T.kit ? 0 : rank ? 7 : 6; for","""  if (!T.kit && !rank) for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI + .52, hw = PI / 6 * .84, cz = cos(a), bw = (x, y) => [B.PEL, x > 0 ? 9 : 12, st(.88, .58, y) * .60 * (cz > -.3 ? 1 : .35)], ly = .012 * sin(i * 2.7);
    for (let k = 0; k < 4; k++) { const y0 = .852 + ly * .3 - k * .055, rx = .196 + k * .014 + ly * .4, rz = .152 + k * .014 + ly * .4; ps.push(P(lame({ rx, rz, a0: a - hw * (1 + k * .02), a1: a + hw * (1 + k * .02), y: y0, h: .061, fl: .006, n: 10 }), W1, 0, 0, 0, bw, { arm: 1, gl: .5, keepUV: true }));
      for (let j = 0; j < 4; j++) for (const e of [-.011, .011]) { const q = a + hw * (j - 1.5) * .54 + e / .2, top = k ? .013 : .060; ps.push(P(sheet(1, 2, (u, v) => { const y = y0 + top - (top + .017) * v, r = k ? .0062 : -.006 + .0125 * v, w = (u - .5) * .030; return [sin(q + w) * (rx + r), y, cos(q + w) * (rz + r)]; }), '#33425f', 0, 0, 0, bw, { t: 0 })); } } }
  const N = T.kit || !rank ? 0 : 7; for""")
# ── 鉄砲足軽の持ち物
h.R("export function footmanH(","""// 腰の胴乱と口薬入れ、肩から掛けた早合、左の前腕に巻いた火縄
function teppoKit(ps) { const rod = (q, r, c, b, o = {}) => ps.push(P(tube(q, r, 6, q.length * 5), c, 0, 0, 0, b, o));
  ps.push(P(sheet(20, 8, (u, v) => { const a = u * 2 * PI, k = Math.pow(abs(cos(a)), .35) * Math.sign(cos(a)), m = Math.pow(abs(sin(a)), .35) * Math.sign(sin(a)), e = sin(PI * min(1, max(0, v))) ** .18; return [-.150 + k * .056 * e, .905 - .072 * v, .150 + m * .024 * e - k * .030]; }), '#17120f', 0, 0, 0, B.PEL, { gl: .5 }), P(sheet(8, 5, (u, v) => { const k = u * 2 - 1; return [-.150 + k * .058, .908 - .042 * v, .150 + k * -.031 + .0265 * (1 - .12 * k * k) + .003 * sin(PI * v)]; }), '#231a14', 0, 0, 0, B.PEL, { gl: .5 }), P(new THREE.SphereGeometry(.0055, 8, 6), '#b9a888', -.150, .872, .181, B.PEL, { gl: .5 }));
  const G = (y, r) => [-.052, y, .186, r, r]; ps.push(P(loft([G(.845, .004), G(.838, .007), G(.826, .0075), G(.815, .013), G(.802, .015), G(.790, .012), G(.778, .017), G(.758, .022), G(.742, .019), G(.733, .008)], 14), '#7a3a1a', 0, 0, 0, B.PEL, { gl: .5 })); rod([[-.052, .842, .186], [-.056, .875, .178], [-.060, .915, .162]], .0022, '#8a7f66', B.PEL);
  const sash = (k) => { const a = -1.02 + 1.95 * k, y = 1.02 + .30 * k, w = .164 + .032 * st(.90, 1.24, y), d = .124 + .030 * st(.90, 1.2, y); return [a, y, w, d]; };
  rod(Array.from({ length: 12 }, (_, i) => { const [a, y, w, d] = sash(-.06 + 1.12 * i / 11); return [sin(a) * (w + .011), y, .004 + cos(a) * (d + .011)]; }), .0036, '#5d5340', spine);
  for (let i = 0; i < 9; i++) { const [a, y, w, d] = sash(.06 + i * .108), x = sin(a) * (w + .019), z = .004 + cos(a) * (d + .019), c = i % 3 === 1 ? '#3a2114' : '#1b1512'; ps.push(P(new THREE.CylinderGeometry(.0085, .0085, .050, 9), c, x, y - .020 + .004 * sin(i * 5), z, spine, { rz: .10 * sin(i * 3.1), gl: .5 }), P(new THREE.CylinderGeometry(.0092, .0092, .010, 9), '#8d7a55', x, y + .004 + .004 * sin(i * 5), z, spine, { rz: .10 * sin(i * 3.1) })); }
  for (let i = 0; i < 6; i++) { const r = .062 + .005 * sin(i * 2.3), y = .945 - i * .0085; rod(Array.from({ length: 13 }, (_, k) => { const a = k / 12 * 2 * PI + i; return [.20 + sin(a) * r + .004 * i, y + .013 * sin(a + i * 1.3), -.010 + cos(a) * (r + .012)]; }), .0046, i % 2 ? '#b8a27c' : '#a8906a', 4); }
  rod([[.205, .905, -.078], [.215, .86, -.098], [.200, .80, -.110], [.212, .74, -.104]], .0046, '#b09a72', 4); }
export function footmanH(""")
h.R("if (w === 'teppo') teppoH(ps); else weapon","if (w === 'teppo') { teppoH(ps); teppoKit(ps); } else weapon")
h.save()
b=J('bodies')
b.R("const k = rank ? 5 : 3; if (!l) { for (let i = 0; i < k; i++) ps.push(P(box(.022, .066, .185 + i * .004), W1,","const k = rank ? 5 : 3; if (!rank) ps.push(P(box(.014, .17, .105), '#2b2825', s * .270, 1.225, .0, b[0], { gl: 1 })); if (!l) { if (rank) for (let i = 0; i < k; i++) ps.push(P(box(.022, .066, .185 + i * .004), W1,")
b.R("} else ps.push(P(box(.035, k * .058, .19), W1,","} else if (rank) ps.push(P(box(.035, k * .058, .19), W1,")
b.save()
t=J('troops')
# ── 小袖と袴の染め：肌に見える赤茶をやめ、藍・墨・煤竹・生成りに
t.R("vc*=mix(vec3(1),vec3(1.7,1.15,.75),h1)*(.7+.9*h2);","vc*=(h1<.46?vec3(.55,.80,1.45):h1<.70?vec3(.95,.92,.80):h1<.88?vec3(1.35,1.05,.62):vec3(2.5,2.35,1.75))*(.65+.7*h2);")
# ── 使い込み：塗りの板（足軽と士分）
t.R("c*=(.86+.22*g)*(.88+.24*h); ro=.26+.14*g; } // 漆塗りの板","""float ag=.35+.65*fract(vm.x*71.7),e1=texture(tGrain,vl.xy*19.+vl.z*15.).r,b2=texture(tGrain,vl.xy*3.3+vl.zy*2.7+vm.x*9.).b;
      float ed=vu.y>.0?smoothstep(.80,.97,vu.y):.0,ch=smoothstep(.60,.70,e1*.45+b2*.40+.30*ed*ag+.05*ag),sc=smoothstep(.68,.76,texture(tGrain,vec2(vl.x*2.3+vl.z*1.9+vm.x*5.,vl.y*31.+vl.x*7.)).r)*smoothstep(.42,.62,h);
      c*=(.80+.30*g)*(.82+.34*h); c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*vec3(1.18,1.05,.88)+.010,.42*ag*smoothstep(.35,.70,b2)); // 日に焼けて艶が引いた漆
      c=mix(c,c*1.6+.012,.45*sc*ag); c=mix(c,mix(vec3(.070,.040,.024),vec3(.115,.100,.085),step(.5,fract(e1*7.))),.85*ch*ag); // 欠けて出た下地と鉄
      float du=smoothstep(.15,.95,n.y)*.55+.45*smoothstep(.46,.74,b2); c=mix(c,vec3(.165,.132,.092),.34*du*ag); ro=mix(.40,.62,ag*du)+.16*g+.14*max(sc,ch); n=bumpN(n,(e1*.00010-ch*.00035+sin(vl.x*47.+3.*sin(vl.y*29.))*.00020)*(1.-sat(length(dFdx(vwp))/.004))); } // 漆塗りの板""")
# 寄りの武将：磨きたての艶を抑え、埃と擦れを増やす
t.R("cls=3.; tr=(1.-w)*(1.-.75*dust)*mix(.35,.75,fd)*(.75+.5*(g-.5)); }","c=mix(c,dc*.8,.16*smoothstep(.45,.75,b1)); ro+=.10; cls=3.; tr=.55*(1.-w)*(1.-.85*dust)*mix(.35,.75,fd)*(.65+.9*(g-.5))*(1.-.6*smoothstep(.42,.70,b1)); }")
t.R("cls=3.; tr=clamp(1.-.80*dust-.45*sc-.35*smoothstep(.55,.75,g),.05,1.); }","{ float wr=smoothstep(.56,.68,f1*.5+b1*.5); c=mix(c,vec3(.085,.052,.032),.45*wr); c=mix(c,dc*.8,.20*smoothstep(.42,.72,b1)); ro+=.10+.12*wr; cls=3.; tr=.58*clamp(1.-.90*dust-.55*sc-.45*smoothstep(.50,.72,g)-.5*wr,.04,1.); } }")
t.R("me=.88; ro=.32+.08*f1+.22*pa;","c=mix(c,c*vec3(.62,.50,.38),.35*smoothstep(.45,.72,b1)); c=mix(c,dc*.7,.30*dust); me=.84; ro=.40+.08*f1+.24*pa;")
t.save()
m=J('motion')
# ── 右肘を肩の高さまで張り出す（頬付けの構え）
m.R("const elbow = (dl, s, eo) => {","const elbow = (dl, s, eo, up = 0) => {")
m.R("p0 = [s * (.50 + eo), -.70, -.55];","p0 = [s * (.50 + eo + .9 * up), -.70 + .85 * up, -.55 + .15 * up];")
m.R("elbow(Q.rot(iqc, d), s, p.eo)","elbow(Q.rot(iqc, d), s, p.eo, s < 0 ? p.er : 0)",2)
m.R("ae: 90, eo: 0 };","ae: 90, eo: 0, er: 0 };"); m.R("we: 1, wd: 0, wr: 0, eo: .7 };","we: 1, wd: 0, wr: 0, eo: .7, er: 1 };"); m.R("gr: -.24, gl: .07, eo: .7 };","gr: -.24, gl: .07, eo: .7, er: 1 };"); m.R("fl: .03, eo: .04,","fl: .03, eo: .04, er: .05,")
m.save(); print('p178 済')
