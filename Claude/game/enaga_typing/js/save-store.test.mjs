import assert from 'node:assert/strict';
import {SaveStore, emptyDB, sharedConfig, sharedLink, newRoom, mergePlayers} from './save-store.mjs';
class Storage {m=new Map();getItem(k){return this.m.get(k)??null}setItem(k,v){this.m.set(k,v)}removeItem(k){this.m.delete(k)}}
let records=new Map(), network=true; const writes=[];
const fetcher=async (url,opts)=>{
  if(!network)throw new Error('offline');
  const record=records.get(url), etag=record?.etag??'"null"';
  if(opts.method==='GET') return Response.json(record?.data??null,{headers:{ETag:etag}});
  if(opts.headers['if-match']!==etag)return new Response('',{status:412});
  const data=JSON.parse(opts.body),tag='"'+data.revision+'"';records.set(url,{data,etag:tag});writes.push({url,data});
  return Response.json(data,{headers:{ETag:tag}});
};
const key='enaga_typing_v1',root='https://family-default-rtdb.firebaseio.com',room=newRoom(),config={root,room};
const old=emptyDB();old.players['こどもA']={enaga:123,plays:7,best:{'elem/see':{score:40,top:[]}},words:{cat:{n:3,m:{see:[1,1,1]}}}};
old.last.name='こどもA';
const local=new Storage();local.setItem(key,JSON.stringify(old));
const A=new SaveStore({key,storage:local,fetcher});await A.open();assert.deepEqual(A.data,old);
assert.equal(writes.length,0);
await A.create(config,A.localData());assert.equal(writes.length,1);
assert(!writes[0].url.includes(room));assert(!writes[0].data.payload.includes('こども'));
assert.equal(local.getItem(key),JSON.stringify(old));
assert.deepEqual(sharedConfig(new URL(sharedLink('https://example.com/game/',config)).hash),config);
const B=new SaveStore({key,storage:new Storage(),fetcher,config});await B.open();assert.deepEqual(B.data,old);
B.data.players['こどもB']={enaga:88,plays:2};B.save();await B.sync({acceptRemote:true});assert.equal(B.status,'saved');
const C=new SaveStore({key,storage:local,fetcher,config});await C.open();assert.equal(C.data.players['こどもB'].enaga,88);
B.data.players['こどもB'].enaga=99;B.save();
C.data.players['こどもA'].enaga=150;C.save();await C.sync({acceptRemote:true});await B.sync({acceptRemote:true});assert.equal(B.status,'saved');assert.equal(B.data.players['こどもA'].enaga,150);assert.equal(B.data.players['こどもB'].enaga,99);
await C.sync({acceptRemote:true});assert.equal(C.data.players['こどもB'].enaga,99);
// Both devices alter the same player; don't wipe either.
B.data.players['こどもA'].enaga=151;B.save();C.data.players['こどもA'].enaga=152;C.save();await B.sync({acceptRemote:true});await C.sync({acceptRemote:true});assert.equal(C.status,'conflict');assert.equal(C.data.players['こどもA'].enaga,152);
const D=new SaveStore({key,storage:new Storage(),fetcher,config});await D.open();assert.equal(D.data.players['こどもA'].enaga,151);
// Offline write remains in cache, sends on reconnect.
network=false; D.data.players['こどもB'].enaga=110;D.save(); await D.sync({acceptRemote:true}); assert.equal(D.status,'offline');
network=true;await D.sync({acceptRemote:true});assert.equal(D.status,'saved');
const E=new SaveStore({key,storage:new Storage(),fetcher,config});await E.open();assert.equal(E.data.players['こどもB'].enaga,110);
const missing=new SaveStore({key,storage:new Storage(),fetcher,config:{root,room:newRoom()}});await missing.open();assert.equal(missing.canPlay,false);assert.equal(missing.status,'error');
for(const x of [A,B,C,D,E,missing])x.close();
console.log('PASS: local unchanged; encrypted import, two devices, separate-name merge, same-name conflict, offline recovery, missing-link safety');
