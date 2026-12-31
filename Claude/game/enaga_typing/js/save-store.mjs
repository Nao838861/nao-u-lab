// 家族用URLの保存層。FirebaseのETag付き条件更新で、古い端末による上書きを止める。
export const emptyDB = () => ({players: {}, last: {name:'', stage:'elem', mode:'see'}, opt:{voiceOn:true,voiceVol:1,sfxVol:.8}});
const plain = v => v && typeof v === 'object' && !Array.isArray(v);
export const usableName = n => typeof n === 'string' && n.length > 0 && n.length <= 12 &&
  !Object.prototype.hasOwnProperty.call(Object.prototype,n) && n !== 'prototype';
// 独立した英語用の暗号化。Firebaseは秘匿キーそのものを受け取らない。
const utf = new TextEncoder(), decoder = new TextDecoder();
const hex = b => Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
const b64 = b => { let out=''; const a=new Uint8Array(b); for(let i=0;i<a.length;i+=8192) out+=String.fromCharCode(...a.subarray(i,i+8192)); return btoa(out); };
const unb64 = b => Uint8Array.from(atob(b),c=>c.charCodeAt(0));
async function secrets(room) {
  const digest = s => crypto.subtle.digest('SHA-256',utf.encode(s));
  const id = hex(await digest('enaga-english-room-v1:'+room));
  const key = await crypto.subtle.importKey('raw',await digest('enaga-english-key-v1:'+room),'AES-GCM',false,['encrypt','decrypt']);
  return {id,key};
}
async function seal(key, text) {
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,utf.encode(text));
  return 'e1.'+b64(iv)+'.'+b64(encrypted);
}
async function unseal(key, text) {
  const a=text.split('.');
  if(a.length!==3||a[0]!=='e1') throw new Error('暗号化された英語の記録ではありません');
  try {return decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(a[1])},key,unb64(a[2])));}
  catch {throw new Error('家族用リンクまたは保存記録を確認してください');}
}

export function parseDB(text) {
  const d = JSON.parse(text);
  if (!plain(d) || !plain(d.players) || !plain(d.last) || !plain(d.opt) ||
      !Object.entries(d.players).every(([n,p]) => usableName(n) && plain(p)) ||
      typeof d.last.name !== 'string') throw new Error('英語タイピングの記録の形式が違います');

  return d;
}
export function databaseRoot(value) {
  let u; try { u = new URL(value.trim()); } catch { throw new Error('FirebaseのデータベースURLを入力してください'); }
  if (u.protocol !== 'https:' || u.username || u.password || u.port ||
      !/^[a-z0-9-]+(?:\.[a-z0-9-]+)?\.(?:firebaseio\.com|firebasedatabase\.app)$/.test(u.hostname) ||
      !['', '/'].includes(u.pathname) || u.search || u.hash) throw new Error('FirebaseのデータベースURLを入力してください');
  return u.origin;
}
export function sharedConfig(hash, defaultRoot = '') {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  if (!p.has('save')) return null;
  if (!/^[a-f0-9]{48}$/.test(p.get('save'))) throw new Error('共有リンクが不完全です');
  if (!(p.get('db') || defaultRoot)) throw new Error('共有リンクに保存先がありません');
  return {root: databaseRoot(p.get('db') || defaultRoot), room: p.get('save')};
}
export function newRoom(crypto = globalThis.crypto) {
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), n => n.toString(16).padStart(2, '0')).join('');
}
export function sharedLink(url, config) {
  const u = new URL(url); u.hash = new URLSearchParams({save: config.room, db: config.root}).toString();
  return u.href;
}
const replace = (target, value) => { for (const k of Object.keys(target)) delete target[k]; Object.assign(target, value); };
// 名前の選択は端末設定。学習記録は今まで通り players に共有保存する。
// 旧版との互換性のため、共有側の last.name は空文字で保持する。
const sharedPayload = data => JSON.stringify({...data,last:{...data.last,name:''}});


// 三者比較: 一方だけ変更されたプレイヤーはそのまま採用。両方変更された同名は自動で上書きしない。
export function mergePlayers(base, local, remote) {
  const a=base.players,b=local.players,c=remote.players;
  const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
  const result={...local,players:Object.create(null)}, conflicts=[];
  for(const n of new Set([...Object.keys(a),...Object.keys(b),...Object.keys(c)])){
    if(!usableName(n)) throw new Error('名前が不正です');
    const x=a[n], y=b[n], z=c[n];
    let v;
    if(eq(y,z)||eq(z,x))v=y;
    else if(eq(y,x))v=z;
    else {conflicts.push(n);continue;}
    if(v!==undefined) result.players[n]=v;
  }
  return {result,conflicts};
}

export class SaveStore {
  constructor({key = 'enaga_typing_v1', config = null, storage = globalThis.localStorage, fetcher = (...args) => globalThis.fetch(...args),
    timeout = 10000, onStatus = () => {}} = {}) {
    Object.assign(this, {key, config, storage, fetcher, timeout, onStatus});
    this.cacheKey = config ? `${key}:shared:${config.root}:${config.room}` : key;
    this.nameKey = config ? this.cacheKey + ':device-name' : null;
    this.deviceName = '';
    if (config) {
      try {
        const name = storage.getItem(this.nameKey);
        // 移行時は共有中の名前ではなく、元の端末記録の名前を優先する。
        const initial = name === null ? this.localData().last.name : name;
        if (usableName(initial)) this.deviceName = initial;
      } catch { /* 端末記録がない場合は新規選択 */ }
    }
    this.data = emptyDB(); this.base = null; this.payload = JSON.stringify(this.data);
    this.revision = 0; this.etag = null; this.dirty = false; this.canPlay = !config;
    this.status = config ? 'loading' : 'local'; this.error = ''; this.busy = null;
    this.onRemote = () => {}; this.isIdle = () => false; this.timer = null; this.poll = null;
    this.hasCache = false; this.cacheFailed = false; this.remotePending = false;
  }
  notify(status, error = '') { this.status = status; this.error = error; this.onStatus(this); }
  localData() {
    const raw=this.storage.getItem(this.key);
    if(raw===null) return emptyDB();
    const data=JSON.parse(raw);
    if(!plain(data))throw new Error('端末の記録を読み込めません。元の記録はそのままです');
    data.players ||= {}; data.last ||= emptyDB().last; data.opt ||= emptyDB().opt;
    return parseDB(JSON.stringify(data));
  }
  applyDeviceName() {
    if (this.config) this.data.last.name = usableName(this.deviceName) &&
      Object.hasOwn(this.data.players,this.deviceName) ? this.deviceName : '';
  }
  rememberDeviceName() {
    if (!this.config) return;
    this.deviceName = usableName(this.data.last.name) ? this.data.last.name : '';
    try { this.storage.setItem(this.nameKey,this.deviceName); } catch { /* メモリ中でも個別選択を維持する */ }
  }
  persist() {
    try {
      this.storage.setItem(this.cacheKey, this.config ? JSON.stringify({v: 1, base: this.base, payload: this.payload,
        revision: this.revision, etag: this.etag, dirty: this.dirty}) : this.payload);
      this.cacheFailed = false; return true;
    } catch { this.cacheFailed = true; return false; }
  }
  loadCache() {
    try {
      const c = JSON.parse(this.storage.getItem(this.cacheKey));
      if (!c || c.v !== 1 || typeof c.payload !== 'string' ||
          (c.base !== null && typeof c.base !== 'string') || !Number.isSafeInteger(c.revision) || c.revision < 0) return;
      const data = parseDB(c.payload);
      const baseData = c.base !== null ? parseDB(c.base) : null;
      // 更新前の端末キャッシュが未送信でも、旧共有名だけの変更は送らない。
      const payload = baseData && sharedPayload(baseData) === sharedPayload(data) ? c.base : sharedPayload(data);
      Object.assign(this, {payload, base: c.base, revision: c.revision, etag: c.etag,
        dirty: payload !== c.base, hasCache: true, canPlay: true});
      replace(this.data, data); this.applyDeviceName();
    } catch { /* 壊れたキャッシュをオンライン記録へ送らない。 */ }
  }
  async request(method, body, etag) {
    const secret=await (this.secret ||= secrets(this.config.room));
    const outgoing=body === undefined ? undefined : {...body,payload:await seal(secret.key,body.payload)};
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), this.timeout);
    try {
      const headers = {'X-Firebase-ETag': 'true'};
      if (body !== undefined) { headers['Content-Type'] = 'application/json'; headers['if-match'] = etag; }
      const r = await this.fetcher(`${this.config.root}/enagaKanji/${secret.id}.json`, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(outgoing), signal: ctl.signal, cache: 'no-store'});
      if (r.status === 412) return {conflict: true};
      if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? '保存先のルールを確認してください' : `接続できませんでした（${r.status}）`);
      const tag = r.headers.get('ETag');
      if (!tag) throw new Error('保存先から更新確認番号を取得できません');
      const value = await r.json();
      if (value !== null && (!plain(value) || value.v !== 1 || !Number.isSafeInteger(value.revision) || value.revision < 1 ||
          typeof value.payload !== 'string')) throw new Error('共有記録の形式が違います');
      if (value) { value.payload=await unseal(secret.key,value.payload); parseDB(value.payload); }
      return {value, etag: tag};
    } finally { clearTimeout(t); }
  }
  async open() {
    if (!this.config) {
      try { replace(this.data, this.localData()); this.payload = JSON.stringify(this.data); }
      catch(e) {this.canPlay=false;this.notify('error','端末の記録を読み込めません。元の記録はそのままです。');}
      return this;
    }
    this.loadCache();
    await this.sync({acceptRemote: true});
    return this;
  }
  adopt(remote, notifyRemote = false) {
    const payload = remote.value?.payload ?? JSON.stringify(emptyDB());
    if (JSON.stringify(this.data) !== payload) replace(this.data, parseDB(payload));
    this.applyDeviceName();
    Object.assign(this, {base: payload, payload, revision: remote.value?.revision || 0, etag: remote.etag,
      dirty: false, canPlay: true, hasCache: true, remotePending: false});
    this.persist(); this.notify('saved');
    if (notifyRemote) this.onRemote();
  }
  save() {
    if (!this.canPlay) return;
    if (!this.config) {
      this.payload = JSON.stringify(this.data); this.notify(this.persist() ? 'local' : 'error', this.cacheFailed ? '端末に保存できません' : ''); return;
    }
    this.rememberDeviceName();
    const payload = sharedPayload(this.data);
    // 名前を選び直すだけでは通信・ランキング内容を変更しない。
    if (payload === sharedPayload(parseDB(this.payload))) return;
    this.payload = payload; this.dirty = payload !== this.base; this.persist();
    if (this.status === 'conflict') { this.notify('conflict'); return; }
    this.notify(this.cacheFailed ? 'error' : 'pending', this.cacheFailed ? '端末にも保存できていません。記録を書き出してください' : '');
    // 最初の変更から1秒で送る。連続操作で送信が無期限に延期されない。
    if (!this.timer) this.timer = setTimeout(() => { this.timer = null; void this.sync(); }, 1000);
  }
  sync({acceptRemote = this.isIdle()} = {}) {
    if (!this.config || this.status === 'conflict') return Promise.resolve();
    if (this.busy) return this.busy;
    this.busy = this.performSync(acceptRemote).catch(e => {
      const message = e.name === 'AbortError' ? '接続がタイムアウトしました' : e.message;
      this.notify(this.canPlay && !this.cacheFailed ? 'offline' : 'error', this.cacheFailed ? '端末にも保存できていません。記録を書き出してください。' + message : message);
    }).finally(() => { this.busy = null; });
    return this.busy;
  }
  async performSync(acceptRemote) {
    this.notify('syncing');
    const remote = await this.request('GET');
    const rp = remote.value?.payload ?? null;
    if (!this.dirty) {
      if (rp === null) { this.notify(this.hasCache?'conflict':'error', '共有記録が見つかりません。家族用リンクを確認してください'); return; }
      const changed = rp !== null && this.base !== null && rp !== this.base;
      if (changed && !acceptRemote) { this.remotePending = true; this.notify('remote'); return; }
      if (rp === this.base && this.hasCache) { this.etag = remote.etag; this.notify('saved'); return; }
      // open()後のsave()と読み取りが競合した場合は、下の条件更新へ進む。
      if (!this.dirty) { this.adopt(remote, changed); return; }
    }
    if (rp === this.payload) { this.adopt(remote); return; } // 送信成功後に応答だけ失われた場合。
    if (rp !== this.base && !(rp === null && this.revision === 0 && this.base === JSON.stringify(emptyDB()))) {
      if (rp && this.base && acceptRemote) {
        const m=mergePlayers(parseDB(this.base),parseDB(this.payload),parseDB(rp));
        if (!m.conflicts.length) {
          replace(this.data,m.result);this.applyDeviceName();this.base=rp; this.payload=sharedPayload(this.data);
          this.revision=remote.value.revision;this.etag=remote.etag;this.dirty=this.payload!==rp;this.persist();
          this.onRemote();
          if(!this.dirty){this.notify('saved');return;}
        } else { this.notify('conflict','同じ名前が別端末で更新されました。両方の記録を残しています');return; }
      } else if (rp && this.base && !acceptRemote) {
        this.remotePending=true;this.notify('remote');return;
      } else {this.notify('conflict', '別の端末にも新しい記録があります。両方の記録を残しています'); return;}
    }
    const sent = this.payload, revision = (remote.value?.revision || 0) + 1;
    const result = await this.request('PUT', {v: 1, revision, updatedAt: {'.sv': 'timestamp'}, payload: sent}, remote.etag);
    if (result.conflict) { this.notify('remote', '別の端末が先に保存しました。次回同期に再確認します'); return; }
    this.base = sent; this.revision = revision; this.etag = result.etag;
    this.dirty = this.payload !== sent; this.canPlay = true; this.hasCache = true; this.persist();
    this.notify(this.dirty ? 'pending' : 'saved');
    if (this.dirty && !this.timer) this.timer = setTimeout(() => { this.timer = null; void this.sync(); }, 1000);
  }
  async create(config, data) {
    const candidate = new SaveStore({key: this.key, config, storage: this.storage, fetcher: this.fetcher, timeout: this.timeout});
    const current = await candidate.request('GET');
    if (current.value !== null) throw new Error('この共有先には記録があります。新しいリンクを作り直してください');
    const payload = sharedPayload(data); parseDB(payload);
    const result = await candidate.request('PUT', {v: 1, revision: 1, updatedAt: {'.sv': 'timestamp'}, payload}, current.etag);
    if (result.conflict) throw new Error('保存先が更新されました。もう一度作成してください');
    candidate.deviceName=usableName(data.last.name)?data.last.name:'';candidate.adopt(result);candidate.rememberDeviceName();return candidate;
  }
  start({isIdle, onRemote, interval = 15000}) {
    this.isIdle = isIdle; this.onRemote = onRemote;
    if (!this.config) return;
    this.poll = setInterval(() => { if (globalThis.document?.visibilityState !== 'hidden') void this.sync(); }, interval);
    this.wake = () => void this.sync();
    globalThis.addEventListener?.('online', this.wake);
    globalThis.addEventListener?.('focus', this.wake);
    this.visibility = () => { if (globalThis.document?.visibilityState === 'visible') void this.sync(); };
    globalThis.document?.addEventListener('visibilitychange', this.visibility);
  }
  close() {
    clearTimeout(this.timer); clearInterval(this.poll);
    globalThis.removeEventListener?.('online', this.wake); globalThis.removeEventListener?.('focus', this.wake);
    globalThis.document?.removeEventListener('visibilitychange', this.visibility);
  }
}

