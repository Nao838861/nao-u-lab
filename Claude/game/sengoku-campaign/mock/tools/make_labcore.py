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
    (":{},profiles[side]);", ":{},profiles[side],prof);"),
    # 4. 逃げる方向。野戦では戦場の端に達すると離脱。個別指定がある場合は時間でも打ち切る。
    (" const shots=[],", " const escapeAfter=opt.escapeAfter??(opt.cohesion?Infinity:25);\n const nerveWearScale=opt.cohesion ? .5 : 1;\n const shots=[],"),
    ("let fx=s.side?1:-1,fy=s.scatter*.31;", "const rv=units[s.u].retreat;let fx=rv?rv[0]:(s.side?1:-1),fy=(rv?rv[1]:0)+s.scatter*.31;"),
    ("if(s.st===2&&(s.side?s.x>W-91:s.x<91)){",
     "if(s.st===2&&(units[s.u].retreat?(s.flee>escapeAfter||s.x<91||s.x>W-91||s.y<40||s.y>H-40):(s.side?s.x>W-91:s.x<91))){"),
    # 5. 待つ隊（u.stay）は、敵と触れるまで自分から攻めに出ない
    ("if(!ai[u.side]||!u.stats.good)continue;", "if(!ai[u.side]||!u.stats.good||(u.stay&&u.stats.ties===0))continue;"),
    # 6. 外から隊を足すための spawn と、出来事の note を返す
    ("return {W,H,units,soldiers,", "return {spawn,note,refresh:aggregate,W,H,units,soldiers,"),
    # 大きな隊の対照実験。実験室9状況の既定値は原作と同じ。
    ("function note(msg){log.unshift({time,msg});", "function note(msg,at){log.unshift({time,msg,at});"),
    ("seed=13057,", "seed=opt.seed??13057,"),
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
     fall++;continue;
    }"""),
    ("if(good){u.ax=x/good;", """u.flightX=runners?flightX/runners:null;
   u.flightY=runners?flightY/runners:null;
   if(good){u.ax=x/good;"""),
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
    # 歩兵の押し合い。同じ時点の近傍から後列の支えと直前の勢いを集める。
    ("let pulse=s.exchange||0, mass=1", """const front=opt.cohesion&&s.type==='foot'&&s.inContact;
   const heading=units[s.u].a, nx=front?Math.cos(heading):0, ny=front?Math.sin(heading):0;
   let backing=0, momentum=0;
   let pulse=s.exchange||0, mass=1"""),
    ("let backing=0, momentum=0;", """let backing=0, momentum=0;
   const follow=opt.cohesion&&!s.inContact;
   const fx=follow?Math.cos(heading):0,fy=follow?Math.sin(heading):0;
   let nearestAhead=14,sideOfLeader=0;
   let ownMoodSum=opt.cohesion?visibleMorale(s):0, foeMoodSum=0, foeMass=0, foeFlight=0, ownFlight=0;"""),
    ("if(o.side!==s.side)return;\n    const w=(1-Math.hypot(o.x-s.x,o.y-s.y)/27)", """if(o.side!==s.side){
     if(opt.cohesion){
      const w=1-Math.hypot(o.x-s.x,o.y-s.y)/27;
      if(w>0){
       foeMass+=w;foeMoodSum+=w*visibleMorale(o);
       if(o.st===2&&!o.regrouping)foeFlight+=w;
      }
     }
     return;
    }
    const w=(1-Math.hypot(o.x-s.x,o.y-s.y)/27)"""),
    ("mass+=w;\n    if(o.st===2)", """mass+=w;
    if(follow){
     const dx=o.x-s.x,dy=o.y-s.y,ahead=dx*fx+dy*fy;
     const side=dy*fx-dx*fy;
     if(o.u===s.u&&o.st<2&&ahead>1&&ahead<nearestAhead&&Math.abs(side)<3.6){
      nearestAhead=ahead;sideOfLeader=side;
     }
    }
    if(opt.cohesion){
     ownMoodSum+=w*visibleMorale(o);
     if(o.st===2&&!o.regrouping)ownFlight+=w;
    }
    if(o.st===2)"""),
    ("s.localResult=Math.tanh", """if(follow){
    const gap=nearestAhead<14?nearestAhead-(s.type==='horse'?8.5:6.7):0;
    const adjust=gap<-.8?gap+.8:Math.max(0,gap-1.5);
    s.rankPressure+=(clip(adjust,-4,4)-s.rankPressure)*.38;
    const giveWay=adjust<0?-Math.sign(sideOfLeader)*Math.min(1.5,-adjust*.5):0;
    s.yieldSide+=(giveWay-s.yieldSide)*.38;
   }
   if(opt.cohesion){
    const edge=moraleEdge(ownMoodSum/mass,foeMoodSum,foeMass,ownFlight,foeFlight);
    const response=foeMass > 0 ? .23 : .06;
    s.moraleEdge+=(edge-s.moraleEdge)*response;
   }
   s.localResult=Math.tanh"""),
    ("pulse+=(o.exchange||0)*w;", """pulse+=(o.exchange||0)*w;
    if(front&&!o.withdraw){
     const behind=(s.x-o.x)*nx+(s.y-o.y)*ny;
     backing+=w*clip(behind/8,0,1)*(.25+.45*o.energy+.30*o.nerve);
     momentum+=w*o.pushSpeed;
    }"""),
    ("s.localFlight=flow/mass;", """if(front)s.frontForce=.45*s.energy+.30*s.nerve+.25*s.m+.18*Math.min(5,backing)
     +.85*s.localResult+.13*momentum/mass;
   s.localFlight=flow/mass;"""),
    ("const load=.087*pace*pace+", "const load=(opt.cohesion?.009*Math.max(0,s.pushSpeed):0)+.087*pace*pace+"),
    ("s.vy=(d?dy/d*mv:0)+clip(sepY*20,-32,32);", """s.vy=(d?dy/d*mv:0)+clip(sepY*20,-32,32);
   if(opt.cohesion&&s.type==='foot'){
    const push=pushFront(s,u,danger?enemy:null,danger?units[enemy.u]:null,dt,time);
    s.vx+=ca*push;s.vy+=sa*push;
   }"""),
    ("s.inContact=!!danger;", """s.inContact=!!danger;
   if(opt.cohesion){
    s.contactUnit=danger?enemy.u:null;s.wave=underWave(s,u,time);
    if(s.st===2)s.returnedToLine=false;
    if(danger&&s.returnedToLine){s.returnedToLine=false;u.reengaged=(u.reengaged||0)+1;}
   }"""),
    # 同じ近傍走査で、壊走兵を受け入れられる別部隊の兵を数える。
    ("friends=0, panic=0", "friends=0, hosts=0, hostUnit=null, panic=0"),
    ("if(o.st===2)panic++;else friends++", """if(o.st===2)panic++;else {
      friends++;
      if(s.st===2&&u.breakWave&&o.u!==s.u&&!o.withdraw&&o.m0>.48&&o.nerve>.30){
       const host=units[o.u];
       if(!host.breakWave&&host.stats.good>host.stats.n*.55){hosts++;hostUnit=host;}
      }
     }"""),
    ("s.safe=pressure?0:s.safe+dt;", """s.safe=pressure?0:s.safe+dt;
    if(opt.cohesion){
     if(pressure){s.rallyPoint=null;s.nearShelter=false;}
     rally(s,u,friends,pressure>0,dt,hosts);
     if(s.st===1&&u.breakWave&&hostUnit&&!u.breakWave.host){
      u.breakWave.host=hostUnit.name;note(u.name+'の兵が'+hostUnit.name+'のそばで再集結を始めた',[s.x,s.y]);
     }
    }"""),
    ("ty=s.y+fy*100;speed*=1.17;", """ty=s.y+fy*100;speed*=1.17;
    s.regrouping=s.rallying||!!s.rallyPoint;
    if(s.rallying){tx=s.x;ty=s.y;}
    else if(s.regrouping){tx=s.rallyPoint.x;ty=s.rallyPoint.y;}
    else if(s.safe>.35&&s.nearShelter)speed*=.45;"""),
    ("s.nerve=0;s.st=2;s.safe=0;", "s.nerve=0;s.st=2;s.rallyPoint=null;s.nearShelter=false;s.regrouping=false;s.safe=0;"),
    ("let dm=s.nearMorale+", """const fieldLoss=opt.cohesion?((danger||presence>.2)?(u.positionPressure||0)*.9:0)+(s.wave?.52:0):0;
    let dm=-fieldLoss+s.moraleEdge*.26+s.nearMorale+"""),
    ("s.canRecover=canSettle||favorable>.12&&adverse===0;", "s.canRecover=canSettle||favorable>.12&&adverse===0||s.moraleEdge>.08;"),
    ("if((s.m<.37||s.nerve<.04)&&(presence>.20||adverse>.26))", "if((s.m<.37||s.nerve<.04)&&(presence>.20||adverse>.26||s.wave))"),
    ("const wearing=low*low*(", "const wearing=low*low*((s.wave?1.4:0)+"),
    ("(healing-wearing)*dt", "(healing-wearing*nerveWearScale)*dt"),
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
]
for a, b in PATCHES:
    n = body.count(a)
    if n != 1:
        sys.exit(f'patch not found exactly once ({n}): {a[:60]}')
    body = body.replace(a, b)

head = ('// 戦線実験室 V6（../BATTLE_LAB_DOT_V6.html）の battle() の写し。tools/make_labcore.py で作る。手で編集しない。\n'
        '// 国マップ用の配置・待機・死傷倍率などの差分は make_labcore.py の PATCHES を参照。\n')
imports = "import { updateCohesion, underWave, rally, pushFront, visibleMorale, moraleEdge } from './fieldcohesion.js';\n"
imports += "import { arrangeRearRelief, reliefOffset } from './fieldrelief.js';\n"
open(OUT, 'w', encoding='utf-8').write(head + imports + 'export ' + body + '\n')
print('wrote', OUT, len(body), 'chars')
