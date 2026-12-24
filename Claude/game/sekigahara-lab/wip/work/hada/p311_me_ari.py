# p311：肌を人ごとに肖像へ寄せる。p310 の後に、写しの根で python p311.py <ed.pyのフォルダ>。hada_map.jpg（肖像から光を割り戻した肌の図）を site/img/ へ置く
import sys, os, shutil, json; sys.path.insert(0, sys.argv[1] if len(sys.argv) > 1 else 'D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai')
from ed import J
D = os.path.dirname(os.path.abspath(__file__)); shutil.copy(D + '/p311_files/hada_map.jpg', 'site/img/hada_map.jpg'); HI = json.load(open(D + '/p311_files/hito.json', encoding='utf-8'))
e = J('engine'); e.R("uHadaL: { value: 1 },", "uHadaL: { value: 1 }, uHito: { value: new THREE.Vector4(.42, .85, 1, 1) }, // uHito：人ごとの (地の色, 色むらとしみ, しわの凹凸, 毛穴と艶)。地の色は、ゲームの色調が鮮やかさを足すぶん弱く入れる\n "); e.R("uniform vec4 uFilm,uHada,uHada2;", "uniform vec4 uFilm,uHada,uHada2,uHito;"); e.save()
l = J('lords')
l.R("export function traits(id, unit) {", "// 肌の人ごとの値。肖像から解いた：地の色の比 rgb, 図の番号＋1, むらの強さ, しわの深さ, 毛穴, 艶\nexport const HADA_HITO = " + json.dumps(HI, separators=(',', ':')) + ";\nexport function traits(id, unit) {")
# 目の隙間：横を見る目では、白目の側で眼球がまぶたから 6〜10mm 奥に離れ、光が届かず黒い三角になる。白目だけをまぶたの方へ出す（虹彩は動かさない）。[左右, 出し始め x, 出し終わり x, 横 mm, 前 mm]
l.R("export function lordKit(id, H, hi, saihai) {", """const ME_SUKIMA = { sakon: [[1, .0315, .0385, 5, 6], [-1, .0310, .0240, 3, 6]] };
export function lordKit(id, H, hi, saihai) {
  const g = meMae(id, kitOf(id, H, hi, saihai)), T = ME_SUKIMA[id], P = g?.attributes?.position, A = g?.attributes?.a0; if (!T || !P || !A || g._me) return g; g._me = 1;
  for (let i = 0; i < P.count; i++) { const w = A.getW(i); if (A.getY(i) > .5 || w < .42 || w > .55 || Math.abs(w - .5) < .02) continue; const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.abs(x); if (Math.abs(y - 1.545) > .016 || z < .05 || a < .012 || a > .05) continue;
    for (const [s, p, q, dx, dz] of T) if (x * s > 0) { let k = Math.min(1, Math.max(0, (a - p) / (q - p))); k *= k * (3 - 2 * k); P.setXYZ(i, x + k * dx * .001, y, z + k * dz * .001); } }
  return g; }
""" + open(D + '/p311_me.js', encoding='utf-8').read() + """function kitOf(id, H, hi, saihai) {""")
l.R("...L3(w.co?.c ?? '#222'), 0]; }", "...L3(w.co?.c ?? '#222'), 0, ...(HADA_HITO[id] ?? [1, 1, 1, 0, 0, 0, 1, 1])]; }")
l.save()
t = J('troops')
t.R("tex(new Float32Array(5 * 128 * 4), 5, 128)", "tex(new Float32Array(7 * 128 * 4), 7, 128)"); t.R("l.i * 20)", "l.i * 28)")
t.R("in vec3 m0,m1,m2,m3,m4,m5;\n", "in vec3 m0,m1,m2,m3,m4,m5; flat out vec4 vH0,vH1; // 肌の人ごとの値\n")
t.R("  #ifdef HERO\n  { int bd=", "  #ifdef HERO\n  vH0=vec4(1,1,1,0); vH1=vec4(0,0,1,1); if(type==7){ int li=int(-t1.x+.5)-1; vH0=texelFetch(tLord,ivec2(5,li),0); vH1=texelFetch(tLord,ivec2(6,li),0); }\n  { int bd=")
t.R("  float ex=p1.y;\n", "  if(type==7&&a0.w>.225&&a0.w<.42&&a0.y<.5) vc*=mix(vec3(1.),texelFetch(tLord,ivec2(5,int(-t1.x+.5)-1),0).rgb,uHito.x); // 地の色は、遠くの粗い体でも同じにする\n  float ex=p1.y;\n")
t.R("#if defined(HERO)||defined(FUR)\nflat in float vfu;\n#endif\n", "#if defined(HERO)||defined(FUR)\nflat in float vfu;\n#endif\n#ifdef HERO\nflat in vec4 vH0,vH1; uniform sampler2D tHada;\n#endif\n")
t.R("tCrest: { value: crest }, uCrestN", "tCrest: { value: crest }, tHada: { value: crest }, uCrestN")
t.R("KIT = { H, saihai };", "TU.tHada.value = await new THREE.TextureLoader().loadAsync('img/hada_map.jpg'); Object.assign(TU.tHada.value, { anisotropy: 4, flipY: false }); KIT = { H, saihai };")
SK = open(D + '/p311_skin.glsl', encoding='utf-8').read()
A, B = SK.split('//----\n')
t.R("        // 艶：額・鼻筋・顎の先は皮脂", A + "        // 艶：額・鼻筋・顎の先は皮脂")
t.R('h*.0012*(1.-.30*uHada2.x)', 'h*.0012*(1.-(lord?1.:.30)*uHada2.x)') # 武将は図の凹凸があるので、一様な粒を弱める
t.R("float oil=max(max(nose*.95,brow*.75),chin*.45)*(.55+.9*g)", "float oil=max(max(max(nose*.95,brow*.75),chin*.45),cheek*.5*hC)*(.55+.9*g)*hV.w")
t.R("float pd=(hd?.35+.65*max(nose,cheek)+.2*brow:.35)*(1.-lip)", "float pd=(hd?.35+.65*max(nose,cheek)+.2*brow:.35)*(1.-lip)*hV.z*(1.-.75*eyeb)*(lord?.62:1.)")
t.R('hh+=(texture(tGrain,pq*vec2(.021,.034)).r-.5)*.00010', 'hh+=(texture(tGrain,pq*vec2(.021,.034)).r-.5)*.00010*hV.z*(lord?.6*(1.-.75*eyeb):1.)')
t.R("red*.6); k*=", "red*.6*(1.-hC)); k*="); t.R("eyeb*.55); k*=", "eyeb*.55*(1.-hC)); k*="); t.R("jaw*.42); k*=", "jaw*.42*(1.-hC)); k*="); t.R("tan1*.6); k*=", "tan1*.6*(1.-hC)); k*="); t.R("vec3(.97,1.,1.02),lo); k*=lord", "vec3(.97,1.,1.02),mix(lo,.5,hC)); k*=lord")
t.R("c*=mix(vec3(1.),k,uHada.w);", "c*=mix(vec3(1.),k,uHada.w);\n" + B + "\n        if(lord&&hd){ float ana=fr*sat(1.6*exp(-pow((X-.0112)/.0046,2.)-pow((Y-1.5004)/.0030,2.))-.35)*step(.085,Z); c*=mix(vec3(1.),vec3(.20,.12,.10),ana*uHada.w); ro=mix(ro,.95,ana); } // 鼻の穴：奥が浅いので、地の色で暗くし、艶を消す\n")
# 目：武将は視線が人ごとに違うので、角膜のふくらみ（正面向きの円）を外す。上まぶたの影は幅を広げて境を出さない
t.R("n=bumpN(n,uHada2.y*.0019*", "float ly=vm.y>6.5&&vm.y<7.5?1.:0.; n=bumpN(n,(1.-ly)*uHada2.y*.0019*")
t.R("float up=smoothstep(-.0005,.0062,q.y); c*=mix(vec3(1.),vec3(.52,.46,.46),up*uHada2.y);", "float up=mix(smoothstep(-.0005,.0062,q.y),smoothstep(-.007,.013,q.y)*.6,ly); c*=mix(vec3(1.),vec3(.52,.46,.46),up*uHada2.y);")
t.R("vec3(1.,.80,.76),smoothstep(.0065,.0125,abs(q.x))*uHada2.y", "vec3(1.,.80,.76),smoothstep(.0065,.0125,abs(q.x))*uHada2.y*(1.-.6*ly)")
t.R("c*=mix(1.,.72,uHada2.y); ro=mix(.10", "c*=mix(1.,mix(.72,.86,ly),uHada2.y); ro=mix(.10")
# 泥はねを武将の顔に散らさない（逆光で見えていた茶色い斑点）
t.R("float mk=clamp(md*.88+sp*.62,0.,1.)*K;", "float mk=clamp(md*.88+sp*.62,0.,1.)*K; if(vk.y>.225&&vk.y<.42&&vm.y>6.5&&vm.y<7.5&&vl.y>1.40) mk=0.;")
t.save()
if not os.path.exists('site/js/kao.js'): # 目の直しは、合わせ込んだ頭（p210・p211）の形にだけ合う。元の頭には入れない
    j = J('lords'); j.R("const ME_SUKIMA = {", "const ME_SUKIMA = 0 && {"); j.R("const ME_MAE = {", "const ME_MAE = 0 && {"); j.R("T = ME_SUKIMA[id]", "T = ME_SUKIMA?.[id]"); j.R("T = ME_MAE[id]", "T = ME_MAE?.[id]"); j.save(); print('顔の合わせ込み（kao.js）が無いので、目の直しは外した')
