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
          {src: 'video/hw_boss48.mp4', from: 0, t: 'ボスの尻尾', loop: 480},
        ].map((v, i) => (
          <React.Fragment key={i}>
            <Clip src={v.src} x={50 + i * 615} y={150} w={590} h={442} from={v.from} at={c(2) - 10} loop={(v as {loop?: number}).loop} fit="cover" color={C.green} />
            <Label x={50 + i * 615} y={605} w={590} align="center" size={38}>{v.t}</Label>
          </React.Fragment>
        ))}
        <SrcTag k="hwCam" x={50} y={92} extra="（尻尾は EverDrive の取り込み映像）" />
        <Fade at={c(2) + 20} style={{position: 'absolute', left: 0, right: 0, top: 690, textAlign: 'center', fontSize: 50, fontWeight: 800}}>
          主役は <span style={{color: C.cyan}}>BG（背景）</span> の絵
        </Fade>
      </div>
      <div style={{opacity: end}}>
        <Clip src="video/hw_boss48.mp4" x={560} y={60} w={800} h={600} from={0} at={c(3) - 10} loop={480} color={C.green} />
        <SrcTag k="hw" x={580} y={78} />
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
  const pC = win(f, c(4) - 10, c(6) - 10);     // 不採用案
  const pD = win(f, c(6) - 10, c(11) - 10);    // 拡張属性
  const pE = win(f, c(11) - 10, c(13) - 10);   // サイクル
  const pL = win(f, c(13) - 10, c(16) - 10);   // 書き換えたマス（重ね表示）
  const pF = win(f, c(16) - 10);               // 途切れ
  return (
    <Bg>
      <SceneTitle label="レーザーと黒い溝" />
      {/* A: 実際の映像と同じ場所の前後 */}
      <div style={{opacity: pA}}>
        <ZoomClip src="video/emu_gray_blue.mp4" srcW={1024} srcH={520} crop={{x: 16, y: 40, w: 496, h: 448}} x={70} y={130} w={820} h={740} from={1380} />
        <SrcTag k="mesenOld" x={90} y={148} extra="（溝をグレーにした版）" />
        <Label x={960} y={140} size={34}>光の前</Label>
        <PixImg src="img/groove_before.png" x={960} y={190} w={896} h={320} color={C.line} />
        <Label x={960} y={540} size={34} color={C.cyan}>光の通過中：溝の黒が消える</Label>
        <PixImg src="img/groove_after.png" x={960} y={590} w={896} h={320} color={C.cyan} />
      </div>
      {/* B: 4色の制約 */}
      <div style={{opacity: pB}}>
        <Label x={120} y={140} size={40}>BG のタイル：8×8ドット、1枚で使えるのは <span style={{color: C.amber}}>パレットの4色</span></Label>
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
      {/* C1: 溝の色の比較 */}
      <div style={{opacity: win(f, c(4) - 10, c(5) - 10)}}>
        <Label x={120} y={130} size={38}>比べた案 ①：溝の色</Label>
        <PixImg src="img/groove_after.png" x={110} y={200} w={1700} h={300} color={C.green} />
        <Label x={130} y={506} size={34} color={C.green}>採用：溝をグレーに（光のまわりがすっきり）</Label>
        <PixImg src="img/groove_blue.png" x={110} y={560} w={1700} h={300} color={C.red} />
        <Label x={130} y={866} size={34} color={C.red}>不採用：溝を青に（光のまわりに青がにじむ）</Label>
      </div>
      {/* C2: 芯の色の比較（大きく） */}
      <div style={{opacity: win(f, c(5) - 10, c(6) - 10)}}>
        <Label x={60} y={130} size={38}>比べた案 ②：芯の色</Label>
        <ZoomClip src="video/emu_cyan_white.mp4" srcW={1536} srcH={520} crop={{x: 0, y: 26, w: 1536, h: 494}} x={60} y={200} w={1800} h={579} from={60 * 17} at={c(5) - 10} loop={60 * 9} />
        {[{t: '採用：水色の芯', col: C.green}, {t: '白い芯（縁は同じ青）', col: C.red}, {t: '白い芯（縁を明るい青に）', col: C.red}].map((x, i) => (
          <Label key={i} x={60 + i * 600} y={792} w={600} align="center" size={32} color={x.col}>{x.t}</Label>
        ))}
        <SrcTag k="mesenOld" x={1440} y={130} />
      </div>
      {/* D: 拡張属性モード */}
      <ExAttr />
      {/* E: サイクル */}
      <div style={{opacity: pE}}>
        <Label x={160} y={170} size={40}>1マス書き換えるコスト（目安）</Label>
        <CycleBar y={290} label="ExRAM" sub="即値で直接書く" cyc={6} color={C.green} at={c(11)} />
        <CycleBar y={430} label="ネームテーブル（VRAM）" sub="$2006 上位・下位 → $2007 値" cyc={18} color={C.amber} at={c(11) + 40} />
        <Fade at={c(12)} style={{position: 'absolute', left: 160, top: 600, fontSize: 44, fontWeight: 800, lineHeight: 1.6}}>
          タイル番号 <span style={{color: C.sub}}>42</span> は<span style={{color: C.amber}}>そのまま</span>。<br />
          書き換えるのは <span style={{color: C.green}}>ExRAM の1バイト</span> だけ
        </Fade>
      </div>
      {/* L: 書き換えたマスの重ね表示 */}
      <div style={{opacity: pL}}>
        <Label x={100} y={130} size={34}>そのフレームで書き換えたマス</Label>
        <Label x={100} y={180} size={24} color={C.sub}><span style={{color: '#3ce678'}}>■ 緑：ExRAM だけ書き換え</span>　<span style={{color: '#ffaa28'}}>■ オレンジ：タイル番号も書き換え</span></Label>
        <div style={{opacity: 1 - win(f, c(15) - 10)}}>
          <Clip src="video/ov_reflect.mp4" x={100} y={230} w={720} h={675} from={0} at={c(13) - 10} loop={350} color={C.cyan} />
          <SrcTag k="mesen" x={120} y={248} extra="終盤・反射レーザー" />
        </div>
        <div style={{opacity: win(f, c(15) - 10)}}>
          <Clip src="video/ov_antiair.mp4" x={100} y={230} w={720} h={675} from={0} at={c(15) - 10} loop={260} color={C.cyan} />
          <SrcTag k="mesen" x={120} y={248} extra="終盤・対空レーザー" />
        </div>
        <Card x={880} y={240} w={960} color={C.cyan} title="反射レーザー" sub="今の版：光の入ったマスを毎フレームまるごと書き直す（約25マス）" on={win(f, c(14))} fs={32}>
          <div style={{fontSize: 26, fontWeight: 700, marginTop: 8, lineHeight: 1.6}}>値が本当に変わるのは <span style={{color: C.amber}}>先頭と末尾の2〜3マスだけ</span></div>
        </Card>
        <Card x={880} y={500} w={960} color={C.violet} title="対空レーザー" sub="弧が広がりながら進む → 値の変わるマスは1フレーム約9" on={win(f, c(15))} fs={32}>
          <div style={{fontSize: 26, fontWeight: 700, marginTop: 8, lineHeight: 1.6}}>どちらも書き換えは 1フレーム 20〜30マス ほど</div>
        </Card>
        <Label x={880} y={790} size={22} color={C.sub}>Mesen ・ 13.75 Mbit版。装備は試射モードで付け、終盤の通路で撮影</Label>
      </div>
      {/* F: 途切れ */}
      <div style={{opacity: pF}}>
        <PixImg src="img/reflection-detail.png" x={170} y={130} w={600} h={790} color={C.line} />
        <Label x={170} y={928} size={24} color={C.sub}>Mesen ・ 初期版 v004 の画面（2倍）</Label>
        <Fade at={c(16) + 20} style={{position: 'absolute', left: 860, top: 260, width: 960, fontSize: 42, fontWeight: 800, lineHeight: 1.6}}>
          光の絵を用意できたのは、<br />合成の準備があるタイルだけ。
        </Fade>
        <Fade at={c(16) + 140} style={{position: 'absolute', left: 860, top: 470, width: 960, fontSize: 36, fontWeight: 700, color: C.sub, lineHeight: 1.6}}>
          壁の近くで光が途切れるのは、<br />合成を持たないタイルや、色の壊れる位置を避けた代償。<br />リング区間の反射の一部はスプライトで補う。
        </Fade>
      </div>
    </Bg>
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
  const o = win(f, c(6) - 10, c(11) - 10);
  // ExRAM の選択：c(10) 以降、光が来たら B、去ったら A に戻る、を繰り返す
  const t = f - c(10);
  const sel = t < 0 ? 0 : Math.floor(t / 70) % 2 === 0 ? 1 : 0;
  const banks = [
    {name: 'バンク A の 42番', sub: '床だけ', img: 'img/tile_before.png'},
    {name: 'バンク B の 42番', sub: '床＋光（合成済み）', img: 'img/tile_after.png'},
  ];
  return (
    <div style={{opacity: o}}>
      <Label x={110} y={130} size={36}>MMC5 拡張属性モード（1マスぶん）</Label>
      {/* ネームテーブル */}
      <div style={{position: 'absolute', left: 110, top: 230, width: 400, opacity: win(f, c(6) + 40)}}>
        <div style={{fontSize: 30, fontWeight: 800, color: C.sub}}>ネームテーブル</div>
        <div style={{marginTop: 10, width: 220, height: 160, borderRadius: 12, border: `3px solid ${C.sub}`, background: C.panel, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 80, fontWeight: 900}}>42</div>
        <div style={{fontSize: 26, color: C.sub, marginTop: 10}}>タイル番号（変えない）</div>
      </div>
      {/* ExRAM */}
      <div style={{position: 'absolute', left: 110, top: 520, width: 520, opacity: win(f, c(8))}}>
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
        const on = win(f, c(9) + i * 30);
        const active = f >= c(10) && sel === i;
        return (
          <div key={i} style={{position: 'absolute', left: 1060, top: 200 + i * 330, opacity: on}}>
            <div style={{fontSize: 30, fontWeight: 800, color: active ? C.amber : C.text}}>{b.name} <span style={{fontSize: 24, color: C.sub}}>{b.sub}</span></div>
            <div style={{marginTop: 10, width: 256, height: 256, border: `4px solid ${active ? C.amber : C.line}`, boxShadow: active ? `0 0 30px ${C.amber}88` : 'none', borderRadius: 8, overflow: 'hidden'}}>
              <Img src={staticFile(b.img)} style={{width: '100%', height: '100%', imageRendering: 'pixelated'}} />
            </div>
          </div>
        );
      })}
      <Fade at={c(9) + 60} style={{position: 'absolute', left: 1400, top: 300, width: 460, fontSize: 28, color: C.sub, lineHeight: 1.6, fontWeight: 700}}>
        光が別の高さ・角度を通る絵も、<br />別のバンクの同じ番号に置く
      </Fade>
      {/* 矢印：ExRAM → 選ばれたバンク */}
      {f >= c(10) && (
        <svg style={{position: 'absolute', left: 0, top: 0}} width={1920} height={1080}>
          <line x1={640} y1={600} x2={1050} y2={sel === 0 ? 360 : 690} stroke={C.amber} strokeWidth={8} strokeLinecap="round" />
          <circle cx={1050} cy={sel === 0 ? 360 : 690} r={12} fill={C.amber} />
        </svg>
      )}
      <Fade at={c(10)} style={{position: 'absolute', left: 1400, top: 640, width: 460, fontSize: 34, fontWeight: 800, lineHeight: 1.5}}>
        光が来たら <span style={{color: C.amber}}>B</span>、<br />去ったら <span style={{color: C.amber}}>A</span> に戻す
      </Fade>
      <Label x={110} y={850} size={22} color={C.sub}>タイルの絵は Mesen 映像からの切り出し（8×8ドット、例）</Label>
    </div>
  );
};

/* ---------- S03 回転リング ---------- */
import v004 from './v004oam.json';
import rw from './ringwrites.json';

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

const BankTable: React.FC<{k: number; on: number}> = ({k, on}) => {
  const st = STEP_STATE[k];
  return (
    <div style={{position: 'absolute', left: 100, top: 300, opacity: on}}>
      <div style={{display: 'grid', gridTemplateColumns: '220px repeat(4, 150px)', gap: 8}}>
        <div />
        {[0, 1, 2, 3].map((u) => <div key={u} style={{textAlign: 'center', fontSize: 26, fontWeight: 800, color: st.u === u ? C.violet : C.sub}}>$5130 = {u}</div>)}
        {GROUPS.map((g) => (
          <React.Fragment key={g}>
            <div style={{fontSize: 26, fontWeight: 800, color: st.g === g ? C.green : st.swap === g ? '#8d9bc2' : C.sub, display: 'flex', alignItems: 'center'}}>ExRAM の組 {g}{st.g === g ? '（表）' : st.swap === g ? '（元の表）' : ''}</div>
            {[0, 1, 2, 3].map((u) => {
              const cur = st.g === g && st.u === u;
              const old = st.swap === g && st.u === u;
              const dup = Object.entries(TABLE).filter(([gg, v]) => Number(gg) !== g && v[u] === TABLE[g][u]).length > 0;
              return (
                <div key={u} style={{height: 64, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26, fontWeight: 800,
                  background: cur ? `${C.amber}55` : old ? `${C.amber}22` : C.panel, border: `3px ${dup ? 'dashed' : 'solid'} ${cur ? C.amber : old ? `${C.amber}99` : C.line}`, color: cur || old ? C.text : C.sub}}>
                  コマ{TABLE[g][u]}
                </div>
              );
            })}
          </React.Fragment>
        ))}
      </div>
      <div style={{fontSize: 22, color: C.sub, marginTop: 12, fontWeight: 700}}>点線の枠：となりの組と同じ絵（付け替え用の複製）。ROM の CHR を読んで確認</div>
    </div>
  );
};

export const S03: React.FC = () => {
  const f = useCurrentFrame();
  const c = S('S03');
  const pA = win(f, 0, c(4) - 10);
  const pB = win(f, c(4) - 10, c(6) - 10);
  const pC = win(f, c(6) - 10, c(8) - 10);
  const pD = win(f, c(8) - 10, c(14) - 10);
  const pE = win(f, c(14) - 10, c(16) - 10);
  const pF = win(f, c(16) - 10, c(17) - 10);
  const pG = win(f, c(17) - 10);
  // v004 の OAM：画面座標 → 図の座標
  const V = v004 as {spr: {i: number; x: number; y: number}[]; cnt: number[]; hidden: number[]};
  const K = 2.3, OX = 1020, OY = 170;
  // コマ送り：c(9) から 45 フレームで1コマ
  const kStep = Math.max(0, Math.floor((f - c(9)) / 45)) % 12;
  const st = STEP_STATE[kStep];
  const W = rw as {frames: number[]; ex: number[]; up: number[]};
  const maxEx = Math.max(...W.ex);
  return (
    <Bg>
      <SceneTitle label="回転リング" />
      {/* A：スプライト版 */}
      <div style={{opacity: pA}}>
        <Clip src="video/v004_sprite.mp4" x={60} y={140} w={800} h={750} from={0} color={C.cyan} />
        <SrcTag k="mesenOld" x={80} y={158} extra="v004・スプライト版" />
        <Fade at={c(0) + 30} style={{position: 'absolute', left: 1020, top: 140, fontSize: 30, fontWeight: 800}}>円盤 24×24ドット ＝ スプライト 3×3枚</Fade>
        <Fade at={c(1)} style={{position: 'absolute', left: 1020, top: 190, fontSize: 30, fontWeight: 800}}>スプライトは <span style={{color: C.red}}>横1列に8枚まで</span></Fade>
        <div style={{opacity: win(f, c(2))}}>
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
        <Fade at={c(3)} style={{position: 'absolute', left: 1020, top: 240, fontSize: 28, fontWeight: 800}}>
          リング区間600フレーム中 <span style={{color: C.red}}>419フレーム</span>で8枚超え
        </Fade>
      </div>
      {/* B：スプライトでは足りない → BG */}
      <div style={{opacity: pB}}>
        <Clip src="video/v004_sprite.mp4" x={60} y={210} w={560} h={525} from={120} at={c(4) - 10} color={C.red} />
        <Label x={60} y={150} size={30} color={C.red}>スプライト版：円盤10個（原作の約半分）</Label>
        <Clip src="video/hw_full.mp4" x={680} y={210} w={1180} h={664} from={60 * 9} at={c(4) - 10} color={C.green} />
        <Label x={680} y={150} size={30} color={C.green}>BG版：円盤17個（原作に近い密さ）</Label>
        <SrcTag k="hwCam" x={700} y={228} />
        <Fade at={c(4) + 20} style={{position: 'absolute', left: 60, top: 750, width: 580, fontSize: 28, fontWeight: 800, lineHeight: 1.5}}>
          スプライトでは数が足りず<span style={{color: C.amber}}>原作を再現できない</span> → BGで輪を動かす
        </Fade>
      </div>
      {/* C：20か所と12コマ */}
      <div style={{opacity: pC}}>
        <svg style={{position: 'absolute', left: 0, top: 0}} width={1920} height={1080}>
          <RingSlots cx={420} cy={520} r={290} step={Math.floor(Math.max(0, f - c(6)) / 12) % (STEPS * 2) % STEPS + (Math.floor(Math.max(0, f - c(6)) / 12) % (STEPS * 2) >= STEPS ? 0 : 0)} />
        </svg>
        <Label x={160} y={860} size={22} color={C.sub}>説明用の図：20か所のうち3か所が空き（C字）。オレンジの円盤が1か所ぶん進む間に12コマ</Label>
        <Fade at={c(6)} style={{position: 'absolute', left: 820, top: 150, width: 1040, fontSize: 32, fontWeight: 800, lineHeight: 1.6}}>
          円盤を置く場所は <span style={{color: C.amber}}>20か所</span>（3か所が空き → 17個）<br />1個ぶん進むと、隣の円盤が元の場所に来て <span style={{color: C.amber}}>同じ絵に戻る</span>
        </Fade>
        <div style={{position: 'absolute', left: 820, top: 300, display: 'grid', gridTemplateColumns: 'repeat(6, 166px)', gap: 8, opacity: win(f, c(7))}}>
          {Array.from({length: 12}).map((_, k) => {
            const cur = f >= c(7) && Math.floor((f - c(7)) / 12) % 12 === k;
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
        <Fade at={c(7) + 30} style={{position: 'absolute', left: 820, top: 690, width: 1040, fontSize: 28, fontWeight: 800, lineHeight: 1.6}}>
          12コマの絵を CHR に用意。輪にかかる約160マスの <span style={{color: C.amber}}>タイル番号は一度も変えない</span>
          <div style={{fontSize: 22, color: C.sub}}>コマの画像：Mesen ・ 13.75 Mbit版の画面（3フレームおき）</div>
        </Fade>
      </div>
      {/* D：表と裏 */}
      <div style={{opacity: pD}}>
        <div style={{position: 'absolute', left: 100, top: 140, display: 'flex', alignItems: 'flex-end', gap: 14, opacity: win(f, c(8))}}>
          <div style={{fontSize: 28, fontWeight: 800}}>マスの絵のバンク ＝</div>
          <div style={{padding: '10px 18px', border: `3px solid ${C.violet}`, background: `${C.violet}22`, borderRadius: 8, fontSize: 28, fontWeight: 800}}>$5130（上位2ビット・画面全体で1つ）</div>
          <div style={{fontSize: 28, fontWeight: 800}}>＋</div>
          <div style={{padding: '10px 18px', border: `3px solid ${C.green}`, background: `${C.green}22`, borderRadius: 8, fontSize: 28, fontWeight: 800}}>ExRAM（下位6ビット・マスごと）</div>
        </div>
        <BankTable k={kStep} on={win(f, c(9) - 20)} />
        <div style={{position: 'absolute', left: 1000, top: 300, width: 860, opacity: win(f, c(9))}}>
          <div style={{display: 'flex', gap: 20, alignItems: 'center'}}>
            <div style={{width: 300, height: 267, border: `4px solid ${C.amber}`, borderRadius: 8, overflow: 'hidden'}}>
              <Img src={staticFile(`img/ring_step${String(kStep).padStart(2, '0')}.png`)} style={{width: '100%', height: '100%', imageRendering: 'pixelated'}} />
            </div>
            <div style={{fontSize: 30, fontWeight: 800, lineHeight: 1.7}}>
              <div style={{color: C.amber}}>コマ{kStep}</div>
              <div>$5130 = <span style={{color: C.violet}}>{st.u}</span></div>
              <div>ExRAM の組 = <span style={{color: C.green}}>{st.g}</span></div>
            </div>
          </div>
          <div style={{marginTop: 24, padding: '16px 20px', borderRadius: 12, background: C.panel, border: `3px solid ${st.swap ? C.green : C.violet}`, fontSize: 28, fontWeight: 800, lineHeight: 1.6, minHeight: 140}}>
            {st.swap ? (
              <>このコマの3フレームで、約160マスの ExRAM を<br />組{st.swap} → 組{st.g} へ付け替え（1フレーム約60マス）<br /><span style={{color: C.sub, fontSize: 24}}>組{st.g}の $5130={st.u} にも同じコマ{kStep}があるので、途中も画面は変わらない</span></>
            ) : (
              <>$5130 に1回書くだけ<br /><span style={{color: C.sub, fontSize: 24}}>約160マスが一斉に次のコマへ</span></>
            )}
          </div>
          <Fade at={c(12)} style={{marginTop: 20, fontSize: 26, fontWeight: 800, color: C.sub, lineHeight: 1.6}}>
            4組 × 4通り ＝ 16枠 → 違う絵は12（4枠は付け替え用の複製）<br />36フレームで円盤1個ぶん・約12秒で一周
          </Fade>
          <Fade at={c(13)} style={{marginTop: 8, fontSize: 26, fontWeight: 800, color: C.sub}}>C字の切れ目：コマごとに ExRAM 約5マス</Fade>
        </div>
      </div>
      {/* E：実測の書き込み */}
      <div style={{opacity: pE}}>
        <Clip src="video/ov_ring.mp4" x={60} y={130} w={700} h={656} from={10} at={c(14) - 10} color={C.cyan} />
        <SrcTag k="mesen" x={80} y={148} extra="書き換えたマス" />
        <Label x={60} y={796} size={22} color={C.sub}><span style={{color: '#3ce678'}}>■ 緑：そのフレームで ExRAM を書き換えたマス</span></Label>
        <Label x={820} y={140} size={30}>1フレームごとの ExRAM への書き込み回数（実測）</Label>
        <svg style={{position: 'absolute', left: 820, top: 190}} width={1040} height={380}>
          {W.ex.map((n, i) => {
            const bw = 1040 / W.ex.length;
            const h = (n / maxEx) * 250 * win(f, c(14) + i * 2);
            return (
              <g key={i}>
                <rect x={i * bw + 3} y={270 - h} width={bw - 6} height={h} fill={n > 40 ? C.green : '#5d6a8f'} rx={2} />
                <text x={i * bw + bw / 2} y={300} fill={C.violet} fontSize={17} fontWeight={800} textAnchor="middle" fontFamily={FONT}>{W.up[i]}</text>
              </g>
            );
          })}
          <line x1={0} x2={1040} y1={270} y2={270} stroke={C.line} strokeWidth={2} />
          <text x={0} y={340} fill={C.sub} fontSize={20} fontWeight={700} fontFamily={FONT}>{`フレーム ${W.frames[0]}〜${W.frames[W.frames.length - 1]}　紫：$5130　緑の山：表から裏への付け替え`}</text>
        </svg>
        <div style={{position: 'absolute', left: 820, top: 580, opacity: win(f, c(15))}}>
          {[{t: '最初の試作：付け替えを1フレームで', n: 256, col: C.red, v: '最大256回'}, {t: '表と裏に分けた後（実測の山）', n: 80, col: C.green, v: '約75〜80回'}].map((r, i) => (
            <div key={i} style={{marginBottom: 14}}>
              <div style={{fontSize: 24, fontWeight: 800}}>{r.t}　<span style={{color: r.col}}>{r.v}</span></div>
              <div style={{height: 30, width: (r.n / 256) * 1000 * win(f, c(15) + i * 20, undefined, 30), background: `${r.col}cc`, borderRadius: 4, marginTop: 4}} />
            </div>
          ))}
        </div>
      </div>
      {/* F：60回と20コマ */}
      <div style={{opacity: pF}}>
        <Clip src="video/hw_full.mp4" x={400} y={200} w={1120} h={630} from={60 * 12} at={c(16) - 10} color={C.green} />
        <SrcTag k="hwCam" x={420} y={218} />
        <div style={{position: 'absolute', left: 260, top: 130, width: 1400, textAlign: 'center', fontSize: 34, fontWeight: 900, background: 'rgba(5,8,18,.85)', padding: '8px 0'}}>
          画面と自機・弾：毎秒 約60回　／　<span style={{color: C.amber}}>輪の回転：3フレームに1コマ ＝ 毎秒 約20コマ</span>
        </div>
      </div>
      {/* G：当たり判定 */}
      <div style={{opacity: pG}}>
        <Clip src="video/mesen.mp4" x={80} y={130} w={760} h={712} from={700} at={c(17) - 10} color={C.cyan} />
        <SrcTag k="mesen" x={100} y={148} />
        <Card x={900} y={140} w={940} color={C.sub} title="輪の BG ＝ ただの絵" sub="当たり判定は、絵とは別に「輪の形」をプログラム側で持つ" on={win(f, c(17))} fs={32} />
        <Card x={900} y={330} w={940} color={C.amber} title="外側の装甲" on={win(f, c(18))} fs={32}>
          <div style={{fontSize: 26, fontWeight: 700, lineHeight: 1.6, marginTop: 6}}>正面からは最大溜めの波動砲でも止まる<br />C字の切れ目から内側に入った弾だけが効く<br />反射レーザー：外側では跳ね返り、内側から当たると消える</div>
        </Card>
        <Card x={900} y={620} w={940} color={C.cyan} title="砲台と青いコア ＝ スプライト" sub="青いコアを撃つと、円盤が次々に壊れる連鎖爆発" on={win(f, c(19))} fs={32} />
      </div>
    </Bg>
  );
};
