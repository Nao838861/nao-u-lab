r() { bash run2.sh "$@"; }
r ../out/c_s4.txt node cmp.mjs v/B9 4 still base,vol,t75,vt75,vt67,base2
r ../out/c_m4.txt node cmp.mjs v/B9 4 move base,vol,vt75
r ../out/he2.txt node hero.mjs v/B9 5,2
r ../out/pr6.txt node prof.mjs v/A6 ultra 武将 24
r ../out/k4.txt bash -c "cd ../g_6 && node tests/skip.mjs skip 3-4"
r ../out/c_s5.txt node cmp.mjs v/B9 5 still base,vol,vt75,base2
r ../out/k3.txt bash -c "cd ../g_6 && node tests/skip.mjs long"
