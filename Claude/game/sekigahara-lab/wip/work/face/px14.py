p='n2/site/js/kao.js';s=open(p,encoding='utf-8').read()
a="const ball = i >= E.n0; W(E.p[i * 3], E.p[i * 3 + 1], E.p[i * 3 + 2], o, ball);";assert s.count(a)==1
s=s.replace(a,"const ball = i >= E.n0; if (ball) W(E.p[i * 3], E.p[i * 3 + 1], E.p[i * 3 + 2], o, ball); else { W(E.p[i * 3] * .72, 1.462 + (E.p[i * 3 + 1] - 1.462) * .70, E.p[i * 3 + 2] - .010, o); } // 口の中の部品は一回り小さくして、叫ぶ時に唇や頬を突き抜けさせない\n   ")
open(p,'w',encoding='utf-8',newline='\n').write(s)
