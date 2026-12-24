# p241：畦のまわりの渦状の縞を消す。隣の田と列の角度が違う境で、画素の幅だけでなく座標の変わり方でも畝の模様を薄める
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
w=J('world')
w.R("float ffw=fp*2.,row=","float ffw=max(fp*2.,fwidth(plot.y)),row=")
w.save()
