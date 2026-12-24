import io
p='p250_files/gunscene.js'; t=io.open(p,encoding='utf-8').read()
def R(a,b,n=1):
    global t; assert t.count(a)==n,(t.count(a),a[:80]); t=t.replace(a,b)
R("evT: T_FIRE - .06, ev: () => boom(a) });","evT: T_FIRE - .06, ev: at > 0 ? () => boom(a) : null }); /* もう撃った後の姿なら鳴らさない */")
R("base = [...c.O], quiet = .55;","base = [...c.O], FIRST = 1.55, LEN = 3.4, quiet = max(.12, FIRST + dist / 340 - LEN); // 音が山の上に届く時刻（場面が替わってからの秒）")
R("{ len: 3.7, slow: 1, dim: .55, say: '徳川家康","{ len: LEN, slow: 1, dim: .55, say: '徳川家康")
R("aimed(g, 'uShot', 1.55 + .62","aimed(g, 'uShot', FIRST + .62")
R("kick: 1.6, shake: .8 }) },\n          { len: 3.7,","kick: 1.6, shake: .8 }) },\n          { len: 3.6,")
R("rnd(-.05, .05) : 0)), [1, 4]); rear();","rnd(-.05, .05) : 0)), [1, 7]); rear();")
io.open(p,'w',encoding='utf-8',newline='').write(t)
