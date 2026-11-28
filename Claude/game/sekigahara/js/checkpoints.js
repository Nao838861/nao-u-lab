// シーク中に通った戦況を同じページ内で再利用する。描画資源や固定の席を複製しない。
export const ReplayPoints = (() => {
  const interval=1800, limit=12*1024*1024;
  const skip=new Set(['listeners','emit','xz','bounds','retarget','onCohortLoss','footwork','fallen','byId']);
  const fixedUnit=new Set(['def','originalCohorts','def0x','def0z']);
  const fixedGroup=new Set(['formation']);
  function entities(s) {return [s,...s.units,...s.groups,...s.companies,...s.cohorts];}
  function schema(s) {
    const ids=entities(s), refs=new Map(ids.map((item,i)=>[item,i]));
    const fixed=new Map([[s,new Set([...skip,'units','groups','companies','cohorts'])]]);
    for (const u of [...s.units,...s.groups]) fixed.set(u,fixedUnit);
    for (const g of s.cohorts) fixed.set(g,fixedGroup);
    return {ids,refs,fixed};
  }
  function table(items, fixed) {
    // 同じ種類の実体のキーは一度だけ書く。存在しないキーと数値0を区別する。
    const keys=new Set();
    for (const item of items) for (const key of Object.keys(item)) {
      if (!fixed.get(item)?.has(key)) keys.add(key);
    }
    const columns=[...keys];
    return {columns, rows:items.map(item=>columns.map(k=>item[k]===null?{nil:true}:item[k]))};
  }
  function pack(s, visual) {
    const {refs,fixed}=schema(s);
    const tables=[[s],s.units,s.groups,s.companies,s.cohorts].map(items=>table(items,fixed));
    const data={tables, homes:s.units.map(u=>[u.def0x(),u.def0z()]),
      settled:s.footwork.detail.map(entry=>+entry.settled),
      fallen:s.fallen.map(f=>[f.x,f.z,f.yaw,f.color.getHex()]),visual};
    const text=JSON.stringify(data,(_,v)=>{
      if (refs.has(v)) return {ref:refs.get(v)};
      if (v instanceof Map) return {map:[...v]};
      if (v instanceof Set) return {set:[...v]};
      if (typeof v==='number' && !Number.isFinite(v)) return {number:String(v)};
      if (typeof v==='function') throw Error('未登録の関数を含む途中記録');
      return v;
    });
    const json=new TextEncoder().encode(text);
    return new Blob([new Uint32Array([json.byteLength]),json,s.footwork.paths]);
  }
  function unpack(buffer,s,makeColor) {
    const {ids,fixed}=schema(s);
    const length=new DataView(buffer).getUint32(0,true);
    const data=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)),(_,v)=>{
      if (v && typeof v==='object' && !Array.isArray(v)) {
        if (Object.hasOwn(v,'ref')) return ids[v.ref];
        if (Object.hasOwn(v,'map') && Array.isArray(v.map)) return new Map(v.map);
        if (Object.hasOwn(v,'set') && Array.isArray(v.set)) return new Set(v.set);
        if (Object.hasOwn(v,'number')) return Number(v.number);
      }
      return v;
    });
    const lists=[[s],s.units,s.groups,s.companies,s.cohorts];
    data.tables.forEach(({columns,rows},ti)=>rows.forEach((row,i)=>{
      const obj=lists[ti][i],keep=fixed.get(obj);
      for (const k of Object.keys(obj)) if (!keep?.has(k)) delete obj[k];
      row.forEach((v,j)=>{if(v!==null) obj[columns[j]]=v?.nil===true?null:v;});
    }));
    s.units.forEach((u,i)=>{const [x,z]=data.homes[i];u.def0x=()=>x;u.def0z=()=>z;});
    s.footwork.detail.forEach((entry,i)=>{entry.settled=!!data.settled[i];});
    new Uint8Array(s.footwork.paths.buffer).set(new Uint8Array(buffer,4+length));
    const colors=new Map();
    s.fallen=data.fallen.map(([x,z,yaw,hex])=>{
      if (!colors.has(hex)) colors.set(hex,makeColor(hex));
      return {x,z,yaw,color:colors.get(hex)};
    });
    return data.visual;
  }
  function cache() {
    const points=new Map();
    let key='',bytes=0;
    return {
      configure(opts) {
        const next=JSON.stringify(opts);
        if (next!==key) {points.clear();bytes=0;key=next;}
      },
      has(t) {return points.has(t);},
      save(t,raw) {
        if (raw.size>limit || points.has(t)) return;
        while (bytes+raw.size>limit) {const oldest=points.keys().next().value;bytes-=points.get(oldest).blob.size;points.delete(oldest);}
        const rec={t,blob:raw,zipped:false}; points.set(t,rec); bytes+=raw.size;
        if (typeof CompressionStream!=='undefined') {
          new Response(raw.stream().pipeThrough(new CompressionStream('gzip'))).blob().then(blob=>{
            if (points.get(t)!==rec || blob.size>=raw.size) return;
            bytes+=blob.size-raw.size;rec.blob=blob;rec.zipped=true;
          }).catch(()=>{}); // 圧縮できない場合も、容量上限内の生データを使える。
        }
      },
      nearest(t,after) {
        let best=after, rec=null;
        for (const [at,point] of points) if (at>best && at<=t) {best=at;rec=point;}
        return rec;
      },
      read(rec) {
        return rec.zipped?new Response(rec.blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():rec.blob.arrayBuffer();
      },
      get bytes() {return bytes;},
      get count() {return points.size;},
    };
  }
  // file:// 直開きにも対応するため、必要な一時点だけを通常のスクリプトとして読む。
  async function readFile(path) {
    const script=document.createElement('script');
    try {
      await new Promise((resolve,reject)=>{
        script.onload=resolve;script.onerror=()=>reject(Error(path));
        script.src=path;document.head.appendChild(script);
      });
      const chars=atob(script.dataset.point);
      const bytes=Uint8Array.from(chars,c=>c.charCodeAt(0));
      return await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    } finally {script.remove();}
  }
  return {interval,pack,unpack,cache,readFile};
})();
