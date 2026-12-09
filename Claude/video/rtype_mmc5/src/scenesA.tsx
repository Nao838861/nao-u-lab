import React from 'react';
import {Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {Bg, C, FONT, SceneTitle, cueOf, Fade} from './common';
import {Clip, Label, PixImg, SrcTag, ZoomClip, win} from './parts';
import ringdiff from './ringdiff.json';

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
          {src: 'video/hw_ring.mp4', from: 60 * 9, t: '回転リング'},
          {src: 'video/hw_ring.mp4', from: 60 * 4, t: '反射レーザー'},
          {src: 'video/hw_boss48.mp4', from: 0, t: 'ボスの尻尾', loop: 480},
        ].map((v, i) => (
          <React.Fragment key={i}>
            <Clip src={v.src} x={50 + i * 615} y={150} w={590} h={442} from={v.from} at={c(2) - 10} loop={(v as {loop?: number}).loop} color={C.green} />
            <Label x={50 + i * 615} y={605} w={590} align="center" size={38}>{v.t}</Label>
          </React.Fragment>
        ))}
        <SrcTag k="hw" x={50} y={92} />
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
  const pC = win(f, c(4) - 10, c(5) - 10);     // 不採用案
  const pD = win(f, c(5) - 10, c(10) - 10);    // 拡張属性
  const pE = win(f, c(10) - 10, c(12) - 10);   // サイクル
  const pF = win(f, c(12) - 10);               // 途切れ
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
      {/* C: 比べた案 */}
      <div style={{opacity: pC}}>
        <Label x={120} y={140} size={38}>比べた案</Label>
        <PixImg src="img/groove_after.png" x={120} y={220} w={812} h={290} color={C.green} />
        <Label x={120} y={520} size={32} color={C.green}>採用：溝をグレーに</Label>
        <PixImg src="img/groove_blue.png" x={990} y={220} w={812} h={290} color={C.red} />
        <Label x={990} y={520} size={32} color={C.red}>不採用：溝を青に</Label>
        <ZoomClip src="video/emu_cyan_white.mp4" srcW={1536} srcH={520} crop={{x: 0, y: 0, w: 1536, h: 520}} x={460} y={575} w={1000} h={339} from={600} at={c(4) - 10} />
        <Label x={1480} y={600} w={400} size={24} color={C.sub}>芯の色の比較<br />（左：水色の芯<br />中・右：白い芯）<br />Mesen ・ 開発途中の版</Label>
      </div>
      {/* D: 拡張属性モード */}
      <ExAttr />
      {/* E: サイクル */}
      <div style={{opacity: pE}}>
        <Label x={160} y={170} size={40}>1マス書き換えるコスト（目安）</Label>
        <CycleBar y={290} label="ExRAM" sub="即値で直接書く" cyc={6} color={C.green} at={c(10)} />
        <CycleBar y={430} label="ネームテーブル（VRAM）" sub="$2006 上位・下位 → $2007 値" cyc={18} color={C.amber} at={c(10) + 40} />
        <Fade at={c(11)} style={{position: 'absolute', left: 160, top: 600, fontSize: 44, fontWeight: 800, lineHeight: 1.6}}>
          タイル番号 <span style={{color: C.sub}}>42</span> は<span style={{color: C.amber}}>そのまま</span>。<br />
          書き換えるのは <span style={{color: C.green}}>ExRAM の1バイト</span> だけ
        </Fade>
      </div>
      {/* F: 途切れ */}
      <div style={{opacity: pF}}>
        <PixImg src="img/reflection-detail.png" x={170} y={130} w={600} h={790} color={C.line} />
        <Label x={170} y={928} size={24} color={C.sub}>Mesen ・ 初期版 v004 の画面（2倍）</Label>
        <Fade at={c(12) + 20} style={{position: 'absolute', left: 860, top: 260, width: 960, fontSize: 42, fontWeight: 800, lineHeight: 1.6}}>
          光の絵を用意できたのは、<br />合成の準備があるタイルだけ。
        </Fade>
        <Fade at={c(12) + 140} style={{position: 'absolute', left: 860, top: 470, width: 960, fontSize: 36, fontWeight: 700, color: C.sub, lineHeight: 1.6}}>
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
  const o = win(f, c(5) - 10, c(10) - 10);
  // ExRAM の選択：c(9) 以降、光が来たら B、去ったら A に戻る、を繰り返す
  const t = f - c(9);
  const sel = t < 0 ? 0 : Math.floor(t / 70) % 2 === 0 ? 1 : 0;
  const banks = [
    {name: 'バンク A の 42番', sub: '床だけ', img: 'img/tile_before.png'},
    {name: 'バンク B の 42番', sub: '床＋光（合成済み）', img: 'img/tile_after.png'},
  ];
  return (
    <div style={{opacity: o}}>
      <Label x={110} y={130} size={36}>MMC5 拡張属性モード（1マスぶん）</Label>
      {/* ネームテーブル */}
      <div style={{position: 'absolute', left: 110, top: 230, width: 400, opacity: win(f, c(5) + 40)}}>
        <div style={{fontSize: 30, fontWeight: 800, color: C.sub}}>ネームテーブル</div>
        <div style={{marginTop: 10, width: 220, height: 160, borderRadius: 12, border: `3px solid ${C.sub}`, background: C.panel, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 80, fontWeight: 900}}>42</div>
        <div style={{fontSize: 26, color: C.sub, marginTop: 10}}>タイル番号（変えない）</div>
      </div>
      {/* ExRAM */}
      <div style={{position: 'absolute', left: 110, top: 520, width: 520, opacity: win(f, c(7))}}>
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
        const on = win(f, c(8) + i * 30);
        const active = f >= c(9) && sel === i;
        return (
          <div key={i} style={{position: 'absolute', left: 1060, top: 200 + i * 330, opacity: on}}>
            <div style={{fontSize: 30, fontWeight: 800, color: active ? C.amber : C.text}}>{b.name} <span style={{fontSize: 24, color: C.sub}}>{b.sub}</span></div>
            <div style={{marginTop: 10, width: 256, height: 256, border: `4px solid ${active ? C.amber : C.line}`, boxShadow: active ? `0 0 30px ${C.amber}88` : 'none', borderRadius: 8, overflow: 'hidden'}}>
              <Img src={staticFile(b.img)} style={{width: '100%', height: '100%', imageRendering: 'pixelated'}} />
            </div>
          </div>
        );
      })}
      <Fade at={c(8) + 60} style={{position: 'absolute', left: 1400, top: 300, width: 460, fontSize: 28, color: C.sub, lineHeight: 1.6, fontWeight: 700}}>
        光が別の高さ・角度を通る絵も、<br />別のバンクの同じ番号に置く
      </Fade>
      {/* 矢印：ExRAM → 選ばれたバンク */}
      {f >= c(9) && (
        <svg style={{position: 'absolute', left: 0, top: 0}} width={1920} height={1080}>
          <line x1={640} y1={600} x2={1050} y2={sel === 0 ? 360 : 690} stroke={C.amber} strokeWidth={8} strokeLinecap="round" />
          <circle cx={1050} cy={sel === 0 ? 360 : 690} r={12} fill={C.amber} />
        </svg>
      )}
      <Fade at={c(9)} style={{position: 'absolute', left: 1400, top: 640, width: 460, fontSize: 34, fontWeight: 800, lineHeight: 1.5}}>
        光が来たら <span style={{color: C.amber}}>B</span>、<br />去ったら <span style={{color: C.amber}}>A</span> に戻す
      </Fade>
      <Label x={110} y={850} size={22} color={C.sub}>タイルの絵は Mesen 映像からの切り出し（8×8ドット、例）</Label>
    </div>
  );
};

/* ---------- S03 回転リング ---------- */
// 抽象図：半径 R の輪に N 個の円盤（直径24ドット）
const RING_N = 18, RING_R = 84;
const Ring: React.FC<{cx: number; cy: number; scale: number; phase: number; gap?: boolean; scan?: number | null; marker?: boolean}> = ({cx, cy, scale, phase, gap, scan, marker}) => {
  const discs = [];
  for (let i = 0; i < RING_N; i++) {
    if (gap && (i === 0 || i === 1 || i === 2)) continue;
    const a = ((i + phase) / RING_N) * Math.PI * 2 - Math.PI / 2;
    discs.push({x: cx + Math.cos(a) * RING_R * scale, y: cy + Math.sin(a) * RING_R * scale, a, i});
  }
  const hit = (d: {y: number}) => scan != null && Math.abs(d.y - (cy + scan * scale)) < 12 * scale;
  return (
    <>
      {discs.map((d) => (
        <g key={d.i}>
          <circle cx={d.x} cy={d.y} r={12 * scale} fill={hit(d) ? `${C.red}55` : '#2a3350'} stroke={hit(d) ? C.red : '#c9d3ea'} strokeWidth={3} />
          {marker && <line x1={d.x} y1={d.y} x2={d.x + Math.cos(d.a * 3) * 9 * scale} y2={d.y + Math.sin(d.a * 3) * 9 * scale} stroke={C.amber} strokeWidth={4} />}
        </g>
      ))}
      {scan != null && <line x1={cx - 130 * scale} x2={cx + 130 * scale} y1={cy + scan * scale} y2={cy + scan * scale} stroke={C.red} strokeWidth={3} strokeDasharray="10 8" />}
    </>
  );
};

export const S03: React.FC = () => {
  const f = useCurrentFrame();
  const c = S('S03');
  const pA = win(f, 0, c(3) - 10);
  const pB = win(f, c(3) - 10, c(7) - 10);
  const pC = win(f, c(7) - 10, c(8) - 10);
  const pD = win(f, c(8) - 10);
  // 走査線上の円盤の数（輪の上端付近）
  const scanY = -RING_R + 4;
  let hits = 0;
  for (let i = 0; i < RING_N; i++) { const a = (i / RING_N) * Math.PI * 2 - Math.PI / 2; if (Math.abs(Math.sin(a) * RING_R - scanY) < 12) hits++; }
  // 回転：c(4) から 1個ぶん（1/RING_N 周）を 3コマずつ6段で進めて戻る
  const steps = 6;
  const st = Math.max(0, Math.floor((f - c(4)) / 18)) % steps;
  const phase = f < c(4) ? 0 : st / steps;
  const data = (ringdiff as {frames: number[]; diff: number[]});
  const maxD = Math.max(...data.diff);
  return (
    <Bg>
      <SceneTitle label="回転リング" />
      <div style={{opacity: pA}}>
        <Clip src="video/hw_ring.mp4" x={80} y={140} w={880} h={660} from={60 * 9} color={C.green} />
        <SrcTag k="hw" x={100} y={158} />
        <svg style={{position: 'absolute', left: 0, top: 0}} width={1920} height={1080}>
          <Ring cx={1420} cy={470} scale={2.6} phase={0} scan={f > c(2) ? scanY : null} />
        </svg>
        <Fade at={c(0) + 40} style={{position: 'absolute', left: 1040, top: 150, fontSize: 32, fontWeight: 800}}>円盤 24×24ドット ＝ スプライト 3×3枚</Fade>
        <Fade at={c(1)} style={{position: 'absolute', left: 1040, top: 800, fontSize: 34, fontWeight: 800}}>スプライトは <span style={{color: C.red}}>横1列に8枚まで</span></Fade>
        <Fade at={c(2) + 30} style={{position: 'absolute', left: 1040, top: 860, fontSize: 34, fontWeight: 800}}>この走査線：円盤 {hits}個 × 3枚 ＝ <span style={{color: C.red}}>{hits * 3}枚</span></Fade>
      </div>
      <div style={{opacity: pB}}>
        <svg style={{position: 'absolute', left: 0, top: 0}} width={1920} height={1080}>
          <Ring cx={560} cy={520} scale={3.4} phase={phase} gap={f > c(6)} marker />
        </svg>
        <Fade at={c(4)} style={{position: 'absolute', left: 1080, top: 200, width: 760, fontSize: 38, fontWeight: 800, lineHeight: 1.55}}>
          円盤1個ぶん進むと、<br />ほぼ同じ絵に戻る
        </Fade>
        <Fade at={c(5)} style={{position: 'absolute', left: 1080, top: 370, width: 760}}>
          <div style={{display: 'flex', gap: 14}}>
            {Array.from({length: steps}).map((_, i) => (
              <div key={i} style={{width: 104, height: 104, borderRadius: 10, border: `3px solid ${i === st && f >= c(4) ? C.amber : C.line}`, background: C.panel, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26, fontWeight: 800, color: i === st && f >= c(4) ? C.amber : C.sub}}>絵{i}</div>
            ))}
          </div>
          <div style={{fontSize: 30, fontWeight: 700, color: C.sub, marginTop: 18, lineHeight: 1.5}}>回転途中の絵を CHR に用意 →<br /><span style={{color: C.text}}>バンクを切り替えるだけで輪全体が回る</span></div>
        </Fade>
        <Fade at={c(6)} style={{position: 'absolute', left: 1080, top: 720, width: 760, fontSize: 34, fontWeight: 800}}>
          C字の切れ目だけ、<span style={{color: C.amber}}>ネームテーブルを別に更新</span>
        </Fade>
        <Label x={300} y={880} size={22} color={C.sub}>説明用の図（円盤の数・段数は実物と同じではない）</Label>
      </div>
      <div style={{opacity: pC}}>
        <Label x={120} y={150} size={36}>1フレームごとの画面の変化（変わった画素数）</Label>
        <svg style={{position: 'absolute', left: 120, top: 230}} width={1680} height={520}>
          {data.diff.map((d, i) => {
            const h = (d / maxD) * 420;
            const big = d > maxD * 0.6;
            const show = win(f, c(7) + i * 1.5);
            return <rect key={i} x={i * (1680 / data.diff.length) + 3} y={450 - h * show} width={1680 / data.diff.length - 6} height={h * show} fill={big ? C.amber : '#5d6a8f'} rx={3} />;
          })}
          <line x1={0} x2={1680} y1={450} y2={450} stroke={C.line} strokeWidth={2} />
        </svg>
        <Label x={120} y={700} size={26} color={C.sub}>{`フレーム ${data.frames[0]} 〜 ${data.frames[data.frames.length - 1]}（1本＝1/60秒）`}</Label>
        <Fade at={c(7) + 60} style={{position: 'absolute', left: 120, top: 760, fontSize: 38, fontWeight: 800}}>
          画面は毎秒 約60回　／　<span style={{color: C.amber}}>大きな変化（輪の絵）は3フレームに1回 ＝ 毎秒 約20回</span>
        </Fade>
        <SrcTag k="mesen" x={1360} y={150} extra="リング区間" />
      </div>
      <div style={{opacity: pD}}>
        <Clip src="video/mesen.mp4" x={420} y={130} w={832} h={780} from={700} at={c(8) - 10} color={C.cyan} />
        <SrcTag k="mesen" x={440} y={148} />
        <Fade at={c(8) + 30} style={{position: 'absolute', left: 1300, top: 300, width: 560, fontSize: 34, fontWeight: 800, lineHeight: 1.7}}>
          青いコアからの連鎖<br />外側での反射<br />当たり判定<br /><span style={{color: C.amber}}>→ 描画とは別に持つ</span>
        </Fade>
      </div>
    </Bg>
  );
};
