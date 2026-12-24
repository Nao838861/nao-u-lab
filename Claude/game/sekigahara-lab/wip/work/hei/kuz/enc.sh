# enc.sh <名> <区間の数>：書き出し済みの区間を順につなぎ、字幕なしと日本語字幕つきを作る
export TEMP=D:/AI/Nao_u_BOT/GPT/.tmp/claude-tmp TMP=D:/AI/Nao_u_BOT/GPT/.tmp/claude-tmp TMPDIR=D:/AI/Nao_u_BOT/GPT/.tmp/claude-tmp
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hei/kuz; N=$1; for i in $(seq 1 $2); do echo "file '$N.$i.mp4'"; done > seg/$N.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i seg/$N.txt -c copy seg/$N.m.mp4
enc(){ ffmpeg -y -loglevel error -i seg/$N.m.mp4 -vf "$1" -c:v libx264 -preset slow -b:v 6500k -pass 1 -passlogfile seg/p$2 -an -f null - && ffmpeg -y -loglevel error -i seg/$N.m.mp4 -vf "$1" -c:v libx264 -preset slow -b:v 6500k -maxrate 14000k -bufsize 20000k -pass 2 -passlogfile seg/p$2 -pix_fmt yuv420p -movflags +faststart out/$2.mp4; }
enc null $N; enc "subtitles=out/${N}_ja.srt:force_style='FontName=Yu Gothic UI Semibold,FontSize=15.5,Outline=1.4,Shadow=0,BackColour=&H80000000,MarginV=12'" ${N}_ja
for f in $N ${N}_ja; do ffprobe -v error -show_entries format=duration,size -of csv=p=0 out/$f.mp4; done
