p='n2/site/js/kao.js';s=open(p,encoding='utf-8').read()
a="    sh[i] = dk; a0[i * 4 + 3] = .25;";assert s.count(a)==1
s=s.replace(a,"    if (K.inn[i] > .5 && z > .03 && y > 1.42 && y < 1.503) { const w = max(st(.020, .032, abs(x)), st(1.474, 1.484, y) * (y < 1.489 ? 1 : st(.008, .014, abs(x))), st(1.456, 1.446, y)); p[i * 3 + 2] -= .013 * w; p[i * 3] *= 1 - .14 * w; } // 口の内側の壁：叫ぶ時に外の肌を突き抜けないよう奥へ引く\n"+a)
open(p,'w',encoding='utf-8',newline='\n').write(s)
