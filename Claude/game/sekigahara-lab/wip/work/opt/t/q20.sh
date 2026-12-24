export BASE=g1; r() { bash run2.sh "$@"; }
r ../out/g_vM5_1.txt node ab.mjs v/M5 ultra 1 1 10
TAG=_T r ../out/c_tn.txt node cmp.mjs v/T5 4 still base,t75,t67
TAG=_Tb r ../out/c_tb.txt node cmp.mjs v/T5 4 move base
TAG=_Tt r ../out/c_tt.txt node cmp.mjs v/T5 4 move t75
r ../out/g_vM5_20.txt node ab.mjs v/M5 ultra 2,0 1 10
r ../out/g_vM5_5.txt node ab.mjs v/M5 ultra 5 1 10
r ../out/upv.txt node uchi.mjs g1 "予告編=(async()=>{document.getElementById('pvSaveStart').click();for(let i=0;i<200&&!window.__pv;i++)await new Promise(r=>setTimeout(r,100));const L=await import('/js/pvlist.js'),P=window.__pv;P.state='save';await P.enter(1);const k=L.SECTIONS[1].items[0];window.__dt=1/30;P.T=k.T;P.cur=k;for(let i=0;i<45;i++){P.T=k.T+i/30;__loop()}})()"
r ../out/tgT.txt node tog.mjs v/T5 taau75,taau67 2 ultra 2 8 0
r ../out/g_vM5_43.txt node ab.mjs v/M5 ultra 4,3 1 10
TAG=_g15 r ../out/c_p15.txt node cmp.mjs v/g15 5 move base
TAG=_g16 r ../out/c_p16.txt node cmp.mjs v/g16 5 move base
