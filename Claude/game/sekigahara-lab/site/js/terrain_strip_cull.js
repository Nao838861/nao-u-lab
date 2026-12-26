// Skip only whole prefix/suffix strips of the original near-terrain index buffer.
// The world positions and triangulation are unchanged; a small extra box pad covers float rounding.
export function makeTerrainStripCull(dem, dw, dh, rows, sx, sz) {
  const clamp = (i, n) => Math.min(n - 1, Math.max(0, i));
  const floorI = (x, size, count, lim) => clamp(Math.floor((x / size + .5) * (count - 1)) - 2, lim);
  const ceilI = (x, size, count, lim) => clamp(Math.ceil((x / size + .5) * (count - 1)) + 2, lim);
  const B = 12, pad = .25;
  return (p, fr) => {
    const g = p.grid, s = p.step, n = p.n, half = n*s*.5;
    if (!p.stripData || p.stripX !== g.x || p.stripZ !== g.y) {
      p.stripX = g.x; p.stripZ = g.y;
      const D = p.stripData ??= new Float32Array(Math.ceil(n/B)*2);
      const l = floorI(g.x-half,sx,dw,dw), r = ceilI(g.x+half,sx,dw,dw);
      for(let j=0,k=0;j<n;j+=B,k+=2){
        const a=floorI(g.y-half+j*s,sz,dh,rows), b=ceilI(g.y-half+Math.min(n,j+B)*s,sz,dh,rows);
        let lo=Infinity,hi=-Infinity;
        for(let y=a;y<=b;y++)for(let x=l;x<=r;x++){const v=dem[y*dw+x]; if(v<lo)lo=v; if(v>hi)hi=v;}
        // Bilinear DEM stays between its contributing texels. relief() contributes at most
        // 0.34 m for levees, -1.15 m for rivers, and [-1.10,+0.84] m for earthworks.
        D[k]=lo-8; D[k+1]=hi+8;
      }
    }
    const x1=g.x+half+pad,x0=g.x-half-pad,z0=g.y-half;
    let first=n,end=0;
    for(let j=0,k=0;j<n;j+=B,k+=2){
      const e=Math.min(n,j+B), zl=z0+j*s-pad,zh=z0+e*s+pad;let inView=true;
      for (const plane of fr.planes) {
        const t=plane.normal;
        if(t.x*(t.x>0?x1:x0)+t.y*(t.y>0?p.stripData[k+1]:p.stripData[k])+t.z*(t.z>0?zh:zl)+plane.constant < -pad){ inView=false; break; }
      }
      if(inView){ if(first===n)first=j;end=e; }
    }
    p.m.geometry.setDrawRange(first===n?0:first*n*6,Math.max(0,end-first)*n*6);
  };
}
