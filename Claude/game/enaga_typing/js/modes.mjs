// モード＝出題で「英字・日本語・声」のどれを見せるかの組み合わせ
export const MODES = [
  {id: 'see', name: '見て打つ', short: '見', en: true, ja: true, voice: true, desc: '英語を 見て 打つ'},
  {id: 'listen', name: '聞いて打つ', short: '聞', en: false, ja: true, voice: true, desc: '声と 日本語で つづりを 思い出す'},
  {id: 'voice', name: '声だけ', short: '声', en: false, ja: false, voice: true, desc: '声だけを 聞いて つづる'},
  {id: 'jp', name: '日本語だけ', short: '日', en: false, ja: true, voice: false, desc: '日本語から 英語を 思い出す'},
];
export const modeById = id => MODES.find(m => m.id === id) || MODES[0];
// 同じ音の単語は、声だけモードでも 日本語を出す
export const showJa = (mode, word) => mode.ja || (!mode.en && word.hom);
export const HINT_MS = 2000;
// 1文字目は 声を聞いて 思い出す 時間が いるので 長めに待つ
export const HINT_FIRST_MS = 5000;
