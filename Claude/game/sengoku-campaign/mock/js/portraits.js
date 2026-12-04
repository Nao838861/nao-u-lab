// 1560年の武将肖像。評定・広域図・合戦で同じ画像を使う。
const ids = Object.freeze({
  '織田信長': 'nobunaga',
  '柴田勝家': 'shibata',
  '林秀貞': 'hayashi',
  '佐久間信盛': 'sakumanobu',
  '佐久間盛重': 'sakumamori',
  '木下藤吉郎': 'tokichiro',
  '今川義元': 'imagawa',
  '斎藤義龍': 'saito',
  '北畠具教': 'kitabatake',
  '六角義賢': 'rokkaku',
  '丹羽長秀': 'niwa',
  '前田利家': 'maeda',
  '滝川一益': 'takigawa',
  '朝比奈泰朝': 'asahina',
  '松平元康': 'motoyasu',
  '井伊直盛': 'ii-naomori',
  '長井道利': 'nagai',
  '日根野弘就': 'hineno',
  '安藤守就': 'ando',
  '氏家直元': 'ujiie',
  '稲葉良通': 'inaba',
  '長野具藤': 'nagano',
  '服部友貞': 'hattori',
  '織田信清': 'nobukiyo',
});
const base = new URL('../img/faces/', import.meta.url);
export function face(name) {
  const id = ids[name] || ids[name.replace(/(?:・(?:鉄砲|騎馬|歩兵))+$/, '')];
  return id ? `<img class="officer-face" src="${new URL(id + '.jpg', base).href}" alt="" width="32" height="32" decoding="async" draggable="false">` : '';
}
if (!document.querySelector('link[data-officer-faces]')) {
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = new URL('../portraits.css', import.meta.url).href;
  css.dataset.officerFaces = '';
  document.head.append(css);
}
