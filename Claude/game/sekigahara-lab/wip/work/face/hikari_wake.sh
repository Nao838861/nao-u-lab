# bash hikari_wake.sh <形の回> <光の回> <出力>  いまの n7 の形を、別の回の光で描く
mkdir -p kiroku/sakon/$3; cp kiroku/sakon/$2/spec.json kiroku/sakon/$1/0_shozo.jpg kiroku/sakon/$3/; bash ../kai/gpu.sh node hlab.mjs n7 show kiroku/sakon/$3/3d.jpg kiroku/sakon/$3/spec.json 1 960 1116 > fit/x/hw.log 2>&1 || tail -3 fit/x/hw.log | cut -c1-200
