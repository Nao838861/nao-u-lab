import sys; sys.path.insert(0,'../end_out')
from _sub import sub
sub('site/js/main.js',[
 ("// 家康の台詞が始まれば、同じ刻に並んだ追撃の札を待つ間も兵を動かす。\n","""// 次の出来事に間に合わない時だけ、二人目からの台詞の間と余韻を一度だけ詰める。上の説明を読む時間（scene.readBy まで）と、最初の台詞までの間は削らない
function trimSceneReading(scene, talk, now, shortage) {
  const spare = scene.readyAt - Math.max(now, scene.readBy);
  if (scene.trimmed || shortage <= 0 || !talk || !(spare > 0) || !Number.isFinite(spare) || scene.info.cine || scene.info.lineTrimMs) return;
  scene.trimmed = true; shortage = Math.min(shortage, spare);
  const at = Math.max(now - talk.start, talk.items[0].t0), last = talk.items.at(-1);
  const tailCut = Math.min(shortage, Math.max(0, talk.fadeAt - talk.start - Math.max(at, last.t1)) * 0.7);
  const unread = Math.max(0, last.t1 - at), lineCut = Math.min(shortage - tailCut, unread * 0.18), fraction = unread > 0 ? lineCut / unread : 0, cut = tailCut + lineCut;
  for (const item of talk.items) { item.t0 -= Math.max(0, item.t0 - at) * fraction; item.t1 -= Math.max(0, item.t1 - at) * fraction; }
  talk.fadeAt -= cut; talk.end -= cut; scene.readyAt -= cut; scene.paceUntil -= cut;
}
// 家康の台詞が始まれば、同じ刻に並んだ追撃の札を待つ間も兵を動かす。
"""),
 ("上映時間に配る。説明を読む時間は、次の出来事が近くても削らない\n","上映時間に配る。\n"),
 ("  const closing = play.autoCam && !manualCamera ? activeScene.closingShot : 0;\n  let remaining","""  const closing = play.autoCam && !manualCamera ? activeScene.closingShot : 0;
  // 見せ場の冒頭や下山の号令に合わせた減速だけで収まる間は、台詞を詰めない。
  const timeAtSpeed = advance > 0 ? (limit - from) * elapsed / advance : Infinity;
  trimSceneReading(activeScene, talk, now, activeScene.paceUntil - now + (closing - timeAtSpeed) * 1000);
  let remaining"""),
 ("const scene = { info, eventTime: e.t, finish, readyAt: cineFig ? Infinity : readUntil,","const scene = { info, eventTime: e.t, finish, readyAt: cineFig ? Infinity : readUntil, readBy: shown ? 0 : now + readMs(info),"),
])
