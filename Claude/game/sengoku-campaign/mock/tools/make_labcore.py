"""戦線実験室（BATTLE_LAB_DOT_V6.html）の battle() を、js/labcore.js へ写す。
国マップ用の初期条件・調整値・空間格子の更新を、下の PATCHES で適用する（どれも実験室の既存の状況では動きが変わらない）。
実験室が更新されたら、このスクリプトを走らせ直して作り直す。実験室のファイルは編集しない。

  python tools/make_labcore.py [../BATTLE_LAB_DOT_V6.html]
"""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', 'BATTLE_LAB_DOT_V6.html')
OUT = os.path.join(HERE, '..', 'js', 'labcore.js')

html = open(SRC, encoding='utf-8').read()
i0 = html.index('function battle(')
i1 = html.index("if(typeof module!=='undefined')")
body = html[i0:i1].rstrip()

PATCHES = [
    # 1. 戦場の広さを外から渡す（opt.W, opt.H）
    ("function battle(mode='early',profiles={}){", "function battle(mode='early',profiles={},opt={}){"),
    ("const W=1100,H=640,", "const W=opt.W||1100,H=opt.H||640,"),
    # 2. 外から隊を並べる状況 'custom'：既定の配置と初動の台本を使わず、最初から隊の判断（auto）で動く
    ("}else{\nblue=[spawn(", "}else if(mode!=='custom'){\nblue=[spawn("),
    ("if(!opening&&!done.manual&&mode!=='manual')tactic();", "if(!opening&&!done.manual&&mode!=='manual'&&mode!=='custom')tactic();"),
    ("if(mode==='manual'||done.manual)return true;", "if(mode==='manual'||mode==='custom'||done.manual)return true;"),
    # 3. 隊の向き a0 と、隊ごとの能力値 prof
    ("function spawn(name,side,x,y,n,cols,type='foot'){", "function spawn(name,side,x,y,n,cols,type='foot',a0,prof){"),
    ("a:side?Math.PI:0,type,", "a:a0??(side?Math.PI:0),type,"),
    (":{},profiles[side]);", """:{},profiles[side],prof);
  u.training=Number.isFinite(u.training)?clip(u.training,0,1):.52;
  const trainingGap=opt.cohesion ? .52-u.training : 0;
  u.stressScale=1+trainingGap*(trainingGap>0?2:0.85);
  u.nerveWear=1+trainingGap*(trainingGap>0?4:0.9);
  u.abandoned=0;"""),
    ("(u.training-.52)*.12", "(u.training-.52)*(opt.cohesion?.50:.12)"),
    ("s.shock*(1.08-", "s.shock*q.stressScale*(1.08-"),
    # 4. 逃げる方向。野戦では戦場の端に達すると離脱。個別指定がある場合は時間でも打ち切る。
    (" const shots=[],", " const escapeAfter=opt.escapeAfter??(opt.cohesion?Infinity:25);\n const nerveWearScale=opt.cohesion ? .28 : 1;\n const shots=[],"),
    ("let fx=s.side?1:-1,fy=s.scatter*.31;", "const rv=units[s.u].retreat;let fx=rv?rv[0]:(s.side?1:-1),fy=(rv?rv[1]:0)+s.scatter*.31;"),
    ("if(s.st===2&&(s.side?s.x>W-91:s.x<91)){",
     "if((s.st===2||q.retiring)&&(q.retreat||q.retiring?(s.flee>escapeAfter||s.x<91||s.x>W-91||s.y<40||s.y>H-40):(s.side?s.x>W-91:s.x<91))){"),
    # 5. 待つ隊（u.stay）は、敵と触れるまで自分から攻めに出ない
    ("if(!ai[u.side]||!u.stats.good)continue;", "if(!ai[u.side]||!u.stats.good||(u.stay&&u.stats.ties===0))continue;"),
    # 6. 外から隊を足すための spawn と、出来事の note を返す
    ("return {W,H,units,soldiers,", "return {spawn,note,refresh:aggregate,W,H,units,soldiers,"),
    # 大きな隊の対照実験。実験室9状況の既定値は原作と同じ。
    ("function note(msg){log.unshift({time,msg});", "function note(msg,at){log.unshift({time,msg,at});"),
    ("seed=13057,", "seed=opt.seed??13057,"),
    ("(decision?'朱軍':'蒼軍')", "(opt.sideNames?.[decision]??(decision?'朱軍':'蒼軍'))"),
    # 壊走中の兵が再結集する可能性があるため、両軍の退避が終わってから勝敗を確定。
    ("if(decision===null&&(!active[0]||!active[1]))",
     "if(decision===null&&(!active[0]||!active[1])&&(!opt.cohesion||running[0]+running[1]===0))"),
    ("const through=c.contact&&ahead", """const checked=opt.cohesion&&(c.held||0)>=Math.max(2,Math.ceil(body.length*.12));
   const through=!checked&&c.contact&&ahead"""),
    ("if(!through&&old.stats.good", "if(!checked&&!through&&old.stats.good"),
    ("if(horse&&!buckles&&prepared>.65)s.checkedUntil=time+.85;", """if(horse&&!buckles&&prepared>.65){
       s.checkedUntil=time+.85;
       if(opt.cohesion&&pushing){u.cmd.held=(u.cmd.held||0)+1;s.shock+=shock*.25;}
      }"""),
    ("(u.stay&&u.stats.ties===0)", "(u.stay&&(u.stats.ties===0||u.cmd.k==='brace'))"),
    # 壊走した攻撃対象は野戦に残っている間だけ有効。隊の基準位置は進めず、近くの兵が追う。
    ("let x=0,y=0,n=0,good=0,fall=0,", "let flightX=0,flightY=0,runners=0;\n   let x=0,y=0,n=0,good=0,fall=0,"),
    ("if(s.st===2){fall++;continue}", """if(s.st===2){
     if(opt.cohesion&&!s.regrouping){flightX+=s.x;flightY+=s.y;runners++;}
     if(u.mountedAssembly||u.retiring){x+=s.x;y+=s.y;}
     fall++;continue;
    }"""),
    ("if(good){u.ax=x/good;", """u.flightX=runners?flightX/runners:null;
   u.flightY=runners?flightY/runners:null;
   if((u.mountedAssembly||u.retiring)&&n){u.ax=x/n;u.ay=y/n;}
   else if(good){u.ax=x/good;"""),
    ("if(!foes.length){u.reset=null;", """if(!foes.length){
    if(opt.cohesion&&current?.stats.fall&&(old.k==='attack'||old.k==='charge'))continue;
    u.reset=null;"""),
    ("const c=u.cmd, target=units[c.target];", """const c=u.cmd, target=units[c.target];
   u.pursuing=0;
   const routedTarget=opt.cohesion&&target?.stats.fall>0&&!target.stats.good;
   if(routedTarget&&c.k==='charge')c.k='attack';"""),
    ("if(c.k==='attack'&&target&&!target.stats.good)", "if(c.k==='attack'&&target&&!target.stats.good&&!routedTarget)"),
    ("c.x=target.ax;c.y=target.ay;", "c.x=routedTarget?u.x:target.ax;c.y=routedTarget?u.y:target.ay;"),
    ("const toward=c.k==='brace'?c.a:runup?c.a:null;", """let toward=c.k==='brace'?c.a:runup?c.a:null;
   u.facingRout=!!(routedTarget&&engagement);
   if(u.facingRout&&target.flightX!=null){
    const fx=target.flightX-u.ax,fy=target.flightY-u.ay;
    if(fx*fx+fy*fy>9)toward=Math.atan2(fy,fx);
   }"""),
    ("let passing=null,passingDist=75;", """const opponent=units[u.cmd.target];
   const canPursue=opt.cohesion&&s.st===0&&!s.withdraw&&s.swap<=time&&s.type!=='gun'&&
    (u.cmd.k==='attack'||u.cmd.k==='charge')&&opponent?.stats.fall>0&&opponent.stats.fall>=2*opponent.stats.good;
   s.chasing=false;
   let runner=null,runnerDist=29*29;
   let passing=null,passingDist=75;"""),
    ("else if(o.st===2){if(d<passingDist)", """else if(o.st===2){
     if(canPursue&&o.u===opponent.id&&!o.regrouping&&d<runnerDist){runner=o;runnerDist=d;}
     if(d<passingDist)"""),
    ("if(passing&&!danger", """else if(runner&&s.st===0){
    const slotX=u.x+ca*lead*spacing-sa*lane*spacing,slotY=u.y+sa*lead*spacing+ca*lane*spacing;
    if((runner.x-slotX)**2+(runner.y-slotY)**2<=150*150){
     tx=runner.x;ty=runner.y;speed*=1.17;s.chasing=true;u.pursuing++;
    }
   }
   if(passing&&!danger"""),
    ("aggregate();outcome();", "aggregate();if(opt.cohesion&&Math.round(time*30)%15===1)updateCohesion(units,time,note);outcome();"),
    ("build();fillRanks();rotateRanks();", """build();fillRanks();rotateRanks();
   if(opt.cohesion)for(const u of units)rotations[u.side]+=arrangeRearRelief(u,time,near,rearBlocked);"""),
    ("u.pursuing=0;", "u.pursuing=0;u.relieving=0;"),
    ("let tx=u.x+ca*lead", """if(s.relief&&(s.swap<=time||s.st>=2||u.cmd.k==='move')){
    if(s.relief.role==='rest'&&s.withdraw){s.withdrawOriginX=s.x;s.withdrawOriginY=s.y;s.withdrawAt=time;}
    s.relief=null;s.swap=0;
   }
   let tx=u.x+ca*lead"""),
    ("   // Only the uncommitted shoulders", """   // 非接触時は前の味方との間隔を見て持ち場を調整する。
   if(opt.cohesion&&!enemy&&!runner&&s.st<2&&!s.withdraw&&!s.relief&&s.swap<=time&&!(s.fillUntil>time)){
    s.stepRoom=Math.min(1,s.stepRoom+Math.hypot(s.vx,s.vy)*dt/14);
    const depth=s.stepRoom*s.spacingBias+s.rankPressure,side=s.stepRoom*s.lateralBias+s.yieldSide;
    tx+=ca*depth-sa*side;ty+=sa*depth+ca*side;
    const dx=tx-s.x,dy=ty-s.y,dist=Math.hypot(dx,dy);
    const slack=s.stepRoom*(1.2+.9*s.scatter);
    if(dist>0){const keep=Math.max(0,1-slack/dist);tx=s.x+dx*keep;ty=s.y+dy*keep;}
   }
   // Only the uncommitted shoulders"""),
    ("} else if(s.withdraw){\n    speed", """} else if(s.relief){
    const offset=reliefOffset(s,time);
    tx=s.relief.x-sa*offset;ty=s.relief.y+ca*offset;
    if(s.relief.role==='advance')u.relieving++;
   } else if(s.withdraw){
    speed"""),
    # 近傍の読み取りは fieldroute.js。元の規則が変わったらパッチ照合で検出する。
    ("""   let pulse=s.exchange||0, mass=1, support=0, flow=0, lossBalance=0;
   near(s,27,o=>{
    if(o.side!==s.side)return;
    const w=(1-Math.hypot(o.x-s.x,o.y-s.y)/27)*(o.u===s.u?1:.65);if(w<=0)return;
    mass+=w;
    if(o.st===2){flow+=w;return;}
    pulse+=(o.exchange||0)*w;
    support+=clip((o.nerve-.24)*1.4,0,1)*clip((o.m-.35)*2,0,1)*w;
   });""", """   const front=opt.cohesion&&s.type==='foot'&&s.inContact;
   const follow=opt.cohesion&&!s.inContact;
   const k=sensing.slot[s.id]*ROUTE_VALUES, r=routeValues;
   const pulse=r[k],mass=r[k+1],support=r[k+2],flow=r[k+3],backing=r[k+4],momentum=r[k+5];
   const ownMoodSum=r[k+6],foeMoodSum=r[k+7],foeMass=r[k+8],ownFlight=r[k+9],foeFlight=r[k+10];
   const nearestAhead=r[k+11],sideOfLeader=r[k+12];
   let lossBalance=0, ownLoss=0;"""),
    ("if(w>0)lossBalance+=(o.side===s.side?-1:1)*w*clip((o.end-time)/3.1,0,1);",
     """if(w>0){const seen=w*clip((o.end-time)/3.1,0,1);
     lossBalance+=(o.side===s.side?-seen:seen);if(o.side===s.side)ownLoss+=seen;
    }"""),
    ("s.localResult=Math.tanh", """if(follow){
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
   s.localResult=Math.tanh"""),
    ("const fleeing=[];", "const fleeing=[];for(const u of units){u.yieldPace=0;u.frontActing=0;}"),
    ("s.localFlight=flow/mass;", """const unit=units[s.u], intent=unit.cmd.frontOrder;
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
   s.localFlight=flow/mass;"""),
    ("const load=.087*pace*pace+", "const load=(opt.cohesion?.009*Math.max(0,s.pushSpeed)+.075*Math.max(0,s.frontEffort||0):0)+.087*pace*pace+"),
    ("if(c.k!=='hold'&&c.k!=='brace'&&d>range){", """if(c.frontOrder==='yield'&&(c.yielding||u.stats.ties)){
    c.yielding=true;
    const back=4*dt*Math.min(1,u.yieldPace||0);
    u.x=clip(u.x-Math.cos(u.a)*back,10,W-10);
    u.y=clip(u.y-Math.sin(u.a)*back,opt.bankY==null?12:bankAt(u.x,opt.bankY)+3,H-12);
   }else if(c.k!=='hold'&&c.k!=='brace'&&d>range){"""),
    ("s.vy=(d?dy/d*mv:0)+clip(sepY*20,-32,32);", """s.vy=(d?dy/d*mv:0)+clip(sepY*20,-32,32);
   if(opt.cohesion&&s.type==='foot'){
    const push=pushFront(s,u,danger?enemy:null,danger?units[enemy.u]:null,dt,time);
    s.vx+=ca*push;s.vy+=sa*push;
   }"""),
    ("s.inContact=!!danger;", """s.inContact=!!danger;
   if(opt.cohesion){
    s.contactUnit=danger?enemy.u:null;s.contactId=danger?enemy.id:null;
    s.localRelief=relieved>0;
    if(s.st===2)s.returnedToLine=false;
    if(danger&&s.returnedToLine){s.returnedToLine=false;u.reengaged=(u.reengaged||0)+1;}
   }"""),
    # 同じ近傍走査で、壊走兵を受け入れられる別部隊の兵を数える。
    ("friends=0, panic=0", "friends=0, horseFriends=0, footAvoid=0, relieved=0, hosts=0, hostUnit=null, panic=0"),
    ("s.engaged0=s.engaged;s.m0=s.m;", "s.engaged0=s.engaged;s.contactId0=s.contactId;s.m0=s.m;"),
    ("threatened+=f<-.4?1.65:.85;sx+=x;sy+=y",
     """const helped=opt.cohesion&&o.contactId0!=null&&seesRelief(s,o,soldiers[o.contactId0]);
       if(helped)relieved++;threatened+=(f<-.4?1.65:.85)*(helped?.35:1);sx+=x;sy+=y"""),
    ("if(o.st===2)panic++;else friends++", """if(o.st===2)panic++;else {
      friends++;
      if(s.scattered&&!o.withdraw&&!o.engaged0&&o.m0>.48&&o.nerve>.30){
       hosts++;hostUnit=units[o.u];
      }
     }"""),
    ("s.safe=pressure?0:s.safe+dt;", """s.safe=pressure?0:s.safe+dt;
    if(opt.cohesion){
     if(pressure){s.rallyPoint=null;s.nearShelter=false;}
     if(s.type==='horse'&&!s.mountedFlight)startMountedFlight(s,u);
     const mountedReady=s.mountedFlight&&settleMounted(s,u,horseFriends,enemyWeight>0,dt);
     rally(s,u,friends,pressure>0,dt,hosts,mountedReady);
     if(s.st===1&&u.breakWave&&hostUnit&&!u.breakWave.host){
      u.breakWave.host=hostUnit.name;note(u.name+'の兵が'+hostUnit.name+'のそばで再集結を始めた',[s.x,s.y]);
     }
    }"""),
    ("ty=s.y+fy*100;speed*=1.17;", """ty=s.y+fy*100;speed*=1.17;
    s.regrouping=s.rallying||!!s.rallyPoint;
    if(s.rallying){tx=s.x;ty=s.y;}
    else if(s.mountedFlight){
     const p=s.mountedFlight, side=clip(footAvoid,-1,1);
     const dx=p.x-s.x,dy=p.y-s.y,len=Math.max(1,Math.hypot(dx,dy)/45);
     tx=s.x+dx/len*(1-Math.abs(side))-p.ry*side*45;
     ty=s.y+dy/len*(1-Math.abs(side))+p.rx*side*45;
    }
    else if(s.regrouping){tx=s.rallyPoint.x;ty=s.rallyPoint.y;}
    else if(s.safe>.35&&s.nearShelter)speed*=.45;"""),
    ("s.nerve=0;s.st=2;s.safe=0;", """const u=units[s.u];
   if(opt.cohesion&&abandonsField(s,u.training)){s.leavingField=true;u.abandoned++;}
   s.scattered=!!s.wave;s.nerve=0;s.st=2;s.rallyPoint=null;s.nearShelter=false;s.regrouping=false;s.safe=0;"""),
    ("function hitWith(v,s,amount){v.hit+=amount;", "function hitWith(v,s,amount){if(opt.cohesion)amount*=injuryFactor(v.m0??v.m);v.hit+=amount;"),
    ("let dm=s.nearMorale+", """const fieldLoss=opt.cohesion?(.10*rear*presence+.24*(s.witnessedLoss||0)+(s.wave?.23:0)):0;
    let dm=-fieldLoss+s.moraleEdge*(pressure?.16:.06)+.55*(s.seenRetreat||0)+s.nearMorale+"""),
    ("adverse<.22&&enemyEdge<.08&&flight<.16", "adverse<.22&&(enemyEdge<.08||(opt.cohesion&&s.withdraw&&!pressure))&&flight<.16"),
    ("s.canRecover=canSettle||favorable>.12&&adverse===0;", "s.canRecover=canSettle||favorable>.12&&adverse===0||s.moraleEdge>.08||s.seenRetreat>.15;"),
    ("if((s.m<.37||s.nerve<.04)&&(presence>.20||adverse>.26))", "if((s.m<.37||s.nerve<.04)&&(presence>.20||adverse>.26||s.wave))"),
    ("const wearing=low*low*(", "const wearing=low*low*((s.wave?.65:0)+"),
    ("(healing-wearing)*dt", "(healing-wearing*u.nerveWear*nerveWearScale*(opt.cohesion?1-.45*clip(support*2,0,1):1))*dt"),
    ("if(!s.canRecover)dm=", "if(dm<0)dm*=u.stressScale;\n    if(!s.canRecover)dm="),
    ("s.withdraw&&unsafe>.28&&(danger||s.localFlight>.15)", "s.withdraw&&(s.wave||unsafe>.28&&(danger||s.localFlight>.15))"),
    ("s.hp-=s.hit;", "s.hp-=s.hit*(opt.injuryScale??1);"),
    # 長い行軍で残った疲れは休息で徐々に抜け、回復できるスタミナの上限が戻る。
    ("s.energy=clip(s.energy+(rest-load*(1.13-.27*u.training))*dt,0,1);",
     """if(s.marchFatigue>0)s.marchFatigue=Math.max(0,s.marchFatigue-rest*.035*dt);
   s.energy=clip(s.energy+(rest-load*(1.13-.27*u.training))*dt,0,1-(s.marchFatigue||0));"""),
    ("   const current=units[u.cmd.target], old=u.cmd;", """   if(u.waitUntil!=null&&u.releasedAt==null){
    if(time<u.waitUntil&&!u.stats.ties)continue;
    u.releasedAt=time;note(u.name+'が待機を終えて動く');
   }
   const current=units[u.cmd.target], old=u.cmd;"""),
    # 初めて退いた兵、衝突した兵などで属性の追加順がばらつくと、全員の反復アクセスが遅くなる。
    # 値は従来の未設定時と同じ。新しい属性をこの一覧に追加しなくても戦闘ルールは動く。
    ("const s={id:soldiers.length", """const s={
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
    marchFatigue:undefined,fatal:undefined,id:soldiers.length"""),
    ("soldiers.push(s);u.troops.push(s);", """if(opt.cohesion){
    // 初期の歩幅と横の間合いには個人差がある。戦闘の乱数列は進めない。
    const mix=Math.imul(s.id+1,0x9e3779b1);
    const hash=Math.imul(mix^(mix>>>16),0x85ebca6b)>>>0;
    s.spacingBias=5*((hash>>>16)/65535-.5);
    s.lateralBias=4.4*((hash&65535)/65535-.5);
   }
   soldiers.push(s);u.troops.push(s);"""),
    # 大きな戦場はほとんどが空きマス。前回兵がいたマスだけを空にする。
    ("function build(){for(const g of grid)g.length=0;for(const s of soldiers)if(s.st<3)grid[key(s.x,s.y)].push(s)}",
     """const occupied=[];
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
 }"""),
    # シナリオの命令も通常AIと同じ頻度で、自動操作中の隊だけに出す。
    ("   if(u.waitUntil!=null&&u.releasedAt==null){",
     "   if(u.scenarioOrder?.())continue;\n   if(u.waitUntil!=null&&u.releasedAt==null){"),
    ("if(!ai[u.side]||!u.stats.good||", "if(!ai[u.side])continue;\n   if(u.mountedHome&&u.stats.n&&regroupMountedUnit(u,time,order,W,H))continue;\n   if(!u.stats.good||"),
    ("   } else if(u.type==='horse'&&u.reset?.stage==='move'&&danger){",
     """   } else if(u.retiring){
    tx=s.x+100*u.retiring[0];ty=s.y+100*u.retiring[1];
   } else if(u.type==='horse'&&u.reset?.stage==='move'&&danger){"""),
    ("  return u;", "  if(opt.cohesion&&type==='horse')u.mountedHome={x,y};\n  return u;"),
    ("y:clip(y,12,H-12)", "y:clip(y,opt.bankY==null?12:bankAt(x,opt.bankY)+3,H-12)"),
    ("function setAI(side,on){ai[side]=!!on}", """function setAI(side,on){
  ai[side]=!!on;
  if(!on)for(const u of units)if(u.side===side&&u.mountedHome){u.retiring=null;u.mountedAssembly=null;}
 }"""),
    # 後ずさりする移動命令は正面を保ったまま、通常の速さで持ち場を移す。
    ("delta=Math.atan2(Math.sin(a-u.a),Math.cos(a-u.a));",
     "facing=c.facing??a, delta=Math.atan2(Math.sin(facing-u.a),Math.cos(facing-u.a));"),
]
def replace_once(source, a, b):
    n = source.count(a)
    if n != 1:
        sys.exit(f'patch not found exactly once ({n}): {a[:60]}')
    return source.replace(a, b)

for a, b in PATCHES:
    body = replace_once(body, a, b)

# 主走査は円内の兵を元のセル順で読む。元のコールバックの戦闘判定をそのまま使う。
opening = '   near(s,29,o=>{\n    const x=o.x-s.x,y=o.y-s.y,d=x*x+y*y;\n'
start = body.index(opening)
end = body.index('\n   });', start)
inner = body[start + len(opening):end]
if 'return' in inner:
    sys.exit('近傍走査の早期returnを確認すること')
# 不変の属性と刻み先頭の士気・支援力を連続メモリから読む。逃走・復帰は元の兵の最新値を見る。
inner = inner.replace('o.side===s.side', 'sensing.side[q]===s.side').replace('o.u===s.u', 'sensing.unit[q]===s.u')
inner = inner.replace('o.m0-s.m0', 'sensing.mood[q]-selfMood').replace('enemyMood+=w*o.m0', 'enemyMood+=w*sensing.mood[q]')
inner = inner.replace('o.engaged0){coverForce+=(1-Math.sqrt(d)/24)*(.16+.51*o.e0+.33*o.m0)', 'sensing.cover[q]){coverForce+=(1-Math.sqrt(d)/24)*sensing.cover[q]')
inner = inner.replace('if(d<23*23){if(o.st===2)', 'if(s.st===2&&d<23*23){if(o.st===2)')
inner = inner.replace('if(o.st===2)panic++;', '\n       if(s.mountedFlight&&o.u===s.u&&!o.leavingField)horseFriends++;\n       if(o.st===2)panic++;')
inner = inner.replace('if(sensing.side[q]===s.side){', "if(sensing.side[q]===s.side){\n      if(s.mountedFlight&&o.type==='foot'&&o.st<2)footAvoid+=avoidFoot(s.mountedFlight,s,units[o.u],x,y);\n      ")
body = body[:start] + """   const selfX=s.x,selfY=s.y,selfMood=s.m0;
   const left=Math.max(0,Math.floor((selfX-29)/C)),right=Math.min(cols,Math.floor((selfX+29)/C)+1);
   const firstRow=Math.max(0,Math.floor((selfY-29)/C))*cols;
   const endRow=Math.min(count,(Math.floor((selfY+29)/C)+1)*cols);
   for(let row=firstRow;row<endRow;row+=cols){
    for(let q=sensing.start[row+left],end=sensing.start[row+right];q<end;q++){
     const x=sensing.x[q]-selfX,y=sensing.y[q]-selfY,d=x*x+y*y;
     if(d>29*29)continue;
     const o=sensing.members[q];
     if(o===s)continue;
""" + '\n'.join(' ' + line for line in inner.splitlines()) + '\n    }\n   }' + body[end+7:]

body = replace_once(body, ' const occupied=[];', ' const sensing=new SensingGrid(count),crowd=new CrowdGrid(cols,count,C);\n const occupied=[];')
body = replace_once(body, '  build();\n  if(Math.round(time*30)%4', '  build();\n  sensing.rebuild(grid,soldiers.length);\n  if(Math.round(time*30)%4')
body = replace_once(body, 's.creditHit=0;}', '''s.creditHit=0;
   if(s.st<3){
    const q=sensing.slot[s.id];
    sensing.mood[q]=s.m0;sensing.cover[q]=s.engaged0 ? .16+.51*s.e0+.33*s.m0 : 0;
   }
  }''')
# 同期呼び出しは従来通り。大規模野戦のWorkerだけが集計の完了を待って残りの刻みに進む。
body = replace_once(body, ' function step(){', ' let routeValues=new Float64Array(0);\n function step(pool){')
body = replace_once(body, '  if(Math.round(time*30)%4===0)routeLocal();', """  if(Math.round(time*30)%4===0){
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
 function advanceSoldiers(){""")
original_crowd = """  for(let p=0;p<3;p++){
   build();
   for(const s of soldiers)if(s.st<3)near(s,6,o=>{
    if(o.id<=s.id)return;
    const x=o.x-s.x,y=o.y-s.y,d=x*x+y*y,m=(s.type==='horse'||o.type==='horse')?5.45:4.35;
    if(d>=m*m)return;
    const l=Math.sqrt(d);if(l<.0001){s.x=clip(s.x-.29,2,W-2);o.x=clip(o.x+.29,2,W-2);return;}
    const k=(m-l)*.50/l;
    s.x=clip(s.x-x*k,2,W-2);s.y=clip(s.y-y*k,2,H-2);o.x=clip(o.x+x*k,2,W-2);o.y=clip(o.y+y*k,2,H-2);
   });
  }"""
if body.count(original_crowd) != 1:
    sys.exit('押し合いの原式が変更された。fieldgrid.js の倍精度計算と照合すること')
body = body.replace(original_crowd, '''  crowd.resolve(soldiers,W,H);
  if(opt.bankY!=null)for(const s of soldiers)if(s.st<3&&s.y<opt.bankY+20){
   s.y=Math.max(s.y,bankAt(s.x,opt.bankY)+2);
  }''')

head = ('// 戦線実験室 V6（../BATTLE_LAB_DOT_V6.html）の battle() の写し。tools/make_labcore.py で作る。手で編集しない。\n'
        '// 国マップ用の配置・待機・死傷倍率などの差分は make_labcore.py の PATCHES を参照。\n')
imports = "import { updateCohesion, abandonsField, rally, pushFront, frontEffort, moraleEdge, injuryFactor, seesRelief, visibleMorale } from './fieldcohesion.js';\n"
imports += "import { arrangeRearRelief, reliefOffset } from './fieldrelief.js';\n"
imports += "import { startMountedFlight, settleMounted, regroupMountedUnit, avoidFoot } from './fieldcavalry.js';\n"
imports += "import { bankAt } from './fieldriver.js';\n"
imports += "import { SensingGrid, CrowdGrid } from './fieldgrid.js';\n"
imports += "import { ROUTE_VALUES, routeSnapshot, sampleRoute } from './fieldroute.js';\n"
open(OUT, 'w', encoding='utf-8').write(head + imports + 'export ' + body + '\n')
print('wrote', OUT, len(body), 'chars')
