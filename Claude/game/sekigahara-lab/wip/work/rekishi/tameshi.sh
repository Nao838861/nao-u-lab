# bash tameshi.sh <道> <出力名> 全5版の粗い静止画
n=0; for h in 0dfbd24a91 da14568302 70eb6a6cfd 4d5def1899 a6bfb7bcf9; do bash ../kai/gpu.sh node toru.mjs $h tmp/$2/$h $1 0 1231 --step ${3:-205} --w 960 --h 540 --warm 20 & n=$((n+1)); [ $n = 3 ] && wait; done; wait
python ichiran.py tmp/$2.jpg 5 480 $(for f in $(ls tmp/$2/0dfbd24a91); do for h in 0dfbd24a91 da14568302 70eb6a6cfd 4d5def1899 a6bfb7bcf9; do echo tmp/$2/$h/$f; done; done)
