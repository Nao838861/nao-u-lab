import { Footsteps } from './footsteps.js';
import { Skirmish } from './skirmish.js';

export function startSkirmish({ THREE, scene, renderer, camera, controls, GEO, bodyMaterial, ll2xz, heightAt, renderField }) {
  document.body.classList.add('skirmish-mode');
  const ui = document.createElement('main');
  ui.id = 'skirmish';
  ui.innerHTML = `
    <header class="sk-head"><div><small>関ヶ原 1600　／　小合戦</small><h1>左翼の持ち場</h1>
      <div class="sk-strength"><b>西軍 <span id="sk-w">400</span></b><b>東軍 <span id="sk-e">400</span></b></div></div>
      <a href="./index.html">本編に戻る ↗</a></header>
    <section class="sk-orders"><small>西軍の采配</small><h2>控え槍をどうするか</h2>
      <p id="sk-brief">印の持ち場を、相手より長く確保せよ。</p>
      <div class="sk-options"><button id="sk-send">控えを出す</button><button id="sk-hold">温存する</button></div>
      <div class="sk-score"><span>持ち場の単独保持</span><b id="sk-score"></b></div>
      <details><summary>戦況記録</summary><ol id="sk-events"></ol></details></section>
    <section class="sk-inspect"><label for="sk-group">組の様子</label><select id="sk-group"></select>
      <div id="sk-state"></div><div id="sk-health"></div></section>
    <div class="sk-pin" id="sk-pin" aria-hidden="true"></div>
    <div class="sk-pin sk-site" id="sk-site" aria-hidden="true">持ち場</div>
    <section class="sk-result" hidden><small>小合戦 終了</small><h2 id="sk-winner"></h2><p id="sk-outcome"></p>
      <p id="sk-comparison"></p><button id="sk-compare">反対の采配で比較</button></section>
    <nav class="sk-time"><button id="sk-play">開戦</button><output id="sk-clock">0:00</output>
      <input id="sk-seek" aria-label="経過時間" type="range" min="0" max="${Skirmish.end}" step="2" value="0">
      <select aria-label="再生速度" id="sk-speed"><option value="1" selected>等速</option><option value="2">2倍</option><option value="6">6倍</option><option value="12">12倍</option><option value="24">24倍</option></select>
      <button id="sk-reset">最初から</button></nav>`;
  document.body.appendChild(ui);
  const el = id => ui.querySelector('#sk-'+id);
  const side = { W: '西軍', E: '東軍' }, flags = { W: '#a83122', E: '#264c76' };
  const stateName = { hold:'持ち場', march:'前進', contact:'交戦', fall:'後退', rally:'再集合', return:'再前進', rout:'潰走', away:'離脱' };
  const eventName = { ...stateName, order:'出動を発令', received:'命令が到着' };
  const weapon = { yari:'槍', yumi:'弓', teppo:'鉄砲', kiba:'騎馬', nimotsu:'小荷駄' };
  const stamp = t => Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
  const [ox, oz] = ll2xz(136.4666,35.36445);
  const ground = (x,z) => heightAt(ox+x,oz+z);
  let s = Skirmish.create(), selected = 0, running = false, acc = 0, speed = 1;
  let decisionAt = null, sendAt = null, asked = false, previous = null, snapPose = true;
  let people = Footsteps.create(s.groups);
  const result = ui.querySelector('.sk-result');
  for (const c of s.companies) {
    const optgroup = document.createElement('optgroup'); optgroup.label = side[c.side];
    for (const g of c.groups) optgroup.appendChild(new Option(side[g.side]+'・'+g.name,g.id));
    el('group').appendChild(optgroup);
  }
  const batches = [];

  function batch(g, capacity, flag) {
    const geom = g.clone();
    const strides = new THREE.InstancedBufferAttribute(new Float32Array(capacity),1);
    strides.setUsage(THREE.DynamicDrawUsage); geom.setAttribute('skPace',strides);
    const phases = new THREE.InstancedBufferAttribute(new Float32Array(capacity),1);
    phases.setUsage(THREE.DynamicDrawUsage); geom.setAttribute('skGait',phases);
    const mat = flag ? new THREE.MeshLambertMaterial({side:THREE.DoubleSide}) : bodyMaterial();
    const old = mat.onBeforeCompile;
    mat.onBeforeCompile = shader => {
      old.call(mat,shader);
      shader.vertexShader = shader.vertexShader.replace('#include <common>',
        '#include <common>\nattribute float skGait; attribute float skPace; '+(flag ? '' : 'attribute float stride;'));
      if (!flag) shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
        'vec3 transformed = position; float gait = skGait; transformed.z += stride*sin(gait)*0.31*skPace; transformed.y += max(0.0,stride*cos(gait))*0.10*skPace;');
    };
    mat.customProgramCacheKey = () => flag ? 'skirmish-flag' : 'skirmish-body';
    const mesh = new THREE.InstancedMesh(geom,mat,capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false;
    mesh.position.set(ox,0,oz); scene.add(mesh);
    const b = { mesh, strides, phases, count:0 }; batches.push(b); return b;
  }
  const bodies = {};
  for (const type of Object.keys(weapon)) {
    const n = s.groups.filter(g=>g.type===type).length*40;
    bodies[type] = batch(GEO[type],n,false);
  }
  const footFlags = batch(GEO.footFlag,800,true);
  const horseFlags = batch(GEO.horseFlag,80,true);
  const standards = batch(GEO.nobFlag,20,true);
  const poles = batch(GEO.nobPole,20,false);
  const dummy = new THREE.Object3D(), col = new THREE.Color(), white = new THREE.Color(0xd5c39a);
  const phaseColor = {W:new THREE.Color(flags.W), E:new THREE.Color(flags.E)};
  const armor = {W:new THREE.Color('#995740'), E:new THREE.Color('#546781')};
  const jitter = Array.from({length:800},(_,i) => {
    const wave = n => { const v = Math.sin(n*17.171+19.34)*13277.53; return v-Math.floor(v)-0.5; };
    return [wave(i+1),wave(i+871),wave(i+1919)];
  });
  function put(b, color, stride, gait=0) {
    b.mesh.setMatrixAt(b.count,dummy.matrix); b.mesh.setColorAt(b.count,color);
    b.phases.setX(b.count,gait); b.strides.setX(b.count++,stride);
  }
  function soldiers(a) {
    for (const b of batches) b.count = 0;
    for (const g of s.groups) {
      if (!g.n || g.phase==='away') continue;
      const frame=Math.min(Footsteps.frames-1,Math.floor(a*Footsteps.frames));
      const blend=a*Footsteps.frames-frame, k=2*frame;
      const yaw=g.prevYaw+(g.yaw-g.prevYaw)*a;
      for (let j=0;j<g.n;j++) {
        const p=people[g.id][j], i=p.slot, [jx,,turn]=jitter[p.id], trail=p.trail;
        const dx=trail[k+2]-trail[k], dz=trail[k+3]-trail[k+1];
        const x=trail[k]+dx*blend, z=trail[k+1]+dz*blend;
        const pace=Math.hypot(dx,dz)/Footsteps.interval;
        const stride=Math.min(1,pace/1.2);
        const facing=p.turn[frame]+(p.turn[frame+1]-p.turn[frame])*blend;
        const gait=p.gait[frame]+(p.gait[frame+1]-p.gait[frame])*blend;
        dummy.position.set(x,ground(x,z),z); dummy.rotation.set(0,facing+turn*0.15,0);
        dummy.scale.setScalar(1.12); dummy.updateMatrix();
        col.copy(armor[g.side]).multiplyScalar(1+jx*0.22); put(bodies[g.type],col,stride,gait);
        if (i%3===0) put(g.type==='kiba'?horseFlags:footFlags,phaseColor[g.side],stride);
      }
      // 幟を持つ兵と同じ足場。組ごとに旗を中央へ立てる規則的な模様を避ける。
      if (g.slot===8 || g.slot===7) {
        const bearer=people[g.id][0].trail, x=bearer[k]+blend*(bearer[k+2]-bearer[k]), z=bearer[k+1]+blend*(bearer[k+3]-bearer[k+1]);
        dummy.position.set(x,ground(x,z),z); dummy.rotation.set(0,yaw,0); dummy.scale.setScalar(1.3); dummy.updateMatrix();
        put(poles,white,0); put(standards,phaseColor[g.side],0);
      }
    }
    for (const b of batches) {
      b.mesh.count=b.count; b.mesh.instanceMatrix.needsUpdate=true;
      if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate=true;
      b.strides.needsUpdate=true; b.phases.needsUpdate=true;
    }
  }
  function ring(radius,color) {
    const points = new Float32Array(48*3);
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position',new THREE.BufferAttribute(points,3));
    const line = new THREE.LineLoop(geometry,new THREE.LineBasicMaterial({color,depthTest:false}));
    line.renderOrder=3; line.frustumCulled=false; scene.add(line);
    return (x,z) => {
      for (let i=0;i<48;i++) {
        const angle=i*Math.PI/24, px=x+radius*Math.cos(angle), pz=z+radius*Math.sin(angle);
        geometry.attributes.position.setXYZ(i,ox+px,ground(px,pz)+0.14,oz+pz);
      }
      geometry.attributes.position.needsUpdate=true;
    };
  }
  const mark = Skirmish.mark;
  ring(9,0xe5c47d)(mark.x,mark.z);
  const selectedRing = ring(6.5,0xffedd5);
  const point = new THREE.Vector3();
  function project(x,z,h) {
    point.set(ox+x,ground(x,z)+h,oz+z).project(camera);
    return [(1+point.x)*innerWidth/2,(1-point.y)*innerHeight/2,point.z];
  }
  function pin(node,x,z,h) {
    const [sx,sy,depth]=project(x,z,h); node.hidden=depth>1 || depth< -1;
    node.style.left=sx+'px'; node.style.top=sy+'px';
  }
  const y = ground(0,0);
  function frameCamera() {
    const dist = Math.max(1,0.87/camera.aspect);
    camera.position.set(ox+4,y+124*dist,oz+101*dist);
    controls.target.set(ox,y,oz+3); controls.update();
  }
  frameCamera();
  let down=null;
  renderer.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  renderer.domElement.addEventListener('pointerup',e=>{
    if (!down || Math.hypot(e.clientX-down[0],e.clientY-down[1])>5) return;
    let nearest=null,best=28;
    for (const g of s.groups) {
      if (g.phase==='away') continue;
      const [x,y,d]=project(g.x,g.z,2); const distance=Math.hypot(x-e.clientX,y-e.clientY);
      if (d<1 && distance<best) {best=distance;nearest=g;}
    }
    if (nearest) {selected=nearest.id;el('group').value=String(selected);updateUI();}
  });
  el('group').onchange=e=>{selected=+e.target.value;updateUI();};
  function totals(c) {return c.groups.reduce((n,g)=>n+(g.phase==='away'?0:g.n),0);}
  function updateUI() {
    const g=s.groups[selected], t=s.t;
    el('clock').textContent=stamp(t); el('seek').value=t;
    el('w').textContent=totals(s.companies[0]); el('e').textContent=totals(s.companies[1]);
    el('play').textContent=s.finished?'再演':running?'一時停止':t?'再開':'開戦';
    el('pin').textContent=g.name+'・'+stateName[g.phase]; el('state').textContent=weapon[g.type]+'　'+g.n+'人　／　'+stateName[g.phase];
    el('health').textContent='まとまり '+Math.round(g.cohesion*100)+'　疲労 '+Math.round(g.fatigue*100)+'　士気 '+Math.round(g.morale*100);
    el('score').textContent='西 '+s.held.W+'秒　東 '+s.held.E+'秒';
    const decided = decisionAt!==null && decisionAt<=t;
    el('send').disabled=!!s.orders.length || s.finished; el('hold').disabled=el('send').disabled || decided;
    el('brief').textContent=s.orders.length?(s.companies[0].command==='hold'?'命令を伝達中。':'控え槍に、左の持ち場への出動を命じた。'):
      asked && decisionAt===null?'左先手が後退。控えを出しますか？':decided?'控え槍は待機中。必要なら出動を命じられる。':
      sendAt!==null?'再生中の命令　'+stamp(sendAt)+'に控え出動。':'印の持ち場を、相手より長く確保せよ。';
    el('events').replaceChildren(...s.events.slice(-18).reverse().map(e=>{
      const li=document.createElement('li'), u=s.groups[e.group]; li.textContent=stamp(e.t)+'　'+side[u.side]+' '+u.name+'・'+eventName[e.what];return li;
    }));
    result.hidden=!s.finished;
    if (s.finished) {
      el('winner').textContent=s.held.W===s.held.E?'持ち場は互角':s.held.W>s.held.E?'西軍が持ち場を守った':'東軍が持ち場を奪った';
      el('outcome').textContent='単独保持　西軍 '+s.held.W+'秒 ／ 東軍 '+s.held.E+'秒。控え槍の損耗 '+s.companies[0].groups[7].lost+'人。';
      el('comparison').textContent=previous?'前回（'+previous.order+'）　西 '+previous.W+'秒 ／ 東 '+previous.E+'秒':'';
    }
  }
  function advance(prompt) {
    if (s.t===sendAt && !s.orders.length) Skirmish.reserve(s);
    Skirmish.step(s);
    Footsteps.advance(people,s.groups,ground);
    snapPose=false;
    if (prompt && !asked && decisionAt===null && s.groups[0].phase==='fall' && !s.orders.length) {
      asked=true;
    }

  }
  function reset() {
    s=Skirmish.create();people=Footsteps.create(s.groups);running=false;acc=0;asked=false;decisionAt=null;sendAt=null;previous=null;snapPose=true;updateUI();
  }
  function toggle() {
    if (s.finished) reset();
    if (!running && asked && decisionAt===null) decisionAt=s.t;
    running=!running;updateUI();
  }
  el('play').onclick=toggle; el('reset').onclick=()=>{reset();frameCamera();};
  el('speed').onchange=e=>{speed=+e.target.value;};
  el('send').onclick=()=>{if(Skirmish.reserve(s)){sendAt=s.t;decisionAt=s.t;asked=true;running=true;updateUI();}};
  el('hold').onclick=()=>{sendAt=null;decisionAt=s.t;asked=true;running=true;updateUI();};
  el('seek').oninput=e=>{
    const target=+e.target.value;s=Skirmish.create();people=Footsteps.create(s.groups);running=false;acc=0;
    while(s.t<target) advance(false);
    if(s.t===sendAt && !s.finished && !s.orders.length) Skirmish.reserve(s);
    snapPose=true;asked=decisionAt!==null || s.events.some(e=>e.group===0&&e.what==='fall');updateUI();
  };
  el('compare').onclick=()=>{
    const last={...s.held,order:sendAt===null?'温存':'控え出動'};
    const at=sendAt??decisionAt??s.events.find(e=>e.group===0&&e.what==='fall')?.t??0;
    const alternative=sendAt===null?at:null;reset();previous=last;decisionAt=at;sendAt=alternative;asked=true;running=true;updateUI();
  };
  addEventListener('keydown',e=>{
    if(e.code==='Space' && !/INPUT|SELECT|BUTTON|SUMMARY/.test(e.target.tagName)){e.preventDefault();toggle();}
  });
  updateUI();
  let last=performance.now(), lastState=null, lastTick=-1, lastAlpha=-1;
  function frame(now) {
    const realDt=Math.min(0.15,(now-last)/1000);last=now;
    if (running) {
      if (snapPose && !s.finished) { acc=0; advance(true); }
      acc+=realDt*speed;
      while (running && acc>=Skirmish.dt) {
        acc-=Skirmish.dt;
        if (s.finished || (asked && decisionAt===null && !s.orders.length)) {
          acc=0; snapPose=true; running=false;
        } else advance(true);
        updateUI();
      }
    }
    const a=snapPose?1:Math.min(1,acc/Skirmish.dt);

    if (s!==lastState || s.t!==lastTick || a!==lastAlpha) {
      soldiers(a);lastState=s;lastTick=s.t;lastAlpha=a;
    }
    const g=s.groups[selected],gx=g.px+(g.x-g.px)*a,gz=g.pz+(g.z-g.pz)*a;
    selectedRing(gx,gz);renderField(realDt);
    pin(el('pin'),gx,gz,9);pin(el('site'),mark.x-9,mark.z+5,0.4);
    requestAnimationFrame(frame);
  }
  window.__sim=()=>s;window.__ready=true;requestAnimationFrame(frame);
}
