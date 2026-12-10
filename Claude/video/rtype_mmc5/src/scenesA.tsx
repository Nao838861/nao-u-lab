import React from 'react';
import {Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {Bg, C, FONT, SceneTitle, cueOf, Fade} from './common';
import {Card, Clip, Label, PixImg, SrcTag, ZoomClip, win} from './parts';

const S = (id: string) => (i: number) => cueOf(id, i);

/* ---------- S01 オープニング ---------- */
export const S01: React.FC = () => {
  const f = useCurrentFrame();
  const c = S('S01');
  const three = win(f, c(2) - 10, c(3) - 10);
  const one = 1 - win(f, c(2) - 10);
  const end = win(f, c(3) - 10);
  return (
    <Bg>
      <div style={{opacity: one}}>
        <Clip src="video/hw_full.mp4" x={240} y={40} w={1440} h={810} from={60 * 46} volume={(fr) => interpolate(fr, [c(0) - 30, c(0)], [0.8, 0.15], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})} color={C.green} />
        <SrcTag k="hwCam" x={262} y={58} />
      </div>
      <div style={{opacity: three}}>
        {[
          {src: 'video/hw_full.mp4', from: 60 * 11, t: '回転リング'},
          {src: 'video/hw_full.mp4', from: 60 * 53, t: '反射レーザー'},
          {src: 'video/hw_full.mp4', from: 60 * 70, t: 'ボスの尻尾'},
        ].map((v, i) => (
          <React.Fragment key={i}>
            <Clip src={v.src} x={50 + i * 615} y={150} w={590} h={442} from={v.from} at={c(2) - 10} loop={(v as {loop?: number}).loop} fit="cover" color={C.green} />
            <Label x={50 + i * 615} y={605} w={590} align="center" size={38}>{v.t}</Label>
          </React.Fragment>
        ))}
        <SrcTag k="hwCam" x={50} y={92} />
        <Fade at={c(2) + 20} style={{position: 'absolute', left: 0, right: 0, top: 690, textAlign: 'center', fontSize: 50, fontWeight: 800}}>
          主役は <span style={{color: C.cyan}}>BG（背景）</span> の絵
        </Fade>
      </div>
      <div style={{opacity: end}}>
        <Clip src="video/hw_full.mp4" x={500} y={90} w={920} h={518} from={60 * 66} at={c(3) - 10} color={C.green} />
        <SrcTag k="hwCam" x={520} y={108} />
        <Fade at={c(3) + 30} style={{position: 'absolute', left: 0, right: 0, top: 700, textAlign: 'center', fontSize: 46, fontWeight: 800, color: C.sub}}>
          背景を毎フレーム描き直す時間はない
        </Fade>
        <Fade at={c(4)} style={{position: 'absolute', left: 0, right: 0, top: 770, textAlign: 'center', fontSize: 76, fontWeight: 900}}>
          描かずに、<span style={{color: C.amber}}>選ぶ</span>
        </Fade>
      </div>
    </Bg>
  );
};

/* ---------- S02 レーザーと黒い溝 ---------- */
// public/img/groove_*.png は Mesen 比較映像（開発途中の版）から同じ場所を切り出したもの（112×40ドット）
const NES = {gray: '#4f4f4f', red: '#b53120', blue: '#1e5be8', cyan: '#a8f0ff', black: '#000000', lblue: '#4cc6f0'};
const Chip: React.FC<{c: string; code: string; x: number; y: number; on?: number; cross?: boolean}> = ({c, code, x, y, on = 1, cross}) => (
  <div style={{position: 'absolute', left: x, top: y, width: 120, textAlign: 'center', opacity: 0.25 + 0.75 * on}}>
    <div style={{width: 120, height: 84, background: c, borderRadius: 8, border: '3px solid #ffffff55', position: 'relative'}}>
      {cross && <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 70, color: C.red, fontWeight: 900}}>×</div>}
    </div>
    <div style={{fontSize: 24, color: C.sub, fontWeight: 700, marginTop: 6}}>{code}</div>
  </div>
);

export const S02: React.FC = () => {
  const f = useCurrentFrame();
  const c = S('S02');
  // 場面のまとまり
  const pA = win(f, 0, c(1) - 10);            // 映像＋前後
  const pB = win(f, c(1) - 10, c(4) - 10);     // パレット
  const pC = win(f, c(4) - 10, c(5) - 10);     // 不採用案
  const pD = win(f, c(5) - 10, c(12) - 10);    // 拡張属性
  const pE = win(f, c(12) - 10, c(14) - 10);   // サイクル
  const pL = win(f, c(14) - 10, c(17) - 10);   // 書き換えたマス（重ね表示）
  const pF = win(f, c(17) - 10);               // 途切れ
  return (
    <Bg>
      <SceneTitle label="レーザーと黒い溝" />
      {/* A: 実際の映像と同じ場所の前後 */}
      <div style={{opacity: pA}}>
        <ZoomClip src="video/emu_gray_blue.mp4" srcW={1024} srcH={520} crop={{x: 16, y: 40, w: 496, h: 448}} x={70} y={130} w={820} h={740} from={60 * 16} />
        <SrcTag k="mesenOld" x={90} y={148} extra="（溝をグレーにした版）" />
        <Label x={960} y={140} size={34}>光の前</Label>
        <PixImg src="img/groove_before.png" x={960} y={190} w={896} h={320} color={C.line} />
        <Label x={960} y={540} size={34} color={C.cyan}>光の通過中：溝の黒が消える</Label>
        <PixImg src="img/groove_after.png" x={960} y={590} w={896} h={320} color={C.cyan} />
      </div>
      {/* B: 4色の制約 */}
      <div style={{opacity: pB}}>
        <Label x={120} y={140} size={40}>MMC5 の BG タイル：8×8ドットごとにパレットを選べる。1枚で使えるのは <span style={{color: C.amber}}>パレットの4色</span></Label>
        <PixImg src="img/groove_before.png" x={120} y={230} w={784} h={280} color={C.line} />
        <PixImg src="img/groove_after.png" x={120} y={560} w={784} h={280} color={C.cyan} />
        <div style={{position: 'absolute', left: 120, top: 230, width: 784, height: 280, backgroundImage: 'linear-gradient(rgba(255,255,255,.22) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.22) 1px, transparent 1px)', backgroundSize: '56px 56px', opacity: win(f, c(1) + 40)}} />
        <Label x={980} y={250} size={32}>床のタイル</Label>
        <Chip c={NES.black} code="黒" x={980} y={300} />
        <Chip c={NES.gray} code="グレー" x={1120} y={300} />
        <Chip c={NES.blue} code="青など" x={1260} y={300} />
        <Label x={980} y={560} size={32} color={C.cyan}>レーザーの通るタイル</Label>
        <Chip c={NES.gray} code="グレー" x={980} y={610} on={win(f, c(2))} />
        <Chip c={NES.red} code="赤" x={1120} y={610} on={win(f, c(2) + 10)} />
        <Chip c={NES.blue} code="青" x={1260} y={610} on={win(f, c(2) + 20)} />
        <Chip c={NES.cyan} code="水色" x={1400} y={610} on={win(f, c(2) + 30)} />
        <Chip c={NES.black} code="黒の枠なし" x={1580} y={610} on={win(f, c(2) + 60) * 0.6} cross />
        <Fade at={c(3)} style={{position: 'absolute', left: 980, top: 780, fontSize: 36, fontWeight: 800, color: C.amber}}>→ 溝の黒を、あえてグレーに寄せた</Fade>
      </div>
      {/* C2: 芯の色の比較（大きく） */}
      <div style={{opacity: win(f, c(4) - 10, c(5) - 10)}}>
        <Label x={60} y={130} size={38}>比べた案：芯の色</Label>
        <ZoomClip src="video/emu_cyan_white.mp4" srcW={1536} srcH={520} crop={{x: 0, y: 26, w: 1536, h: 494}} x={60} y={200} w={1800} h={579} from={60} at={c(4) - 10}  loop={780} />
        {[{t: '採用：水色の芯', col: C.green}, {t: '白い芯（縁は同じ青）', col: C.red}, {t: '白い芯（縁を明るい青に）', col: C.red}].map((x, i) => (
          <Label key={i} x={60 + i * 600} y={792} w={600} align="center" size={32} color={x.col}>{x.t}</Label>
        ))}
        <SrcTag k="mesenOld" x={1440} y={130} />
      </div>
      {/* D0: タイル番号 × バンクの組み合わせ */}
      <Combo />
      {/* D: 拡張属性モード */}
      <ExAttr />
      {/* E: サイクル */}
      <div style={{opacity: pE}}>
        <Label x={160} y={170} size={40}>1マス書き換えるコスト（目安）</Label>
        <CycleBar y={290} label="ExRAM" sub="即値で直接書く" cyc={6} color={C.green} at={c(12)} />
        <CycleBar y={430} label="ネームテーブル（VRAM）" sub="$2006 上位・下位 → $2007 値" cyc={18} color={C.amber} at={c(12) + 40} />
        <Fade at={c(13)} style={{position: 'absolute', left: 160, top: 600, fontSize: 44, fontWeight: 800, lineHeight: 1.6}}>
          タイル番号 <span style={{color: C.sub}}>42</span> は<span style={{color: C.amber}}>そのまま</span>。<br />
          書き換えるのは <span style={{color: C.green}}>ExRAM の1バイト</span> だけ<br /><span style={{color: C.amber}}>→ ネームテーブルを書き換えるより 約3倍速い</span>
        </Fade>
      </div>
      {/* L: 書き換えたマスの重ね表示 */}
      <div style={{opacity: pL}}>
        <Label x={100} y={130} size={34}>そのフレームで書き換えたマス</Label>
        <Label x={100} y={180} size={24} color={C.sub}><span style={{color: '#3ce678'}}>■ 緑：ExRAM だけ書き換え</span>　<span style={{color: '#ffaa28'}}>■ オレンジ：タイル番号も書き換え</span></Label>
        <div style={{opacity: 1 - win(f, c(16) - 10)}}>
          <Clip src="video/ov_reflect.mp4" x={100} y={230} w={720} h={675} from={0} at={c(14) - 10} loop={350} color={C.cyan} />
          <SrcTag k="mesen" x={120} y={248} extra="終盤・反射レーザー" />
        </div>
        <div style={{opacity: win(f, c(16) - 10)}}>
          <Clip src="video/ov_antiair.mp4" x={100} y={230} w={720} h={675} from={0} at={c(16) - 10} loop={260} color={C.cyan} />
          <SrcTag k="mesen" x={120} y={248} extra="終盤・対空レーザー" />
        </div>
        <Card x={880} y={240} w={960} color={C.amber} title="本来の最小コスト" sub="光が変わったマスだけ書く" on={win(f, c(15))} fs={32}>
          <div style={{fontSize: 26, fontWeight: 700, marginTop: 8, lineHeight: 1.6}}>反射レーザーなら、値が変わるのは <span style={{color: C.amber}}>先頭と末尾の2〜3マスだけ</span></div>
        </Card>
        <Card x={880} y={500} w={960} color={C.green} title="この移植のやり方" sub="前のレーザーを全部消す → 今のレーザーを全部描く" on={win(f, c(16))} fs={32}>
          <div style={{fontSize: 26, fontWeight: 700, marginTop: 8, lineHeight: 1.6}}>ExRAM は1回約6サイクル → 1フレーム50〜60回書いても <span style={{color: C.green}}>約350サイクル</span>で間に合う</div>
        </Card>
        <Label x={880} y={790} size={22} color={C.sub}>Mesen ・ 13.75 Mbit版。装備は試射モードで付け、終盤の通路で撮影</Label>
      </div>
      {/* F: 途切れ */}
      <div style={{opacity: pF}}>
        <PixImg src="img/reflection-detail.png" x={170} y={130} w={600} h={790} color={C.line} />
        <Label x={170} y={928} size={24} color={C.sub}>Mesen ・ 初期版 v004 の画面（2倍）</Label>
        <Fade at={c(17) + 20} style={{position: 'absolute', left: 860, top: 260, width: 960, fontSize: 42, fontWeight: 800, lineHeight: 1.6}}>
          光の絵を用意できたのは、<br />合成の準備があるタイルだけ。
        </Fade>
        <Fade at={c(17) + 140} style={{position: 'absolute', left: 860, top: 470, width: 960, fontSize: 36, fontWeight: 700, color: C.sub, lineHeight: 1.6}}>
          壁の近くで光が途切れるのは、<br />合成を持たないタイルや、色の壊れる位置を避けた代償。<br />リング区間の反射の一部はスプライトで補う。
        </Fade>
      </div>
    </Bg>
  );
};

/** 拡張属性モードの考え方：ネームテーブルのタイル番号 × ExRAM で選ぶバンク → 1マスの絵 */
const Combo: React.FC = () => {
  const f = useCurrentFrame();
  const c = S('S02');
  const o = win(f, c(5) - 10, c(8) - 10);
  const banks = [
    {k: 'A', t: '床だけ', img: 'img/tile_before.png'},
    {k: 'B', t: '床＋光', img: 'img/tile_after.png'},
    {k: 'C', t: '床＋別の位置の光', img: ''},
  ];
  const sel = f < c(7) ? 1 : Math.floor((f - c(7)) / 50) % 3;
  const cell = 92;
  return (
    <div style={{opacity: o}}>
      <Label x={100} y={130} size={36}>MMC5 拡張属性モード：1マスの絵は「組み合わせ」で決まる</Label>
      {/* 入力 */}
      <div style={{position: 'absolute', left: 100, top: 260, opacity: win(f, c(6))}}>
        <div style={{fontSize: 28, fontWeight: 800, color: C.sub}}>ネームテーブル</div>
        <div style={{marginTop: 8, width: 200, height: 120, borderRadius: 12, border: `3px solid ${C.sub}`, background: C.panel, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
          <div style={{fontSize: 64, fontWeight: 900}}>42</div>
        </div>
        <div style={{fontSize: 24, color: C.sub, marginTop: 6}}>何番の絵か</div>
        <div style={{fontSize: 44, fontWeight: 900, margin: '10px 0 0 80px'}}>×</div>
        <div style={{fontSize: 28, fontWeight: 800, color: C.green, marginTop: 4}}>ExRAM（1マス1バイト）</div>
        <div style={{marginTop: 8, width: 200, height: 120, borderRadius: 12, border: `3px solid ${C.green}`, background: `${C.green}22`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, fontWeight: 900}}>バンク {banks[sel].k}</div>
        <div style={{fontSize: 24, color: C.sub, marginTop: 6}}>どのバンクから取るか</div>
      </div>
      {/* CHR のバンク */}
      <div style={{position: 'absolute', left: 520, top: 230, opacity: win(f, c(6) + 30)}}>
        <div style={{fontSize: 28, fontWeight: 800, color: C.sub, marginBottom: 10}}>CHR（絵の置き場）：バンクごとに 0〜255 番の絵</div>
        {banks.map((b, i) => (
          <div key={i} style={{display: 'flex', alignItems: 'center', marginBottom: 20}}>
            <div style={{width: 210, fontSize: 28, fontWeight: 800, color: sel === i ? C.amber : C.text}}>バンク {b.k}<div style={{fontSize: 20, color: C.sub}}>{b.t}</div></div>
            {[40, 41, 42, 43, 44].map((n) => {
              const hit = n === 42 && sel === i;
              return (
                <div key={n} style={{width: cell, height: cell, marginRight: 10, borderRadius: 6, overflow: 'hidden', position: 'relative', border: `3px solid ${hit ? C.amber : n === 42 ? C.sub : C.line}`, boxShadow: hit ? `0 0 26px ${C.amber}aa` : 'none', background: '#2a3350'}}>
                  {n === 42 && b.img ? <Img src={staticFile(b.img)} style={{width: '100%', height: '100%', imageRendering: 'pixelated'}} /> : null}
                  {n === 42 && !b.img ? <div style={{position: 'absolute', inset: 0, background: 'repeating-linear-gradient(45deg,#4f4f4f 0 8px,#3a7bd5 8px 12px)'}} /> : null}
                  <div style={{position: 'absolute', left: 4, bottom: 2, fontSize: 18, fontWeight: 800, color: '#fff', textShadow: '0 1px 3px #000'}}>{n}</div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {/* 出てくる絵 */}
      <div style={{position: 'absolute', left: 1460, top: 300, textAlign: 'center', opacity: win(f, c(6) + 60)}}>
        <div style={{fontSize: 28, fontWeight: 800, marginBottom: 10}}>画面のマスに出る絵</div>
        <div style={{width: 280, height: 280, border: `4px solid ${C.amber}`, borderRadius: 10, overflow: 'hidden', position: 'relative', background: '#2a3350'}}>
          {banks[sel].img ? <Img src={staticFile(banks[sel].img)} style={{width: '100%', height: '100%', imageRendering: 'pixelated'}} /> : <div style={{position: 'absolute', inset: 0, background: 'repeating-linear-gradient(45deg,#4f4f4f 0 20px,#3a7bd5 20px 30px)'}} />}
        </div>
        <div style={{fontSize: 28, fontWeight: 800, marginTop: 10, color: C.amber}}>42番 × バンク{banks[sel].k}</div>
      </div>
      <Fade at={c(7) + 40} style={{position: 'absolute', left: 520, top: 640, width: 1300, fontSize: 32, fontWeight: 800, lineHeight: 1.6}}>
        番号は42のまま、<span style={{color: C.green}}>ExRAM でバンクを変えるだけ</span>で、別の絵が出る
      </Fade>
      <Label x={520} y={720} size={22} color={C.sub}>A・B の絵は Mesen 映像からの切り出し（8×8ドット、例）。C は説明用の模様</Label>
    </div>
  );
};

const CycleBar: React.FC<{y: number; label: string; sub: string; cyc: number; color: string; at: number}> = ({y, label, sub, cyc, color, at}) => {
  const f = useCurrentFrame();
  const p = win(f, at, undefined, 30);
  return (
    <div style={{position: 'absolute', left: 160, top: y}}>
      <div style={{fontSize: 32, fontWeight: 800}}>{label} <span style={{fontSize: 24, color: C.sub, fontWeight: 600}}>{sub}</span></div>
      <div style={{marginTop: 10, height: 64, width: cyc * 60 * p, background: `${color}cc`, border: `2px solid ${color}`, borderRadius: 6, display: 'flex', alignItems: 'center', paddingLeft: 16, fontSize: 32, fontWeight: 800, whiteSpace: 'nowrap', boxSizing: 'border-box'}}>
        {p > 0.9 ? `約${cyc}サイクル` : ''}
      </div>
    </div>
  );
};

/** 1マスの図：ネームテーブルの番号は固定、ExRAM の1バイトでバンクとパレットを選ぶ */
const ExAttr: React.FC = () => {
  const f = useCurrentFrame();
  const c = S('S02');
  const o = win(f, c(8) - 10, c(12) - 10);
  // ExRAM の選択：c(11) 以降、光が来たら B、去ったら A に戻る、を繰り返す
  const t = f - c(11);
  const sel = t < 0 ? 0 : Math.floor(t / 70) % 2 === 0 ? 1 : 0;
  const banks = [
    {name: 'バンク A の 42番', sub: '床だけ', img: 'img/tile_before.png'},
    {name: 'バンク B の 42番', sub: '床＋光（合成済み）', img: 'img/tile_after.png'},
  ];
  return (
    <div style={{opacity: o}}>
      <Label x={110} y={130} size={36}>MMC5 拡張属性モード（1マスぶん）</Label>
      {/* ネームテーブル */}
      <div style={{position: 'absolute', left: 110, top: 230, width: 400, opacity: win(f, c(8))}}>
        <div style={{fontSize: 30, fontWeight: 800, color: C.sub}}>ネームテーブル</div>
        <div style={{marginTop: 10, width: 220, height: 160, borderRadius: 12, border: `3px solid ${C.sub}`, background: C.panel, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 80, fontWeight: 900}}>42</div>
        <div style={{fontSize: 26, color: C.sub, marginTop: 10}}>タイル番号（変えない）</div>
      </div>
      {/* ExRAM */}
      <div style={{position: 'absolute', left: 110, top: 520, width: 520, opacity: win(f, c(9))}}>
        <div style={{fontSize: 30, fontWeight: 800, color: C.green}}>ExRAM（1マス1バイト）</div>
        <div style={{display: 'flex', marginTop: 10}}>
          {['P', 'P', 'B', 'B', 'B', 'B', 'B', 'B'].map((b, i) => (
            <div key={i} style={{width: 56, height: 80, border: `2px solid ${i < 2 ? C.violet : C.green}`, background: i < 2 ? `${C.violet}33` : `${C.green}33`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 34, fontWeight: 800, marginRight: 4}}>{b}</div>
          ))}
        </div>
        <div style={{fontSize: 25, color: C.sub, marginTop: 10, lineHeight: 1.5}}><span style={{color: C.violet}}>上位2ビット：パレット</span>　<span style={{color: C.green}}>下位6ビット：4 KiB 単位のCHRバンク</span><br />（さらに上位は $5130）</div>
      </div>
      {/* バンク */}
      {banks.map((b, i) => {
        const on = win(f, c(10) + i * 30);
        const active = f >= c(11) && sel === i;
        return (
          <div key={i} style={{position: 'absolute', left: 1060, top: 200 + i * 330, opacity: on}}>
            <div style={{fontSize: 30, fontWeight: 800, color: active ? C.amber : C.text}}>{b.name} <span style={{fontSize: 24, color: C.sub}}>{b.sub}</span></div>
            <div style={{marginTop: 10, width: 256, height: 256, border: `4px solid ${active ? C.amber : C.line}`, boxShadow: active ? `0 0 30px ${C.amber}88` : 'none', borderRadius: 8, overflow: 'hidden'}}>
              <Img src={staticFile(b.img)} style={{width: '100%', height: '100%', imageRendering: 'pixelated'}} />
            </div>
          </div>
        );
      })}
      <Fade at={c(10) + 60} style={{position: 'absolute', left: 1400, top: 300, width: 460, fontSize: 28, color: C.sub, lineHeight: 1.6, fontWeight: 700}}>
        光が別の高さ・角度を通る絵も、<br />別のバンクの同じ番号に置く
      </Fade>
      {/* 矢印：ExRAM → 選ばれたバンク */}
      {f >= c(11) && (
        <svg style={{position: 'absolute', left: 0, top: 0}} width={1920} height={1080}>
          <line x1={640} y1={600} x2={1050} y2={sel === 0 ? 360 : 690} stroke={C.amber} strokeWidth={8} strokeLinecap="round" />
          <circle cx={1050} cy={sel === 0 ? 360 : 690} r={12} fill={C.amber} />
        </svg>
      )}
      <Fade at={c(11)} style={{position: 'absolute', left: 1400, top: 640, width: 460, fontSize: 34, fontWeight: 800, lineHeight: 1.5}}>
        光が来たら <span style={{color: C.amber}}>B</span>、<br />去ったら <span style={{color: C.amber}}>A</span> に戻す
      </Fade>
      <Label x={110} y={850} size={22} color={C.sub}>タイルの絵は Mesen 映像からの切り出し（8×8ドット、例）</Label>
    </div>
  );
};

/* ---------- S03 回転リング ---------- */
import v004 from './v004oam.json';
import rw from './ringwrites.json';
import swap from './ringswap.json';

// 抽象図：輪の上の20か所、うち3か所が空き（C字）。1か所ぶんを12段階で進む
const SLOTS = 20, STEPS = 12;
const RingSlots: React.FC<{cx: number; cy: number; r: number; step: number}> = ({cx, cy, r, step}) => {
  const items = [];
  for (let i = 0; i < SLOTS; i++) {
    const a0 = (i / SLOTS) * Math.PI * 2 - Math.PI / 2;
    items.push(<circle key={'s' + i} cx={cx + Math.cos(a0) * r} cy={cy + Math.sin(a0) * r} r={6} fill="#ffffff33" />);
  }
  for (let i = 0; i < SLOTS; i++) {
    if (i < 3) continue; // C字の切れ目
    const a = ((i + step / STEPS) / SLOTS) * Math.PI * 2 - Math.PI / 2;
    items.push(<circle key={'d' + i} cx={cx + Math.cos(a) * r} cy={cy + Math.sin(a) * r} r={r * 0.15} fill={i === 3 ? `${C.amber}55` : '#2a3350'} stroke={i === 3 ? C.amber : '#c9d3ea'} strokeWidth={3} />);
  }
  return <>{items}</>;
};

// コマ番号 k（0〜11）を出している (ExRAM の組, $5130) と、付け替えの有無
const STEP_STATE: {g: number; u: number; swap?: number}[] = [
  {g: 50, u: 2, swap: 49}, {g: 50, u: 3}, {g: 50, u: 0}, {g: 51, u: 1, swap: 50}, {g: 51, u: 2}, {g: 51, u: 3},
  {g: 52, u: 0, swap: 51}, {g: 52, u: 1}, {g: 52, u: 2}, {g: 49, u: 3, swap: 52}, {g: 49, u: 0}, {g: 49, u: 1},
];
// 表：組 × $5130 → コマ番号（同じ絵は付け替え用の複製）
const TABLE: Record<number, number[]> = {50: [2, 3, 0, 1], 51: [6, 3, 4, 5], 52: [6, 7, 8, 9], 49: [10, 11, 0, 9]};
const GROUPS = [50, 51, 52, 49];


/** ダブルバッファ：表の組（いま参照中）と裏の組（次）。輪の約160マスの ExRAM を3フレームに分けて表→裏へ書き換える。
 *  左：実際の画面に、その3フレームで書いたマス（実測）を順に塗る。右：表と裏の組の中身（実際のコマの絵） */
const DoubleBuffer: React.FC<{f: number; start: number; on: number}> = ({f, start, on}) => {
  const SW = swap as unknown as {waves: number[][][]};
  const CYC = 300;
  const t = Math.max(0, f - start) % CYC;
  const wave = t < 60 ? 0 : t < 110 ? 1 : t < 160 ? 2 : t < 210 ? 3 : 4;
  const done = wave === 4;
  const K = 2.5, MX = 80, MY = 220;
  const FRONT = C.green, BACK = C.violet;
  const counts = SW.waves.map((w) => w.length);
  const written = counts.slice(0, Math.min(wave, 3)).reduce((a, b) => a + b, 0);
  const strip = (g: number, y: number, role: string, col: string, pics: number[], hi: number) => (
    <div style={{position: 'absolute', left: 1040, top: y}}>
      <div style={{fontSize: 26, fontWeight: 800, color: col, marginBottom: 6}}>{role}<span style={{fontSize: 20, color: C.sub}}>　ExRAM の組 {g}</span></div>
      <div style={{display: 'flex', gap: 10}}>
        {pics.map((n, u) => (
          <div key={u} style={{textAlign: 'center'}}>
            <div style={{width: 180, height: 160, border: `4px solid ${u === hi ? C.amber : `${col}88`}`, boxShadow: u === hi ? `0 0 22px ${C.amber}99` : 'none', borderRadius: 8, overflow: 'hidden'}}>
              <Img src={staticFile(`img/ring_step${String(n).padStart(2, '0')}.png`)} style={{width: '100%', height: '100%', imageRendering: 'pixelated'}} />
            </div>
            <div style={{fontSize: 18, fontWeight: 800, color: u === hi ? C.amber : C.sub}}>$5130={u}・コマ{n}</div>
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <div style={{opacity: on}}>
      <div style={{position: 'absolute', left: MX, top: MY, width: 256 * K, height: 240 * K, border: `3px solid ${C.line}`, borderRadius: 8, overflow: 'hidden'}}>
        <Img src={staticFile('img/ring_swap_bg.png')} style={{width: '100%', height: '100%', imageRendering: 'pixelated', opacity: 0.45}} />
      </div>
      <svg style={{position: 'absolute', left: MX, top: MY}} width={256 * K} height={240 * K}>
        {SW.waves.map((cells, wi) => cells.map(([x, y], j) => {
          const toBack = !done && wave > wi;
          const now = !done && wave === wi + 1;
          const col = toBack ? BACK : FRONT;
          return <rect key={wi + '-' + j} x={x * K + 1} y={y * K + 1} width={8 * K - 2} height={8 * K - 2} fill={col} opacity={now ? 0.9 : 0.5} stroke={now ? '#fff' : col} strokeWidth={now ? 2 : 1} />;
        }))}
      </svg>
      <div style={{position: 'absolute', left: MX, top: MY + 240 * K + 8, width: 256 * K, fontSize: 22, fontWeight: 800}}>
        <span style={{color: FRONT}}>■ 表の組を参照</span>　<span style={{color: BACK}}>■ 裏の組を参照</span>　<span style={{color: C.sub}}>（輪の約160マス・実測）</span>
      </div>
      {strip(done ? 51 : 50, 220, done ? '表の組（入れ替わった）' : '表の組（いま参照中）', FRONT, done ? [6, 3, 4, 5] : [2, 3, 0, 1], 1)}
      {strip(done ? 52 : 51, 470, done ? '裏の組（次の準備）' : '裏の組（次に使う）', BACK, done ? [6, 7, 8, 9] : [6, 3, 4, 5], done ? -1 : 1)}
      <div style={{position: 'absolute', left: 1040, top: 720, width: 800, padding: '14px 20px', borderRadius: 12, background: C.panel, border: `3px solid ${wave >= 1 && !done ? BACK : C.line}`, fontSize: 26, fontWeight: 800, lineHeight: 1.6}}>
        {wave === 0 && <>いま画面はコマ3。表と裏の両方に、同じコマ3がある</>}
        {wave >= 1 && wave <= 3 && <>{wave}フレーム目：{counts[wave - 1]}マスを 表 → 裏 へ（計 {written}マス）<br /><span style={{color: C.sub, fontSize: 22}}>どちらもコマ3なので、画面は変わらない</span></>}
        {done && <>書き換え完了：<span style={{color: FRONT}}>裏が表になった</span><br /><span style={{color: C.sub, fontSize: 22}}>ここからコマ4・5・6 へ進める</span></>}
      </div>
    </div>
  );
};

export const S03: React.FC = () => {
  const f = useCurrentFrame();
  const c = S('S03');
  const pA = win(f, 0, c(2) - 10);
  const pB = win(f, c(2) - 10, c(4) - 10);
  const pC = win(f, c(4) - 10, c(5) - 10);
  const pD = win(f, c(5) - 10, c(6) - 10);
  const pE = win(f, c(6) - 10, c(7) - 10);
  const pG = win(f, c(7) - 10, c(8) - 10);
  const pF = win(f, c(8) - 10);
  const V = v004 as {spr: {i: number; x: number; y: number}[]; cnt: number[]; hidden: number[]};
  const K = 2.3, OX = 1020, OY = 170;
  const kStep = Math.max(0, Math.floor((f - c(5)) / 18)) % 12;
  const st = STEP_STATE[kStep];
  return (
    <Bg>
      <SceneTitle label="回転リング" />
      {/* A：スプライト版 */}
      <div style={{opacity: pA}}>
        <Clip src="video/v004_sprite.mp4" x={60} y={140} w={800} h={750} from={0} color={C.cyan} />
        <SrcTag k="mesenOld" x={80} y={158} extra="v004・スプライト版" />
        <Fade at={c(0) + 30} style={{position: 'absolute', left: 1020, top: 140, fontSize: 30, fontWeight: 800}}>円盤 24×24ドット ＝ スプライト 3×3枚</Fade>
        <Fade at={c(1)} style={{position: 'absolute', left: 1020, top: 190, fontSize: 30, fontWeight: 800}}>スプライトは <span style={{color: C.red}}>横1列に8枚まで</span></Fade>
        <div style={{opacity: win(f, c(1) + 90)}}>
          <div style={{position: 'absolute', left: OX, top: OY + 120, width: 256 * K, height: 240 * K, border: `3px solid ${C.line}`, borderRadius: 8, overflow: 'hidden'}}>
            <Img src={staticFile('img/v004_heavy.png')} style={{width: '100%', height: '100%', imageRendering: 'pixelated', opacity: 0.55}} />
          </div>
          <svg style={{position: 'absolute', left: OX, top: OY + 120}} width={256 * K} height={240 * K}>
            {V.cnt.map((n, y) => n > 8 ? <rect key={y} x={0} y={y * K} width={256 * K} height={K} fill={C.red} opacity={0.22} /> : null)}
            {V.spr.map((sp) => {
              const hid = V.hidden.includes(sp.i);
              return <rect key={sp.i} x={sp.x * K} y={sp.y * K} width={8 * K} height={8 * K} fill="none" stroke={hid ? C.red : C.cyan} strokeWidth={hid ? 3 : 1.5} strokeDasharray={hid ? '6 4' : undefined} />;
            })}
          </svg>
          <div style={{position: 'absolute', left: OX, top: OY + 120 + 240 * K + 8, fontSize: 20, color: C.sub, fontWeight: 700}}>
            v004・フレーム830のOAM　<span style={{color: C.cyan}}>□ スプライト</span><br /><span style={{color: C.red}}>赤の帯：8枚を超えた走査線／点線：その行で欠けるスプライト</span>
          </div>
        </div>
      </div>
      {/* B：スプライトでは足りない → BG */}
      <div style={{opacity: pB}}>
        <Clip src="video/v004_sprite.mp4" x={60} y={210} w={560} h={525} from={120} at={c(2) - 10} color={C.red} />
        <Label x={60} y={150} size={30} color={C.red}>スプライト版：円盤10個（原作の約半分）</Label>
        <Clip src="video/hw_full.mp4" x={680} y={210} w={1180} h={664} from={60 * 9} at={c(2) - 10} color={C.green} />
        <Label x={680} y={150} size={30} color={C.green}>BG版：円盤17個（原作に近い密さ）</Label>
        <SrcTag k="hwCam" x={700} y={228} />
        <Fade at={c(2) + 20} style={{position: 'absolute', left: 60, top: 750, width: 580, fontSize: 28, fontWeight: 800, lineHeight: 1.5}}>
          スプライトでは数が足りず<span style={{color: C.amber}}>原作を再現できない</span> → BGで輪を動かす
        </Fade>
      </div>
      {/* C：円環の性質と12コマ */}
      <div style={{opacity: pC}}>
        <svg style={{position: 'absolute', left: 0, top: 0}} width={1920} height={1080}>
          <RingSlots cx={420} cy={520} r={290} step={Math.floor(Math.max(0, f - c(4)) / 12) % STEPS} />
        </svg>
        <Label x={160} y={860} size={22} color={C.sub}>説明用の図：オレンジの円盤が1か所ぶん進む間に12コマ</Label>
        <Fade at={c(4)} style={{position: 'absolute', left: 820, top: 150, width: 1040, fontSize: 32, fontWeight: 800, lineHeight: 1.6}}>
          1個ぶん進むと、隣の円盤が元の場所に来て <span style={{color: C.amber}}>同じ絵に戻る</span>
        </Fade>
        <div style={{position: 'absolute', left: 820, top: 250, display: 'grid', gridTemplateColumns: 'repeat(6, 166px)', gap: 8, opacity: win(f, c(4) + 150)}}>
          {Array.from({length: 12}).map((_, k) => {
            const cur = f >= c(4) + 150 && Math.floor((f - c(4) - 150) / 12) % 12 === k;
            return (
              <div key={k} style={{textAlign: 'center'}}>
                <div style={{width: 166, height: 148, border: `3px solid ${cur ? C.amber : C.line}`, borderRadius: 6, overflow: 'hidden'}}>
                  <Img src={staticFile(`img/ring_step${String(k).padStart(2, '0')}.png`)} style={{width: '100%', height: '100%', imageRendering: 'pixelated'}} />
                </div>
                <div style={{fontSize: 22, fontWeight: 800, color: cur ? C.amber : C.sub}}>コマ{k}</div>
              </div>
            );
          })}
        </div>
        <Fade at={c(4) + 180} style={{position: 'absolute', left: 820, top: 640, width: 1040, fontSize: 28, fontWeight: 800}}>
          1個ぶんの動き ＝ <span style={{color: C.amber}}>12コマ</span>を CHR に用意<span style={{fontSize: 22, color: C.sub}}>（画像：Mesen ・ 13.75 Mbit版の画面）</span>
        </Fade>
      </div>
      {/* D：バンクの切り替えだけで次のコマへ */}
      <div style={{opacity: pD}}>
        <div style={{position: 'absolute', left: 120, top: 170, display: 'flex', gap: 40, alignItems: 'center'}}>
          <div style={{width: 640, height: 569, border: `4px solid ${C.amber}`, borderRadius: 8, overflow: 'hidden'}}>
            <Img src={staticFile(`img/ring_step${String(kStep).padStart(2, '0')}.png`)} style={{width: '100%', height: '100%', imageRendering: 'pixelated'}} />
          </div>
          <div style={{fontSize: 36, fontWeight: 800, lineHeight: 1.8}}>
            <div>画面：<span style={{color: C.amber}}>コマ{kStep}</span></div>
            <div>CHR バンク（$5130）= <span style={{color: C.violet}}>{st.u}</span></div>
            <div style={{fontSize: 30, color: C.sub, marginTop: 16}}>3フレームに1回、<br />バンクを1回切り替えるだけで<br />輪全体が次のコマへ</div>
          </div>
        </div>
      </div>
      {/* E：ダブルバッファ */}
      <div style={{opacity: pE}}>
        <Label x={80} y={140} size={34}>ダブルバッファ：表と裏の2組のバンク、ExRAM を3フレームかけて書き換え</Label>
        <DoubleBuffer f={f} start={c(6)} on={win(f, c(6) - 10)} />
      </div>
      {/* G：C字の切れ目（実測の重ね表示） */}
      <div style={{opacity: pG}}>
        <Clip src="video/ov_ring.mp4" x={400} y={130} w={760} h={712} from={10} at={c(7) - 10} loop={198} color={C.cyan} />
        <SrcTag k="mesen" x={420} y={148} extra="書き換えたマス" />
        <Fade at={c(7) + 20} style={{position: 'absolute', left: 1200, top: 260, width: 660, fontSize: 32, fontWeight: 800, lineHeight: 1.7}}>
          <span style={{color: '#3ce678'}}>■</span> 輪全体が光る：<br />ダブルバッファの書き換え（3フレーム）<br /><br /><span style={{color: '#3ce678'}}>■</span> 切れ目のまわりだけ光る：<br /><span style={{color: C.amber}}>C字の切れ目を5マスほど書き換え</span>
        </Fade>
      </div>
      {/* F：60回と20コマ */}
      <div style={{opacity: pF}}>
        <Clip src="video/hw_full.mp4" x={400} y={200} w={1120} h={630} from={60 * 12} at={c(8) - 10} color={C.green} />
        <SrcTag k="hwCam" x={420} y={218} />
        <div style={{position: 'absolute', left: 260, top: 130, width: 1400, textAlign: 'center', fontSize: 34, fontWeight: 900, background: 'rgba(5,8,18,.85)', padding: '8px 0'}}>
          画面と自機・弾：毎秒 約60回　／　<span style={{color: C.amber}}>輪の回転：3フレームに1コマ ＝ 毎秒 約20コマ</span>
        </div>
      </div>
    </Bg>
  );
};
