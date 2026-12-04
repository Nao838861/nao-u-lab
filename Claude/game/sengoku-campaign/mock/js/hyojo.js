// 月次の評定：定時担当（命令枠を使わない）と、一国につき月１件の命令。数値はすべて画面確認用の仮置き。
// 追加予算の月額上限は担当の対応能力の値。効き目は「投資額 ×（1＋能力/200）」の仮の式。
import * as K from './castles.js';
import { face } from './portraits.js';

const $ = (id) => document.getElementById(id);
export const MONTHS = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
const YEARS = ['元', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
let ctx; // { goView, note, updateBar, renderTown }

const fresh = () => ({
  year: 3, month: 3,
  koku: 240000, jiki: 186000, pop: 212000, shogyo: 45, chisui: 30, rice: 21000, gold: 3200, harvestCut: 0,
  used: false, usedFor: null, log: [],
  guns: { stock: 40, deployed: { shibata: 60, sakumanobu: 40, direct: 20 } }, horses: { stock: 10, deployed: { shibata: 30, nobunaga: 25 } },
  direct: { n: 600, train: 52 }, mine: { state: 'none', tries: 0, size: 0, left: 0, range: null },
  typhoon: null,
});
export const S = fresh();
const STAT = (o, k) => o[k];
export const OFFICERS = [
  { id: 'nobunaga', name: '織田信長', role: '大名', roku: null, base: 0, ready: 0, assign: '訓練', boost: null, pol: 82, ldr: 88, str: 74 },
  { id: 'shibata', name: '柴田勝家', role: '宿老', roku: 2000, base: 200, ready: 180, assign: '開墾', boost: null, pol: 48, ldr: 84, str: 92, train: 61 },
  { id: 'hayashi', name: '林秀貞', role: '那古野城代', roku: 3000, base: 300, ready: 210, assign: '城番', boost: null, pol: 71, ldr: 55, str: 40, train: 44 },
  { id: 'sakumanobu', name: '佐久間信盛', role: '宿老', roku: 2500, base: 250, ready: 230, assign: '訓練', boost: null, pol: 63, ldr: 70, str: 62, train: 55 },
  { id: 'sakumamori', name: '佐久間盛重', role: '砦番', roku: 1000, base: 100, ready: 100, assign: '治水', boost: null, pol: 45, ldr: 66, str: 70, train: 58 },
  { id: 'tokichiro', name: '木下藤吉郎', role: '足軽組頭', roku: 30, base: 3, ready: 3, assign: '商業', boost: null, pol: 88, ldr: 58, str: 41, train: 40 },
];
const FRESH_OFF = JSON.parse(JSON.stringify(OFFICERS));
const ASSIGN = ['開墾', '商業', '治水', '訓練', '城番', '外交', '採掘'];
// 能力：開墾・商業・治水・募兵は政治、訓練は統率
const CMDS = [
  { id: 'kaikon', name: '開墾', dur: 3, abil: 'pol', field: '開墾', unit: (v) => `石高 +${Math.round(v * 22).toLocaleString()}石/月（米は九月）`, apply: (v) => { K.STATE.kaikon = Math.min(1, K.STATE.kaikon + v / 1400); S.koku += Math.round(v * 22); S.jiki += Math.round(v * 22); }, focus: 'fields' },
  { id: 'shogyo', name: '商業', dur: 3, abil: 'pol', field: '商業', unit: (v) => `商業 +${(v / 22).toFixed(1)}/月、月末の銭が増える`, apply: (v) => { K.STATE.shogyo = Math.min(1, K.STATE.shogyo + v / 1000); S.shogyo = Math.min(100, +(S.shogyo + v / 22).toFixed(1)); }, focus: 'town' },
  { id: 'chisui', name: '治水', dur: 3, abil: 'pol', field: '治水', unit: (v) => `治水 +${(v / 16).toFixed(1)}/月（台風の損を減らす）`, apply: (v) => { K.STATE.chisui = Math.min(1, K.STATE.chisui + v / 560); S.chisui = Math.min(100, +(S.chisui + v / 16).toFixed(1)); }, focus: 'river' },
  { id: 'kunren', name: '重点訓練', dur: 3, abil: 'ldr', field: '訓練', target: true, unit: (v) => `対象の隊の訓練度 +${(v / 30).toFixed(1)}/月（高いほど伸びにくい）` },
  { id: 'bohei', name: '募兵', dur: 3, abil: 'pol', field: '訓練', target: true, unit: (v) => `兵 +${Math.round(v * 0.7)}人/月（人口・金・米で頭打ち。新兵で平均訓練度は下がる）` },
  { id: 'domei', name: '同盟', dur: 0, field: '外交', unit: () => '相手・使者・条件を選ぶ（約束の中身と効果は未決）' },
  { id: 'toyo', name: '登用', dur: 0, field: null, unit: () => '候補一人に固定の禄高を示す。禄は直轄分から毎年払う' },
  { id: 'torihiki', name: '商人取引', dur: 0, field: null, unit: () => '米の売買、鉄砲・馬の買い付け。相場を見るだけなら枠は使わない' },
  { id: 'tanko', name: '探鉱', dur: 0, field: null, unit: () => '国内の山を探す。同じ場所は引き直せない' },
];
const CANDIDATES = [
  { name: '丹羽長秀', pol: 78, ldr: 72, str: 64, roku: 150, troops: 15, note: '内政も軍も任せられる' },
  { name: '前田利家', pol: 41, ldr: 66, str: 85, roku: 120, troops: 12, note: '槍働き。内政は不向き' },
  { name: '滝川一益', pol: 62, ldr: 79, str: 70, roku: 180, troops: 18, note: '鉄砲に明るい' },
];
const ITEMS = { rice_buy: { name: '米を買う', unit: '石', price: 0.9, max: 3000 }, rice_sell: { name: '米を売る', unit: '石', price: 0.75, max: 3000 }, gun: { name: '鉄砲', unit: '丁', price: 6.5, max: 40 }, horse: { name: '馬', unit: '頭', price: 9, max: 20 } };
let sel = { cmd: null, off: 'shibata', budget: null, target: 'direct', item: 'rice_buy', qty: 1000, cand: 0, ally: 'mikawa' };

// ───────── 台風 ─────────
const RISK = [0, 0, 0, 0, 0.02, 0.05, 0.1, 0.3, 0.35, 0.12, 0, 0]; // 月ごとの当たりやすさ（仮）
function lossRate() { return 0.32 * (1 - S.chisui / 130); }
function riskText() {
  const m = S.month, peak = Math.max(RISK[7], RISK[8]);
  const exp = Math.round(S.jiki * 0.32 * lossRate());
  if (m <= 8 && m >= 4) return `台風の季節（八・九月が多い）。尾張は低地の田が多く、当たれば今年の年貢米が約${Math.round(lossRate() * 100)}%減る見込み（${exp.toLocaleString()}石）。治水 ${S.chisui}`;
  return `台風の心配は少ない時期。治水 ${S.chisui}（当たった時の損を減らす）`;
}

// ───────── 描画 ─────────
const fmt = (n) => n >= 10000 ? (n / 10000).toFixed(1) + '万' : Math.round(n).toLocaleString();
function eff(budget, abil) { return budget * (1 + abil / 200); }
export function renderHyojo() {
  const el = $('tab-hyojo');
  const rows = OFFICERS.map((o) => {
    const b = o.boost ? `<span class="boost">${o.boost.name} 残り${o.boost.left}か月</span>` : '';
    const eq = [S.guns.deployed[o.id] ? `鉄砲${S.guns.deployed[o.id]}` : '', S.horses.deployed[o.id] ? `馬${S.horses.deployed[o.id]}` : ''].filter(Boolean).join(' ');
    const asg = ASSIGN.filter((a) => a !== '採掘' || S.mine.state === 'found');
    return `<tr><td class="name"><span class="officer-with-face">${face(o.name)}<span>${o.name}<small>${o.role}・政${o.pol} 統${o.ldr} 武${o.str}</small></span></span></td>
      <td>${o.roku == null ? '—' : o.roku.toLocaleString() + '石'}</td>
      <td class="troops">${o.roku == null ? '直轄' : `<b>${o.ready}</b>/${o.base}`}${eq ? `<br><small>${eq}</small>` : ''}</td>
      <td><select data-off="${o.id}" ${o.boost ? 'disabled title="強化中は担当を固定"' : ''}>${asg.map((a) => `<option ${a === o.assign ? 'selected' : ''}>${a}</option>`).join('')}</select><br>${b}</td></tr>`;
  }).join('');
  el.innerHTML = `<div class="hy-grid"><div>${S.typhoon ? `<div class="alert">${S.typhoon}</div>` : ''}
    <h3>家臣団 <small>担当替えは命令枠を使わない</small></h3>
    <table class="off"><tr><th>武将</th><th>禄高</th><th>今出せる/基準</th><th>定時担当</th></tr>${rows}</table>
    <p class="note">普段の仕事は担当が毎月自動で進める。命令は一国につき月１件、見送って米・金・人を温存してもよい（翌月へは持ち越さない）。</p>
    <div class="mini"><span>直轄隊 ${S.direct.n}人・訓練度${S.direct.train}</span><span>鉄砲 在庫${S.guns.stock}・配備${Object.values(S.guns.deployed).reduce((a, b) => a + b, 0)}</span><span>馬 在庫${S.horses.stock}・配備${Object.values(S.horses.deployed).reduce((a, b) => a + b, 0)}</span><span>${mineText()}</span></div>
    <p class="note risk">${riskText()}</p>
    <h3>比べる状態 <small>設計の確認用</small></h3>
    <div class="examples">
      <button class="pill" data-ex="stack">四月 柴田に開墾 → 五月 木下に開墾を重ねる</button>
      <button class="pill" data-ex="rice">四月 柴田に開墾 → 五月は米の買い付けに使う</button>
      <button class="pill" data-ex="before">八月・台風の前</button>
      <button class="pill" data-ex="after">九月・台風の後の収穫</button>
      <button class="pill" data-ex="reset">最初に戻す</button>
    </div>
    <h3>記録</h3><ol class="log" reversed>${S.log.slice(-8).reverse().map((l, i) => `<li class="${i === 0 ? 'new' : ''}">${l}</li>`).join('')}</ol></div><div>
    <h3>今月の命令 <small>${S.used ? `使用済み（${S.usedFor}）` : '未使用'}</small></h3>
    <div class="cmds">${CMDS.map((q) => `<button class="cmd ${q.id === sel.cmd ? 'sel' : ''}" data-cmd="${q.id}" ${S.used ? 'disabled' : ''}><strong>${q.name}</strong><small>${q.dur ? q.dur + 'か月・追加予算' : 'その月'}</small></button>`).join('')}</div>
    ${preview()}
    <button class="go ghost" id="next-month" style="margin-top:10px">${S.used ? '月を進める' : '命令を見送って月を進める'}</button>
    </div></div>`;
  el.querySelectorAll('[data-cmd]').forEach((b) => b.onclick = () => { sel.cmd = b.dataset.cmd; sel.budget = null; renderHyojo(); });
  el.querySelectorAll('select[data-off]').forEach((s) => s.onchange = () => { const o = OFFICERS.find((q) => q.id === s.dataset.off); o.assign = s.value; ctx.note(`${o.name}の担当を${s.value}に替えた（命令枠は使わない）`); });
  el.querySelectorAll('[data-sel]').forEach((s) => s.oninput = s.onchange = () => { sel[s.dataset.sel] = s.type === 'range' || s.type === 'number' ? +s.value : s.value; if (s.dataset.sel === 'off') sel.budget = null; renderHyojo(); });
  $('cmd-go')?.addEventListener('click', decide);
  $('next-month').onclick = () => nextMonth();
  el.querySelectorAll('[data-ex]').forEach((b) => b.onclick = () => example(b.dataset.ex));
}
function mineText() {
  const m = S.mine;
  if (m.state === 'none') return '金山：未発見';
  if (m.state === 'miss') return `金山：探したが見つからない（${m.tries}回）`;
  if (m.state === 'found') return `金山：小鉱床 見込み${m.range}（採掘担当${OFFICERS.some((o) => o.assign === '採掘') ? 'あり' : 'なし'}）`;
  return '金山：掘り尽くした';
}
function preview() {
  const c = CMDS.find((q) => q.id === sel.cmd);
  if (!c) return '';
  const end = c.dur ? MONTHS[(S.month + c.dur - 1) % 12] : MONTHS[S.month];
  const lose = `<dt class="lose">代わりに</dt><dd class="lose">今月は他の命令（${CMDS.filter((q) => q !== c).slice(0, 3).map((q) => q.name).join('・')}など）を出せない</dd>`;
  let body = '';
  if (c.dur) {
    const o = OFFICERS.find((q) => q.id === sel.off) || OFFICERS[1];
    const abil = o[c.abil], cap = abil;
    const budget = Math.min(cap, sel.budget ?? cap);
    const e = eff(budget, abil);
    const busy = OFFICERS.filter((q) => q.boost && q.boost.field === c.field && q !== o);
    body = `<dt>担当</dt><dd><select data-sel="off">${OFFICERS.map((q) => `<option value="${q.id}" ${q.id === o.id ? 'selected' : ''} ${q.boost ? 'disabled' : ''}>${q.name}（${c.abil === 'pol' ? '政' : '統'}${q[c.abil]}）${q.boost ? '・強化中' : ''}</option>`).join('')}</select></dd>
      ${c.target ? `<dt>対象</dt><dd><select data-sel="target"><option value="direct" ${sel.target === 'direct' ? 'selected' : ''}>直轄隊（清洲の城番 ${S.direct.n}人）</option>${OFFICERS.filter((q) => q.roku).map((q) => `<option value="${q.id}" ${sel.target === q.id ? 'selected' : ''}>${q.name}の家中（${q.ready}/${q.base}）</option>`).join('')}</select></dd>` : ''}
      <dt>月の予算</dt><dd><input type="range" min="10" max="${cap}" step="5" value="${budget}" data-sel="budget"> ${budget}貫 <small>（上限＝${c.abil === 'pol' ? '政治' : '統率'}${abil}）</small></dd>
      <dt>先払い</dt><dd>${budget * c.dur}貫（${c.dur}か月分）　残金 ${S.gold - budget * c.dur}貫</dd>
      <dt>効き目</dt><dd>${budget}×(1+${abil}/200) = <b>${e.toFixed(1)}</b>/月</dd>
      <dt>毎月の効果</dt><dd>${c.unit(e)}</dd>
      <dt>期間</dt><dd>${MONTHS[S.month]}〜${end}（担当を固定、自動では続かない）</dd>
      ${busy.length ? `<dt>重なり</dt><dd>${busy.map((q) => `${q.name}（残り${q.boost.left}か月）`).join('・')}の${c.field}強化と重ねて効く</dd>` : ''}
      ${c.target && sel.target === 'direct' ? `<dt>直轄隊</dt><dd>現地で指揮・監督する${o.name}を任命。兵は担当の家中にはならず、担当替えでもついていかない</dd>` : ''}
      <dt class="lose">中止すると</dt><dd class="lose">出た成果は残るが、残りの強化と先払いは戻らない</dd>${lose}`;
    sel._go = { c, o, budget, e };
  } else if (c.id === 'torihiki') {
    const it = ITEMS[sel.item], qty = Math.min(it.max, sel.qty || 0), cost = Math.round(qty * it.price);
    body = `<dt>品目</dt><dd><select data-sel="item">${Object.entries(ITEMS).map(([k, v]) => `<option value="${k}" ${k === sel.item ? 'selected' : ''}>${v.name}（${v.price}貫/${v.unit}）</option>`).join('')}</select></dd>
      <dt>量</dt><dd><input type="number" min="0" max="${it.max}" step="${it.max > 100 ? 100 : 5}" value="${qty}" data-sel="qty" style="width:80px"> ${it.unit} <small>この商人の上限 ${it.max}${it.unit}/月</small></dd>
      <dt>${sel.item === 'rice_sell' ? '入る銭' : '支払い'}</dt><dd>${cost}貫</dd>
      ${sel.item === 'gun' || sel.item === 'horse' ? `<dt>扱い</dt><dd>国の在庫に入り、平時に自分の城で武将の隊へ配る。配っても熟練した兵は増えない</dd>` : ''}
      ${lose}`;
    sel._go = { c, qty, cost };
  } else if (c.id === 'toyo') {
    const cd = CANDIDATES[sel.cand];
    body = `<dt>候補</dt><dd class="portrait-choice">${face(cd.name)}<select data-sel="cand">${CANDIDATES.map((q, i) => `<option value="${i}" ${i === +sel.cand ? 'selected' : ''}>${q.name}（政${q.pol} 統${q.ldr} 武${q.str}）</option>`).join('')}</select></dd>
      <dt>求める禄</dt><dd>${cd.roku}石（直轄 ${fmt(S.jiki)} → ${fmt(S.jiki - cd.roku)}石）</dd>
      <dt>家中兵</dt><dd>見込み ${cd.troops}人（定数は禄で決まり、すぐ満員にはならない）</dd>
      <dt>人物</dt><dd>${cd.note}</dd>${lose}`;
    sel._go = { c, cd };
  } else if (c.id === 'domei') {
    body = `<dt>相手</dt><dd><select data-sel="ally"><option value="mikawa">松平元康（三河）</option><option value="saito">斎藤義龍（美濃）</option><option value="kitabatake">北畠具教（伊勢）</option></select></dd>
      <dt>使者</dt><dd>林秀貞（政71）</dd><dt>条件</dt><dd>贈り物 200貫（交渉条件で、別の命令にはしない）</dd><dt>効果</dt><dd>約束の中身・守られ方は未決</dd>${lose}`;
    sel._go = { c };
  } else if (c.id === 'tanko') {
    body = `<dt>国の見込み</dt><dd>尾張は史実の金山がなく、見つかっても小さく早く枯れる（発見率 低）</dd>
      <dt>費用</dt><dd>120貫</dd><dt>見つかったら</dt><dd>武将の定時担当に「採掘」を置いた月だけ掘れる。見込みは範囲で示し、採掘量と残量は分けて出す</dd>
      <dt>引き直し</dt><dd>同じ山は再度探しても結果が変わらない</dd>${lose}`;
    sel._go = { c };
  }
  return `<div class="preview"><strong>${c.name}</strong><dl>${body}</dl>
    <button class="go" id="cmd-go" ${S.used ? 'disabled' : ''}>${S.used ? '今月の命令は使用済み' : 'この命令に決める'}</button></div>`;
}
function decide() {
  const g = sel._go;
  if (!g || S.used) return;
  const c = g.c;
  if (c.dur) {
    const { o, budget, e } = g;
    if (o.boost) return;
    S.gold -= budget * c.dur;
    o.boost = { name: c.name, field: c.field, left: c.dur, cmd: c.id, eff: e, target: c.target ? sel.target : null };
    o.assign = c.field;
    S.log.push(`${MONTHS[S.month]}：${o.name}に${c.name}の追加予算 月${budget}貫×${c.dur}（効き目${e.toFixed(1)}）`);
    applyBoost(o, true);
  } else if (c.id === 'torihiki') {
    const { qty, cost } = g;
    if (sel.item === 'rice_buy') { S.rice += qty; S.gold -= cost; }
    if (sel.item === 'rice_sell') { S.rice -= qty; S.gold += cost; }
    if (sel.item === 'gun') { S.guns.stock += qty; S.gold -= cost; }
    if (sel.item === 'horse') { S.horses.stock += qty; S.gold -= cost; }
    S.log.push(`${MONTHS[S.month]}：商人取引 ${ITEMS[sel.item].name} ${qty}${ITEMS[sel.item].unit}（${cost}貫）`);
    ctx.note(`商人取引：${ITEMS[sel.item].name} ${qty}${ITEMS[sel.item].unit}`);
  } else if (c.id === 'toyo') {
    const cd = g.cd;
    S.jiki -= cd.roku;
    OFFICERS.push({ id: 'cand' + sel.cand, name: cd.name, role: '新参', roku: cd.roku, base: cd.troops, ready: 2, assign: '城番', boost: null, pol: cd.pol, ldr: cd.ldr, str: cd.str });
    CANDIDATES.splice(sel.cand, 1); sel.cand = 0;
    S.log.push(`${MONTHS[S.month]}：${cd.name}を禄${cd.roku}石で召し抱えた`);
    ctx.note(`${cd.name}を登用。定時担当と３か月の事業を任せられる人が増えた`);
  } else if (c.id === 'domei') {
    S.gold -= 200;
    S.log.push(`${MONTHS[S.month]}：同盟の使者を送った（結果と約束の扱いは未決）`);
  } else if (c.id === 'tanko') {
    S.gold -= 120; S.mine.tries++;
    // 国ごとに決まった結果（引き直せない）：尾張は二度目で小鉱床
    if (S.mine.tries >= 2) { S.mine.state = 'found'; S.mine.size = 520; S.mine.left = 520; S.mine.range = '300〜700貫'; S.log.push(`${MONTHS[S.month]}：東の山で小さな金の鉱脈が見つかった（見込み300〜700貫）`); ctx.note('小さな金山が見つかった。定時担当に「採掘」を置いた月だけ掘れる'); }
    else { S.mine.state = 'miss'; S.log.push(`${MONTHS[S.month]}：山を探したが見つからなかった`); ctx.note('探鉱：今回は見つからない'); }
  }
  S.used = true; S.usedFor = c.name;
  sel.cmd = null;
  ctx.updateBar(); renderHyojo(); ctx.renderTown();
}
function applyBoost(o, first) {
  const c = CMDS.find((q) => q.id === o.boost.cmd);
  if (c.apply) {
    c.apply(o.boost.eff);
    const ch = K.applyState(true);
    if (first) {
      ctx.goView(c.focus === 'fields' ? 'fields' : c.focus === 'town' ? 'town' : 'river', 2);
      ctx.note(`${o.name}：${c.name}。${c.focus === 'fields' ? '城に近い原野から田に変わる' : c.focus === 'town' ? `大手道に町家が${ch.length}軒建った` : '五条川に堤が立ち上がる'}`);
    }
  } else if (c.id === 'bohei') {
    const add = Math.round(o.boost.eff * 0.7);
    if (o.boost.target === 'direct') S.direct.n += add, S.direct.train = Math.round((S.direct.train * (S.direct.n - add) + 20 * add) / S.direct.n);
    else { const t = OFFICERS.find((q) => q.id === o.boost.target); if (t) t.ready = Math.min(t.base, t.ready + add); }
    if (first) ctx.note(`${o.name}：募兵（${o.boost.target === 'direct' ? '直轄隊' : '家中'}）+${add}人/月`);
  } else if (c.id === 'kunren') {
    const d = o.boost.eff / 30;
    if (o.boost.target === 'direct') S.direct.train = Math.round(S.direct.train + d * (1 - S.direct.train / 140));
    if (first) ctx.note(`${o.name}：重点訓練。高い水準ほど伸びにくい`);
  }
}
function nextMonth() {
  for (const o of OFFICERS) if (o.boost) {
    o.boost.left--;
    if (o.boost.left > 0) applyBoost(o, false);
    else { S.log.push(`${o.name}の${o.boost.name}強化が終わった`); o.boost = null; }
  }
  // 採掘：担当を置いた月だけ
  const miners = OFFICERS.filter((o) => o.assign === '採掘');
  if (S.mine.state === 'found' && miners.length) {
    const dug = Math.min(S.mine.left, miners.reduce((a, o) => a + 30 + o.pol * 0.4, 0) | 0);
    S.mine.left -= dug; S.gold += dug;
    S.log.push(`採掘 +${dug}貫`);
    if (S.mine.left <= 0) { S.mine.state = 'gone'; S.log.push('金山を掘り尽くした'); }
  }
  const income = Math.round(200 + S.shogyo * 9);
  S.gold += income;
  S.rice -= 1400;
  S.month = (S.month + 1) % 12;
  if (S.month === 0) S.year++;
  S.typhoon = null;
  K.STATE.flood = 0;
  // 台風（仮の当たり方：八月に当たる年として描く）
  if (S.month === 7) typhoonHit();
  if (S.month === 8) harvest();
  S.used = false; S.usedFor = null;
  S.log.push(`${MONTHS[S.month]}になった。銭 +${income}貫、兵糧 -1,400石`);
  K.applyState(true);
  ctx.updateBar(); renderHyojo(); ctx.renderTown();
  ctx.note(`${MONTHS[S.month]}の評定`);
}
function typhoonHit() {
  const r = lossRate();
  S.harvestCut = r;
  K.STATE.flood = Math.min(1, 1.3 - S.chisui / 100);
  S.typhoon = `八月：台風が尾張を通った。低地の田が水をかぶり、今年の年貢米が約${Math.round(r * 100)}%減る見込み。蔵の米と石高は減らない。（治水${S.chisui}）`;
  S.log.push(S.typhoon);
  ctx.goView('river', 2);
}
function harvest() {
  const full = Math.round(S.jiki * 0.32), got = Math.round(full * (1 - S.harvestCut));
  S.rice += got;
  S.log.push(`九月：年貢米 ${got.toLocaleString()}石が蔵に入った${S.harvestCut ? `（平年 ${full.toLocaleString()}石、台風で −${(full - got).toLocaleString()}）` : ''}`);
  if (S.harvestCut) S.typhoon = `九月の収穫：平年なら${full.toLocaleString()}石のところ、台風で${got.toLocaleString()}石。治水を上げていれば損は小さかった。不足は備蓄か米の買い付けで埋める。`;
  S.harvestCut = 0;
}

// ───────── 比べる状態 ─────────
function resetAll() {
  Object.assign(S, fresh());
  OFFICERS.length = 0; OFFICERS.push(...JSON.parse(JSON.stringify(FRESH_OFF)));
  Object.assign(K.STATE, { kaikon: 0.35, shogyo: 0.45, chisui: 0.3, flood: 0 });
}
function example(k) {
  resetAll();
  const boost = (oid, cmd, budget) => {
    const c = CMDS.find((q) => q.id === cmd), o = OFFICERS.find((q) => q.id === oid);
    sel = { ...sel, cmd, off: oid, budget };
    preview(); decide();
  };
  if (k === 'stack' || k === 'rice') {
    boost('shibata', 'kaikon', 48);
    nextMonth();
    if (k === 'stack') { boost('tokichiro', 'kaikon', 88); ctx.note('五月：柴田の開墾（残り2か月）に木下の開墾が重なる。五・六月は両方が効く'); }
    else {
      sel = { ...sel, cmd: 'torihiki', item: 'rice_buy', qty: 1500 }; preview(); decide();
      sel.cmd = 'kaikon'; sel.off = 'tokichiro';
      ctx.note('五月：枠を米の買い付けに使った。柴田の開墾は続くが、木下に二件目の開墾は出せない');
    }
  } else if (k === 'before') {
    S.month = 7; S.chisui = 30; S.typhoon = `八月の評定：台風が近づく時期。今年当たれば年貢米が約${Math.round(lossRate() * 100)}%減る見込み（治水30）。今月の一手で治水を足すか、米を買って備えるか。`;
    sel.cmd = 'chisui'; sel.off = 'sakumamori';
  } else if (k === 'after') {
    S.month = 6; nextMonth(); nextMonth();
  } else if (k === 'reset') ctx.note('最初の状態（永禄三年四月）に戻した');
  K.applyState(false);
  ctx.updateBar(); renderHyojo(); ctx.renderTown();
}

export function initHyojo(c) { ctx = c; }
export function yearName() { return `永禄${YEARS[S.year - 1] || S.year}年 ${MONTHS[S.month]}`; }
