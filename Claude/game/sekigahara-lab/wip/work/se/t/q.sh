cd /d/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/se; G=../kai/gpu.sh; S=w3/site/js/sound.js
r() { n=0; until "$@" || [ $n -ge 2 ]; do n=$((n+1)); echo "再試行 $*"; done; }
r bash $G node t/ren.mjs t/i_new.json t/i_new.wav music js=$S &
r bash $G node t/ren.mjs t/h_new.json t/h_new.wav music js=$S &
[ -e t/m2/d_new_15.f32 ] || r bash $G node t/many.mjs new $S t/m2 &
r bash $G node t/many.mjs old w0/site/js/sound.js t/m2 &
wait; date
