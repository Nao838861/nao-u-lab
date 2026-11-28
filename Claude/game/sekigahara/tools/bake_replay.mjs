// 史実・標準速度の途中記録を、通常のブラウザのシーク処理で焼く。
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {createHash, randomUUID} from 'node:crypto';
import puppeteer from 'puppeteer';

const root=fileURLToPath(new URL('../',import.meta.url));
const build=(...args)=>execFileSync('python',['tools/build.py',...args],{cwd:root,encoding:'utf8'}).trim();
build();
const signature=build('--signature');
const pageFile=path.join(root,'replay-bake-'+randomUUID()+'.html');
const output=path.join(root,'data','replay');
const manifestFile=path.join(output,'manifest.json');
let previous;
try {previous=JSON.parse(await fs.readFile(manifestFile,'utf8'));}
catch(error) {if(error.code!=='ENOENT') throw error;}
if (previous?.signature===signature && (await Promise.all(previous.points.map(
  e=>fs.access(path.join(root,e.path)).then(()=>true,()=>false)))).every(Boolean)) {
  console.log('途中記録は現行版に対応済み');process.exit(0);
}
const html=await fs.readFile(path.join(root,'index.html'),'utf8');
const source=html.replace(/const replayFiles=.*?; \/\/ build\.py/, 'const replayFiles=[]; // build.py')
  .replace('window.__sim = () => SIM;', `++markerJob;
    window.bake=async t=>{
      await seek(t,false);
      const record=replayCache.nearest(t,t-1);
      if (record?.t!==t) throw Error('途中記録を取得できない '+t);
      const buffer=await replayCache.read(record);
      return await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result.split(',')[1]);
        reader.onerror=reject; reader.readAsDataURL(new Blob([buffer]));
      });
    };`);
await fs.writeFile(pageFile,source,{flag:'wx'});
let browser;
try {
  browser=await puppeteer.launch({headless:true,protocolTimeout:600000,args:['--use-angle=d3d11','--enable-unsafe-swiftshader']});
  const page=await browser.newPage(); await page.goto(pathToFileURL(pageFile).href,{timeout:120000});
  await page.waitForFunction(()=>typeof window.bake==='function');
  await fs.mkdir(output,{recursive:true});
  const points=[];
  for (const t of [9*3600,10.5*3600,12*3600,13.5*3600,15*3600]) {
    const raw=await page.evaluate(t=>window.bake(t),t);
    const packed=gzipSync(Buffer.from(raw,'base64'),{level:9});
    const hash=createHash('sha256').update(packed).digest('hex').slice(0,12);
    const relative='data/replay/'+t+'-'+hash+'.js';
    await fs.writeFile(path.join(root,relative),"document.currentScript.dataset.point='"+packed.toString('base64')+"';\n");
    points.push({t,path:relative});
    console.log(t,packed.length);
  }
  if (signature!==build('--signature')) throw Error('生成中に戦況計算が更新された');
  await fs.writeFile(path.join(output,'manifest.json'),JSON.stringify({signature,points},null,2)+'\n');
  build();
  for (const entry of previous?.points ?? []) {
    if (/^data\/replay\/\d+-[a-f0-9]{12}\.js$/.test(entry.path) && !points.some(p=>p.path===entry.path)) {
      await fs.rm(path.join(root,entry.path),{force:true});
    }
  }
} finally {if(browser) await browser.close();await fs.unlink(pageFile);}
