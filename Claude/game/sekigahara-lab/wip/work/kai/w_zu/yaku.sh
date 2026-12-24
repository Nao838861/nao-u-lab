# bash yaku.sh <章> <総枚数> <名>  連番を4レーンで書き、rec/<名>.mp4・_ja.mp4 を作る（字幕は rec/jimaku/<名>_ja.srt）
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai/w_zu; . ../../face/env.sh; D=out/$1; L=4; G=${GPU:-}
lane(){ for r in 1 2 3; do for((a=$1*$N/L;a<($1+1)*$N/L;a+=300)); do b=$((a+300)); e=$((($1+1)*N/L)); [ $b -gt $e ] && b=$e; timeout 500 $G node zu.mjs $C seg $D $a $b >> out/lane_$C$1.txt 2>&1; done; done; }
C=$1; N=$2; for i in 0 1 2 3; do lane $i & done; wait
n=$(ls $D | grep -c jpg); echo "$C $n / $N"; [ $n -ge $N ] || exit 1
F=$(ls $D | head -1); O=../rec; V="-c:v libx264 -preset medium -b:v 4600k -maxrate 9000k -bufsize 12000k -pix_fmt yuv420p -movflags +faststart"; cp $O/jimaku/$3_ja.srt out/$C.srt; P=$(python -c "import re;f='$F';print(re.sub(r'\d+',lambda m:'%%0%dd'%len(m[0]),f))")
ffmpeg -y -v error -framerate 30 -i $D/$P -frames:v $N $V $O/$3.mp4 & ffmpeg -y -v error -framerate 30 -i $D/$P -frames:v $N -vf "subtitles=out/$C.srt:force_style='FontName=BIZ UDPGothic,FontSize=15,Outline=1.4,Shadow=0,MarginV=12,BackColour=&H80000000'" $V $O/$3_ja.mp4 & wait
for f in $O/$3.mp4 $O/$3_ja.mp4; do ls -la $f; ffprobe -v error -show_entries stream=width,height,nb_frames,duration -of csv=p=0 $f; done
