import React from 'react';
import {useCurrentFrame, interpolate} from 'remotion';
import {Bg, C, FONT, SceneTitle, cueOf, cueEnd, Fade, sceneInfo} from './common';
import {Card, Clip, Label, Pic, PixImg, SrcTag, ZoomClip, win} from './parts';
import boss from './bosswrites.json';

const S = (id: string) => (i: number) => cueOf(id, i);

/* ---------- S04 ボスの尻尾と泡 ---------- */
// 抽象図：9×10 ドットの節19個を曲線に沿って1ドット単位で並べ、8×8 のマスで「前のコマと変わったマス」を数える
const GW = 22, GH = 12; // マス数
// 基部は枠の右中央に固定。枠からはみ出しそうなら縦の振れ幅を縮めて、必ず枠内に収める
const pose = (t: number) => {
  const segs: {x: number; y: number}[] = [];
  const by = GH * 4;
  let x = GW * 8 - 14, y = by, a = Math.PI + 0.3 * Math.sin(t);
  for (let i = 0; i < 19; i++) {
    segs.push({x, y});
    a += 0.07 * Math.sin(t * 1.3 + i * 0.35);
    x += Math.cos(a) * 6.5; y += Math.sin(a) * 6.5;
  }
  const lim = by - 7;
  const dev = Math.max(...segs.map((p) => Math.abs(p.y - by)));
  const k = dev > lim ? lim / dev : 1;
  return segs.map((p) => ({x: p.x, y: by + (p.y - by) * k}));
};
const occ = (segs: {x: number; y: number}[]) => {
  const m = new Uint8Array(GW * 8 * GH * 8);
  segs.forEach((s, k) => {
    for (let yy = -5; yy <= 5; yy++) for (let xx = -5; xx <= 5; xx++) {
      if ((xx / 4.5) ** 2 + (yy / 5) ** 2 > 1) continue;
      const px = Math.round(s.x + xx), py = Math.round(s.y + yy);
      if (px >= 0 && py >= 0 && px < GW * 8 && py < GH * 8) m[py * GW * 8 + px] = k + 1;
    }
  });
  return m;
};
const changed = (a: Uint8Array, b: Uint8Array) => {
  const out: boolean[] = [];
  for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) {
    let d = false;
    for (let y = 0; y < 8 && !d; y++) for (let x = 0; x < 8; x++) { const i = (cy * 8 + y) * GW * 8 + cx * 8 + x; if (a[i] !== b[i]) { d = true; break; } }
    out.push(d);
  }
  return out;
};

const TailGrid: React.FC<{t: number; showChanged: number; x: number; y: number; k: number}> = ({t, showChanged, x, y, k}) => {
  const A = pose(t), B = pose(t - 0.06);
  const ch = changed(occ(A), occ(B));
  const n = ch.filter(Boolean).length;
  return (
    <div style={{position: 'absolute', left: x, top: y}}>
      <svg width={GW * 8 * k} height={GH * 8 * k} style={{background: '#06080f', borderRadius: 8, border: `3px solid ${C.line}`}}>
        {ch.map((c, i) => c && showChanged > 0 ? <rect key={i} x={(i % GW) * 8 * k} y={Math.floor(i / GW) * 8 * k} width={8 * k} height={8 * k} fill={C.amber} opacity={0.35 * showChanged} /> : null)}
        {Array.from({length: GW + 1}).map((_, i) => <line key={'v' + i} x1={i * 8 * k} x2={i * 8 * k} y1={0} y2={GH * 8 * k} stroke="#ffffff22" />)}
        {Array.from({length: GH + 1}).map((_, i) => <line key={'h' + i} y1={i * 8 * k} y2={i * 8 * k} x1={0} x2={GW * 8 * k} stroke="#ffffff22" />)}
        {A.map((s, i) => <ellipse key={i} cx={s.x * k} cy={s.y * k} rx={4.5 * k} ry={5 * k} fill={i === 18 ? '#7bdc6a' : '#e8806c'} stroke="#3a1a14" strokeWidth={2} />)}
      </svg>
      {showChanged > 0 && <div style={{fontFamily: FONT, fontSize: 30, fontWeight: 800, color: C.amber, marginTop: 10, opacity: showChanged}}>このコマで書き換えるマス：{n} / {GW * GH}</div>}
    </div>
  );
};

export const S04: React.FC = () => {
  const f = useCurrentFrame();
  const c = S('S04');
  const pA = win(f, 0, c(2) - 10);
  const pB = win(f, c(2) - 10, c(8) - 10);
  const pC = win(f, c(8) - 10, c(10) - 10);
  const pD = win(f, c(10) - 10);
  return (
    <Bg>
      <SceneTitle label="ボスの尻尾と泡" />
      <div style={{opacity: pA}}>
        <Clip src="video/hw_boss48.mp4" x={70} y={140} w={880} h={660} from={0} loop={480} color={C.green} />
        <SrcTag k="hw" x={90} y={158} />
        <div style={{opacity: 1 - win(f, c(1) - 10)}}>
          <Fade at={c(0) + 40} style={{position: 'absolute', left: 1010, top: 300, width: 820, fontSize: 44, fontWeight: 800, lineHeight: 1.6}}>
            尻尾はスプライトではなく<br /><span style={{color: C.cyan}}>BG</span>
          </Fade>
        </div>
        <div style={{opacity: win(f, c(1))}}>
          <div style={{position: 'absolute', left: 1000, top: 150, display: 'grid', gridTemplateColumns: 'repeat(4, 200px)', gap: 12}}>
            {Array.from({length: 12}).map((_, i) => {
              const P = pose((i / 12) * Math.PI * 2);
              const on = f >= c(1) + i * 8;
              return (
                <div key={i} style={{opacity: on ? 1 : 0.15, textAlign: 'center'}}>
                  <svg width={200} height={110} style={{background: '#06080f', borderRadius: 6, border: `2px solid ${C.line}`}}>
                    {P.map((s, j) => <circle key={j} cx={s.x * (200 / (GW * 8))} cy={s.y * (110 / (GH * 8))} r={5} fill={j === 18 ? '#7bdc6a' : '#e8806c'} />)}
                  </svg>
                  <div style={{fontSize: 20, color: C.sub, fontWeight: 700}}>姿勢 {Math.round(i * 156 / 11)}</div>
                </div>
              );
            })}
          </div>
          <Fade at={c(1) + 60} style={{position: 'absolute', left: 1000, top: 610, width: 860, fontSize: 36, fontWeight: 900, lineHeight: 1.6}}>
            <span style={{color: C.amber}}>157姿勢</span> ＝ 1フレーム1姿勢・約2.6秒でひと回り<br /><span style={{fontSize: 28, color: C.sub}}>すべての形を ROM に持つ（図は説明用）</span>
          </Fade>
        </div>
      </div>
      <div style={{opacity: pB}}>
        <div style={{opacity: 1 - win(f, c(4) - 10, c(5) - 10)}}>
          <TailGrid t={f / 40} showChanged={0} x={90} y={150} k={5} />
        </div>
        <div style={{opacity: win(f, c(4) - 10, c(5) - 10)}}>
          <Clip src="video/ov_boss.mp4" x={90} y={140} w={760} h={712} from={0} at={c(4) - 10} color={C.amber} />
          <SrcTag k="mesen" x={110} y={158} extra="書き換えたマス" />
        </div>
        {[
          {at: c(2), t: <>9×10ドットの節 ×19個を <span style={{color: C.amber}}>1ドット単位</span>で並べ、胴体・ケーブルと合成した 8×8 タイル　<span style={{color: C.cyan}}>CHR 約54 KiB</span></>},
          {at: c(3), t: <span style={{color: C.sub}}>8×8 は転送・切り替えの単位。関節が8ドット刻みで動くわけではない</span>},
          {at: c(4), t: <>実行時は <span style={{color: C.amber}}>前のコマと変わるマスだけ</span>書き換える</>},
          {at: c(5), t: <>157姿勢ぶんの「どこに何を書くか」の命令列　<span style={{color: C.amber}}>PRG 約176 KiB</span><br /><span style={{color: C.sub, fontSize: 26}}>（絵の約3倍。13.75 Mbit 版の値）</span></>},
          {at: c(6), t: <span style={{color: C.sub}}>去ったマスは下地へ戻す。同じタイル番号で済むなら ExRAM だけ</span>},
          {at: c(7), t: <>BG なので、尻尾そのものはスプライトの8枚制限で欠けない</>},
        ].map((x, i) => (
          <Fade key={i} at={x.at} style={{position: 'absolute', left: 1020, top: 150 + i * 122, width: 860, fontSize: 28, fontWeight: 800, lineHeight: 1.5}}>{x.t}</Fade>
        ))}
        <Label x={90} y={700} size={22} color={C.sub} o={1 - win(f, c(4) - 10, c(5) - 10)}>説明用の図（節の形・動きは実物と同じではない）</Label>
      </div>
      <div style={{opacity: pC}}>
        <ZoomClip src="video/emu_bubble_ab.mp4" srcW={1060} srcH={530} crop={{x: 0, y: 0, w: 1060, h: 530}} x={110} y={140} w={1300} h={650} from={0} at={c(8) - 10} loop={415} />
        <SrcTag k="mesenOld" x={130} y={800} extra="泡と眼と尻尾の重なり（修正前／修正後）" />
        <Fade at={c(8) + 20} style={{position: 'absolute', left: 1460, top: 160, width: 400, fontSize: 30, fontWeight: 800, lineHeight: 1.7}}>
          泡も BG。<br />通るマスだけ<br />番号を出し入れ、<br />重なり中の絵は<br /><span style={{color: C.green}}>ExRAM</span> で切り替え
        </Fade>
        <Fade at={c(9)} style={{position: 'absolute', left: 1460, top: 560, width: 400, fontSize: 28, fontWeight: 700, color: C.sub, lineHeight: 1.7}}>
          後期の版：軌道5本から<br />自機の位置に合わせて選ぶ<br /><span style={{color: C.amber}}>各コマで消す・足すマスを<br />事前生成：PRG 約296 KiB</span>
        </Fade>
      </div>
      <div style={{opacity: pD}}>
        <Pic src="img/R-Type-Bubble-Eye-and-Tail-Comparison.png" x={110} y={140} w={1150} h={577} color={C.line} />
        <SrcTag k="mesenOld" x={130} y={730} />
        <Fade at={c(10) + 20} style={{position: 'absolute', left: 1310, top: 170, width: 560, fontSize: 32, fontWeight: 800, lineHeight: 1.7}}>
          尻尾 × 泡 × 眼の<br />すべての組み合わせの<br />絵は持たない
        </Fade>
        <Fade at={c(10) + 200} style={{position: 'absolute', left: 1310, top: 420, width: 560, fontSize: 30, fontWeight: 700, color: C.sub, lineHeight: 1.7}}>
          縁の欠けは<br /><span style={{color: C.text}}>表示の優先順位</span>と<br /><span style={{color: C.text}}>補助のスプライト</span>で軽減<br />（補助スプライトは走査線制限を受ける）
        </Fade>
      </div>
    </Bg>
  );
};

/* ---------- S05 画面下の黒帯 ---------- */
const LINE_CYC = 341 / 3; // 1走査線 ≈ 113.67 CPUサイクル
const Timeline: React.FC<{y: number; stop: number; label: string; color: string; p: number; dmaEarly?: boolean; note: string}> = ({y, stop, label, color, p, dmaEarly, note}) => {
  const X0 = 140, X1 = 1780, sc = (X1 - X0) / 262;
  const L = (l: number) => X0 + l * sc;
  return (
    <div style={{position: 'absolute', left: 0, top: y, width: 1920, height: 220, opacity: p}}>
      <div style={{position: 'absolute', left: X0, top: 0, fontSize: 32, fontWeight: 800}}>{label}</div>
      <div style={{position: 'absolute', left: L(0), top: 50, width: L(stop) - L(0), height: 70, background: '#3d4a6e', border: '2px solid #6c7aa8', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, fontWeight: 800, boxSizing: 'border-box'}}>描画中（PPU が画面を出す）</div>
      <div style={{position: 'absolute', left: L(stop), top: 50, width: L(262) - L(stop), height: 70, background: `${color}55`, border: `2px solid ${color}`, borderRadius: 6, boxSizing: 'border-box', display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end', padding: 6, fontSize: 20, fontWeight: 800, color}}>書ける</div>
      {stop < 240 && <div style={{position: 'absolute', left: L(stop), top: 50, width: L(241) - L(stop), height: 70, background: 'repeating-linear-gradient(45deg,#000 0 10px,#111 10px 20px)', border: `2px solid ${C.amber}`, borderRadius: 6, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 800, color: C.amber}}>黒帯</div>}
      {/* OAM DMA */}
      <div style={{position: 'absolute', left: L(dmaEarly ? stop : 241), top: 128, width: 513 / LINE_CYC * sc, height: 30, background: C.violet, borderRadius: 4}} />
      <div style={{position: 'absolute', left: L(dmaEarly ? stop : 241), top: 160, fontSize: 22, fontWeight: 700, color: C.violet, whiteSpace: 'nowrap'}}>OAM DMA 約513</div>
      {/* NMI */}
      <div style={{position: 'absolute', left: L(241) - 2, top: 30, width: 4, height: 110, background: C.red}} />
      <div style={{position: 'absolute', left: L(241) + 8, top: 18, fontSize: 22, fontWeight: 800, color: C.red}}>NMI（241行）</div>
      <div style={{position: 'absolute', left: L(stop) - 40, top: 18, fontSize: 22, fontWeight: 800, color: C.sub, opacity: stop < 240 ? 1 : 0}}>{stop}行</div>
      <div style={{position: 'absolute', left: X0, top: 190, fontSize: 28, fontWeight: 800, color}}>{note}</div>
    </div>
  );
};

export const S05: React.FC = () => {
  const f = useCurrentFrame();
  const c = S('S05');
  const pA = win(f, 0, c(1) - 10);
  const pB = win(f, c(1) - 10, c(7) - 10);
  const pC = win(f, c(7) - 10);
  const B = boss as unknown as {irq: [number, number][]; writes: [number, number][]; dma: [number, number][]; frames: number[]};
  const maxW = Math.max(...B.writes.map((w) => w[1]));
  const X0 = 200, sc = 1500 / 40; // 走査線 220〜260
  return (
    <Bg>
      <SceneTitle label="画面下の黒帯" />
      <div style={{opacity: pA}}>
        <Clip src="video/mesen.mp4" x={160} y={130} w={832} h={780} from={4320} color={C.cyan} />
        <SrcTag k="mesen" x={180} y={148} />
        <div style={{position: 'absolute', left: 160, top: 130 + (224 / 240) * 780, width: 832, height: (16 / 240) * 780, border: `4px solid ${C.amber}`, boxSizing: 'border-box', opacity: win(f, c(0) + 30)}} />
        <Fade at={c(0) + 40} style={{position: 'absolute', left: 1050, top: 700, width: 800, fontSize: 40, fontWeight: 800, color: C.amber}}>
          ← 224行目から下は描画を止めている
        </Fade>
      </div>
      <div style={{opacity: pB}}>
        <Timeline y={150} stop={240} label="普通のフレーム（262走査線）" color={C.cyan} p={win(f, c(1))} note="書き込めるすき間（VBlank）約2,273 − OAM DMA 約513 ＝ 背景に使えるのは 約1,760 サイクル" />
        <Fade at={c(3)} style={{position: 'absolute', left: 140, top: 400, fontSize: 28, fontWeight: 700, color: C.sub}}>
          飛び飛びのマスは1マス約18サイクル → 約100マスで使い切る
        </Fade>
        <Timeline y={500} stop={224} label="ボス戦：224行目で描画を止める（下の16行は描かない）" color={C.green} p={win(f, c(4))} dmaEarly={f > c(6)} note={f > c(5) ? '黒帯＋VBlank で すき間は 約4,150 サイクル（ほぼ倍）' : ''} />
        <Fade at={c(6)} style={{position: 'absolute', left: 140, top: 820, fontSize: 30, fontWeight: 800, color: C.violet}}>
          黒帯の間に スプライト転送と古いレーザーの消去を前払い → 本来のすき間は新しい絵の反映に集中
        </Fade>
        <Label x={140} y={880} size={22} color={C.sub}>サイクル数は NTSC の目安（技術資料の値）</Label>
      </div>
      <div style={{opacity: pC}}>
        <Label x={X0} y={140} size={32}>ボス戦の1フレーム：どの走査線で書き込んでいるか（実測）</Label>
        <svg style={{position: 'absolute', left: 0, top: 0}} width={1920} height={1080}>
          <rect x={X0 + (224 - 220) * sc} y={230} width={(241 - 224) * sc} height={420} fill="#000" stroke={C.amber} strokeWidth={2} />
          {B.writes.map(([sl, v], i) => {
            const h = (v / maxW) * 380 * win(f, c(7) + i * 3);
            return <rect key={sl} x={X0 + (sl - 220) * sc + 6} y={650 - h} width={sc - 12} height={h} fill={sl < 241 ? C.amber : C.cyan} rx={3} />;
          })}
          <line x1={X0 + (224 - 220) * sc} x2={X0 + (224 - 220) * sc} y1={210} y2={660} stroke={C.violet} strokeWidth={5} />
          <line x1={X0 + (241 - 220) * sc} x2={X0 + (241 - 220) * sc} y1={210} y2={660} stroke={C.red} strokeWidth={5} />
          <line x1={X0} x2={X0 + 1500} y1={650} y2={650} stroke={C.line} strokeWidth={2} />
          {[220, 224, 230, 241, 250, 260].map((l) => <text key={l} x={X0 + (l - 220) * sc + sc / 2} y={690} fill={C.sub} fontSize={24} textAnchor="middle" fontFamily={FONT} fontWeight={700}>{l}</text>)}
        </svg>
        <Label x={X0 + 4 * sc + 10} y={200} size={22} color={C.violet}>IRQ：描画停止＋OAM DMA</Label>
        <Label x={X0 + 21 * sc + 10} y={200} size={22} color={C.red}>NMI</Label>
        <Label x={X0} y={720} size={28}><span style={{color: C.amber}}>■ 黒帯の中の書き込み</span>　<span style={{color: C.cyan}}>■ VBlank の書き込み</span>　（ネームテーブル＋ExRAM、1フレーム平均）</Label>
        <SrcTag k="mesen" x={1300} y={140} extra={`ボス戦 ${B.frames[1] - B.frames[0]}フレーム`} />
      </div>
    </Bg>
  );
};

/* ---------- S06 実機で壊れたところ ---------- */
export const S06: React.FC = () => {
  const f = useCurrentFrame();
  const c = S('S06');
  const pA = win(f, 0, c(2) - 10);
  const pB = win(f, c(2) - 10, c(5) - 10);
  const pBits = win(f, c(5) - 10);
  return (
    <Bg>
      <SceneTitle label="実機で壊れたところ" />
      <div style={{opacity: pA}}>
        <Clip src="video/hw_stock.mp4" x={90} y={140} w={860} h={645} from={60 * 36} color={C.red} />
        <Clip src="video/hw_stock.mp4" x={980} y={140} w={860} h={645} from={60 * 84} color={C.red} />
        <SrcTag k="hw" x={110} y={158} extra="標準のMMC5マッパー" />
        <Fade at={c(1)} style={{position: 'absolute', left: 90, top: 805, fontSize: 32, fontWeight: 800, color: C.red}}>リングと合わない／後半・ボスの下の方で絵が化ける</Fade>
      </div>
      <div style={{opacity: pB}}>
        <Clip src="video/hw_ab.mp4" x={60} y={160} w={1800} h={650} from={0} at={c(2) - 10} loop={1380} color={C.amber} />
        <Fade at={c(3)} out={c(4) - 10} style={{position: 'absolute', left: 260, top: 300, width: 1400, padding: '30px 40px', borderRadius: 16, background: 'rgba(5,8,18,.92)', border: `3px solid ${C.cyan}`, fontSize: 34, fontWeight: 800, lineHeight: 1.7, textAlign: 'center'}}>
          EverDrive N8 Pro：カートリッジの回路を <span style={{color: C.cyan}}>FPGA</span> で再現<br />MMC5 の回路も <span style={{color: C.amber}}>SD カードのファイル</span>から読み込む<br /><span style={{color: C.sub, fontSize: 30}}>→ ROM はそのまま、マッパーの回路だけ差し替えられる</span>
        </Fade>
        <SrcTag k="hw" x={80} y={110} extra="同じROM・同じファミコンで、N8 Pro 側のマッパーだけ替える" />
        <Fade at={c(4)} style={{position: 'absolute', left: 60, top: 830, width: 900, textAlign: 'center', fontSize: 34, fontWeight: 800, color: C.red}}>N8 Pro 標準の MMC5 回路</Fade>
        <Fade at={c(4)} style={{position: 'absolute', left: 960, top: 830, width: 900, textAlign: 'center', fontSize: 34, fontWeight: 800, color: C.green}}>修正版の回路（RC3）</Fade>
      </div>
      <BankBits o={pBits} c={c} />
    </Bg>
  );
};

/** CHR バンク番号 = $5130 の上位2ビット ＋ ExRAM の下位6ビット（4 KiB 単位、256通り＝1 MiB） */
const BankBits: React.FC<{o: number; c: (i: number) => number}> = ({o, c}) => {
  const f = useCurrentFrame();
  const ignore = win(f, c(6));
  const box = (t: string, col: string, i: number, cross = false) => (
    <div key={i} style={{position: 'relative', width: 84, height: 96, border: `3px solid ${col}`, background: `${col}33`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 34, fontWeight: 800, marginRight: 6, borderRadius: 6}}>
      {t}
      {cross && <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 90, color: C.red, opacity: ignore}}>×</div>}
    </div>
  );
  // 例：本来は上から3つ目の区画のバンク（例 #170）→ 上位2ビットを落とすと #42（最初の区画）
  const want = 170, got = want & 63;
  const X0 = 160, W = 1600;
  const bx = (b: number) => X0 + (b / 256) * W;
  return (
    <div style={{opacity: o}}>
      <Label x={160} y={140} size={36}>CHR バンク番号（4 KiB 単位）の作り方</Label>
      <div style={{position: 'absolute', left: 160, top: 210, display: 'flex', alignItems: 'flex-end'}}>
        <div>
          <div style={{fontSize: 26, fontWeight: 800, color: C.violet, marginBottom: 8}}>$5130（上位2ビット）</div>
          <div style={{display: 'flex'}}>{['1', '0'].map((t, i) => box(t, C.violet, i, true))}</div>
        </div>
        <div style={{marginLeft: 30}}>
          <div style={{fontSize: 26, fontWeight: 800, color: C.green, marginBottom: 8}}>ExRAM（マスごとの下位6ビット）</div>
          <div style={{display: 'flex'}}>{['1', '0', '1', '0', '1', '0'].map((t, i) => box(t, C.green, i + 2))}</div>
        </div>
        <div style={{marginLeft: 40, fontSize: 30, fontWeight: 800, lineHeight: 1.5}}>＝ 8ビット ＝ 256通り<br /><span style={{color: C.sub, fontSize: 26}}>× 4 KiB ＝ 1 MiB（このROMのCHR）</span></div>
      </div>
      {/* CHR 1 MiB の帯 */}
      <svg style={{position: 'absolute', left: 0, top: 0}} width={1920} height={1080}>
        {[0, 1, 2, 3].map((q) => (
          <g key={q}>
            <rect x={bx(q * 64)} y={470} width={W / 4 - 6} height={90} rx={6} fill={q === 0 ? '#2a3a62' : '#1e2846'} stroke={q === 0 ? C.green : C.line} strokeWidth={3} />
            <text x={bx(q * 64) + W / 8} y={525} fill={C.text} fontSize={26} fontWeight={800} textAnchor="middle" fontFamily={FONT}>{q * 256}〜{q * 256 + 256} KiB</text>
          </g>
        ))}
        <text x={bx(0)} y={455} fill={C.green} fontSize={24} fontWeight={800} fontFamily={FONT}>ExRAM の6ビットだけで届く範囲</text>
        <circle cx={bx(want)} cy={582} r={14} fill={C.amber} />
        <text x={bx(want)} y={630} fill={C.amber} fontSize={26} fontWeight={800} textAnchor="middle" fontFamily={FONT}>本来の絵（例）</text>
        <g opacity={ignore}>
          <circle cx={bx(got)} cy={582} r={14} fill={C.red} />
          <path d={`M ${bx(want)} 600 Q ${(bx(want) + bx(got)) / 2} 700 ${bx(got)} 600`} stroke={C.red} strokeWidth={6} fill="none" strokeDasharray="14 10" />
          <text x={bx(got)} y={630} fill={C.red} fontSize={26} fontWeight={800} textAnchor="middle" fontFamily={FONT}>実際に読まれた絵</text>
        </g>
      </svg>
      <Fade at={c(6)} style={{position: 'absolute', left: 160, top: 720, fontSize: 32, fontWeight: 800, color: C.red}}>
        標準のマッパー：上位2ビットを無視 → 下の区画の、別の絵にすり替わる
      </Fade>
      <Fade at={c(7)} style={{position: 'absolute', left: 160, top: 775, fontSize: 30, fontWeight: 700, color: C.sub}}>
        リング：3フレーム保つはずの絵に、別の角度が混ざる ／ 後半の背景・ボスの下側：上の区画の絵が丸ごと化ける
      </Fade>
      <Fade at={c(8)} style={{position: 'absolute', left: 160, top: 830, fontSize: 32, fontWeight: 800, color: C.green}}>
        直し方：ROM はそのまま、上位2ビットまで扱う修正版の MMC5 回路（RC3）に差し替え
      </Fade>
    </div>
  );
};

/* ---------- S07 容量で買ったもの ---------- */
const Stack: React.FC<{x: number; y: number; w: number; total: number; parts: {n: number; t: string; c: string}[]; p: number; title: string}> = ({x, y, w, total, parts, p, title}) => {
  let at = 0;
  return (
    <div style={{position: 'absolute', left: x, top: y, opacity: p}}>
      <div style={{fontSize: 30, fontWeight: 800, marginBottom: 10}}>{title}</div>
      <div style={{position: 'relative', width: w, height: 90}}>
        {parts.map((s, i) => {
          const left = (at / total) * w; at += s.n;
          const vis = interpolate(p * parts.length, [i, i + 1], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          const ww = (s.n / total) * w;
          return (
            <div key={i} style={{position: 'absolute', left, top: 0, width: ww * vis, height: 90, background: `${s.c}cc`, border: `2px solid ${s.c}`, borderRadius: 4, boxSizing: 'border-box', overflow: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#fff', textShadow: '0 2px 4px #000'}}>
              {ww > 70 && <><div style={{fontSize: 24, whiteSpace: 'nowrap'}}>{s.t}</div><div style={{fontSize: 22, whiteSpace: 'nowrap'}}>{s.n}</div></>}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const S07: React.FC = () => {
  const f = useCurrentFrame();
  const c = S('S07');
  const pA = win(f, 0, c(3) - 10);
  const pB = win(f, c(3) - 10);
  const roms = [
    {mb: 4, t: '4 Mbit', s: '当時の全8面入りの移植（マークIII版）', col: '#8d9bc2'},
    {mb: 13.75, t: '13.75 Mbit', s: 'この移植の1面だけ', col: C.amber},
    {mb: 16, t: '16 Mbit', s: 'MMC5 で扱える上限（PRG 1 MiB ＋ CHR 1 MiB）', col: C.red},
  ];
  return (
    <Bg>
      <SceneTitle label="容量で買ったもの" />
      <div style={{opacity: pA}}>
        <Fade at={c(0)} style={{position: 'absolute', left: 110, top: 140, fontSize: 36, fontWeight: 800}}>描く時間の代わりに使ったもの ＝ <span style={{color: C.amber}}>ROM の容量</span></Fade>
        <Stack x={110} y={250} w={1700} total={736} p={win(f, c(1), undefined, 60)} title="PRG 736 KiB（プログラム）"
          parts={[{n: 296, t: 'ボスの泡', c: C.cyan}, {n: 176, t: 'ボスの尻尾', c: C.red}, {n: 24, t: 'リング', c: C.green}, {n: 240, t: 'それ以外すべて', c: '#56607a'}]} />
        <Fade at={c(1) + 90} style={{position: 'absolute', left: 110, top: 420, fontSize: 28, fontWeight: 700, color: C.sub}}>
          泡と尻尾：各コマで「どのマスに何を書くか」の命令列を事前生成 → <span style={{color: C.amber}}>PRG の6割以上</span>
        </Fade>
        <Stack x={110} y={530} w={1700} total={1024} p={win(f, c(2), undefined, 60)} title="CHR 1,024 KiB（絵）"
          parts={[{n: 656, t: '対空レーザーと背景を合成した絵', c: C.cyan}, {n: 368, t: 'それ以外すべて', c: '#56607a'}]} />
        <Label x={110} y={700} size={22} color={C.sub}>単位 KiB。13.75 Mbit 版の値。CHR はバンク内で同居あり</Label>
      </div>
      <div style={{opacity: pB}}>
        {roms.map((r, i) => (
          <div key={i} style={{position: 'absolute', left: 140, top: 170 + i * 150, opacity: win(f, c(3) + i * 25)}}>
            <div style={{fontSize: 32, fontWeight: 800}}><span style={{color: r.col}}>{r.t}</span>　<span style={{fontSize: 28, color: C.sub}}>{r.s}</span></div>
            <div style={{marginTop: 10, height: 60, width: (r.mb / 16) * 1500 * win(f, c(3) + i * 25, undefined, 30), background: `${r.col}aa`, border: `2px solid ${r.col}`, borderRadius: 6}} />
          </div>
        ))}
        <Fade at={c(4)} style={{position: 'absolute', left: 0, right: 0, top: 680, textAlign: 'center', fontSize: 60, fontWeight: 900}}>
          今回も、ROM に入るのは <span style={{color: C.amber}}>1面だけ</span>
        </Fade>
      </div>
    </Bg>
  );
};

/* ---------- S08 音 ---------- */
export const S08: React.FC = () => {
  const f = useCurrentFrame();
  const c = S('S08');
  const endN = cueEnd('S08', sceneInfo('S08').lines.length - 1);
  const vol = (fr: number) => interpolate(fr, [endN, endN + 30], [0.12, 0.9], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const ch = [
    {t: 'MMC5 矩形波 1', c: C.amber}, {t: 'MMC5 矩形波 2', c: C.amber},
    {t: '2A03 矩形波', c: C.cyan}, {t: '2A03 三角波', c: C.cyan}, {t: '2A03 ノイズ', c: C.cyan},
  ];
  return (
    <Bg>
      <SceneTitle label="音" />
      <Clip src="video/hw_full.mp4" x={50} y={200} w={920} h={518} from={60 * 72} volume={vol} color={C.green} />
      <SrcTag k="hwCam" x={50} y={140} extra="ボス撃破 → クリア" />
      <div style={{position: 'absolute', left: 990, top: 150, width: 860}}>
        <Fade at={c(0)}><div style={{padding: '18px 24px', borderRadius: 12, border: `3px solid ${C.amber}`, background: C.panel, fontSize: 30, fontWeight: 800}}>アーケード版が YM2151 へ書き込んだ値の時系列</div></Fade>
        <Fade at={c(0) + 60}><div style={{fontSize: 40, textAlign: 'center', color: C.sub, margin: '8px 0'}}>↓ 音の高さ・長さ・曲の構造を読む</div></Fade>
        <Fade at={c(1)}>
          <div style={{display: 'flex', flexWrap: 'wrap', gap: 12}}>
            {ch.map((x, i) => <div key={i} style={{padding: '12px 18px', borderRadius: 10, border: `2px solid ${x.c}`, background: `${x.c}22`, fontSize: 26, fontWeight: 800}}>{x.t}</div>)}
          </div>
          <div style={{fontSize: 26, color: C.sub, fontWeight: 700, marginTop: 14}}>元の FM 波形を録音して流してはいない</div>
        </Fade>
        <Fade at={c(2)} style={{marginTop: 40, fontSize: 30, fontWeight: 800, lineHeight: 1.6}}>効果音の間は一部のパートを貸し出し、<br /><span style={{color: C.amber}}>主旋律と低音は残す</span></Fade>
        <Fade at={c(3)} style={{marginTop: 40, fontSize: 28, fontWeight: 700, color: C.sub, lineHeight: 1.6}}>撃破 → 曲が止まる → 爆発と余韻<br />→ スクロール再開 → クリアの曲</Fade>
      </div>
      <Label x={50} y={730} size={22} color={C.sub}>音は実機の音をカメラで録音したもの</Label>
    </Bg>
  );
};

/* ---------- S09 まとめ ---------- */
export const S09: React.FC = () => {
  const f = useCurrentFrame();
  const c = S('S09');
  const end = win(f, c(3) - 10);
  const items = [
    {t: 'レーザー', s: '光の入った絵を選ぶ', c: C.cyan},
    {t: 'リング', s: '回った絵を選ぶ', c: C.green},
    {t: '尻尾と泡', s: '変わるマスだけ選び直す', c: C.amber},
  ];
  return (
    <Bg>
      <div style={{opacity: 1 - end}}>
        {items.map((x, i) => (
          <Fade key={i} at={c(0) + i * 100} style={{position: 'absolute', left: 140 + i * 570, top: 160}}>
            <div style={{width: 520, height: 200, borderRadius: 16, border: `3px solid ${x.c}`, background: C.panel, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
              <div style={{fontSize: 44, fontWeight: 900, color: x.c}}>{x.t}</div>
              <div style={{fontSize: 32, fontWeight: 800, marginTop: 10}}>{x.s}</div>
            </div>
          </Fade>
        ))}
        <Fade at={c(1)} style={{position: 'absolute', left: 0, right: 0, top: 470, textAlign: 'center', fontSize: 50, fontWeight: 900, lineHeight: 1.6}}>
          絵を先に用意して、<br />ファミコンは <span style={{color: C.amber}}>どの絵を見るか</span> だけを変える
        </Fade>
        <Fade at={c(2)} style={{position: 'absolute', left: 0, right: 0, top: 690, textAlign: 'center', fontSize: 36, fontWeight: 800, color: C.sub}}>
          その分 ROM を使い、足りない時間は黒帯で稼ぐ
        </Fade>
      </div>
      <div style={{opacity: end}}>
        <Clip src="video/hw_full.mp4" x={400} y={60} w={1120} h={630} from={60 * 101} at={c(3) - 10} volume={(fr) => interpolate(fr, [cueEnd('S09', 3) - c(3) + 10, cueEnd('S09', 3) - c(3) + 40], [0.2, 0.9], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})} color={C.green} />
        <SrcTag k="hwCam" x={420} y={78} />
        <Fade at={c(3)} style={{position: 'absolute', left: 0, right: 0, top: 730, textAlign: 'center', fontSize: 46, fontWeight: 900}}>
          R-Type 1面 ・ ファミコン（MMC5）移植
        </Fade>
      </div>
    </Bg>
  );
};
