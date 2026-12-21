// 手元のブラウザーで認定証・枝・ランキングを試すための見本。実際の保存データは使わない。
import fs from 'node:fs';
import {EXAMS} from '../js/grades.mjs';
const path = name => new URL('../'+name,import.meta.url);
const read = name => fs.readFileSync(path(name),'utf8');
const imports = {};
const titlesDemo = process.argv.includes('--titles');
const words = Object.fromEntries(['elem','jh1','jh2','jh3'].map(k=>[k,JSON.parse(read('data/words_'+k+'.json'))]));
const sample = {last:{name:'ゆき',stage:'elem',mode:'see'},players:{}};
for (const [i,name] of ['ゆき','はる','なつ','あき','ふゆ'].entries()) {
  const certificates = Object.fromEntries(EXAMS.slice(0,[17,4,2,1,10][i]).map(({level}) =>
    [level,{date:'2026-12-21',correct:60+i,acc:96.8}]));
  const wordsDone = Object.fromEntries(words.elem.words.slice(0,400-i*30).map((w,j)=>
    [w.w.toLowerCase(),{m:{see:[1,1,1],...(j<5 && !i ? {jp:[1,1,1]} : {})},n:3,wasWeak:{}}]));
  sample.players[name] = {certificates,avatar:EXAMS[[16,3,1,0,9][i]].outfit,plays:10,days:{},dayModes:{},secret:{},
    best:{'elem/see':{score:300+i*45,top:[]}},streakMax:42+i*4,words:wordsDone,enaga:1700+300*i,titles:{},tSeen:{}};
}
if (titlesDemo) {
  // 旧版の称号をつけた人が、同時に2個取ったところから確認する。
  const now = Date.now(), before = now - 86400000;
  Object.assign(sample.players['ゆき'], {
    equip:'r_see_S', titles:{r_see_S:before,th_animal_see:before,st_elem_half:before,
      sk10:before,e1000:before,lr1:before,sk30:now,sk50:now},
    tSeen:{sk10:true,e1000:true,lr1:true},streakMax:61
  });
}
for (const f of fs.readdirSync(path('js')).filter(name=>name.endsWith('js'))) {
  let source=read('js/'+f).replace(/from '\.\/([^'?]+)(\?[^']*)?'/g,"from '$1'");
  if (f==='main.js') {
    source=source.replace(/^const DATA = .*$/m,()=> 'const DATA = '+JSON.stringify(words)+';')
      .replace(/let S;[\s\S]*?S\.players \|\|=/,()=> 'const S = '+JSON.stringify(sample)+'; S.players ||=')
      .replace(/^const save = .*$/m,'const save = () => {};')
      .replace("renderTitle(); go('title');","renderTitle(); go('title'); " + (titlesDemo ? "openTitles();" : "album();"));
  }
  if (f==='album.js') source=source.replace('わたしの','見本の');
  if (f==='sound.js') source=source.replace('audio/${slow','../audio/${slow');
  imports[f]='data:text/javascript;base64,'+Buffer.from(source).toString('base64');
}
const html=read('index.html').replace('<title>','<title>見本・')
  .replace(/<link rel="stylesheet" href="grades\.css[^"]*">/,()=>'<style>'+read('grades.css')+'</style>')
  .replace(/<script type="module" src="js\/main.js.*?<\/script>/,()=>'<script type="importmap">'+JSON.stringify({imports})+'</script><script type="module">import "main.js";</script>');
fs.mkdirSync(path('.shots'),{recursive:true});
fs.writeFileSync(path(titlesDemo ? '.shots/titles.html' : '.shots/awards.html'),html);
