import glob,sys
from PIL import Image
for d in sys.argv[2:]:
    f=[Image.open(x) for x in sorted(glob.glob(d+'/*.jpg'))]; C=5
    W=Image.new('RGB',(C*500,((len(f)+C-1)//C)*281))
    for i,m in enumerate(f): W.paste(m.resize((500,281)),((i%C)*500,(i//C)*281))
    W.save(sys.argv[1]+'_'+d+'.jpg')
