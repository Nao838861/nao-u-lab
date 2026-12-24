# w_n：w_m に p310・p311 と、顔の担当の最新の kao.js を当てる
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hada; [ -d w_n ] || cp -r w_l w_n; for f in engine troops; do cp w_m/site/js/$f.js w_n/site/js/$f.js; done; for f in kao lords yoroi; do cp ../face/${N:-n2}/site/js/$f.js w_n/site/js/$f.js; done; python ../face/kabuto/p212.py w_n/site; (cd w_n && python ../p310.py D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai && python ../p311.py D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai); for f in engine troops lords; do node --check w_n/site/js/$f.js; done
python - <<'P'
s=open('w_l/site/hikari.html',encoding='utf-8').read()
def R(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
R("uL:{value:Array.from({length:5}","tHada:{value:grain},uL:{value:Array.from({length:7}");R("uniform vec4 uL[5]","uniform vec4 uL[7]");R("flat out float vfu;out vec4 vCur","flat out float vfu;flat out vec4 vH0,vH1;out vec4 vCur");R("vCur=vPrv=vec4(1);}'","vCur=vPrv=vec4(1);vH0=uL[5];vH1=uL[6];if(a0.w>.225&&a0.w<.42&&a0.y<.5)vc*=mix(vec3(1.),uL[5].rgb,uHito.x);}'");R("i<5;i++)uL.uL","i<7;i++)uL.uL")
R("U.uFilm.value.set","const hm=await tl('img/hada_map.jpg');hm.flipY=false;hm.anisotropy=8;hm.needsUpdate=true;U.uFilm.value.set");R("window.onSkin?.(s)","uL.tHada.value=hm;U.uHito.value.set(...(s.hito??[1,1,1,1]))")
R('U.uHito.value.set(','U.uHada2.value.y=s.me??0;U.uHito.value.set(');R('ro=g1.w-2.*cls;','ro=g1.w-2.*cls;ro=max(ro,uKey);');R('acc.u.uLc.value.set(R,g,b);','acc.u.uLc.value.set(R,g,b);acc.u.uKey.value=(k0++)<48&&L.length>150?0:L.length<60?.12:.35;');R('r.clear(true,false,false);for(const[x,y,z,R,g,b]of L)','r.clear(true,false,false);let k0=0;for(const[x,y,z,R,g,b]of L)')
R('oE.rgb=uLc*nl*v;','oE=vec4(uLc*v,dot(uLc,vec3(.3,.6,.1)))*nl;');R('vec3 x=uMode==0?','{float oc=sat(dot(texelFetch(tE0,I,0).rgb,vec3(.3,.6,.1))/max(texelFetch(tE0,I,0).a,1e-4));E/=1.-min(al,.5)*(1.-oc)*.6;S*=smoothstep(.02,.55,oc);}vec3 x=uMode==0?');R('fin.u.tE.value=A;','fin.u.tE.value=A;fin.u.tE0.value=E.texture[0];')
open('w_n/site/hikari.html','w',encoding='utf-8').write(s)
P
