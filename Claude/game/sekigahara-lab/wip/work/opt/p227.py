# p227：被写界深度の取り数を、ぼけの半径の広さに見合う数にする（広いぼけは今のまま。数画素の弱いぼけだけ減る）
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
e=J('engine')
e.R("for(int i=0;i<DOFN;i++){float r=sqrt((float(i)+.5)/float(DOFN))*R","int dn=int(clamp(R*R*.45,14.,float(DOFN))); for(int i=0;i<dn;i++){float r=sqrt((float(i)+.5)/float(dn))*R").save()
