// 高速シークと初期状態からの再計算を、本編の年表を操作して照合する。
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';

const browser=await puppeteer.launch({headless:true,protocolTimeout:600000,args:['--use-angle=d3d11','--enable-unsafe-swiftshader']});
try {
  async function open(allowFiles) {
    const page=await browser.newPage(), files=[], errors=[];
    await page.setRequestInterception(true);
    page.on('request',r=>{
      if (r.url().includes('/data/replay/')) {
        files.push(r.url());
        if (!allowFiles) return r.abort();
      }
      return r.continue();
    });
    page.on('pageerror',e=>errors.push(String(e)));
    await page.goto(new URL('../index.html',import.meta.url).href,{timeout:120000});
    await page.waitForFunction(()=>window.__ready);
    return {page,files,errors};
  }
  async function read(page,t) {
    const start=performance.now();
    await page.$eval('#seek',(el,t)=>{el.value=t;el.dispatchEvent(new Event('change'));},t);
    await page.waitForFunction(t=>window.__sim().t===t,{timeout:300000},t);
    const state=await page.evaluate(async()=>{
      const s=window.__sim();
      async function hash(data) {
        return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))).join('.');
      }
      return {counts:s.units.map(u=>[u.id,u.n,u.killed,u.status]),log:s.log.map(e=>[e.id,e.t]),
        cards:document.querySelector('#log').innerText,
        people:await hash(s.footwork.paths),cohorts:await hash(new Float64Array(s.cohorts.flatMap(g=>[g.x,g.z,g.n]))),
        fallen:s.fallen.length};
    });
    console.log('時刻',t,'シーク秒',((performance.now()-start)/1000).toFixed(2));
    return state;
  }
  const time=12*3600+600;
  const control=await open(false);
  const reference=await read(control.page,time);
  assert.deepEqual(control.errors,[]);await control.page.close();
  const test=await open(true);
  assert.deepEqual(await read(test.page,time),reference);
  // 同梱ファイルがない開発中の版でも、通過した地点のページ内キャッシュが働く。
  const fetched=test.files.length;
  await read(test.page,27000);
  assert.deepEqual(await read(test.page,time),reference);
  assert.equal(test.files.length,fetched);
  assert.deepEqual(test.errors,[]);
  console.log('配布記録の読み込み',test.files.length,'回。兵の座標・戦況履歴・兵数が一致');
} finally {await browser.close();}
