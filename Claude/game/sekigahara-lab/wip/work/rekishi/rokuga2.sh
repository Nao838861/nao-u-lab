# 区間の頭から同じコマ数を進めてから撮るので、分けて録ってもつなぎ目で兵の歩みが跳ばない
O=tmp/v1; R(){ bash ../kai/gpu.sh node toru.mjs $1 $O/$1 michi1.mjs $3 $4 --seg $2 --warm 60 > $O/log_$1_$3.txt 2>&1; }
( R a6bfb7bcf9 909 909 1016; R a6bfb7bcf9 909 1016 1123; R a6bfb7bcf9 909 1123 1231; R da14568302 264 264 405; ) &
( R 4d5def1899 684 684 783; R 4d5def1899 684 783 882; R 4d5def1899 684 882 982; R da14568302 264 405 547; ) &
( R 70eb6a6cfd 474 474 615; R 70eb6a6cfd 474 615 757; ) &
wait; grep -hE "PAGEERR|空き" $O/log_*.txt; for h in $O/*/; do echo $h $(ls $h | wc -l); done; echo OWARI
