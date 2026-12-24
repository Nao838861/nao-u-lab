# bash ../fin.sh <seg> <名> <srt名> <1枚あたりの秒>  作業フォルダで。連結→字幕なし・焼き込み・一覧
export TEMP=D:/AI/Nao_u_BOT/GPT/.tmp/claude-tmp TMP=$TEMP TMPDIR=$TEMP
S=$1; N=$2; J=$3; D=${4:-4.5}; python - $S <<'P'
import glob,sys,os
f=sorted(glob.glob(sys.argv[1]+'/*.mp4')); open(sys.argv[1]+'/l.txt','w',newline='\n').write(''.join("file '%s'\n"%os.path.basename(x) for x in f)); print(len(f),'本')
P
cp ../rec/jimaku/${J}_ja.srt out/ja.srt; X="-c:v libx264 -preset medium -crf 19 -maxrate 8000k -bufsize 12000k -pix_fmt yuv420p -movflags +faststart"
ffmpeg -y -loglevel error -f concat -i $S/l.txt $X ../rec/$N.mp4 && ffmpeg -y -loglevel error -f concat -i $S/l.txt -vf "subtitles=out/ja.srt:force_style='FontName=Yu Gothic UI Semibold,FontSize=15.5,Outline=1.4,Shadow=0,BackColour=&H80000000,MarginV=12'" $X ../rec/${N}_ja.mp4 && ffmpeg -y -loglevel error -i ../rec/${N}_ja.mp4 -vf "fps=1/$D,scale=640:-1,tile=6x10" -frames:v 1 -q:v 3 ../rec/${N}_ichiran.jpg; ffprobe -v error -show_entries format=duration,size -of csv=p=0 ../rec/$N.mp4; echo 仕上げ完
