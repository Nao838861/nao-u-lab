#!/bin/bash
# bash rec/rec_bar.sh <写しの根> <出力.mp4> [--mob]   録るのは gpu.sh の中、動画にするのは外
K=D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai; bash $K/gpu.sh node $K/rec/rec_bar.mjs "$@" || exit 1
ffmpeg -y -loglevel error -f concat -safe 0 -i "$2_f/l.txt" -vf fps=30 -c:v libx264 -preset fast -crf 23 -pix_fmt yuv420p -movflags +faststart "$2" && rm -r "$2_f" && ls -la "$2"
