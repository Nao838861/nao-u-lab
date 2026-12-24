# p226（既定は切。?vol=1 で入る。ディザで抜いた旗の奥に格子模様が出るため、直るまで入れない）：霧・雲・硝煙（volumetric）の格子を、画面の縦 1080 の時と同じ細かさ（縦 540）で頭打ちにする。1080p 以下では何も変わらない
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
e=J('engine')
e.R("vw = Math.ceil(w / Q.volDiv), vh = Math.ceil(h / Q.volDiv), b =","vd = Math.max(Q.volDiv, !this.volCap ? 0 : h / (1080 / Q.volDiv)), vw = Math.ceil(w / vd), vh = Math.ceil(h / vd), b =")
# ディザで抜いた物（画面手前の旗や槍）の奥は、周り4点が全部手前の物になり格子模様が出る。合う奥行きが無い時だけ 4x4 まで探す（格子を頭打ちにした時だけ働く）
e.R("s+=textureLod(tVol,q,0.)*a;w+=a;}","s+=textureLod(tVol,q,0.)*a;w+=a;}\n  if(uRes.y>uVolRes.y*2.5&&w<8.) for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){ vec2 q=(i+vec2(x,y)+.5)/uVolRes,e=vec2(x,y)-f; float zz=1./max(1e-7,1.-textureLod(tDepth,q,0.).r),r=abs(zz-z)/z; if(r>.12) continue; float a=8.*exp(-dot(e,e)*.6)/(.02+r); s+=textureLod(tVol,q,0.)*a; w+=a; }")
e.R("  depthU = { value: null };","  volCap = /[?&]vol=1/.test(location.search); depthU = { value: null };")
e.save()
