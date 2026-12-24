import io
p='p250_files/gunscene.js'; t=io.open(p,encoding='utf-8').read()
def R(a,b,n=1):
    global t; assert t.count(a)==n,(t.count(a),a[:80]); t=t.replace(a,b)
R("{ len: 3.4, slow: 1, say: '黒田長政","{ len: 3.2, slow: 1, say: '黒田長政")
R("          { len: 4.3, slow: (t) =>","          { len: 4.5, get say() { return tc > 1.55 ? '島左近「ぐっ……！　まだだ……まだ……」' : ''; }, slow: (t) =>")
R("cam: (t, k) => ({ p: P(mix(7.4, 5.6, ease(k))","cam: (t, k) => (tc = t, { p: P(mix(7.4, 5.6, ease(k))")
R("const saihai = (at)","let tc = 0; const saihai = (at)")
io.open(p,'w',encoding='utf-8',newline='').write(t)
p='p250.py'; t=io.open(p,encoding='utf-8').read()
R("name: 'sakon', seq: [0, 1, 2, 3], said: 1","name: 'sakon', seq: [0, 1, 2, 3], said: 2")
io.open(p,'w',encoding='utf-8',newline='').write(t)
