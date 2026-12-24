import sys; from PIL import Image
n=int(sys.argv[2]); L=[f'st2/{t.rjust(5,"0")}.jpg' for t in sys.argv[1].split(',')]; w=1920//n; h=w*9//16
im=Image.new('RGB',(n*w,-(-len(L)//n)*h))
for i,f in enumerate(L): im.paste(Image.open(f).resize((w,h),Image.LANCZOS),(i%n*w,i//n*h))
im.save('../see2.jpg',quality=88)
