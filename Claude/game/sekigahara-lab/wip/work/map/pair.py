import sys; from PIL import Image
a,b,o=sys.argv[1:4]; w=int(sys.argv[4]) if len(sys.argv)>4 else 1000
A,B=Image.open(a),Image.open(b); h=round(A.height*w/A.width); c=Image.new('RGB',(w*2+6,h)); c.paste(A.resize((w,h),3),(0,0)); c.paste(B.resize((w,h),3),(w+6,0)); c.save(o,quality=88)
