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
const B=new SaveStore({key,storage:new Storage(),fetcher,config});await B.open();assert.deepEqual(B.data.players,old.players);assert.equal(B.data.last.name,'');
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
// Two existing names, two independent devices. Selection does not write cloud.
const before=writes.length;
B.data.last.name='こどもB';B.save();await B.sync({acceptRemote:true});
const local2=new Storage();local2.setItem(key,JSON.stringify(old));const c2=new SaveStore({key,storage:local2,fetcher,config});await c2.open();c2.data.last.name='こどもA';c2.save();
await c2.sync({acceptRemote:true});assert.equal(writes.length,before);assert.equal(B.data.last.name,'こどもB');assert.equal(c2.data.last.name,'こどもA');
B.data.players['こどもB'].enaga=120;B.save();await B.sync({acceptRemote:true});await c2.sync({acceptRemote:true});assert.equal(c2.data.last.name,'こどもA');assert.equal(c2.data.players['こどもB'].enaga,120);
const b2=new SaveStore({key,storage:B.storage,fetcher,config});await b2.open();assert.equal(b2.data.last.name,'こどもB');
const cc=new SaveStore({key,storage:local2,fetcher,config});await cc.open();assert.equal(cc.data.last.name,'こどもA');
// Old remote has selected name in payload; new clean device ignores it. Legacy old normal local selection remains.
const oldconfig={root,room:newRoom()},utf=new TextEncoder();
const digest=str=>crypto.subtle.digest('SHA-256',utf.encode(str));
const oldId=Buffer.from(await digest('enaga-english-room-v1:'+oldconfig.room)).toString('hex');
const oldKey=await crypto.subtle.importKey('raw',await digest('enaga-english-key-v1:'+oldconfig.room),'AES-GCM',false,['encrypt']);
const iv=crypto.getRandomValues(new Uint8Array(12)), ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv},oldKey,utf.encode(JSON.stringify(old)));
records.set(root+'/enagaKanji/'+oldId+'.json',{data:{v:1,revision:1,payload:'e1.'+Buffer.from(iv).toString('base64')+'.'+Buffer.from(ciphertext).toString('base64')},etag:'"1"'});
const migrated=new SaveStore({key,storage:new Storage(),config:oldconfig,fetcher});await migrated.open();
assert.equal(migrated.data.last.name,'');assert.equal(migrated.data.players['こどもA'].enaga,123);
const beforeMigrate=writes.length;migrated.data.last.name='こどもA';migrated.save();await migrated.sync({acceptRemote:true});assert.equal(writes.length,beforeMigrate);
migrated.data.players['こどもA'].enaga++;migrated.save();await migrated.sync({acceptRemote:true});assert.equal(migrated.data.last.name,'こどもA');assert.equal(JSON.parse(migrated.base).last.name,'');
for(const x of [A,B,C,D,E,missing,c2,b2,cc,migrated])x.close();
console.log('PASS: local unchanged; encrypted import, two devices, separate-name merge, same-name conflict, offline recovery, missing-link safety, device-local name, legacy migration');
