import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';

// 本編の年表から各場面の直前へ移動し、実際に表示されたカード・時計・カメラを照合する。
const browser = await puppeteer.launch({ headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewport({width:1280, height:850});
  const url = new URL('../index.html',import.meta.url);
  url.search = '?t=15:30&ratio=4';
  await page.goto(url.href,{timeout:150000});
  await page.waitForFunction(()=>window.__ready,{timeout:180000});
  const titles = {honda_fall:'本多忠勝、落馬', ii_wound:'井伊直政、撃たれる', toyohisa_stand:'豊久、踏みとどまる'};
  const events = await page.evaluate(ids=>{
    const sim=window.__sim();
    const cards=sim.cardHistory.filter(([,info])=>!info.brief).map(([index])=>sim.log[index]);
    return cards.filter(e=>ids.includes(e.id)).map(e=>({
      ...e, nextTime:cards.find(next=>next.t>e.t)?.t,
    }));
  },Object.keys(titles));
  assert.equal(events.length,3);
  await page.evaluate(async () => {
    const {Scene} = await import('three');
    const original = Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender = function(renderer,scene,camera,...rest) {
      original.call(this,renderer,scene,camera,...rest);
      const actor = scene.getObjectByName('追手の落馬');
      if (actor?.visible) {
        const [horse,rider] = actor.children;
        window.lastFall = { distance:camera.position.distanceTo(actor.position),
          horseRoll:horse.rotation.z, riderTilt:Math.hypot(rider.rotation.x,rider.rotation.z) };
      }
    };
  });
  for (const e of events) {
    console.log(titles[e.id]);
    const from = Math.floor((e.t-8)/60)*60;
    await page.$eval('#seek',(el,t)=>{el.value=t;el.dispatchEvent(new Event('change'));},from);
    await page.waitForFunction(t=>window.__sim().t===t,{timeout:180000},from);
    await page.click('#playBtn');
    await page.waitForFunction(title=>document.querySelector('#card h2')?.textContent===title &&
      document.querySelector('#speed').selectedOptions[0].label==='退き口（1秒＝5秒）',{timeout:60000},titles[e.id]);
    const sample = await page.evaluate(async () => {
      const t=window.__sim().t, start=performance.now();
      await new Promise(resolve=>setTimeout(resolve,1800));
      return { t, advance:window.__sim().t-t, elapsed:(performance.now()-start)/1000, shot:window.lastFall };
    });
    // 落馬の8秒後には次の捨て奸が発生する。解説待ちは、その一刻み手前でのみ許す。
    const boundary=(e.nextTime ?? Infinity)-2;
    const expected=Math.min(sample.elapsed*5,boundary-sample.t);
    assert.ok(Math.abs(sample.advance-expected)<3 && sample.t+sample.advance<=boundary,JSON.stringify(sample));
    if (e.impact) {
      assert.ok(sample.shot.distance<40 && sample.shot.riderTilt>0.8,JSON.stringify(sample));
      assert.equal(sample.shot.horseRoll>0.5,e.id==='honda_fall');
    } else {
      assert.ok(Math.hypot(e.rear.x-e.lead.x,e.rear.z-e.lead.z)<=25);
      assert.ok(await page.$eval('#front-guide',el=>!el.hidden && el.textContent.includes('先手')));
      assert.ok(await page.$eval('#exit-guide',el=>!el.hidden && el.textContent==='豊久隊の最後尾'));
    }
    await page.waitForFunction(boundary=>{
      const label=document.querySelector('#speed').selectedOptions[0].label;
      return label.includes('1秒＝1分') || (label.includes('解説中') && window.__sim().t===boundary);
    },{timeout:6000},boundary);
    await page.click('#playBtn');
    console.log(titles[e.id],sample);
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
