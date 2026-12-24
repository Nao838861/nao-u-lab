# mkv.sh <名> <終わり> <区間秒>：区間ごとに撮り、つないで、字幕なし・日本語字幕つきの2本に
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hei; N=$1; E=$2; S=$3; rm -f seg/$N.*; : > seg/$N.txt
python -c "
e=$E;s=$S;a=0
while a<e-1e-6: print(a,min(e,a+s)); a+=s" | tr -d '\r' > seg/$N.list
k=0; while read a b; do k=$((k+1)); echo "file '$N.$k.mp4'" >> seg/$N.txt; ( for q in 1 2 3; do bash ../kai/gpu.sh node render.mjs $a $b seg/$N.$k.mp4 > log/r_$N.$k.txt 2>&1 && break; done ) & [ $((k%3)) = 0 ] && wait; done < seg/$N.list; wait
ffmpeg -y -loglevel error -f concat -safe 0 -i seg/$N.txt -c copy seg/$N.m.mp4
enc(){ ffmpeg -y -loglevel error -i seg/$N.m.mp4 -vf "$1" -c:v libx264 -preset slow -b:v 3650k -pass 1 -passlogfile seg/p$2 -an -f null - && ffmpeg -y -loglevel error -i seg/$N.m.mp4 -vf "$1" -c:v libx264 -preset slow -b:v 3650k -maxrate 9000k -bufsize 14000k -pass 2 -passlogfile seg/p$2 -pix_fmt yuv420p -movflags +faststart out/$2.mp4; }
enc null $N & enc "subtitles=out/${N}_ja.srt:force_style='FontName=Yu Gothic UI Semibold,FontSize=15.5,Outline=1.4,Shadow=0,BackColour=&H80000000,MarginV=12'" ${N}_ja & wait; echo done > log/mkv_$N.txt
