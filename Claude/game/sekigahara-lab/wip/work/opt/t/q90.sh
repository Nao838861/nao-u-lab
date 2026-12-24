. ./env.sh; export BASE=l1; nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader -l 5 > ../out/gpu_q90.txt & N=$!
bash hakarinaoshi.sh LD; kill $N; echo 全部済み
