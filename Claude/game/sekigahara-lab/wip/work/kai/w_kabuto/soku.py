# 見えている縁だけで測る：部品ごとに塗り分けた画の境目と、肖像の線の点との距離（mm）
import sys,json; from toku import *; from PIL import Image; from scipy.ndimage import binary_erosion,distance_transform_edt
o=sys.argv[1];I=np.asarray(Image.open(o+'/id.png').convert('RGB'))[...,0].astype(float);I=np.rint(I/255*16).astype(int)
def edge(ps):
    m=np.isin(I,ps);return distance_transform_edt(~(m^binary_erosion(m)))
S=[('鉢の外形','hachi',[1]),('庇の下縁','hisashi',[3]),('錣の後ろの外形','shiS',[4,9]),('錣の後ろの外形（奥）','shiSL',[4,9]),('錣の裾','suso',[4,9]),('錣の前の端','maeR',[9]),('錣の前の端（奥）','maeL',[9]),('吹返','fukR',[5]),('吹返（奥）','fukL',[5]),('前立の台 外','daiO',[6]),('前立の台 内','daiI',[6]),('前立の台 先','daiV',[6])]
R={};al_=[]
for n,k,p in S:
    d=edge(p);g=G[k]*2;x=np.clip(g[:,0].round().astype(int),0,1439);y=np.clip(g[:,1].round().astype(int),0,1799);q=d[y,x]/2*MM;R[n]=[round(float(np.median(q)),2),round(float(q.max()),2),len(q)];al_+=list(q);print('%-14s 中央 %.2f  最大 %.2f mm  %d点'%(n,*R[n]))
R['全体']=[round(float(np.median(al_)),2),round(float(np.percentile(al_,90)),2),len(al_)];print('全体 中央 %.2f  90%% %.2f mm'%tuple(R['全体'][:2]));json.dump(R,open(o+'/sokutei.json','w'),ensure_ascii=False)
