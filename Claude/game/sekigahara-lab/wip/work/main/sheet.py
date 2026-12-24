import sys,glob; from PIL import Image
f=sorted(glob.glob(sys.argv[1]+'/*.jpg')); n=int(sys.argv[3]) if len(sys.argv)>3 else 3; w=1920//n; h=w*9//16
I=Image.new('RGB',(w*n,h*((len(f)+n-1)//n)))
for i,x in enumerate(f): I.paste(Image.open(x).resize((w,h),3),((i%n)*w,i//n*h))
I.save(sys.argv[2],quality=88); print(len(f))
