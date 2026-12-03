// 画面の切り替え：広域図 ⇄ 尾張の国マップ。国マップのデータ（約19MB）は最初に降りるときに読む。
import { initRegion } from './region.js';

const $ = (id) => document.getElementById(id);
let prov = null, loading = null;

function loadScript(src) {
  return new Promise((ok, ng) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ng; document.head.appendChild(s); });
}
async function ensureProvince() {
  if (prov) return prov;
  if (!loading) loading = (async () => {
    $('load-step').textContent = 'データを読み込み中';
    await Promise.all(['data/owari_terrain.js', 'data/owari_geo.js', 'data/ground_detail.js'].map(loadScript));
    const m = await import('./province.js');
    const war = await import('./war.js');
    await m.initProvince();
    war.initWar(m);
    prov = { m, war };
    return prov;
  })();
  return loading;
}
function show(screen) {
  $('region').hidden = screen !== 'region';
  $('province').hidden = screen !== 'province';
  $('to-region').hidden = screen !== 'province';
  $('where').textContent = screen === 'province' ? '尾張' : '広域図';
  $('res').hidden = screen !== 'province';
  $('slot').hidden = screen !== 'province';
  if (screen === 'region') $('date').textContent = '永禄三年 四月';
}
async function enterOwari(tab, entry) {
  show('province');
  const p = await ensureProvince();
  p.m.updateBar();
  if (tab === 'war') { p.m.showTab('war'); p.war.selectEntry(entry, true); }
  else p.m.showTab(tab || 'hyojo');
}
$('to-region').onclick = () => { show('region'); prov?.war.pause(); };
initRegion(() => enterOwari('hyojo'), (entry) => enterOwari('war', entry));
const q = new URLSearchParams(location.search);
if (q.has('owari')) enterOwari(q.get('tab') || 'hyojo', q.get('entry') || 'mikawa');
