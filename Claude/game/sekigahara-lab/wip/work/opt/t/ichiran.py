import sys; from PIL import Image,ImageDraw
D='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/sita/'; N=sys.argv[2:]; c=3; W,H=640,360; T=Image.new('RGB',(W*c,H*((len(N)+c-1)//c)))
for i,n in enumerate(N): T.paste(Image.open(D+n+'.jpg').resize((W,H)),(i%c*W,i//c*H)); ImageDraw.Draw(T).text((i%c*W+6,i//c*H+4),n,fill='red')
T.save(D+sys.argv[1]+'.png')
