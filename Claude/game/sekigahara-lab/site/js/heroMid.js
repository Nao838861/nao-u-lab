// Precomputed index-only LODs. All visible material, morph and skin vertex streams are shared.
import {MeshoptDecoder as decoder} from './heroMidDecoder.js';
import rows from './heroMidMeta.js';
import {BufferAttribute} from 'three';
let binary;
export async function loadHeroMids() {
  try { if (!decoder.supported) return null; await decoder.ready;
    binary ??= fetch(new URL('../data/hero-mid.lod',import.meta.url)).then(r=>{if(!r.ok)throw Error('hero-mid: '+r.status);return r.arrayBuffer()});return new Uint8Array(await binary);
  } catch(e) { console.warn('Optional hero LOD pack unavailable; using original geometry.',e);return null }
}
export function heroIndices(pack,t,g) {
  const row=rows[t]; if(!pack||!row||g.attributes.position.count!==row.n||g.index.count!==row.tri*3)return [];
  const a=g.index.array; let h=2166136261; for(let i=0;i<a.length;i++)h=Math.imul(h^a[i],16777619)>>>0;
  if(h!==row.ixh)return [];
  try { return row.variants.map(v=>{if(v.offset+v.size>pack.length)throw Error('short pack');const out=new (row.n<=65535?Uint16Array:Uint32Array)(v.tri*3);decoder.decodeIndexBuffer(new Uint8Array(out.buffer),out.length,out.BYTES_PER_ELEMENT,pack.subarray(v.offset,v.offset+v.size));for(let i=0;i<out.length;i++)if(out[i]>=row.n)throw Error('LOD index outside vertex stream');return new BufferAttribute(out,1);}); }
  catch(e){console.warn('Invalid hero LOD index range; using original geometry.',e);return []}
}
// actor body height in physical render-target pixels; 5% stateful guard at each transition.
const TABLES={
 balanced:{cuts:[280,140],levels:[0,1,2]}, // Original A/B reference
 fastFoot:{cuts:[860,460,240,128],levels:[0,2,3,4,5]},
 fastHorse:{cuts:[960,540,300,145],levels:[0,1,2,3,4]},
 stressFoot:{cuts:[1250,510,240],levels:[0,3,4,5]},
 stressHorse:{cuts:[1250,620,300,135],levels:[0,2,3,4,5]}
};
export function heroBand(px,prev=-1,preset='fast',mounted=false,height=1080,rank=0,visible=0){
 if(preset==='crowd4k'){
   // Keep apparent-size thresholds independent of pixel density. Crowd budget protects the few largest nearby actors.
   const npx=px*Math.min(1,1080/Math.max(1,height)), n=heroBand(npx,prev,'fast',mounted);
   if(visible<12) return n;
   // On dense cuts, reserve the full mesh for the nearest one; decimate the other actors even when projected bounds overlap the lens.
   const floor=rank===0?0:rank<3?(mounted?1:2):rank<8?(mounted?2:3):rank<18?(mounted?3:4):(mounted?4:5);
   return Math.max(n,floor);
 }
 const p=preset==='balanced'?TABLES.balanced:preset==='stress'?(mounted?TABLES.stressHorse:TABLES.stressFoot):(mounted?TABLES.fastHorse:TABLES.fastFoot);
 const k=p.levels.indexOf(prev);if(k>=0&&(k===0||px<p.cuts[k-1]*1.05)&&(k===p.cuts.length||px>=p.cuts[k]*.95))return prev;
 for(let i=0;i<p.cuts.length;i++)if(px>=p.cuts[i])return p.levels[i];return p.levels[p.cuts.length];
}
