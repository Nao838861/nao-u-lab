# sheet.sh <dir> <id> <cols> <out>
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/gun; ffmpeg -loglevel error -y -framerate 2 -i $1/$2_%04d.jpg -vf "drawtext=text='%{eif\:n\:d}':fontsize=28:fontcolor=yellow:x=8:y=8,scale=640:-1,tile=$3x$5" -frames:v 1 $4
