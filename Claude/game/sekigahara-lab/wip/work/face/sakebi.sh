# bash sakebi.sh <名>  全員の叫び（検査台）と、左近の叫び（本編・口を固定した写し n20）
for q in a b; do bash ../kai/gpu.sh node lab.mjs n18 fit/yt_$q.jpg fit/yl_$q.json 5 380 420 > fit/x/yt_$q.log 2>&1; echo "叫び $q $?"; done; bash ../kai/gpu.sh node kao.mjs n20 gh_$1 g_h2.json > fit/x/gh_$1.log 2>&1; echo "本編 $? 異常 $(grep -c 'PAGEERR\|CONSOLE\|Error' fit/x/gh_$1.log)"
python -c "
from PIL import Image
a=[Image.open(f'fit/yt_{q}.jpg') for q in 'ab'];S=Image.new('RGB',(1900,1680+625));y=0
for i in a: S.paste(i,(0,y));y+=i.height
for c,i in enumerate(('sakon','sakon_sita')): S.paste(Image.open(f'gh_$1/{i}.jpg').resize((500,625)),(c*500,1680))
S.save('fit/yt_$1.jpg',quality=90)"
