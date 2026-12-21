// node tools/preview_grade_exam.mjs で、音声込みの単独HTMLを作成する。
import fs from 'node:fs';
const path = name => new URL('../'+name,import.meta.url);
const read = file => fs.readFileSync(path(file),'utf8');
const words = JSON.parse(read('data/words_elem.json')).words;
const clips = Object.fromEntries(words.map(({w}) => {
  const k = w.toLowerCase();
  return [k,fs.readFileSync(path('audio/normal/'+k+'.mp3')).toString('base64')];
}));
const imports = {};
for (const f of ['js/enaga.js','js/badges.js','js/grades.mjs','js/wordbook.mjs','js/score.mjs','js/sound.js',
                 'tools/grade_trial/rules.mjs','tools/grade_trial/app.mjs']) {
  let code = read(f).replaceAll("from '../../js/","from '").replaceAll("from './","from '");
  if (f === 'js/sound.js') {
    if (!code.includes('new Audio(src)')) throw Error('音声を埋め込めません');
    code = "const clips = JSON.parse(document.querySelector('#clips').textContent);\n" +
      code.replace('new Audio(src)',"new Audio('data:audio/mpeg;base64,'+clips[word.toLowerCase()])");
  }
  imports[f.split('/').pop()] = 'data:text/javascript;base64,'+Buffer.from(code).toString('base64');
}
const html = read('tools/grade_trial/index.html').replace('<!-- TRIAL -->', () => `
<script type="application/json" id="vocabulary">${JSON.stringify(words)}</script>
<script type="application/json" id="clips">${JSON.stringify(clips)}</script>
<script type="importmap">${JSON.stringify({imports})}</script>
<script type="module">import 'app.mjs';</script>`);
fs.mkdirSync(path('.shots'),{recursive:true});
fs.writeFileSync(path('.shots/grade-exam.html'),html);
console.log('作成しました　.shots/grade-exam.html');
