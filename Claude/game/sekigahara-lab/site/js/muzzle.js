// 捨て奸の一発だけの発砲。スローで寄って撮るカット専用で、ふだんの射撃は troops.js の軽い板で描く。
// 火縄銃は、火皿の口薬が先に燃え、わずかに遅れて筒先から炎が噴く。炎と煙は板を重ねず、立体のもやとして光の道筋を刻んで計算する。
// 時刻 tau は画面の秒。0 が筒先の発火で、-.14 秒から火皿が燃える
import * as THREE from 'three';
// 本編では、カメラの近くで放たれた一発ごとに使う（slot 0 と 1。slot 0 は名場面と共用）
export function makeMuzzle({ eng, U, GLSL, heightAt, gunU, slot = 0 }) {
  const M = { on: false }, uM = { uMp: { value: new THREE.Vector3() }, uMa: { value: new THREE.Vector3(0, 0, 1) }, uTau: { value: -9 }, uMs: { value: 1.6 }, tDepth: eng.depthU, uFwd: { value: new THREE.Vector3() }, uFade: { value: 1 }, uN: { value: 132 }, uPf: { value: 1 } };
  const HEAD = GLSL + 'uniform sampler2D tDepth; uniform sampler3D uNoise; uniform vec2 uRes,uNearFar; uniform vec3 uCam,uMp,uMa,uFwd,uSunCol,uSunDir; uniform float uTau,uMs,uFade,uPf; uniform int uN; uniform mat4 uInvVP; float viewZ(){ float d=texture(tDepth,gl_FragCoord.xy/uRes).r; return uNearFar.x*uNearFar.y/(uNearFar.y-d*(uNearFar.y-uNearFar.x)); }\n';
  const mat = (vs, fs, o = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, uniforms: { ...U, ...uM }, vertexShader: vs, fragmentShader: HEAD + 'out vec4 o;\n' + fs, ...o });
  const over = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  const vol = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat('out vec2 q; void main(){ q=position.xy; gl_Position=vec4(position.xy,0.,1.); }', `in vec2 q;
    float n3(vec3 p){ return textureLod(uNoise,p,0.).r; }
    // 熱の色：白 → 黄 → 橙 → 赤黒
    vec3 heat(float t){ return vec3(1.,.27,.035)*smoothstep(.02,.35,t)*t*15.+vec3(1.,.60,.18)*smoothstep(.45,.95,t)*15.+vec3(1.,.92,.78)*smoothstep(.95,1.4,t)*60.; }
    // 煙の濃さ。x：筒先から前、y：左、z：上。筒先の細い噴流と、その先のかたまり、火皿から立つ別の煙。hf=0 は影の計算用の粗い版
    float puff(vec3 p,float t,float hf){
      float g=1.-exp(-t*3.6),fr=.45+3.7*(1.-exp(-t*4.2)),dr=t*(.10+.16*smoothstep(0.,2.5,p.x)); vec3 q=p-vec3(0.,-dr*1.5,dr*.8),a1=vec3(q.x-t*1.7,q.yz);
      float n=n3(a1*vec3(.20,.26,.26)+vec3(.1,.3,.7+t*.03)),m=n3(a1*vec3(.50,.62,.62)+vec3(t*.06,.2,-t*.09)); vec2 bend=vec2(n-.5,m-.5);
      float u=q.x/fr,R=.05+.17*g*smoothstep(0.,.5,u)+.62*g*exp(-pow((u-.66)/.30,2.)),e=1.-length(q.yz+bend*(.25+.9*u))/R; e=min(e,min(q.x*5.+.1,(1.02-u)*2.6));
      vec3 f=p-vec3(-.80+.10*t,-.05-.30*t,.17+.62*(1.-exp(-t*2.4))+.10*t); float T2=t+.14,r2=.07+.42*(1.-exp(-T2*2.6)),e2=1.-length(f*vec3(1.,1.,.72)+vec3(bend,m-n)*.40)/r2; // 火皿の煙
      float k=n3(vec3(a1.x,a1.yz)*1.15+vec3(-t*.12,.5,.1)),b=(n-.5)*1.7+(m-.5)*2.1+(k-.5)*1.5,k1=3.0*exp(-t*3.5)+.10,k2=3.0*exp(-T2*3.3)+.08;
      float d1=e*1.25+b*1.05-.34-3.*max(0.,-e-.05),d2=e2*1.25+b*.95-.34-3.*max(0.,-e2-.05); if(hf>.5&&max(d1,d2)>-.2){ float h=n3(a1*2.7+vec3(.7,-t*.2,.3)),h2=n3(a1*6.1+vec3(t*.3,.1,.8)); h=(h-.5)*1.3+(h2-.5)*.6; d1+=h*(1.-.5*clamp(d1,0.,1.)); d2+=h*(1.-.5*clamp(d2,0.,1.)); }
      return smoothstep(0.,.42,d1)*k1*smoothstep(.012,.09,t)+smoothstep(0.,.42,d2)*k2*smoothstep(-.02,.10,T2-.05); }
    void main(){
      vec4 w=uInvVP*vec4(q,.5,1.); vec3 rd=normalize(w.xyz/w.w-uCam); float t=max(0.,uTau),S=uMs;
      // 筒先を原点、x を弾の向きに取った座標（単位は身長1.65の兵の尺）
      vec3 a=uMa,b=normalize(cross(vec3(0,1,0),a)),c=cross(a,b),r0=(uCam-uMp)/S,ro=vec3(dot(r0,a),dot(r0,b),dot(r0,c)),d=vec3(dot(rd,a),dot(rd,b),dot(rd,c));
      vec3 lo=vec3(-1.7,-2.4,-1.5),hi=vec3(5.4,1.9,2.6),i0=(lo-ro)/d,i1=(hi-ro)/d,mn=min(i0,i1),mx=max(i0,i1); float s0=max(max(mn.x,mn.y),max(mn.z,0.)),s1=min(min(mx.x,mx.y),min(mx.z,viewZ()/max(.05,dot(rd,uFwd))/S)); if(s1<=s0||uTau<0.){ o=vec4(0.); return; }
      float ds=(s1-s0)/float(uN),jit=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); vec3 col=vec3(0.); float T=1.;
      float len=3.1*(1.-exp(-t*15.)),cool=exp(-t*4.2),burst=exp(-t*17.),front=.35+3.3*(1.-exp(-t*4.5));
      vec3 sun=vec3(dot(uSunDir,a),dot(uSunDir,b),dot(uSunDir,c));
      for(int i=0;i<132;i++){ if(i>=uN) break; vec3 p=ro+d*(s0+(float(i)+jit)*ds); float x=p.x; vec3 adv=vec3(x-t*2.6,p.yz); float up=.10*t*max(0.,x);
        float n1=n3(adv*vec3(.16,.22,.22)+vec3(.1,.3,.7)),n2=n3(adv*vec3(.42,.55,.55)+vec3(t*.10,.2,-t*.13)),n4=n3(adv*1.25+vec3(-t*.3,.5,.1)); vec2 pq=p.yz-vec2(0.,up)+(vec2(n2,n3(adv*.5+4.3))-.5)*(.10+.42*max(0.,x))*.9; float r=length(pq),bill=(n1-.5)*1.3+(n2-.5)*.9+(n4-.5)*.55;
        // 炎：細く噴き出し、途中で膨らむ。先端は次々とちぎれる
        float rad=.055+.30*pow(max(x,0.),.75)*(1.-.35*smoothstep(len*.6,len*1.05,x))+.10*t, fl=(1.-r/rad+bill*.95)*smoothstep(-.05,.05,x)*smoothstep(len*1.05,len*.55,x+bill*.7);
        // 筒先の縁から四方へ裂ける短い舌
        float an=atan(p.z,p.y),tong=pow(.5+.5*sin(an*5.+2.*n1+1.3),5.)*(.55+.45*sin(an*3.+.7)); float cr=length(p.yz),st=smoothstep(.13+cr*.10,0.,abs(x-.10-cr*.28+(n2-.5)*.2))*smoothstep((.25+1.05*tong)*(1.-exp(-t*40.)),0.,cr)*burst*1.6;
        float ht=max(max(0.,fl)*(.42+1.1*exp(-x*.9))*cool*1.35,st); ht+=burst*1.5*exp(-dot(p-vec3(.12,0,0),p-vec3(.12,0,0))*22.)*max(0.,1.+bill*1.7)*(.7+.7*tong);
        float jl=3.6*(1.-exp(-t*22.)),jr=.018+.020*max(x,0.); ht+=2.1*exp(-dot(p.yz-vec2(0.,up)+(vec2(n2,n4)-.5)*.05*max(x,0.),p.yz-vec2(0.,up)+(vec2(n2,n4)-.5)*.05*max(x,0.))/(jr*jr))*smoothstep(0.,.05,x)*smoothstep(jl,jl*.35,x+(n4-.5)*.8)*exp(-t*6.5); // 芯を走る細い火
        // 煙
        float den=uPf>.5?puff(p,t,1.):0.;
        // 衝撃で白く曇る輪
        float R=.22+5.2*t,ring=exp(-pow((length(p.yz)-R)/.055,2.)-pow((x-.25-1.6*t)/.10,2.))*exp(-t*11.)*.9*smoothstep(0.,.02,t); den+=ring*.8;
        if(den+ht<.002) continue;
        // 日の側へ短く刻んで、煙が自分に落とす影を求める
        float od=0.; if(den>.01) for(int j=1;j<5;j++) od+=puff(p+sun*(.11*float(j)),t,0.)*.11; float sh=exp(-od*(3.8+9.*t))*.85+.15*exp(-od*.8),cre=mix(.40,1.,smoothstep(-.35,.45,bill))*mix(1.,.58,smoothstep(.1,.8,den/(3.*exp(-t*3.5)+.10))); float mu=dot(d,sun),ph=.72+1.1*pow(max(0.,.5+.5*mu),6.);
        vec3 inner=vec3(1.,.33,.06)*15.*exp(-t*6.)*exp(-2.4*r-.55*abs(x-len*.30))*cre; vec3 li=(uSunCol*.34*sh*ph+vec3(.84,.98,1.18)*.50*cre)*vec3(.95,.94,.93)+inner; float al=1.-exp(-den*ds*2.2); col+=T*(li*al+heat(ht)*ds*3.2*smoothstep(0.,.05,ht)); T*=1.-al; if(T<.01) break; }
      o=vec4(col,1.-T)*uFade; }`, over)); vol.frustumCulled = false; vol.renderOrder = 1;
  // 火の粉。燃え残りの火薬が筋を引いて飛び、空気に押されて失速し、落ちる
  const N = 340, quad = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1], P = [], K = []; let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647; for (let i = 0; i < N; i++) { const k = [rnd(), rnd(), rnd(), rnd()]; for (let j = 0; j < 6; j++) { P.push(quad[j * 2], quad[j * 2 + 1], 0); K.push(...k); } }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('sk', new THREE.Float32BufferAttribute(K, 4));
  const sp = new THREE.Mesh(sg, mat(`in vec4 sk; out vec2 fu; out float fk,vZ,hot; uniform vec3 uMp,uMa; uniform float uTau,uMs; float h1(float n){return fract(sin(n)*43758.5453);}
    vec3 at(float t){ float an=sk.x*6.2832,sp=mix(.05,.62,sk.y*sk.y),v=mix(5.,30.,sk.z*sk.z); vec3 b=normalize(cross(vec3(0,1,0),uMa)),c=cross(uMa,b),d=normalize(uMa+(b*cos(an)+c*sin(an))*sp); float k=2.2+3.*sk.w; bool pn=fract(sk.y*37.3)<.12; if(pn){ d=normalize(vec3(0,1,0)*1.1-uMa*.15+(b*cos(an)*.9+uMa*sin(an)*.8)); v*=.62; } return uMp+(pn?(-uMa*.80+vec3(0,.17,0))*uMs:vec3(0))+d*v*.55*(1.-exp(-k*t))/k*uMs+vec3(sin(t*9.+sk.x*40.)*.03,-1.5*t*t+.10*t*sin(sk.y*50.),cos(t*8.+sk.z*30.)*.03)*uMs; }
    void main(){ fu=position.xy; float life=.20+.85*sk.w*sk.w,t=uTau-sk.w*.02; fk=0.; vZ=0.; hot=0.; gl_Position=vec4(9.,9.,9.,1.); if(t<0.||t>life)return; vec4 c=viewMatrix*vec4(at(t),1.),d=viewMatrix*vec4(at(max(0.,t-mix(.016,.034,h1(sk.w*77.))*exp(-t*1.5))),1.); vZ=-c.z; vec2 e=c.xy-d.xy; float l=length(e); e=l>1e-4?e/l:vec2(1,0); float w=max(.0030*(.6+h1(sk.x*91.)),-c.z*.00050); c.xy=mix(d.xy-e*w,c.xy+e*w,position.x*.5+.5)+vec2(-e.y,e.x)*position.y*w; hot=1.-t/life; fk=pow(hot,1.3)*(.55+.45*sin(t*70.+sk.x*60.))*smoothstep(0.,.01,t); gl_Position=projectionMatrix*c; }`,
    `in vec2 fu; in float fk,vZ,hot; void main(){ if(viewZ()<vZ) discard; o=vec4(mix(vec3(34.,8.,1.2),vec3(80.,46.,18.),hot*hot)*fk*(1.-fu.y*fu.y)*(.35+.65*(fu.x*.5+.5)),1.); }`, { blending: THREE.AdditiveBlending })); sp.frustumCulled = false; sp.renderOrder = 2;
  // 火皿の口薬：機関部の脇で、上へ短く噴く
  const pan = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat(`out vec2 fu; out float vZ; uniform vec3 uMp,uMa; uniform float uMs; void main(){ fu=position.xy; vec3 r=normalize(cross(uMa,vec3(0,1,0))); vec4 c=viewMatrix*vec4(uMp+(-uMa*.80+r*.045+vec3(0,.17,0))*uMs,1.); vZ=-c.z; c.xy+=position.xy*.27*uMs; gl_Position=projectionMatrix*c; }`,
    `in vec2 fu; in float vZ; void main(){ float t=uTau+.14; if(t<0.||t>.75||viewZ()<vZ-.5) discard; vec2 p=fu+vec2(0.,.62); float n=textureLod(uNoise,vec3(fu*.55-vec2(0.,t*3.),t*1.3),0.).r-.5,m=textureLod(uNoise,vec3(fu*1.4-vec2(0.,t*4.),t),0.).b-.5,h=1.25*(1.-exp(-t*22.)); float w=.10+.30*p.y*(1.-.4*p.y); float f=(1.-abs(p.x+n*.5*p.y)/max(.03,w)+n*1.1+m*.7)*smoothstep(-.03,.06,p.y)*smoothstep(h,h*.35,p.y+m*.3)*exp(-t*9.); f=max(f,0.); vec3 c=vec3(60.,22.,5.)*f+vec3(60.,48.,34.)*f*f*1.6; float a=smoothstep(.85,.1,length(p*vec2(1.2,.75)-vec2(.0,.25+t*.9))+n*.9+m*.4)*.55*smoothstep(.02,.14,t)*(1.-t/.75); o=vec4(c+a*(uSunCol*.07+.42)*vec3(.93,.9,.86),a*(1.-min(1.,f))); }`, over)); pan.frustumCulled = false; pan.renderOrder = 0;
  const g = new THREE.Group(); g.add(pan, vol, sp); g.visible = false; eng.late.add(g);
  // a：撃つ兵（個別AI）、tau：発火からの画面の秒。null で消す
  M.puff = 1; // 0 なら炎と火の粉だけを描き、煙は plume.js に任せる
  M.set = (a, tau, S, up = 1.0, life = 1.6, fw = up > 1.2 ? 1.29 : 1.52, el = .015) => { M.on = !!a && tau > -.14 && tau < life; g.visible = M.on; gunU.value.setComponent(slot, M.on || (a && life === 1.6) ? a.id : -1); uM.uFade.value = life > 1.6 ? Math.min(1, Math.max(0, (life - tau) / (life - 1.1))) : 1; uM.uN.value = life > 1.6 ? 76 : 132; if (!M.on) return; const s = Math.sin(a.yaw), c = Math.cos(a.yaw); uM.uTau.value = tau; uM.uPf.value = M.puff; uM.uMs.value = S; uM.uMa.value.set(s, el || .015, c).normalize(); uM.uMp.value.set(a.x + (s * fw - c * .07) * S, heightAt(a.x, a.z) + up * S, a.z + (c * fw + s * .07) * S); };
  // 照り返し：かがり火と同じ仕組みで、草と陣笠と肩を照らす
  M.dim = 1; M.light = (cam) => { cam.getWorldDirection(uM.uFwd.value); if (!M.on) return; const t = uM.uTau.value, S = uM.uMs.value, p = uM.uMp.value, a = uM.uMa.value, k = t < 0 ? 5 * Math.sin(Math.PI * Math.min(1, (t + .14) / .16)) : 5 * Math.exp(-t * 12) + 62 * Math.exp(-t * 5.2) * Math.min(1, t / .012 + .35) * (.88 + .12 * Math.sin(t * 90)), o = t < 0 ? -.8 : .5 + 1.2 * (1 - Math.exp(-t * 6)); U.uFire.value[slot].set(p.x + a.x * o * S, p.y + .12 * S, p.z + a.z * o * S, k * M.dim); };
  return M;
}
