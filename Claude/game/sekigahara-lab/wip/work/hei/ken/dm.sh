export VIEW='[-2499,3.6,-108.5,-2500.8,0.9,-123.5,44,[15832,157263,157262,14295]]'
(RANGE='150,212' bash ../kai/gpu.sh node ag/shiken.mjs mae pan 900 69 900 kuz/Dm1; RANGE='212,274' bash ../kai/gpu.sh node ag/shiken.mjs mae pan 900 69 900 kuz/Dm2) & RANGE='274,335' bash ../kai/gpu.sh node ag/shiken.mjs mae pan 900 69 900 kuz/Dm3 & wait
ls kuz/Dm1 kuz/Dm2 kuz/Dm3 | wc -l
