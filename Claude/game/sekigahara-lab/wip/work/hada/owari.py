from toku import *
show(f('hikari/u5.jpg')[ok],'w_n・新しい光')
p=Image.open('../face/pc/sakon.jpg').convert('RGB').resize((960,1116),Image.LANCZOS);A=Image.open('hikari/u5.jpg').convert('RGB');a=A.crop((0,0,960,1116));o=Image.new('RGB',(1920,1116));o.paste(p,(0,0));o.paste(a,(960,0));o.save('hikari/u5_k.jpg',quality=92)
o=Image.new('RGB',(1840,500));[o.paste(A.crop((k*960+100,740,k*960+560,990)).resize((920,500),Image.LANCZOS),(k*920,0)) for k in(0,1)];o.save('hikari/kiri2.jpg',quality=90)
