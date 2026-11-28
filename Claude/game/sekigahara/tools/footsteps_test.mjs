import assert from 'node:assert/strict';
import { Skirmish } from '../js/skirmish.js';
import { Footsteps } from '../js/footsteps.js';
import { createSim, prepare } from '../js/sim.js';
import { UNITS } from '../js/units.js';
import { PARAMS } from '../js/scenario.js';

const slope = (x,z) => x*0.18 + Math.sin(z/6)*1.6;
function trial() {
  const s=Skirmish.create(), people=Footsteps.create(s.groups);
  let peak=0, contactTicks=0, unequalSteps=0;
  while (!s.finished) {
    Skirmish.step(s);
    Footsteps.advance(people,s.groups,slope);
    for (const g of s.groups) {
      if (g.phase==='away') continue;
      const steps=[];
      for (const p of people[g.id].slice(0,g.n)) {
        for (let f=0;f<Footsteps.frames;f++) {
          const k=2*f, path=p.trail;
          const dx=path[k+2]-path[k], dz=path[k+3]-path[k+1];
          const dy=slope(path[k+2],path[k+3])-slope(path[k],path[k+1]);
          const speed=Math.hypot(dx,dy,dz)/Footsteps.interval;
          peak=Math.max(peak,speed);
          assert.ok(speed<=Footsteps.maxSpeed+1e-7);
        }
        steps.push(Math.hypot(p.x-p.trail[0],p.z-p.trail[1]));
        if (g.id===8 && s.t<=24) assert.equal(p.distance,0,'後方旗本は動かない');
      }
      if (g.id===0 && g.contacts.length && s.t<=30) {
        contactTicks++;
        if (Math.max(...steps)-Math.min(...steps)>0.1) unequalSteps++;
      }
    }
  }
  assert.ok(contactTicks>2 && unequalSteps>2,'同じ組の歩幅が接触側から分かれる');
  return {peak, unequalSteps, final:people.flat().map(p=>[p.id,p.x,p.z,p.distance])};
}
const result=trial();
assert.deepEqual(result,trial(),'同じ時刻と命令で個人の軌跡を再現');
console.log('800人・全経過の最大歩速',result.peak.toFixed(3),'m/s、左先手の歩幅が分かれた刻み',result.unequalSteps);

const s=prepare(createSim(UNITS.filter(u=>['ukita','fukushima'].includes(u.id)),()=>[0,0],PARAMS,{hx:4000,hz:4000}));
const field=Footsteps.field(s.cohorts);
assert.equal(field.detail.reduce((n,e)=>n+e.g.cap,0),23000);
const g=s.byId.fukushima.cohorts[0], start=g.firstFoot*4;
const idle=field.paths.slice();
Footsteps.stepField(field,2,slope);
assert.deepEqual(field.paths,idle);
g.x+=20; g.rankYaw+=Math.PI*0.75;
Footsteps.stepField(field,2,slope);
for(let k=start;k<start+4*g.cap;k+=4) {
  const [x,z,tx,tz]=field.paths.subarray(k,k+4);
  assert.ok(Math.hypot(tx-x,tz-z,slope(tx,tz)-slope(x,z))<=2.8003);
}
assert.deepEqual(field.paths.slice(start+4*g.cap),idle.slice(start+4*g.cap),'離れている兵は旋回に追随しない');
console.log('宇喜多六隊と福島・23,000人の固定席、旋回端の歩幅、非接触列の静止');
