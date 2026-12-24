// 前後の写しで、全員の頭の形・線・毛の指定が変わったかを調べる
import { load } from './core.mjs'; const a = await load('n31'), b = await load('n30');
for (const id in a.K.KAO) { try { const p = a.bone(id).p0, q = b.bone(id).p0; let m = 0; for (let i = 0; i < p.length; i++) m = Math.max(m, Math.abs(p[i] - q[i])); const s = JSON.stringify(a.K.face(id)) === JSON.stringify(b.K.face(id)); if (m > 0 || !s) console.log(id, '最大', (m * 1000).toFixed(2), 'mm 値の一致', s); else console.log(id, '同じ'); } catch (e) { console.log(id, e.message); } }
