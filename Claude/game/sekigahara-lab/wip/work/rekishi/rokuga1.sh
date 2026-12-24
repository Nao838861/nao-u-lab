# 版ごとに区間を分けて録画（同時3本まで）。 重なりは境目の合成に使う
O=tmp/v1; R(){ bash ../kai/gpu.sh node toru.mjs $1 $O/$1 michi1.mjs $2 $3 --warm ${4:-60} > $O/log_$1_$2.txt 2>&1; }
mkdir -p $O
( R 0dfbd24a91 0 170; R 0dfbd24a91 170 337; R da14568302 264 405; R da14568302 405 547; R 70eb6a6cfd 474 615; ) &
( R a6bfb7bcf9 909 1016; R a6bfb7bcf9 1016 1123; R a6bfb7bcf9 1123 1231; ) &
( R 4d5def1899 684 783; R 4d5def1899 783 882; R 4d5def1899 882 982; R 70eb6a6cfd 615 757; ) &
wait; tail -n 1 $O/log_*.txt; for h in $O/*/; do echo $h $(ls $h | wc -l); done
