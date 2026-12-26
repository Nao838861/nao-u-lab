// Clip only whole prefix/suffix rows of a static indexed heightfield; never remesh, reorder, upload, or split draws.
export function staticTerrainRows(g, dw) {
 const a=g.attributes.position, h=a.count/dw, w=dw-1, n=h-1, src=g.index;
 if (!Number.isInteger(h)||!src||src.count!==w*n*6) return ()=>{};
 const V=a.array;const stride=6*w;
 // Validate row-grouped index layout once; future different topology must fall back rather than clip.
 for(let z=0,k=0;z<n;z++)for(let j=0;j<stride;j++){const i=src.array[k++];if(i<z*dw||i>=(z+2)*dw)return ()=>{};}
 function make(x0,x1,y0,y1) {
  let children=null,lo=Infinity,hi=-Infinity,xb=Infinity,xe=-Infinity,zb=Infinity,ze=-Infinity;
  if(x1-x0>24||y1-y0>16){
   const alongX=(x1-x0)/24>(y1-y0)/16,m=alongX?((x0+x1)>>1):((y0+y1)>>1);
   children=alongX?[make(x0,m,y0,y1),make(m,x1,y0,y1)]:[make(x0,x1,y0,m),make(x0,x1,m,y1)];
   const [l,r]=children;xb=Math.min(l.xb,r.xb);xe=Math.max(l.xe,r.xe);lo=Math.min(l.lo,r.lo);hi=Math.max(l.hi,r.hi);zb=Math.min(l.zb,r.zb);ze=Math.max(l.ze,r.ze);
  }else{
   for(let y=y0;y<=y1;y++){let k=(y*dw+x0)*3;for(let x=x0;x<=x1;x++,k+=3){xb=Math.min(xb,V[k]);xe=Math.max(xe,V[k]);lo=Math.min(lo,V[k+1]);hi=Math.max(hi,V[k+1]);zb=Math.min(zb,V[k+2]);ze=Math.max(ze,V[k+2]);}}
   // TERR_VS shifts all static vertices down .9 m only for shadow passes; main pass uses original position.
   lo-=1.25;hi+=.35;xb-=.35;xe+=.35;zb-=.35;ze+=.35;
  }
  return {xb,xe,lo,hi,zb,ze,children,y0,y1};
 }
 const root=make(0,w,0,n);let planes=null,first=n,last=0;
 function walk(c,mask){
  if(c.y0>=first&&c.y1<=last)return;
  for(let j=0;j<6;j++){const bit=1<<j;if(!(mask&bit))continue;
    const {normal:u,constant:d}=planes[j],x=u.x>=0,y=u.y>=0,z=u.z>=0;
    if(u.x*(x?c.xe:c.xb)+u.y*(y?c.hi:c.lo)+u.z*(z?c.ze:c.zb)+d<-.125)return;
    if(u.x*(x?c.xb:c.xe)+u.y*(y?c.lo:c.hi)+u.z*(z?c.zb:c.ze)+d>.125)mask^=bit;
  }
  if(mask&&c.children){walk(c.children[0],mask);walk(c.children[1],mask);}
  else{first=Math.min(first,c.y0);last=Math.max(last,c.y1);}
 }
 return (fr,enable)=>{if(!enable){g.setDrawRange(0,src.count);return;}planes=fr.planes;first=n;last=0;walk(root,63);g.setDrawRange(first===n?0:first*stride,Math.max(0,last-first)*stride);};
}

