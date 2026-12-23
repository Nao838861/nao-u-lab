// 捨て奸の一発だけの発砲。スローで寄って撮るカット専用で、ふだんの射撃は troops.js の軽い板で描く。
// 火縄銃は、火皿の口薬が先に燃え、わずかに遅れて筒先から炎が噴く。炎と煙は板を重ねず、立体のもやとして光の道筋を刻んで計算する。
// 時刻 tau は画面の秒。0 が筒先の発火で、-.14 秒から火皿が燃える
import * as THREE from 'three';
export function makeMuzzle({ eng, U, GLSL, heightAt, gunU }) {
  const M = { on: false }, uM = { uMp: { value: new THREE.Vector3() }, uMa: { value: new THREE.Vector3(0, 0, 1) }, uTau: { value: -9 }, uMs: { value: 1.6 }, tDepth: eng.depthU, uFwd: { value: new THREE.Vector3() } };
  const HEAD = GLSL + 'uniform sampler2D tDepth; uniform sampler3D uNoise; uniform vec2 uRes,uNearFar; uniform vec3 uCam,uMp,uMa,uFwd,uSunCol,uSunDir; uniform float uTau,uMs; uniform mat4 uInvVP; float viewZ(){ float d=texture(tDepth,gl_FragCoord.xy/uRes).r; return uNearFar.x*uNearFar.y/(uNearFar.y-d*(uNearFar.y-uNearFar.x)); }\n';
  const mat = (vs, fs, o = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, uniforms: { ...U, ...uM }, vertexShader: vs, fragmentShader: HEAD + 'out vec4 o;\n' + fs, ...o });
  const over = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  const vol = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat('out vec2 q; void main(){ q=position.xy; gl_Position=vec4(position.xy,0.,1.); }', `in vec2 q;
    float n3(vec3 p){ return texture(uNoise,p).r; }
    // 熱の色：白 → 黄 → 橙 → 赤黒
    vec3 heat(float t){ return vec3(1.,.27,.035)*smoothstep(.02,.35,t)*t*15.+vec3(1.,.60,.18)*smoothstep(.45,.95,t)*15.+vec3(1.,.92,.78)*smoothstep(.95,1.4,t)*60.; }
    void main(){
      vec4 w=uInvVP*vec4(q,.5,1.); vec3 rd=normalize(w.xyz/w.w-uCam); float t=max(0.,uTau),S=uMs;
      // 筒先を原点、x を弾の向きに取った座標（単位は身長1.65の兵の尺）
      vec3 a=uMa,b=normalize(cross(vec3(0,1,0),a)),c=cross(a,b),r0=(uCam-uMp)/S,ro=vec3(dot(r0,a),dot(r0,b),dot(r0,c)),d=vec3(dot(rd,a),dot(rd,b),dot(rd,c));
      vec3 lo=vec3(-.7,-1.9,-1.5),hi=vec3(5.2,1.9,2.1),i0=(lo-ro)/d,i1=(hi-ro)/d,mn=min(i0,i1),mx=max(i0,i1); float s0=max(max(mn.x,mn.y),max(mn.z,0.)),s1=min(min(mx.x,mx.y),min(mx.z,viewZ()/max(.05,dot(rd,uFwd))/S)); if(s1<=s0||uTau<0.){ o=vec4(0.); return; }
      const int N=72; float ds=(s1-s0)/float(N),jit=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); vec3 col=vec3(0.); float T=1.;
      float len=3.1*(1.-exp(-t*15.)),cool=exp(-t*4.2),burst=exp(-t*17.),front=.35+3.3*(1.-exp(-t*4.5));
      vec3 sun=vec3(dot(uSunDir,a),dot(uSunDir,b),dot(uSunDir,c));
      for(int i=0;i<N;i++){ vec3 p=ro+d*(s0+(float(i)+jit)*ds); float x=p.x; vec3 adv=vec3(x-t*2.6,p.yz); float up=.10*t*max(0.,x);
        float n1=n3(adv*vec3(.16,.22,.22)+vec3(.1,.3,.7)),n2=n3(adv*vec3(.42,.55,.55)+vec3(t*.10,.2,-t*.13)),n4=n3(adv*1.25+vec3(-t*.3,.5,.1)); vec2 pq=p.yz-vec2(0.,up)+(vec2(n2,n3(adv*.5+4.3))-.5)*(.10+.42*max(0.,x))*.9; float r=length(pq),bill=(n1-.5)*1.3+(n2-.5)*.9+(n4-.5)*.55;
        // 炎：細く噴き出し、途中で膨らむ。先端は次々とちぎれる
        float rad=.055+.30*pow(max(x,0.),.75)*(1.-.35*smoothstep(len*.6,len*1.05,x))+.10*t, fl=(1.-r/rad+bill*.95)*smoothstep(-.05,.05,x)*smoothstep(len*1.05,len*.55,x+bill*.7);
        // 筒先の縁から四方へ裂ける短い舌
        float an=atan(p.z,p.y),tong=pow(.5+.5*sin(an*5.+2.*n1+1.3),5.)*(.55+.45*sin(an*3.+.7)); float cr=length(p.yz),st=smoothstep(.13+cr*.10,0.,abs(x-.10-cr*.28+(n2-.5)*.2))*smoothstep((.25+1.05*tong)*(1.-exp(-t*40.)),0.,cr)*burst*1.6;
        float ht=max(max(0.,fl)*(.42+1.1*exp(-x*.9))*cool*1.35,st); ht+=burst*1.5*exp(-dot(p-vec3(.12,0,0),p-vec3(.12,0,0))*22.)*max(0.,1.+bill*1.7)*(.7+.7*tong);
        // 煙：炎の外側から生まれ、転がりながら前へ膨らむ
        float sc=(x-front*.52)/(.40+front*.55),sr=length(p.yz-vec2(0.,up*1.6))/(.16+.62*(1.-exp(-t*3.4))*(.35+.65*smoothstep(-.1,front*.8,x)));
        float sm=smoothstep(0.,.55,1.-sqrt(sc*sc+sr*sr)+bill*1.15)*smoothstep(.015,.10,t)*smoothstep(-.12,.10,x), den=sm*(3.4+3.*n4)*(1.-.35*smoothstep(.5,1.4,t));
        // 衝撃で白く曇る輪
        float R=.22+5.2*t,ring=exp(-pow((length(p.yz)-R)/.055,2.)-pow((x-.25-1.6*t)/.10,2.))*exp(-t*11.)*.9*smoothstep(0.,.02,t); den+=ring*2.;
        if(den+ht<.002) continue;
        float sh=sm>.01?exp(-1.7*smoothstep(0.,.6,1.-length(vec2((x+sun.x*.25-front*.52)/(.40+front*.55),length(p.yz+sun.yz*.25)/(.16+.62*(1.-exp(-t*3.4))))))+.2*bill):1.;
        float q2=n3((adv+sun*.30)*vec3(.42,.55,.55)+vec3(t*.10,.2,-t*.13)),q1=n3((adv+sun*.45)*vec3(.16,.22,.22)+vec3(.1,.3,.7)); sh*=mix(.42,1.2,smoothstep(.16,-.14,(q2-n2)*1.1+(q1-n1)*1.3+(n4-.5)*.12)); float cre=mix(.45,1.,smoothstep(-.25,.35,bill)); // 起伏の影と、くぼみの暗がり
        vec3 inner=vec3(1.,.33,.06)*15.*exp(-t*3.)*exp(-2.4*r-.55*abs(x-len*.30))*cre; vec3 li=(uSunCol*.085*sh+vec3(.9,1.02,1.2)*.40*cre)*vec3(.90,.86,.81)+inner; float al=1.-exp(-den*ds*2.2); col+=T*(li*al+heat(ht)*ds*3.2*smoothstep(0.,.05,ht)); T*=1.-al; if(T<.01) break; }
      o=vec4(col,1.-T); }`, over)); vol.frustumCulled = false; vol.renderOrder = 1;
  // 火の粉。燃え残りの火薬が筋を引いて飛び、空気に押されて失速し、落ちる
  const N = 340, quad = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1], P = [], K = []; let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647; for (let i = 0; i < N; i++) { const k = [rnd(), rnd(), rnd(), rnd()]; for (let j = 0; j < 6; j++) { P.push(quad[j * 2], quad[j * 2 + 1], 0); K.push(...k); } }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('sk', new THREE.Float32BufferAttribute(K, 4));
  const sp = new THREE.Mesh(sg, mat(`in vec4 sk; out vec2 fu; out float fk,vZ,hot; uniform vec3 uMp,uMa; uniform float uTau,uMs; float h1(float n){return fract(sin(n)*43758.5453);}
    vec3 at(float t){ float an=sk.x*6.2832,sp=mix(.05,.62,sk.y*sk.y),v=mix(5.,30.,sk.z*sk.z); vec3 b=normalize(cross(vec3(0,1,0),uMa)),c=cross(uMa,b),d=normalize(uMa+(b*cos(an)+c*sin(an))*sp); float k=2.2+3.*sk.w; return uMp+d*v*.55*(1.-exp(-k*t))/k*uMs+vec3(sin(t*9.+sk.x*40.)*.03,-1.5*t*t+.10*t*sin(sk.y*50.),cos(t*8.+sk.z*30.)*.03)*uMs; }
    void main(){ fu=position.xy; float life=.22+1.1*sk.w*sk.w,t=uTau-sk.w*.02; fk=0.; vZ=0.; hot=0.; gl_Position=vec4(9.,9.,9.,1.); if(t<0.||t>life)return; vec4 c=viewMatrix*vec4(at(t),1.),d=viewMatrix*vec4(at(max(0.,t-.020)),1.); vZ=-c.z; vec2 e=c.xy-d.xy; float l=length(e); e=l>1e-4?e/l:vec2(1,0); float w=max(.0045*(.6+h1(sk.x*91.)),-c.z*.00055); c.xy=mix(d.xy-e*w,c.xy+e*w,position.x*.5+.5)+vec2(-e.y,e.x)*position.y*w; hot=1.-t/life; fk=pow(hot,1.3)*(.55+.45*sin(t*70.+sk.x*60.))*smoothstep(0.,.01,t); gl_Position=projectionMatrix*c; }`,
    `in vec2 fu; in float fk,vZ,hot; void main(){ if(viewZ()<vZ) discard; o=vec4(mix(vec3(34.,8.,1.2),vec3(80.,46.,18.),hot*hot)*fk*(1.-fu.y*fu.y)*(.35+.65*(fu.x*.5+.5)),1.); }`, { blending: THREE.AdditiveBlending })); sp.frustumCulled = false; sp.renderOrder = 2;
  // 火皿の口薬：機関部の脇で、上へ短く噴く
  const pan = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat(`out vec2 fu; out float vZ; uniform vec3 uMp,uMa; uniform float uMs; void main(){ fu=position.xy; vec3 r=normalize(cross(uMa,vec3(0,1,0))); vec4 c=viewMatrix*vec4(uMp+(-uMa*.80+r*.045+vec3(0,.17,0))*uMs,1.); vZ=-c.z; c.xy+=position.xy*.27*uMs; gl_Position=projectionMatrix*c; }`,
    `in vec2 fu; in float vZ; void main(){ float t=uTau+.14; if(t<0.||t>.75||viewZ()<vZ-.5) discard; vec2 p=fu+vec2(0.,.62); float n=texture(uNoise,vec3(fu*.55-vec2(0.,t*3.),t*1.3)).r-.5,m=texture(uNoise,vec3(fu*1.4-vec2(0.,t*4.),t)).b-.5,h=1.25*(1.-exp(-t*22.)); float w=.10+.30*p.y*(1.-.4*p.y); float f=(1.-abs(p.x+n*.5*p.y)/max(.03,w)+n*1.1+m*.7)*smoothstep(-.03,.06,p.y)*smoothstep(h,h*.35,p.y+m*.3)*exp(-t*9.); f=max(f,0.); vec3 c=vec3(60.,22.,5.)*f+vec3(60.,48.,34.)*f*f*1.6; float a=smoothstep(.85,.1,length(p*vec2(1.2,.75)-vec2(.0,.25+t*.9))+n*.9+m*.4)*.55*smoothstep(.02,.14,t)*(1.-t/.75); o=vec4(c+a*(uSunCol*.07+.42)*vec3(.93,.9,.86),a*(1.-min(1.,f))); }`, over)); pan.frustumCulled = false; pan.renderOrder = 0;
  const g = new THREE.Group(); g.add(pan, vol, sp); g.visible = false; eng.late.add(g);
  // a：撃つ兵（個別AI）、tau：発火からの画面の秒。null で消す
  M.set = (a, tau, S) => { M.on = !!a && tau > -.14 && tau < 1.6; g.visible = M.on; gunU.value = a ? a.id : -1; if (!M.on) return; const s = Math.sin(a.yaw), c = Math.cos(a.yaw); uM.uTau.value = tau; uM.uMs.value = S; uM.uMa.value.set(s, .015, c).normalize(); uM.uMp.value.set(a.x + (s * 1.52 - c * .10) * S, heightAt(a.x, a.z) + .885 * S, a.z + (c * 1.52 + s * .10) * S); };
  // 照り返し：かがり火と同じ仕組みで、草と陣笠と肩を照らす
  M.light = (cam) => { cam.getWorldDirection(uM.uFwd.value); if (!M.on) return; const t = uM.uTau.value, S = uM.uMs.value, p = uM.uMp.value, a = uM.uMa.value, k = t < 0 ? 5 * Math.sin(Math.PI * Math.min(1, (t + .14) / .16)) : 5 * Math.exp(-t * 12) + 62 * Math.exp(-t * 5.2) * Math.min(1, t / .012 + .35) * (.88 + .12 * Math.sin(t * 90)), o = t < 0 ? -.8 : .5 + 1.2 * (1 - Math.exp(-t * 6)); U.uFire.value[0].set(p.x + a.x * o * S, p.y + .12 * S, p.z + a.z * o * S, k); };
  return M;
}
