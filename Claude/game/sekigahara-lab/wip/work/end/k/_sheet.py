import sys,glob
from PIL import Image
out,cols,w,*fs=sys.argv[1:]; cols=int(cols); w=int(w); L=[]
for f in fs: L+=sorted(glob.glob(f)) or [f]
I=[Image.open(f).convert('RGB') for f in L]; h=round(w*I[0].height/I[0].width); r=-(-len(I)//cols)
S=Image.new('RGB',(cols*w,r*h))
for i,m in enumerate(I): S.paste(m.resize((w,h),Image.LANCZOS),((i%cols)*w,(i//cols)*h))
S.save(out,quality=88); print(L)
