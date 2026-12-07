// 戦線実験室 V6（../BATTLE_LAB_DOT_V6.html）の battle() の写し。tools/make_labcore.py で作る。手で編集しない。
// 国マップ用の配置・待機・死傷倍率などの差分は make_labcore.py の PATCHES を参照。
import { updateCohesion, abandonsField, rally, pushFront, frontEffort, moraleEdge, injuryFactor, seesRelief, visibleMorale } from './fieldcohesion.js';
import { arrangeRearRelief, reliefOffset } from './fieldrelief.js';
import { startMountedFlight, settleMounted, regroupMountedUnit, avoidFoot } from './fieldcavalry.js';
import { bankAt } from './fieldriver.js';
import { SensingGrid, CrowdGrid } from './fieldgrid.js';
import { ROUTE_VALUES, routeSnapshot, sampleRoute } from './fieldroute.js';
export function battle(mode='early',profiles={},opt={}){
 const W=opt.W||1100,H=opt.H||640, units=[], soldiers=[], log=[], dt=1/30;
 const escapeAfter=opt.escapeAfter??(opt.cohesion?Infinity:25);
 const nerveWearScale=opt.cohesion ? .28 : 1;
 const shots=[], impacts=[], cohortWaves=[0,0], retargets=[0,0], horseResets=[0,0]; let decision=null,finished=false,firstImpactAt=null,opening=false,horseRepeats=0; let refills=[0,0], flankPeak=0, impactsFired=0,impactsHeld=0,impactsBroken=0,leadPush=0; let shotsFired=0,shotMorale=0,killBoosts=0;
 let time=0, seed=opt.seed??13057, deaths=[0,0], wounded=[0,0], routed=[0,0], rotations=[0,0], blocked=[0,0], ai=[mode!=='manual',mode!=='manual'], escaped=[0,0], peak=[0,0], breaks={}, done={};
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const clip=(x,a,b)=>Math.max(a,Math.min(x,b));
 const norm=(x,y)=>{const d=Math.hypot(x,y)||1;return [x/d,y/d]};
 function spawn(name,side,x,y,n,cols,type='foot',a0,prof){
  const u={id:units.length,name,side,x,y,a:a0??(side?Math.PI:0),type,profile:'line',ready:0,wedge:false,ax:x,ay:y,cmd:{k:'hold',x,y},n,stats:{},troops:[],laneMax:0};units.push(u);
  Object.assign(u,{training:.52,command:.52,valour:.52,baseMood:.83},mode==='quality'&&side===1?{training:.88,command:.86,valour:.86,baseMood:.93}:{},profiles[side],prof);
  u.training=Number.isFinite(u.training)?clip(u.training,0,1):.52;
  const trainingGap=opt.cohesion ? .52-u.training : 0;
  u.stressScale=1+trainingGap*(trainingGap>0?2:0.85);
  u.nerveWear=1+trainingGap*(trainingGap>0?4:0.9);
  u.abandoned=0;
  for(let i=0;i<n;i++){
   const r=Math.floor(i/cols), c=i%cols, rowCount=Math.min(cols,n-r*cols), d=(Math.ceil(n/cols)-1)*.5-r, l=c-(rowCount-1)*.5, spacing=type==='horse'?8.5:6.7;
   const s={
    vx0:undefined,vy0:undefined,e0:undefined,m0:undefined,engaged0:undefined,
    hit:undefined,dealt:undefined,shock:undefined,work:undefined,exchange:undefined,
    inContact:undefined,contactUnit:undefined,enemyPresence:undefined,breachThreat:undefined,
    localFlight:undefined,localResult:undefined,localSupport:undefined,flank:undefined,
    calmFor:undefined,wave:undefined,rallying:undefined,returnedToLine:undefined,
    shelteredFor:0,recoveredWave:null,rallyPoint:null,nearShelter:false,regrouping:false,chasing:false,frontForce:1,pushSpeed:0,relief:null,moraleEdge:0,
    stepRoom:0,rankPressure:0,yieldSide:0,spacingBias:0,lateralBias:0,
    withdrawAt:undefined,withdrawOriginX:undefined,withdrawOriginY:undefined,reportedBlocked:undefined,
    fillUntil:undefined,chargeDrive:undefined,checkedUntil:undefined,lastCharge:undefined,
    lastImpact:undefined,lastRam:undefined,cheer:undefined,wd:undefined,wl:undefined,
    marchFatigue:undefined,fatal:undefined,id:soldiers.length,u:u.id,side,type,x:x+Math.cos(u.a)*d*spacing-Math.sin(u.a)*l*spacing,y:y+Math.sin(u.a)*d*spacing+Math.cos(u.a)*l*spacing,d,l,hp:1,m:clip(u.baseMood-.062+rand()*.124,0,1),base:clip(u.baseMood-.039+rand()*.078,0,1),st:0,cool:rand()*.8,flash:0,flee:0,stun:0,strain:0,energy:.88+((i*53)%100)/900,nerve:clip(.70+((i*41)%100)/480+(u.training-.52)*(opt.cohesion?.50:.12)+(u.baseMood-.83)*.11,0,1),withdraw:false,withdrawDepth:0,settledFor:0,canRecover:true,swap:0,swapDir:0,nextSwap:0,engaged:false,give:0,impactUntil:0,kickX:0,kickY:0,reliefBlocked:false,nearMorale:0,credit:null,creditHit:0,scatter:((i*73)%101)/100-.5,vx:0,vy:0,safe:0,ax:x,ay:y};
   if(opt.cohesion){
    // 初期の歩幅と横の間合いには個人差がある。戦闘の乱数列は進めない。
    const mix=Math.imul(s.id+1,0x9e3779b1);
    const hash=Math.imul(mix^(mix>>>16),0x85ebca6b)>>>0;
    s.spacingBias=5*((hash>>>16)/65535-.5);
    s.lateralBias=4.4*((hash&65535)/65535-.5);
   }
   soldiers.push(s);u.troops.push(s);u.laneMax=Math.max(u.laneMax,Math.abs(l));
  }
  if(opt.cohesion&&type==='horse')u.mountedHome={x,y};
  return u;
 }

 const duel=mode==='quality'||mode==='qualityEqual';
 const lab=duel||['wedge','wedgeBrace','wedgeFracture','footCharge'].includes(mode);
 let blue=[],red=[],guns=[],attacker=null,defender=null;
 if(duel){
  defender=spawn('蒼・歩兵',0,425,320,108,12);attacker=spawn(mode==='quality'?'朱・精鋭歩兵':'朱・歩兵',1,675,320,108,12);
 }else if(lab){
  defender=spawn('蒼・受ける歩兵',0,484,320,132,22);
  attacker=spawn(mode==='footCharge'?'朱・突撃歩兵':'朱・楔形騎馬',1,785,320,mode==='footCharge'?132:68,mode==='footCharge'?22:12,mode==='footCharge'?'foot':'horse');
  if(attacker.type==='horse')wedge(attacker.id,true,true);
  if(mode==='wedgeFracture')for(const s of defender.troops){if(Math.abs(s.l)<4.8&&s.d>-.6){s.energy=.22+(s.id%8)*.014;s.m=.43+(s.id%9)*.021;s.nerve=.50+(s.id%5)*.04;}}
 }else if(mode!=='custom'){
blue=[spawn('蒼・左翼',0,345,214,96,12),spawn('蒼・中央',0,345,310,81,11),spawn('蒼・右翼',0,348,408,92,12),spawn('蒼・後詰',0,222,440,112,14)];
 red=[spawn('朱・右翼',1,752,214,96,12),spawn('朱・中央',1,752,310,81,11),spawn('朱・左翼',1,747,408,92,12),spawn('朱・騎馬',1,805,538,68,10,'horse')];
 guns=[spawn('蒼・鉄砲',0,310,365,24,8,'gun'),spawn('朱・鉄砲',1,786,255,24,8,'gun')];
 }
 function wedge(i,on,snap=false){
  const u=units[i];if(!u||u.type!=='horse')return;
  u.wedge=on;
  let index=0, row=0; u.wedgeLaneMax=0; const maxRows=10;
  while(index<u.troops.length){
   const n=Math.min(u.troops.length-index,Math.min(19,1+2*row));
   for(let j=0;j<n;j++){
    const s=u.troops[index++];s.wd=(maxRows-1)*.38-row;s.wl=(j-(n-1)/2)*.87;u.wedgeLaneMax=Math.max(u.wedgeLaneMax,Math.abs(s.wl));
    if(snap&&on){const a=Math.cos(u.a),b=Math.sin(u.a);s.x=u.x+(a*s.wd-b*s.wl)*8.5;s.y=u.y+(b*s.wd+a*s.wl)*8.5;}
   }
   row++;
  }
 }
 function note(msg,at){log.unshift({time,msg,at});if(log.length>18)log.pop()}
 function order(i,k,x=units[i].ax,y=units[i].ay,target=null){const u=units[i];if(!u)return;const v=units[target];let a=null,goalX=x,goalY=y;if(k==='charge'){if(v){x=v.ax;y=v.ay;}goalX=x;goalY=y;a=Math.atan2(y-u.ay,x-u.ax);const through=u.type==='horse'?79:45;x+=Math.cos(a)*through;y+=Math.sin(a)*through;}if(k==='brace'){a=Math.atan2(y-u.ay,x-u.ax);u.x=u.ax;u.y=u.ay;}u.cmd={k,x:clip(x,10,W-10),y:clip(y,opt.bankY==null?12:bankAt(x,opt.bankY)+3,H-12),target,a,issued:time,goalX,goalY};}
 function tactic(){
  const openingOrder=(i,...args)=>{if(ai[units[i].side])order(i,...args)};
  const once=(key,t,fn)=>{if(!done[key]&&time>=t){done[key]=true;fn()}};
  if(duel){
   once('labCharge',.2,()=>{openingOrder(defender.id,'attack',0,0,attacker.id);openingOrder(attacker.id,'attack',0,0,defender.id);note(mode==='quality'?'同数の歩兵。朱のみ練度・基準士気・指揮官の能力が高い':'同数の歩兵。練度・基準士気・指揮官の能力も同じ');});return;
  }
  if(lab){
   once('labStart',.30,()=>{
    if(mode==='wedgeBrace'){openingOrder(defender.id,'brace',attacker.ax,attacker.ay);note('蒼の歩兵が止まり、来る方向を向いて構える');}
    else note(mode==='wedgeFracture'?'蒼の中央は初期状態から消耗。残りの隊列は健在':'蒼の歩兵は隊列を維持。迎撃準備はなし');
   });
   once('labCharge',1.7,()=>{openingOrder(attacker.id,'charge',0,0,defender.id);note(attacker.name+'が突撃');});return;
  }
  once('start',.10,()=>{blue.slice(0,3).forEach((u,i)=>openingOrder(u.id,'attack',0,0,red[i].id));red.slice(0,3).forEach((u,i)=>openingOrder(u.id,'attack',0,0,blue[i].id));openingOrder(guns[0].id,'attack',0,0,red[2].id);openingOrder(guns[1].id,'attack',0,0,blue[0].id);note('両軍の先陣が前進')});
  if(mode==='front') once('res',1.4,()=>{openingOrder(blue[3].id,'attack',0,0,red[2].id);openingOrder(red[3].id,'charge',0,0,blue[2].id);note('双方とも予備を正面へ投入')});
  else {
   once('horse',3,()=>{openingOrder(red[3].id,'move',339,520);note('朱の騎馬が蒼右翼の外へ回る')});
   if(!done.hm&&done.horse&&(Math.hypot(red[3].ax-339,red[3].ay-520)<17||time>21)){
    done.hm=true;openingOrder(red[3].id,'charge',0,0,blue[2].id);note('朱の騎馬が蒼右翼に接触を試みる');
   }
   if(mode==='early'||mode==='late') once('res',mode==='early'?10:36,()=>{
    openingOrder(blue[3].id,'attack',0,0,red[3].id);
    note(mode==='early'?'蒼の後詰を右翼の外へ投入':'蒼の後詰を遅れて投入');
   });
  }
 }
 const C=16,cols=Math.ceil(W/C)+2,count=cols*(Math.ceil(H/C)+2), key=(x,y)=>Math.floor(y/C)*cols+Math.floor(x/C);
 let grid=Array.from({length:count},()=>[]); const lossGrid=Array.from({length:count},()=>[]),lossEvents=[];
 const sensing=new SensingGrid(count),crowd=new CrowdGrid(cols,count,C);
 const occupied=[];
 function build(){
  while(occupied.length){
   const cell=occupied.pop();
   while(cell.length)cell.pop();
  }
  for(const s of soldiers)if(s.st<3){
   const cell=grid[key(s.x,s.y)];
   if(!cell.length)occupied.push(cell);
   cell.push(s);
  }
 }
 function near(s,r,fn,cells=grid){const ix=Math.floor(s.x/C),iy=Math.floor(s.y/C), m=Math.ceil(r/C);for(let yy=Math.max(0,iy-m);yy<=iy+m;yy++)for(let xx=Math.max(0,ix-m);xx<=Math.min(cols-1,ix+m);xx++){const q=cells[yy*cols+xx];if(q)for(const o of q)if(o!==s)fn(o)}}
 function aggregate(){
  for(const u of units){
   let flightX=0,flightY=0,runners=0;
   let x=0,y=0,n=0,good=0,fall=0,m=0,h=0,de=0,esc=0,ties=0;
   for(const s of u.troops){if(s.st===3){de++;continue}if(s.st===4){esc++;continue}m+=s.m;h+=s.hp;n++;if(s.st===2){
     if(opt.cohesion&&!s.regrouping){flightX+=s.x;flightY+=s.y;runners++;}
     if(u.mountedAssembly||u.retiring){x+=s.x;y+=s.y;}
     fall++;continue;
    }x+=s.x;y+=s.y;good++;if(s.inContact)ties++}
   u.flightX=runners?flightX/runners:null;
   u.flightY=runners?flightY/runners:null;
   if((u.mountedAssembly||u.retiring)&&n){u.ax=x/n;u.ay=y/n;}
   else if(good){u.ax=x/good;u.ay=y/good;}
   u.stats={n,good,fall,m:n?m/n:0,h:n?h/n:0,de,esc,ties};
   if(fall>=Math.ceil(u.n*.19)&&!(u.id in breaks)){breaks[u.id]=time;note(u.name+'で壊走が広がる')}
  }
  for(let i=0;i<2;i++){const s=units.filter(u=>u.side===i).reduce((a,u)=>a+u.stats.fall,0);peak[i]=Math.max(peak[i],s)}
 }

 function setAI(side,on){
  ai[side]=!!on;
  if(!on)for(const u of units)if(u.side===side&&u.mountedHome){u.retiring=null;u.mountedAssembly=null;}
 }
 function auto(){
  const claimed=units.map(()=>0);
  for(const u of units){const v=units[u.cmd.target];if(u.stats.good&&v?.stats.good&&u.side!==v.side)claimed[v.id]+=u.stats.good;}
  for(const u of units){
   if(!ai[u.side])continue;
   if(u.mountedHome&&u.stats.n&&regroupMountedUnit(u,time,order,W,H))continue;
   if(!u.stats.good||(u.stay&&(u.stats.ties===0||u.cmd.k==='brace')))continue;
   if(u.scenarioOrder?.())continue;
   if(u.waitUntil!=null&&u.releasedAt==null){
    if(time<u.waitUntil&&!u.stats.ties)continue;
    u.releasedAt=time;note(u.name+'が待機を終えて動く');
   }
   const current=units[u.cmd.target], old=u.cmd;
   const foes=units.filter(v=>v.side!==u.side&&v.stats.good>0);
   if(!foes.length){
    if(opt.cohesion&&current?.stats.fall&&(old.k==='attack'||old.k==='charge'))continue;
    u.reset=null;if(old.k!=='hold'){u.x=u.ax;u.y=u.ay;order(u.id,'hold',u.ax,u.ay);}continue;}
   if(mode==='late'&&u===blue[3]&&!u.released){
    const front=blue.slice(0,3);
    const threatened=front.some(v=>v.stats.good<v.n*.72||v.stats.ties>=3&&v.stats.m<.58);
    const enemyClose=foes.some(v=>Math.hypot(v.ax-u.ax,v.ay-u.ay)<88);
    if(!threatened&&!enemyClose&&front.some(v=>v.stats.good))continue;
    u.released=true;note('蒼の後詰が前線の崩れを見て動く');
   }
   if(current)claimed[current.id]=Math.max(0,claimed[current.id]-u.stats.good);
   const score=v=>Math.hypot(v.ax-u.ax,(v.ay-u.ay)*1.13)+Math.min(90,Math.max(0,claimed[v.id]-v.stats.good)*.65)-(current===v?23:0);
   let target=foes.reduce((a,b)=>score(a)<=score(b)?a:b);
   if(current?.stats.good&&u.stats.ties>=2)target=current;
   claimed[target.id]+=u.stats.good;
   const dx=target.ax-u.ax,dy=target.ay-u.ay,dist=Math.hypot(dx,dy);
   if(u.type==='horse'&&horseCycle(u,target))continue;
   if(old.k==='brace'&&target.cmd.k==='charge'&&target.cmd.target===u.id&&dist>14)continue;
   if(u.type!=='horse'&&old.k==='charge'&&time-old.issued<6&&Math.hypot(old.x-u.ax,old.y-u.ay)>17)continue;
   if(old.k==='move'&&old.aiRoute&&current===target&&time-old.issued<6.5&&Math.hypot(old.x-u.ax,old.y-u.ay)>14&&u.stats.ties===0)continue;
   if(u.type==='horse'&&dist>=78&&dist<230&&u.stats.ties===0&&time>=(u.nextCharge||0)){
    u.nextCharge=time+14; if(!u.wedge)wedge(u.id,true);
    order(u.id,'charge',0,0,target.id);continue;
   }
   if(u.type==='gun'&&dist<160&&dist>32&&u.stats.ties===0&&time-Math.max(u.lastShot||0,u.lastShift||0)>5){
    const a=Math.atan2(dy,dx), dsign=u.aimSide||(u.id%2?1:-1);
    u.lastShift=time;u.aimSide=-dsign;
    order(u.id,'move',u.ax-Math.sin(a)*dsign*44+Math.cos(a)*12,u.ay+Math.cos(a)*dsign*44+Math.sin(a)*12,target.id);
    u.cmd.aiRoute=true;continue;
   }
   if(old.k!=='attack'||current!==target){
    if(current!==target&&old.k!=='hold')retargets[u.side]++;
    order(u.id,'attack',0,0,target.id);
   }
  }
 }
 function horseCycle(u,target){
  const c=u.cmd, dist=Math.hypot(target.ax-u.ax,target.ay-u.ay), body=u.troops.filter(s=>s.st<2);
  if(c.k==='charge'&&c.a!==null){
   const f=Math.cos(c.a),g=Math.sin(c.a),old=units[c.target]||target;
   const line=(c.contactLine??(c.goalX*f+c.goalY*g));
   let ahead=0;
   for(const s of body)if(s.x*f+s.y*g>line+25)ahead++;
   const checked=opt.cohesion&&(c.held||0)>=Math.max(2,Math.ceil(body.length*.12));
   const through=!checked&&c.contact&&ahead>=Math.max(1,Math.ceil(body.length*.52));
   if(!checked&&!through&&old.stats.good&&time-c.issued<7.9&&Math.hypot(c.x-u.ax,c.y-u.ay)>18)return true;
   const across=through?1:-1, travel=through?65:108;
   const x=clip((through?u.ax:old.ax)+f*across*travel,30,W-30);
   const y=clip((through?u.ay:old.ay)+g*across*travel,35,H-35);
   u.reset={stage:'move',x,y,until:time+5.4,through};
   horseResets[through?0:1]++;
   note(u.name+(through?'が突破。敵の向こうで整列する':'が押し返された。いったん下がって整列する'));
   order(u.id,'move',x,y);return true;
  }
  if(u.reset){
   const r=u.reset;
   if(r.stage==='move'){
    if(Math.hypot(r.x-u.ax,r.y-u.ay)>23&&time<r.until)return true;
    r.stage='form';r.until=time+1.15;r.deadline=time+3.45;r.heading=Math.atan2(target.ay-u.ay,target.ax-u.ax);
    u.x=u.ax;u.y=u.ay;order(u.id,'brace',target.ax,target.ay);return true;
   }
   if(time<r.until)return true;
   let inLine=0;
   const a=Math.cos(u.a),b=Math.sin(u.a);
   for(const s of body){
    const d=(u.wedge?s.wd:s.d)*8.5,l=(u.wedge?s.wl:s.l)*8.5;
    if(Math.hypot(s.x-u.x-a*d+b*l,s.y-u.y-b*d-a*l)<18)inLine++;
   }
   const aligned=Math.abs(Math.atan2(Math.sin(r.heading-u.a),Math.cos(r.heading-u.a)))<.40;
   const ready=aligned&&inLine>=body.length*.52&&u.stats.ties<=Math.max(1,body.length*.16);
   if(!ready&&time<r.deadline&&u.stats.ties<body.length*.22)return true;
   u.reset=null;
   if(ready&&dist>=46&&body.length>=3){
    order(u.id,'charge',0,0,target.id);horseRepeats++;u.nextCharge=time+9;
    note(u.name+'が隊列を立て直して再突撃');return true;
   }
   u.nextCharge=time+4;
  }
  return false;
 }
 function outcome(){
  const active=[0,0],running=[0,0];
  for(const u of units){active[u.side]+=u.stats.good;running[u.side]+=u.stats.fall;}
  if(decision===null&&(!active[0]||!active[1])&&(!opt.cohesion||running[0]+running[1]===0)){
   decision=active[0]?0:active[1]?1:-1;
   note(decision<0?'双方が戦闘を継続できない':(opt.sideNames?.[decision]??(decision?'朱軍':'蒼軍'))+'の勝利。抵抗する敵部隊がいなくなった');
  }
  if(decision!==null&&running[0]+running[1]===0)finished=true;
 }
 function openingReady(){
  if(mode==='manual'||mode==='custom'||done.manual)return true;
  if(lab)return !!done.labCharge;
  if(mode==='front')return !!done.res;
  return !!done.hm;
 }


 function hitWith(v,s,amount){if(opt.cohesion)amount*=injuryFactor(v.m0??v.m);v.hit+=amount;s.dealt=(s.dealt||0)+Math.min(v.hp,amount);s.work=Math.min(.22,(s.work||0)+.095);if(amount>v.creditHit){v.creditHit=amount;v.credit=s;}}
 function rearBlocked(s,u){
   const ax=Math.cos(u.a),ay=Math.sin(u.a);let denied=false;
   near(s,30,o=>{
    if(o.side===s.side||o.st>=2)return;
    const x=o.x-s.x,y=o.y-s.y,d=x*x+y*y;
    if(d<26*26&&x*ax+y*ay< -4&&Math.abs(-x*ay+y*ax)<13)denied=true;
   });
   return denied;
 }
 // Reassign slots, never teleport soldiers. A vacant slot migrates backward.
 // Spatially weighted combat history, not a living-headcount or collapse quota.
 function routeLocal(){
  if(lossEvents.length&&lossEvents[0].end<time){let i=0;while(i<lossEvents.length&&lossEvents[i].end<time)i++;lossEvents.splice(0,i);}
  for(const e of lossGrid)e.length=0;
  for(const e of lossEvents)lossGrid[key(e.x,e.y)].push(e);
  const fleeing=[];for(const u of units){u.yieldPace=0;u.frontActing=0;}
  for(const s of soldiers){
   if(s.st>=2)continue;
   const front=opt.cohesion&&s.type==='foot'&&s.inContact;
   const follow=opt.cohesion&&!s.inContact;
   const k=sensing.slot[s.id]*ROUTE_VALUES, r=routeValues;
   const pulse=r[k],mass=r[k+1],support=r[k+2],flow=r[k+3],backing=r[k+4],momentum=r[k+5];
   const ownMoodSum=r[k+6],foeMoodSum=r[k+7],foeMass=r[k+8],ownFlight=r[k+9],foeFlight=r[k+10];
   const nearestAhead=r[k+11],sideOfLeader=r[k+12];
   let lossBalance=0, ownLoss=0;
   if(lossEvents.length)near(s,32,o=>{
    const w=1-Math.hypot(o.x-s.x,o.y-s.y)/32;
    if(w>0){const seen=w*clip((o.end-time)/3.1,0,1);
     lossBalance+=(o.side===s.side?-seen:seen);if(o.side===s.side)ownLoss+=seen;
    }
   },lossGrid);
   if(follow){
    const gap=nearestAhead<14?nearestAhead-(s.type==='horse'?8.5:6.7):0;
    const adjust=gap<-.8?gap+.8:Math.max(0,gap-1.5);
    s.rankPressure+=(clip(adjust,-4,4)-s.rankPressure)*.38;
    const giveWay=adjust<0?-Math.sign(sideOfLeader)*Math.min(1.5,-adjust*.5):0;
    s.yieldSide+=(giveWay-s.yieldSide)*.38;
   }
   if(opt.cohesion){
    const edge=moraleEdge(s.m,foeMoodSum,foeMass);
    s.seenRetreat=Math.max(0,foeFlight/(1+foeMass)-ownFlight/mass);
    const response=foeMass > 0 ? .23 : .06;
    s.moraleEdge+=(edge-s.moraleEdge)*response;
    s.witnessedLoss=Math.min(2,ownLoss);
    const neighborMood=mass>1?(ownMoodSum-visibleMorale(s))/(mass-1):1;
    const exposed=ownFlight>.8 || (mass>2&&neighborMood<.36&&ownLoss>.45);
    s.alarmTime=clip((s.alarmTime||0)+(exposed?4:-8)*dt,0,3);
    s.wave=s.alarmTime>=2.4;
   }
   s.localResult=Math.tanh(pulse/mass*2.2+lossBalance*.22);
   const unit=units[s.u], intent=unit.cmd.frontOrder;
   const opponent=front&&intent&&s.contactId!=null?soldiers[s.contactId]:null;
   const facing=opponent?.type==='foot'&&opponent.st<2&&
    (opponent.x-s.x)*Math.cos(unit.a)+(opponent.y-s.y)*Math.sin(unit.a)>0;
   s.frontEffort=facing?frontEffort(s,intent,time):0;
   if(s.frontEffort<0){
    if(rearBlocked(s,unit))s.frontEffort=0;
    else unit.yieldPace-=s.frontEffort/Math.max(1,unit.stats.ties);
   }
   if(s.frontEffort)unit.frontActing++;
   if(front)s.frontForce=.45*s.energy+.30*s.nerve+.25*s.m+.18*Math.min(5,backing)
     +.85*s.localResult+.13*momentum/mass+.65*Math.max(0,s.frontEffort);
   s.localFlight=flow/mass;
   s.localSupport=support/mass;
   const danger=s.inContact||s.enemyPresence>.30;
   const unsafe=(danger?.31:0)+(s.inContact?.15:0)+Math.max(0,-s.localResult)*.38+s.localFlight*.84-s.localSupport*.77;
   if(s.nerve<=.015&&s.m<.40&&s.withdraw&&(s.wave||unsafe>.28&&(danger||s.localFlight>.15)))fleeing.push(s);
  }
  for(const s of fleeing){const u=units[s.u];
   if(opt.cohesion&&abandonsField(s,u.training)){s.leavingField=true;u.abandoned++;}
   s.scattered=!!s.wave;s.nerve=0;s.st=2;s.rallyPoint=null;s.nearShelter=false;s.regrouping=false;s.safe=0;s.flee=0;s.withdraw=false;routed[s.side]++;}
 }

 function fillRanks(){
  for(const u of units){
   if(u.cmd.k==='move'||u.type==='gun')continue;
   const dk=u.wedge?'wd':'d',lk=u.wedge?'wl':'l',a=Math.cos(u.a),b=Math.sin(u.a);
   const live=u.troops.filter(s=>s.st<2), lead=Math.max(...u.troops.map(s=>s[dk]));
   if(!live.length)continue;
   let count=0;
   for(const hole of u.troops.filter(s=>s.st>=2&&s[dk]>=lead-1.05).sort((p,q)=>q[dk]-p[dk])){
    if(count>=Math.max(2,Math.ceil(u.n/25)))break;
    let best=null,score=Infinity;
    for(const s of live){
     if(s.engaged||s.withdraw||s.swap>time||s.fillUntil>time||s.m<.42||s.energy<.22)continue;
     const behind=hole[dk]-s[dk],side=Math.abs(hole[lk]-s[lk]);
     if(behind<=.2||side>1.17)continue;
     const lateral=Math.abs(-(s.x-u.x)*b+(s.y-u.y)*a-hole[lk]*(u.type==='horse'?8.5:6.7));
     const ahead=(s.x-u.x)*a+(s.y-u.y)*b;
     if(lateral>18||ahead>hole[dk]*(u.type==='horse'?8.5:6.7)+9)continue;
     const value=behind*2.25+side*4+lateral*.12;
     if(value<score){best=s;score=value;}
    }
    if(best){
     [hole[dk],best[dk]]=[best[dk],hole[dk]];[hole[lk],best[lk]]=[best[lk],hole[lk]];
     best.fillUntil=time+1.25;refills[u.side]++;count++;
    }
   }
  }
 }
 function rotateRanks(){
  for(const u of units){
   for(const s of u.troops)s.reliefBlocked=false;
   if(u.type==='horse')continue;
   let swaps=0;
   for(const s of u.troops){
    if(s.st>=2||s.withdraw||!s.engaged||s.energy>.32||s.swap>time)continue;
    if(swaps>=3||s.strain>2.1||s.nextSwap>time||rearBlocked(s,u)){s.reliefBlocked=true;continue;}
    const r=u.troops.find(o=>o.st===0&&!o.withdraw&&!o.engaged&&o.energy>.69&&o.m>.45&&o.nextSwap<=time&&o.d<s.d&&s.d-o.d<=3&&Math.abs(o.l-s.l)<.51&&Math.hypot(o.x-s.x,o.y-s.y)<26);
    if(!r||rearBlocked(r,u)){s.reliefBlocked=true;continue;}
    [s.d,r.d]=[r.d,s.d];
    s.swap=time+1.55;r.swap=time+1.55;
    s.swapDir=1;r.swapDir=-1;
    s.nextSwap=time+6.5;r.nextSwap=time+6.5;
    rotations[u.side]++;swaps++;
   }
  }
 }
 let routeValues=new Float64Array(0);
 function step(pool){
  if(finished)return;
  time+=dt;
  while(shots.length&&shots[0].end<time)shots.shift();
  while(impacts.length&&impacts[0].end<time)impacts.shift();
  if(!opening&&!done.manual&&mode!=='manual'&&mode!=='custom')tactic();
  if(Math.round(time*30)%3===1){aggregate();if(opt.cohesion&&Math.round(time*30)%15===1)updateCohesion(units,time,note);outcome();if(finished)return;}
  if(!opening&&openingReady()){opening=true;if(mode!=='manual'&&!done.manual)note('初動を終え、両軍が状況に合わせて動く');}
  if(opening&&(ai[0]||ai[1])&&Math.round(time*30)%24===1)auto();
  if(Math.round(time*30)%9===0){build();fillRanks();rotateRanks();
   if(opt.cohesion)for(const u of units)rotations[u.side]+=arrangeRearRelief(u,time,near,rearBlocked);}
  for(const u of units){
   const c=u.cmd, target=units[c.target];
   u.pursuing=0;u.relieving=0;
   const routedTarget=opt.cohesion&&target?.stats.fall>0&&!target.stats.good;
   if(routedTarget&&c.k==='charge')c.k='attack';
   if(c.k==='attack'&&target&&!target.stats.good&&!routedTarget){c.k='hold';c.x=u.ax;c.y=u.ay;u.x=u.ax;u.y=u.ay;}
   if(c.k==='attack'&&target){c.x=routedTarget?u.x:target.ax;c.y=routedTarget?u.y:target.ay;}
   const dx=c.x-u.x,dy=c.y-u.y,d=Math.hypot(dx,dy), engagement=c.k==='attack', runup=c.k==='charge';
   let toward=c.k==='brace'?c.a:runup?c.a:null;
   u.facingRout=!!(routedTarget&&engagement);
   if(u.facingRout&&target.flightX!=null){
    const fx=target.flightX-u.ax,fy=target.flightY-u.ay;
    if(fx*fx+fy*fy>9)toward=Math.atan2(fy,fx);
   }
   if(toward!==null){const dif=Math.atan2(Math.sin(toward-u.a),Math.cos(toward-u.a));u.a+=clip(dif,-1.5*dt,1.5*dt);}
   u.ready=clip(u.ready+(c.k==='brace'?1.03:-1.8)*dt,0,1);
   const aiChase=opening&&ai[u.side]&&u.stats.ties===0;
   const range=engagement?(u.type==='gun'?(aiChase&&time-Math.max(u.lastShot||0,c.issued)>7?26:63):(aiChase?11:target&&target.type==='horse'?27:40)):1;
   if(engagement&&d>2&&u.stats.ties<2&&d<=range){const a=Math.atan2(dy,dx),diff=Math.atan2(Math.sin(a-u.a),Math.cos(a-u.a));u.a+=clip(diff,-dt,dt);}
   if(c.frontOrder==='yield'&&(c.yielding||u.stats.ties)){
    c.yielding=true;
    const back=4*dt*Math.min(1,u.yieldPace||0);
    u.x=clip(u.x-Math.cos(u.a)*back,10,W-10);
    u.y=clip(u.y-Math.sin(u.a)*back,opt.bankY==null?12:bankAt(u.x,opt.bankY)+3,H-12);
   }else if(c.k!=='hold'&&c.k!=='brace'&&d>range){
    let v=(u.type==='horse'?(runup?69:53):(runup?34:24))*dt;
    if(u.stats.ties>u.n*.16)v*=runup?(u.type==='horse'?.88:.70):.47;
    v=Math.min(v,d-range);
    const a=Math.atan2(dy,dx), facing=c.facing??a, delta=Math.atan2(Math.sin(facing-u.a),Math.cos(facing-u.a));
    u.a+=clip(delta,-.9*dt,.9*dt);u.x+=dx/d*v;u.y+=dy/d*v;
   }
  }
  build();
  sensing.rebuild(grid,soldiers.length);
  if(Math.round(time*30)%4===0){
   const input=routeSnapshot(sensing,units,opt.cohesion,cols,C);
   if(routeValues.length<input.count*ROUTE_VALUES)routeValues=new Float64Array(soldiers.length*ROUTE_VALUES);
   if(pool?.run){
    const ready=pool.run(input,routeValues);
    if(ready)return ready.then(()=>{routeLocal();advanceSoldiers();});
   }else sampleRoute(input,0,input.count,routeValues);
   routeLocal();
  }
  advanceSoldiers();
 }
 function advanceSoldiers(){
  for(const s of soldiers){s.hit=0;s.dealt=0;s.shock=0;s.vx0=s.vx;s.vy0=s.vy;s.engaged0=s.engaged;s.contactId0=s.contactId;s.m0=s.m;s.e0=s.energy;s.credit=null;s.creditHit=0;
   if(s.st<3){
    const q=sensing.slot[s.id];
    sensing.mood[q]=s.m0;sensing.cover[q]=s.engaged0 ? .16+.51*s.e0+.33*s.m0 : 0;
   }
  }
  const parity=Math.round(time*30)&1;
  for(let j=0;j<soldiers.length;j++){
   const s=soldiers[parity?soldiers.length-1-j:j];if(s.st>=3)continue;
   const u=units[s.u],ca=Math.cos(u.a),sa=Math.sin(u.a),spacing=s.type==='horse'?8.5:6.7;
   const opponent=units[u.cmd.target];
   const canPursue=opt.cohesion&&s.st===0&&!s.withdraw&&s.swap<=time&&s.type!=='gun'&&
    (u.cmd.k==='attack'||u.cmd.k==='charge')&&opponent?.stats.fall>0&&opponent.stats.fall>=2*opponent.stats.good;
   s.chasing=false;
   let runner=null,runnerDist=29*29;
   let passing=null,passingDist=75;let enemy=null,dist=22*22, friends=0, horseFriends=0, footAvoid=0, relieved=0, hosts=0, hostUnit=null, panic=0, loss=0, pressure=0, threatened=0, sepX=0,sepY=0,contacts=0, sx=0,sy=0, shared=0,weight=0, enemyDrive=0,pushMass=0,coverForce=0,enemyMood=0,enemyWeight=0,breachHere=0;
   const selfX=s.x,selfY=s.y,selfMood=s.m0;
   const left=Math.max(0,Math.floor((selfX-29)/C)),right=Math.min(cols,Math.floor((selfX+29)/C)+1);
   const firstRow=Math.max(0,Math.floor((selfY-29)/C))*cols;
   const endRow=Math.min(count,(Math.floor((selfY+29)/C)+1)*cols);
   for(let row=firstRow;row<endRow;row+=cols){
    for(let q=sensing.start[row+left],end=sensing.start[row+right];q<end;q++){
     const x=sensing.x[q]-selfX,y=sensing.y[q]-selfY,d=x*x+y*y;
     if(d>29*29)continue;
     const o=sensing.members[q];
     if(o===s)continue;
     if(sensing.side[q]===s.side){
       if(s.mountedFlight&&o.type==='foot'&&o.st<2)footAvoid+=avoidFoot(s.mountedFlight,s,units[o.u],x,y);
       if(s.st===2&&d<23*23){
        if(s.mountedFlight&&o.u===s.u&&!o.leavingField)horseFriends++;
        if(o.st===2)panic++;else {
       friends++;
       if(s.scattered&&!o.withdraw&&!o.engaged0&&o.m0>.48&&o.nerve>.30){
        hosts++;hostUnit=units[o.u];
       }
      }}
      if(o.st<2&&d<24*24&&sensing.cover[q]){coverForce+=(1-Math.sqrt(d)/24)*sensing.cover[q];}
      if(o.st<2&&d<28*28){const w=(1-Math.sqrt(d)/28)*(sensing.unit[q]===s.u?1:.65);shared+=(sensing.mood[q]-selfMood)*w;weight+=w;}}
     else if(o.st===2){
      if(canPursue&&o.u===opponent.id&&!o.regrouping&&d<runnerDist){runner=o;runnerDist=d;}
      if(d<passingDist){passing=o;passingDist=d;}}else{
      if(d<29*29){const w=1-Math.sqrt(d)/29;enemyWeight+=w;enemyMood+=w*sensing.mood[q];}
      if(d<dist){dist=d;enemy=o}
      if(o.type==='horse'&&d<27*27){
       const c=units[o.u].cmd,velocity=o.vx0*ca+o.vy0*sa;
       if(c.k==='charge'&&c.contact&&velocity< -10){
        const beyond=o.x*Math.cos(c.a)+o.y*Math.sin(c.a)-(c.contactLine??Infinity);
        const back=-(ca*x+sa*y);
        const w=clip((beyond+3)/17,0,1)*clip((back+3)/17,0,1)*(1-Math.sqrt(d)/27)*clip((-velocity-9)/45,0,1);
        breachHere=Math.max(breachHere,w*2.25);
       }
      }
      if(d<16*16){const f=(ca*x+sa*y)/(Math.sqrt(d)||1);pressure++;const w=1-Math.sqrt(d)/16;pushMass+=w;enemyDrive+=w*(.23+.47*o.m0+.30*o.e0);if(f<.28){const helped=opt.cohesion&&o.contactId0!=null&&seesRelief(s,o,soldiers[o.contactId0]);
        if(helped)relieved++;threatened+=(f<-.4?1.65:.85)*(helped?.35:1);sx+=x;sy+=y}}
     }
     const min=(s.type==='horse'||o.type==='horse')?5.7:4.6;
     if(d<min*min){const l=Math.sqrt(d)||.001,k=(min-l)/l;sepX-=x*k;sepY-=y*k;contacts++;}
    }
   }
   const danger=enemy&&dist<100;
   s.inContact=!!danger;
   if(opt.cohesion){
    s.contactUnit=danger?enemy.u:null;s.contactId=danger?enemy.id:null;
    s.localRelief=relieved>0;
    if(s.st===2)s.returnedToLine=false;
    if(danger&&s.returnedToLine){s.returnedToLine=false;u.reengaged=(u.reengaged||0)+1;}
   }
   if(danger&&u.cmd.k==='charge'&&enemy.u===u.cmd.target&&!u.cmd.contact){
    const a=Math.cos(u.cmd.a),b=Math.sin(u.cmd.a),v=units[enemy.u];
    const ranks=v.troops.filter(o=>o.st<2).map(o=>o.x*a+o.y*b).sort((x,y)=>x-y);
    u.cmd.contact=true;u.cmd.contactLine=ranks[Math.floor((ranks.length-1)*.65)]-8;
   }
   s.engaged=!!danger&&!s.withdraw;
   const ownDrive=(.23+.47*s.m0+.30*s.e0)*(1+.42*clip(coverForce,0,3));
   const opposition=pushMass?enemyDrive/(pushMass+.16)*(1+.43*clip(pushMass-.22,0,3)):0;
   const balance=opposition/(ownDrive+.10)-1.06;
   s.give=clip(s.give+((danger?clip(balance,-.32,.75):-.43))*dt,0,2.4);
   if(s.give>leadPush)leadPush=s.give;
   // Fatigue follows movement/exertion and actual actions, not the number of enemies.
   const stride=Math.hypot(s.vx,s.vy)/(s.type==='horse'?67:30);
   const pace=clip(stride,0,1.25), working=danger&&!s.withdraw&&s.swap<=time;
   const load=(opt.cohesion?.009*Math.max(0,s.pushSpeed)+.075*Math.max(0,s.frontEffort||0):0)+.087*pace*pace+(working?.095:0)+(s.work||0);
   const rest=.225*(1-clip(pace/.75,0,1))*(working?.10:1);
   if(s.marchFatigue>0)s.marchFatigue=Math.max(0,s.marchFatigue-rest*.035*dt);
   s.energy=clip(s.energy+(rest-load*(1.13-.27*u.training))*dt,0,1-(s.marchFatigue||0));
   s.work=(s.work||0)*.84;
   s.kickX*=.87;s.kickY*=.87;
   s.cool-=dt;s.stun=Math.max(0,s.stun-dt);s.flash=Math.max(0,s.flash-dt);
   if(s.st===2){s.flee+=dt;s.safe=pressure?0:s.safe+dt;
    if(opt.cohesion){
     if(pressure){s.rallyPoint=null;s.nearShelter=false;}
     if(s.type==='horse'&&!s.mountedFlight)startMountedFlight(s,u);
     const mountedReady=s.mountedFlight&&settleMounted(s,u,horseFriends,enemyWeight>0,dt);
     rally(s,u,friends,pressure>0,dt,hosts,mountedReady);
     if(s.st===1&&u.breakWave&&hostUnit&&!u.breakWave.host){
      u.breakWave.host=hostUnit.name;note(u.name+'の兵が'+hostUnit.name+'のそばで再集結を始めた',[s.x,s.y]);
     }
    }}
   else{
    const result=s.localResult||0, flight=s.localFlight||0, support=s.localSupport||0;
    const ownMood=s.m0+(weight?shared/weight*.53:0);
    const enemyMean=enemyWeight>0?enemyMood/enemyWeight:0;
    const presence=enemyWeight/(enemyWeight+.85);
    const enemyEdge=(enemyMean-ownMood)*presence;
    const adverse=Math.max(-result,0), favorable=Math.max(result,0);
    const rear=clip(threatened/(Math.max(1,pressure)*1.65),0,1);
    const fatigue=clip((.54-s.energy)/.54,0,1);
    const tactical=.058*rear*presence+.040*Math.max(0,s.give-.65)+.052*Math.max(0,enemyEdge);
    s.breachThreat=Math.max(breachHere,Math.max(0,(s.breachThreat||0)-dt*.65));
    const grief=.22*adverse+.16*flight+.31*s.breachThreat;
    const loss=tactical+grief+(danger?.017+fatigue*.082:0)+Math.max(.48-s.hp,0)*.055;
    const canSettle=!danger&&adverse<.22&&(enemyEdge<.08||(opt.cohesion&&s.withdraw&&!pressure))&&flight<.16&&s.breachThreat<.12;
    s.enemyPresence=presence;
    s.canRecover=canSettle||favorable>.12&&adverse===0||s.moraleEdge>.08||s.seenRetreat>.15;
    s.nearMorale=weight?clip(shared/weight*.17,-.074,.043):0;
    const upward=(.55+.90*u.valour)*(.102*favorable+.028*support);
    const recovery=canSettle?Math.max(0,s.base-s.m)*.185:0;
    const returnToBase=canSettle?Math.max(0,s.m-s.base)*.050:0;
    const fieldLoss=opt.cohesion?(.10*rear*presence+.24*(s.witnessedLoss||0)+(s.wave?.23:0)):0;
    let dm=-fieldLoss+s.moraleEdge*(pressure?.16:.06)+.55*(s.seenRetreat||0)+s.nearMorale+upward+recovery-returnToBase-loss*(1.10-.20*u.training);
    if(dm<0)dm*=u.stressScale;
    if(!s.canRecover)dm=Math.min(dm,0);
    s.m=clip(s.m+dm*dt,0,1);
    const strain=adverse+rear*presence+Math.max(0,s.give-.65)*.42+flight;
    s.strain=clip(s.strain+(strain-.34)*dt,0,5);
    if(s.reliefBlocked&&danger&&s.energy<.27&&!s.reportedBlocked){s.reportedBlocked=true;blocked[s.side]++;}
    if((s.m<.37||s.nerve<.04)&&(presence>.20||adverse>.26||s.wave)){
     if(!s.withdraw){s.settledFor=0;s.withdrawAt=time;s.withdrawOriginX=s.x;s.withdrawOriginY=s.y;}s.withdraw=true;
    }
    if(s.withdraw){
     if(s.canRecover&&s.m>.52&&s.energy>.32)s.settledFor+=dt;else s.settledFor=0;
     if(s.settledFor>1.0){s.withdraw=false;s.settledFor=0;}
    }
    // Resolve is a slow memory of bad morale, not directly hit by nearby casualty counts.
    const low=clip((.59-s.m)/.59,0,1);
    const wearing=low*low*((s.wave?.65:0)+.12+.31*presence+.12*adverse+.15*flight+.24*s.breachThreat)*(1.22-.42*u.command-.18*u.training);
    s.calmFor=canSettle&&s.m>.56?(s.calmFor||0)+dt:0;
    const healing=s.calmFor>3.5?.010*(.75+.45*u.command):0;
    s.nerve=clip(s.nerve+(healing-wearing*u.nerveWear*nerveWearScale*(opt.cohesion?1-.45*clip(support*2,0,1):1))*dt,0,1);
    if(s.withdraw||s.m<.46||s.stun>.05)s.st=1;
    else if(s.m>.53)s.st=0;
   }

   const pushing=u.cmd.k==='charge';
   const lead=u.wedge?s.wd:s.d, lane=u.wedge?s.wl:s.l;
   if(s.relief&&(s.swap<=time||s.st>=2||u.cmd.k==='move')){
    if(s.relief.role==='rest'&&s.withdraw){s.withdrawOriginX=s.x;s.withdrawOriginY=s.y;s.withdrawAt=time;}
    s.relief=null;s.swap=0;
   }
   let tx=u.x+ca*lead*spacing-sa*lane*spacing,ty=u.y+sa*lead*spacing+ca*lane*spacing;
   // 非接触時は前の味方との間隔を見て持ち場を調整する。
   if(opt.cohesion&&!enemy&&!runner&&s.st<2&&!s.withdraw&&!s.relief&&s.swap<=time&&!(s.fillUntil>time)){
    s.stepRoom=Math.min(1,s.stepRoom+Math.hypot(s.vx,s.vy)*dt/14);
    const depth=s.stepRoom*s.spacingBias+s.rankPressure,side=s.stepRoom*s.lateralBias+s.yieldSide;
    tx+=ca*depth-sa*side;ty+=sa*depth+ca*side;
    const dx=tx-s.x,dy=ty-s.y,dist=Math.hypot(dx,dy);
    const slack=s.stepRoom*(1.2+.9*s.scatter);
    if(dist>0){const keep=Math.max(0,1-slack/dist);tx=s.x+dx*keep;ty=s.y+dy*keep;}
   }
   // Only the uncommitted shoulders feed the open side. Keep the center in depth.
   const laneMax=u.wedge?u.wedgeLaneMax:u.laneMax;
   const shoulder=Math.abs(lane)/Math.max(1,laneMax);
   const outer=Math.sign(lane), forwardHold=u.cmd.k==='charge'||u.cmd.k==='attack';
   const foe=units[u.cmd.target];
   let spread=0;
   if(forwardHold&&foe&&foe.stats.good&&s.type!=='gun'&&s.st===0&&!s.withdraw&&s.swap<=time&&!(s.fillUntil>time)&&!danger&&lead<1.1&&shoulder>.58&&u.stats.ties>=2&&Math.hypot(s.x-foe.ax,s.y-foe.ay)<161){
    let crowd=0;
    near(s,49,o=>{
     const dx=o.x-s.x,dy=o.y-s.y, f=dx*ca+dy*sa, l=(-dx*sa+dy*ca)*outer;
     if(o.st<2&&l>3&&l<38&&f>-5&&f<35)crowd+=o.side===s.side?.33:1;
    });
    spread=crowd<3?clip((shoulder-.58)/.42,0,1)*(s.type==='horse'?24:31):0;
   }
   // Hold the new spacing briefly when the outer men make contact; decay slowly on disengagement.
   if(danger&&forwardHold&&shoulder>.58)spread=s.flank||0;
   s.flank=clip((s.flank||0)+clip(spread-(s.flank||0),-6*dt,11*dt),0,32);
   if(s.flank>flankPeak)flankPeak=s.flank;
   if(shoulder<=.58)s.flank=0;
   if(s.flank>.1){
    const advance=s.flank*.56;
    tx+=ca*advance-sa*outer*s.flank;ty+=sa*advance+ca*outer*s.flank;
   }
   if(opening&&ai[u.side]&&u.cmd.k==='attack'&&foe?.stats.good&&!s.withdraw&&s.swap<=time){
    const small=u.stats.good<=u.n*.17, hunting=foe.stats.good<=foe.n*.17;
    if((small||hunting)&&(!enemy||dist>85)){
     let pick=enemy,best=enemy?dist:Infinity;
     for(const o of foe.troops){if(o.st>=2)continue;const ex=o.x-s.x,ey=o.y-s.y,d=ex*ex+ey*ey;if(d<best){best=d;pick=o;}}
     if(pick&&(small||best<75*75)){tx=pick.x;ty=pick.y;}
    }
   }
   let speed=s.type==='horse'?(pushing?79:65):(pushing?42:29);
   s.withdrawDepth=clip(s.withdrawDepth+(s.withdraw&&!rearBlocked(s,u)?11:-9)*dt,0,12.5);
   tx-=ca*s.withdrawDepth;ty-=sa*s.withdrawDepth;
   if(s.st===2){
    const rv=units[s.u].retreat;let fx=rv?rv[0]:(s.side?1:-1),fy=(rv?rv[1]:0)+s.scatter*.31;
    if(threatened){let [ex,ey]=norm(-sx,-sy);fx+=ex*.62;fy+=ey*.62}
    tx=s.x+fx*100;ty=s.y+fy*100;speed*=1.17;
    s.regrouping=s.rallying||!!s.rallyPoint;
    if(s.rallying){tx=s.x;ty=s.y;}
    else if(s.mountedFlight){
     const p=s.mountedFlight, side=clip(footAvoid,-1,1);
     const dx=p.x-s.x,dy=p.y-s.y,len=Math.max(1,Math.hypot(dx,dy)/45);
     tx=s.x+dx/len*(1-Math.abs(side))-p.ry*side*45;
     ty=s.y+dy/len*(1-Math.abs(side))+p.rx*side*45;
    }
    else if(s.regrouping){tx=s.rallyPoint.x;ty=s.rallyPoint.y;}
    else if(s.safe>.35&&s.nearShelter)speed*=.45;
   } else if(u.retiring){
    tx=s.x+100*u.retiring[0];ty=s.y+100*u.retiring[1];
   } else if(u.type==='horse'&&u.reset?.stage==='move'&&danger){
    const [rx,ry]=norm(u.reset.x-s.x,u.reset.y-s.y);
    tx=s.x+rx*38;ty=s.y+ry*38;speed*=.93;
   } else if(s.relief){
    const offset=reliefOffset(s,time);
    tx=s.relief.x-sa*offset;ty=s.relief.y+ca*offset;
    if(s.relief.role==='advance')u.relieving++;
   } else if(s.withdraw){
    speed*=.52;
    const depth=clip((time-s.withdrawAt)*9,0,12.5);
    if(rearBlocked(s,u)){tx=s.x;ty=s.y;}else{tx=s.withdrawOriginX-ca*depth;ty=s.withdrawOriginY-sa*depth;}
   } else if(s.swap>time){
    const mix=Math.sin(Math.PI*clip((s.swap-time)/1.55,0,1))*s.swapDir*4;
    tx-=sa*mix;ty+=ca*mix;speed*=.87;
   } else if(enemy&&!(u.cmd.k==='move'&&(tx-s.x)*ca+(ty-s.y)*sa< -5)){
    const ex=enemy.x-s.x,ey=enemy.y-s.y,d=Math.sqrt(dist)||.001;
    // A man engaged from the front holds a contact distance; rearmost men wait for space.
    if((s.st===1&&s.strain>1.45&&pressure>=2)||s.give>1.14||s.impactUntil>time){
      // Yield only after sustained uneven pressure. While shaken, hold local ground rather than ping-pong to the formation slot.
      const yieldStep=s.impactUntil>time?11:4+s.give*2;
      tx=s.x-ca*yieldStep;ty=s.y-sa*yieldStep;speed*=s.impactUntil>time?.58:.26;
    }
    else if(d<9.5){
     const eu=units[enemy.u],guard=Math.max(0,(-(Math.cos(eu.a)*ex+Math.sin(eu.a)*ey)/d));
     const opportunity=enemy.impactUntil>time||enemy.give>1.18||enemy.st===1&&eu.ready*guard<.55;
     if(pushing&&eu.ready*guard<.68&&(opportunity||(s.type==='horse'&&s.chargeDrive>time))){speed*=.90;}else{tx=s.x+ex*(d-6.3)/d;ty=s.y+ey*(d-6.3)/d;speed*=.55;}
    }
    else if(u.cmd.k==='attack'&&Math.abs(s.y-ty)<37){tx=tx*.42+enemy.x*.58;ty=ty*.42+enemy.y*.58;}
    if(d<9.3&&(s.st===0||(s.st===1&&s.strain<1.2))){
     const rear=((Math.cos(units[enemy.u].a)*(s.x-enemy.x)+Math.sin(units[enemy.u].a)*(s.y-enemy.y))/d)<.20;
     const horse=s.type==='horse',closing=(s.vx*(enemy.x-s.x)+s.vy*(enemy.y-s.y))/d,charge=(horse&&closing>21)||(!horse&&pushing&&closing>18);
     if(s.cool<=0){hitWith(enemy,s,(.086+rand()*.074)*(.61+.39*s.energy)*(rear?1.35:1)*(charge?(enemy.st===1?1.28:.94):1));
     enemy.shock+=.032+(rear?.021:0)+(charge&&enemy.st===1?.045:0);
     
     if(charge&&rear)enemy.stun=Math.max(enemy.stun,.22);
     s.cool=.65+rand()*.65;s.flash=.12;}
     if(charge&&(horse||(u.lastFootImpact??-9)<time-.72)&&(s.lastImpact??-9)<time-.90&&(enemy.lastRam??-9)<time-.35&&(!horse||!pushing||s.lastCharge!==u.cmd)){ 
      const vx=(enemy.x-s.x)/d,vy=(enemy.y-s.y)/d,eu=units[enemy.u];
      const facing=clip(-(Math.cos(eu.a)*vx+Math.sin(eu.a)*vy),0,1);
      let support=0;
      near(enemy,20,o=>{if(o.side===enemy.side&&o.st===0&&Math.hypot(enemy.x-o.x,enemy.y-o.y)<18) support+=.35+.65*o.m0;});
      const brace=clip(.21+.37*enemy.m0+.32*enemy.e0+(.17+.24*eu.ready)*facing+.035*Math.min(support,5)-.16*enemy.give,0,1.16);
      const prepared=eu.ready*facing;
      const shock=clip((closing*(horse?1.24:.78)/53)*(.80-.44*brace)*(1-.31*prepared)+.07,0,.94);
      const buckles=shock+.15*enemy.give+.15*(1-enemy.e0)+.11*(1-enemy.m0)-.21*eu.ready*facing>.60;
      if(firstImpactAt===null)firstImpactAt=time;s.lastImpact=time;if(!horse)u.lastFootImpact=time;if(horse&&pushing)s.lastCharge=u.cmd;enemy.lastRam=time;if(buckles&&horse&&pushing)s.chargeDrive=time+.72;impactsFired++;if(buckles)impactsBroken++;else impactsHeld++;
      impacts.push({x:enemy.x,y:enemy.y,end:time+1.05,buckles,horse});
      enemy.shock+=shock*(buckles?.19:.11);enemy.give=clip(enemy.give+shock*(buckles?1.1:.48),0,2.4);
      const burst=shock*(buckles?(horse?68:53):18);
      enemy.kickX+=vx*burst;enemy.kickY+=vy*burst;
      if(horse&&!buckles&&prepared>.65){
       s.checkedUntil=time+.85;
       if(opt.cohesion&&pushing){u.cmd.held=(u.cmd.held||0)+1;s.shock+=shock*.25;}
      }
      const recoil=shock*(buckles?12:31+prepared*55);
      s.kickX-=vx*recoil;s.kickY-=vy*recoil;
      if(buckles){enemy.stun=Math.max(enemy.stun,1.0);enemy.impactUntil=time+.53;}
      near(enemy,23,o=>{const d=Math.hypot(o.x-enemy.x,o.y-enemy.y);
       if(o.side!==enemy.side||o.st>=2||d>=22)return;
       const transfer=(1-d/23)*shock;
       o.shock+=transfer*(buckles?.135:.056);o.give=clip(o.give+transfer*(buckles?1.04:.35),0,2.4);
       const across=-(o.x-enemy.x)*vy+(o.y-enemy.y)*vx;
       const spread=buckles?Math.sign(across)*transfer*(horse?52:30):0;
       o.kickX+=vx*transfer*(buckles?26:10)-vy*spread;o.kickY+=vy*transfer*(buckles?26:10)+vx*spread;
       if(buckles&&(o.m0<.53||o.e0<.40))o.impactUntil=Math.max(o.impactUntil,time+.42);
      });
     }
    }
   }

   else if(runner&&s.st===0){
    const slotX=u.x+ca*lead*spacing-sa*lane*spacing,slotY=u.y+sa*lead*spacing+ca*lane*spacing;
    if((runner.x-slotX)**2+(runner.y-slotY)**2<=150*150){
     tx=runner.x;ty=runner.y;speed*=1.17;s.chasing=true;u.pursuing++;
    }
   }
   if(passing&&!danger&&s.st===0&&s.cool<=0&&u.cmd.k==='attack'){
    hitWith(passing,s,.085+rand()*.035);s.cool=.72+rand()*.42;s.flash=.12;
   }
   if(s.type==='gun'&&s.st===0&&s.swap<=time&&s.cool<=0&&Math.hypot(s.vx,s.vy)<8&&u.cmd.k!=='move'&&!danger){
    let aim=null,best=87*87;
    near(s,87,o=>{if(o.side===s.side||o.st===2)return;const x=o.x-s.x,y=o.y-s.y,d=x*x+y*y;
     if(d<best&&(ca*x+sa*y)>.67*Math.sqrt(d)){best=d;aim=o;}
    });
    if(aim){
     const x=aim.x-s.x,y=aim.y-s.y;
     let screened=false;
     near(s,Math.sqrt(best),o=>{if(o.side!==s.side||screened)return;const dx=o.x-s.x,dy=o.y-s.y, t=(x*dx+y*dy)/best;
      if(t>0&&t<1&&Math.abs(dx*y-dy*x)<2.1*Math.sqrt(best))screened=true;
     });
     if(!screened){
      s.cool=3.2+rand()*2.2;s.flash=.21;
      shots.push({x1:s.x,y1:s.y,x2:aim.x,y2:aim.y,end:time+.21});shotsFired++;u.lastShot=time;s.work=Math.min(.22,(s.work||0)+.072);
      if(rand()<.65)hitWith(aim,s,.11);
      aim.shock+=.064;shotMorale+=.064;
      near(aim,15,o=>{if(o.side===aim.side&&o.st<2&&Math.hypot(aim.x-o.x,aim.y-o.y)<11){o.shock+=.015;shotMorale+=.015;}});
     }
    }
   }
   if(s.checkedUntil>time&&s.st<2)speed*=.55;
   const dx=tx-s.x,dy=ty-s.y,d=Math.hypot(dx,dy), mv=Math.min(speed,d*3.1);
   s.vx=(d?dx/d*mv:0)+clip(sepX*20,-32,32);
   s.vy=(d?dy/d*mv:0)+clip(sepY*20,-32,32);
   if(opt.cohesion&&s.type==='foot'){
    const push=pushFront(s,u,danger?enemy:null,danger?units[enemy.u]:null,dt,time);
    s.vx+=ca*push;s.vy+=sa*push;
   }
  }
  for(const s of soldiers){
   if(s.st>=3)continue;
   const q=units[s.u];s.exchange=clip((s.exchange||0)*.979+1.5*((s.dealt||0)-s.hit)-.28*s.shock,-1.3,1.3);
   if(s.shock)s.m=clip(s.m-s.shock*q.stressScale*(1.08-.15*q.training-.12*q.command),0,1);
   if(s.hit){s.hp-=s.hit*(opt.injuryScale??1);s.flash=.15;if(s.hp<=0){lossEvents.push({x:s.x,y:s.y,side:s.side,end:time+3.1});s.hp=0;s.st=3;if(s.credit&&s.credit.st<2){s.credit.m=clip(s.credit.m+.028*(.55+.90*units[s.credit.u].valour),0,1);s.credit.cheer=time+.70;killBoosts++;}s.fatal=((Math.imul(s.id+17,97)>>>0)%101)<(s.flee>0?38:29);(s.fatal?deaths:wounded)[s.side]++;continue}}
   s.x=clip(s.x+(s.vx+clip(s.kickX,-95,95))*dt,2,W-2);s.y=clip(s.y+(s.vy+clip(s.kickY,-95,95))*dt,2,H-2);
   if((s.st===2||q.retiring)&&(q.retreat||q.retiring?(s.flee>escapeAfter||s.x<91||s.x>W-91||s.y<40||s.y>H-40):(s.side?s.x>W-91:s.x<91))){s.st=4;escaped[s.side]++}
  }
  // Resolve crowd penetration in both armies (short bounded spatial passes, not rigid unit boxes).
  crowd.resolve(soldiers,W,H);
  if(opt.bankY!=null)for(const s of soldiers)if(s.st<3&&s.y<opt.bankY+20){
   s.y=Math.max(s.y,bankAt(s.x,opt.bankY)+2);
  }
 }
 function stats(){return {time,cohortWaves:[...cohortWaves],decision,finished,opening,retargets:[...retargets],horseResets:[...horseResets],horseRepeats,refills:[...refills],flankPeak,deaths:[...deaths],wounded:[...wounded],routed:[...routed],rotations:[...rotations],shotsFired,shotMorale,killBoosts,impactsFired,impactsHeld,impactsBroken,leadPush,blocked:[...blocked],escaped:[...escaped],peak:[...peak],breaks:{...breaks},units:units.map(u=>({name:u.name,...u.stats}))};}
 aggregate();
 return {spawn,note,refresh:aggregate,W,H,units,soldiers,log,shots,impacts,dt,step,stats,order,wedge,ai,setAI,manual:()=>{done.manual=true},get time(){return time},get finished(){return finished}};
}
