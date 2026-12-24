# 前後を左右に並べ、文字を付けて一本にする
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/mo2; F="fontfile='C\:/Windows/Fonts/meiryob.ttc'"; mkdir -p k; rm -f k/l.txt
p(){ # 名前 前 後 題 切り出し
 ffmpeg -v error -y -i $2 -i $3 -filter_complex "[0]crop=$5,scale=960:-2,drawtext=$F:text='直す前':x=24:y=20:fontsize=30:fontcolor=white:box=1:boxcolor=black@.55:boxborderw=10[a];[1]crop=$5,scale=960:-2,drawtext=$F:text='直した後':x=24:y=20:fontsize=30:fontcolor=#ffb35c:box=1:boxcolor=black@.55:boxborderw=10[b];[a][b]hstack,pad=1920:ih+70:0:0:black,drawtext=$F:text='$4':x=(w-tw)/2:y=h-54:fontsize=34:fontcolor=white" -r 30 -c:v libx264 -preset fast -crf 21 -pix_fmt yuv420p k/$1.mp4; }
C=720:540:120:0; B=880:540:40:0
p 1 mae/seg/0.mp4 ato/seg/g0.mp4 '馬　常歩' $C & p 2 mae/seg/1.mp4 ato/seg/g1.mp4 '馬　速歩' $C & p 3 mae/seg/2.mp4 ato/seg/g2.mp4 '馬　駈歩' $C & p 4 mae/seg/3.mp4 ato/seg/g3.mp4 '馬　襲歩' $C & wait
p 5 mae/seg/4.mp4 ato/seg/g4.mp4 '馬　速歩　4分の1の速さ' $C & p 6 mae/seg/5.mp4 ato/seg/g5.mp4 '馬　襲歩　4分の1の速さ' $C & p 7 mae/seg/h0.mp4 ato/seg/h0.mp4 '刀と刀' $C & p 8 mae/seg/h1.mp4 ato/seg/h1.mp4 '刀と刀' $C & wait
p 9 mae/seg/h2.mp4 ato/seg/h2.mp4 '槍と槍' $C & p 10 mae/seg/h3.mp4 ato/seg/h3.mp4 '刀と刀、刀と槍' $C & wait
for i in 1 2 3 4 5 6 7 8 9 10; do echo "file '$i.mp4'" >> k/l.txt; done; ffmpeg -v error -y -f concat -safe 0 -i k/l.txt -c copy motion_mae_ato.mp4; ls -la motion_mae_ato.mp4; ffprobe -v error -show_entries format=duration -of csv=p=0 motion_mae_ato.mp4
