# w_k の台：まばたきの確かめ用。法線の差を使う／使わないを s.nb で切り替える
s=open('w_k/site/hikari.html',encoding='utf-8').read()
def R(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
R("in vec3 color,m4,m5;in vec4 a0;","in vec3 color,m3,m4,m5;in vec4 a0;uniform float uNb;");R("vn=normal;","vn=normalize(normal+m3*2.*uMorph.y*uNb);");R("uPxW:{value:.001}","uPxW:{value:.001},uNb:{value:1}");R("uL.uMorph.value.set(","uL.uNb.value=s.nb??1;uL.uMorph.value.set(")
open('w_k/site/hikari.html','w',encoding='utf-8').write(s)
