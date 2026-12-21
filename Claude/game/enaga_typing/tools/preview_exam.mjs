// node tools/preview_exam.mjs → .shots/exam.html （ネット接続、サーバーともに不要）
import fs from 'node:fs';
import {createServer} from 'node:http';
const path = name => new URL('../'+name,import.meta.url);
const read = name => fs.readFileSync(path(name),'utf8');
const words = JSON.parse(read('data/words_elem.json')).words;
const audio = Object.fromEntries(words.map(w => {
  const key = w.w.toLowerCase();
  return [key,fs.readFileSync(path('audio/normal/'+key+'.mp3')).toString('base64')];
}));

// 本編から時間制限、キー判定、ヒント、鳥の描画をそのまま使う。
// 各区間の境界を見失ったら、壊れた見本を生成せず停止する。
const main = read('js/main.js');
function part(from,to) {
  const start=main.indexOf(from), end=main.indexOf(to,start);
  if(start<0 || end<=start) throw Error('本編の区間を確認してください '+from+' 〜 '+to);
  return main.slice(start,end);
}
const game = [
  part('let scene =','// ---------- タイトル'),
  part('const CLEAR_MS','  const r = record(p.words'),
  part('  G.words.push(', '  if (c.clean && c.w.w'),
  part('  frontPack(c.w);','// ---------- 結果'),
  part("const cv = $('#cv')",'const digits ='),
  part('let lastT =', '// テスト用の のぞき口'),
].join('\n');
const imports = {};
for (const f of ['enaga.js','score.mjs','sound.js','modes.mjs','wordbook.mjs','grades.mjs','badges.js','trial.mjs']) {
  let code = f==='trial.mjs' ? read('tools/exam_trial/app.mjs')+'\n'+game+'\nrenderTitle();' : read('js/'+f);
  if(f==='sound.js') code = code.replace('const cache = new Map();',
    "const clips = JSON.parse(document.getElementById('clips').textContent);\nconst cache = new Map();")
    .replace('new Audio(src)',"new Audio('data:audio/mpeg;base64,' + clips[word.toLowerCase()])");
  code=code.replaceAll("from './","from '");
  if (/localStorage|sessionStorage/.test(code)) throw Error('試作に保存処理が含まれています');
  imports[f]='data:text/javascript;base64,'+Buffer.from(code).toString('base64');
}
const html = read('index.html')
  .replace('<title>シマエナガの英語タイピング</title>','<title>シマエナガの英語タイピング ｜ おためし試験</title>')
  .replace(/<link rel="stylesheet" href="grades\.css[^"]*">/,()=>'<style>'+read('tools/exam_trial/style.css')+'</style>')
  .replace(/<script type="module" src="js\/main.js.*?<\/script>/,()=>
    `<script type="application/json" id="vocabulary">${JSON.stringify(words)}</script>
<script type="application/json" id="clips">${JSON.stringify(audio)}</script>
<script type="importmap">${JSON.stringify({imports})}</script>
<script type="module">import "trial.mjs";</script>`);
fs.mkdirSync(path('.shots'),{recursive:true});
fs.writeFileSync(path('.shots/exam.html'),html);
console.log('試験の見本を作成しました　.shots/exam.html　'+Object.keys(audio).length+'語');
if (process.argv.includes('--serve')) {
  createServer((req,res)=>{
    if (req.url!=='/' && req.url!=='/exam.html') {res.writeHead(404);res.end();return;}
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    res.end(html);
  }).listen(8784,'127.0.0.1',()=>console.log('http://127.0.0.1:8784/'));
}
