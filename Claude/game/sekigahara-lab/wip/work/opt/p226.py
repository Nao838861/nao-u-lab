# p226：霧・雲・硝煙（volumetric）の格子を、画面の縦 1080 の時と同じ細かさ（縦 540）で頭打ちにする。1080p 以下では何も変わらない
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
e=J('engine')
e.R("vw = Math.ceil(w / Q.volDiv), vh = Math.ceil(h / Q.volDiv), b =","vd = Math.max(Q.volDiv, this.volCap === false ? 0 : h / (1080 / Q.volDiv)), vw = Math.ceil(w / vd), vh = Math.ceil(h / vd), b =").save()
