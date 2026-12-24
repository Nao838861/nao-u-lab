// 小合戦では全員の足元を持ち、同じ兵を停止・交代・再生の間も追う。
export const Footsteps = (() => {
  const interval = 0.2, maxSpeed = 1.4, frames = 10, cell = 2.4;
  function noise(id, salt) {
    const mixed = Math.imul((id + 1) ^ salt, 1597334677);
    return ((mixed ^ (mixed >>> 15)) >>> 0) / 4294967296;
  }
  function create(groups) {
    return groups.map(g => {
      const forward = g.side === 'W' ? -1 : 1;
      const files = g.slot < 4 ? 10 : g.type === 'kiba' ? 6 : 8;
      const spacing = g.slot < 4 ? 1.5 : g.width / files;
      const men = Array.from({length:40}, (_,slot) => {
        const id = g.id*40 + slot, rank = Math.floor(slot/files);
        const lx = (slot%files - (files-1)/2)*spacing + (noise(id,7)-0.5)*0.19;
        const lz = forward*((Math.ceil(40/files)-1)/2-rank)*1.55 + (noise(id,13)-0.5)*0.18;
        const x = g.x+lx, z = g.z+lz;
        const trail = new Float64Array((frames+1)*2);
        for (let f=0; f<=frames; f++) { trail[f*2]=x; trail[f*2+1]=z; }
        const turn=new Float64Array(frames+1).fill(g.yaw);
        const gait=new Float64Array(frames+1).fill(noise(id,31));
        return { id, side:g.side, slot, rank, lx, lz, x, z, trail, turn, gait, speed:1.02+0.38*noise(id,43),
          lag:0.25+0.13*rank+0.3*noise(id,181), distance:0 };
      });
      // 先に欠ける席を前列寄りに散らし、生き残った兵には同じIDを使う。
      return men.sort((a,b) => (b.rank-a.rank)*0.35 + noise(b.id,71)-noise(a.id,71));
    });
  }
  // 座標はこの更新の冒頭で読んだ値に統一する。列の走査順で譲り合いが変わらない。
  function advance(companies, groups, heightAt) {
    for (let f=1; f<=frames; f++) {
      const buckets = new Map(), alpha=f/frames;
      for (const g of groups) {
        if (g.phase === 'away') continue;
        const men = companies[g.id];
        for (let j=0; j<g.n; j++) {
          const p=men[j], key=Math.floor(p.x/cell)+4096*Math.floor(p.z/cell);
          let bucket=buckets.get(key);
          if (!bucket) buckets.set(key,bucket=[]);
          bucket.push(p);
        }
      }
      for (const g of groups) {
        if (g.phase === 'away') continue;
        const men=companies[g.id];
        for (let j=0;j<g.n;j++) {
          const p=men[j], cx=g.px+(g.x-g.px)*alpha, cz=g.pz+(g.z-g.pz)*alpha;
          let dx=cx+p.lx-p.x, dz=cz+p.lz-p.z;
          let enemy=null, nearest=cell*cell, avoidX=0, avoidZ=0;
          const key=Math.floor(p.x/cell)+4096*Math.floor(p.z/cell);
          for (let z=-1;z<=1;z++) for (let x=-1;x<=1;x++) {
            const bucket=buckets.get(key+4096*z+x);
            if (!bucket) continue;
            for (const other of bucket) {
              if (p===other) continue;
              const ex=other.x-p.x, ez=other.z-p.z, d2=ex*ex+ez*ez;
              if (other.side!==p.side && d2<nearest) {enemy=other;nearest=d2;}
              if (d2<0.95*0.95 && d2>1e-8) {
                const d=Math.sqrt(d2), k=(0.95-d)/d;
                avoidX-=ex*k; avoidZ-=ez*k;
              }
            }
          }
          if (enemy && g.type==='yari' && !['fall','rout','rally'].includes(g.phase)) {
            const d=Math.sqrt(nearest)||0.001;
            const reach=1.35+0.45*noise(p.id,19);
            dx=0.20*dx+(enemy.x-p.x)*(d-reach)/d;
            dz=0.20*dz+(enemy.z-p.z)*(d-reach)/d;
          }
          dx=dx/(0.36+p.lag)+avoidX*3;
          dz=dz/(0.36+p.lag)+avoidZ*3;
          const length=Math.hypot(dx,dz), k=interval*Math.min(1,p.speed/(length||1));
          let mx=dx*k, mz=dz*k;
          // 緩やかな起伏でも地表の歩幅を使う。急な傾斜・折れ目では一歩を二分して再評価する。
          const y=heightAt(p.x,p.z);
          let travel=Math.hypot(mx,mz,heightAt(p.x+mx,p.z+mz)-y);
          while (travel>maxSpeed*interval+1e-10) {
            mx*=0.5; mz*=0.5; travel=Math.hypot(mx,mz,heightAt(p.x+mx,p.z+mz)-y);
          }
          p.trail[2*f]=p.x+mx; p.trail[2*f+1]=p.z+mz;
          if (f===1) { p.trail[0]=p.x; p.trail[1]=p.z; }
          if (f===1) { p.turn[0]=p.turn[frames]; p.gait[0]=p.gait[frames]; }
          const prev=p.turn[f-1];
          const heading=enemy && g.phase==='contact'?Math.atan2(enemy.x-p.x,enemy.z-p.z):
            travel>0.025?Math.atan2(mx,mz):prev;
          const angle=Math.atan2(Math.sin(heading-prev),Math.cos(heading-prev));
          p.turn[f]=prev+Math.max(-0.30,Math.min(0.30,angle));
          p.gait[f]=p.gait[f-1]+travel*5.2;
          p.distance+=travel;
        }
      }
      for (const g of groups) {
        if (g.phase==='away') continue;
        for (let j=0;j<g.n;j++) {
          const p=companies[g.id][j]; p.x=p.trail[2*f]; p.z=p.trail[2*f+1];
        }
      }
    }
  }
  // 本戦の備の持ち場。描画密度が変わってもIDと列・兵間を保つ。
  function seat(g, i) {
    // 互いに素な歩幅で席を巡り、損耗後に一列ごと消えるのを防ぐ。
    let stride=Math.floor(g.cap*0.62);
    while (stride>1) {
      let a=g.cap,b=stride;
      while (b) { const rem=a%b; a=b; b=rem; }
      if (a===1) break;
      stride--;
    }
    const slot=(i*stride+Math.floor(g.cap/2))%g.cap;
    const [x,z]=g.formation[slot];
    return {x:x+(noise(i,g.id+17)-0.5)*0.20, z:z+(noise(i,g.id+91)-0.5)*0.22,
      lag:0.18+Math.max(0,-z)*0.08, seed:noise(i,g.id+39)};
  }
  function field(groups) {
    let count=0;
    const detail=[];
    for (const g of groups) {
      if (!g.company.unit.individualSteps) continue;
      g.firstFoot=count; count+=g.cap;
      detail.push({g, seats:Array.from({length:g.cap},(_,i)=>seat(g,i)), settled:false});
    }
    const paths=new Float32Array(Math.max(256,Math.ceil(count/256)*256)*4);
    for (const {g,seats} of detail) {
      const cs=Math.cos(g.rankYaw), sn=Math.sin(g.rankYaw);
      seats.forEach((p,i)=>{
        const k=4*(g.firstFoot+i);
        paths[k]=paths[k+2]=g.x+cs*p.x+sn*p.z;
        paths[k+1]=paths[k+3]=g.z-sn*p.x+cs*p.z;
      });
    }
    return {paths,detail,groups};
  }
  function stepField(field, seconds, ground) {
    const paths=field.paths;
    for (const entry of field.detail) {
      const {g,seats}=entry;
      if (!g.n || g.company.unit.routView) continue;
      const contact=g.phase==='contact', moved=g.x!==g.px || g.z!==g.pz || g.rankYaw!==g.prevRankYaw;
      if (entry.settled && !moved && !contact) continue;
      const cs=Math.cos(g.rankYaw), sn=Math.sin(g.rankYaw);
      const enemy=contact?field.groups[g.contactWith]:null;
      let settled=!moved && !contact;
      for (let i=0;i<g.n;i++) {
        const p=seats[i], k=4*(g.firstFoot+i);
        const x=paths[k]=paths[k+2], z=paths[k+1]=paths[k+3];
        let dx=g.x+cs*p.x+sn*p.z-x, dz=g.z-sn*p.x+cs*p.z-z;
        if (enemy && enemy.n && g.role==='yari') {
          // 相手の組に近い縁だけ列を離れる。既に空いた相手の席も対象から外す。
          let ex=enemy.x-x, ez=enemy.z-z;
          if (ex*ex+ez*ez<140 && enemy.firstFoot!==undefined) {
            let best=36;
            for (let j=0;j<enemy.n;j++) {
              const at=4*(enemy.firstFoot+j), ax=paths[at+2]-x, az=paths[at+3]-z;
              const d2=ax*ax+az*az;
              if (d2<best) {best=d2; ex=ax; ez=az;}
            }
            if (best<36) {
              const d=Math.sqrt(best)||0.01, k=Math.max(-0.8,Math.min(1.5,d-1.6-p.seed*0.4))/d;
              dx=0.55*dx+ex*k; dz=0.55*dz+ez*k;
            }
          }
        }
        const square=dx*dx+dz*dz;
        if (square<0.002*0.002) continue;
        const dist=Math.sqrt(square);
        settled=false;
        const pace=1.08+0.32*p.seed;
        const response=seconds/(seconds+0.12+p.lag+p.seed*0.28);
        let f=Math.min(response,pace*seconds/dist);
        if (!moved && !contact && dist<0.20) f=1;
        const y=ground(x,z);
        // 中点を通る二つの斜面に沿った道のりを測る。
        for (;;) {
          const mx=dx*f, mz=dz*f, mid=ground(x+mx/2,z+mz/2), end=ground(x+mx,z+mz);
          const half=dist*f/2;
          const h2=half*half, rise=mid-y, rest=end-mid;
          const travel=Math.sqrt(h2+rise*rise)+Math.sqrt(h2+rest*rest);
          if (travel<=maxSpeed*seconds) break;
          f*=Math.min(0.95,maxSpeed*seconds/travel);
        }
        paths[k+2]=x+dx*f; paths[k+3]=z+dz*f;
      }
      entry.settled=settled;
    }
  }
  return { create, advance, interval, frames, maxSpeed, seat, field, stepField };
})();
