// 同じ衣装を認定証、枝、名前の横に描く。単位は鳥の半径の1/100。
import {drawEnaga, LINE, rr} from './enaga.js';

export function drawBadgeBird(ctx, x, y, r, outfit, options = {}) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(r / 100, r / 100);
  ctx.lineCap = ctx.lineJoin = 'round';
  const paint = (color, edge = LINE) => {
    if (color) { ctx.fillStyle = color; ctx.fill(); }
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 5; ctx.stroke(); }
  };
  const shape = (path, color, edge) => {
    const p = new Path2D(path);
    if (color) { ctx.fillStyle = color; ctx.fill(p); }
    if (edge !== null) { ctx.lineWidth = 5; ctx.strokeStyle = edge || LINE; ctx.stroke(p); }
  };
  const dot = (x,y,r,color,edge) => {
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); paint(color,edge);
  };
  const box = (x,y,w,h,color) => { rr(ctx,x,y,w,h,Math.min(w,h)/3); paint(color); };
  const pink = '#f95677', gold = '#ffcc4c', blue = '#69cffa', purple = '#8963cd';
  if (outfit === 'cape' || outfit === 'royal') {
    shape('M-72 6 Q-100 30 -135 91 Q0 66 135 91 Q100 30 72 6 Z', '#de3653');
    shape('M-120 83 Q0 60 120 83', null, gold);
  }
  drawEnaga(ctx, 0, 0, 100, {...options, acc: outfit === 'cap' ? 'hat' : null});
  if (outfit === 'ribbon' || outfit === 'bow') {
    ctx.save();
    if (outfit === 'ribbon') { ctx.translate(-52,-83); ctx.rotate(-.46); }
    else { ctx.translate(0, 21); ctx.scale(.68,.62); }
    shape('M0 0 Q-68 -65 -51 0 Q-59 54 0 0 Q59 54 51 0 Q68 -65 0 0', outfit === 'bow' ? purple : pink);
    dot(0,0,15,gold);
    ctx.restore();
  }
  if (outfit === 'flower') {
    for (let i=0; i<6; i++) dot(54+Math.sin(i*Math.PI/3)*25,-75+Math.cos(i*Math.PI/3)*25,17,'#ff98be','#ad4165');
    dot(54,-75,18,gold);
  }
  if (outfit === 'scarf' || outfit === 'cape' || outfit === 'royal') {
    const scarf = outfit === 'scarf';
    if (scarf) shape('M66 13 Q119 3 147 -25 L143 10 L157 22 Q101 43 66 28 Z',blue);
    shape('M-82 8 Q0 30 82 8 L82 29 Q0 49 -82 29 Z',scarf ? '#499dc9' : '#f64465');
    if (scarf) shape('M-56 0 L-49 16 L-32 18 L-45 30 L-40 47 L-56 38 L-72 47 L-67 30 L-80 18 L-63 16 Z',gold);
    else dot(-53,24,15,gold);
  }
  if (['gold','silver','royal'].includes(outfit)) {
    const silver = outfit === 'silver';
    shape('M-48 -75 L-62 -135 L-26 -110 L0 -149 L26 -110 L62 -135 L48 -75 Z', silver ? '#d4e6ff' : gold, silver ? '#52678c' : '#ab6716');
    box(-52,-92,104,18,silver ? '#8db0de' : '#ffad32');
    dot(0,-103,13,silver ? blue : pink);
  }
  if (outfit === 'glasses') {
    shape('M-12 -11 Q0 -21 12 -11 M-65 -8 L-90 -24 M65 -8 L90 -24',null,'#6943a0');
    for (const side of [-1,1]) dot(side*36,-9,26,'#8ecdf42a','#6943a0');
  }
  if (outfit === 'phones') {
    shape('M-104 -4 C-116 -161 116 -161 104 -4 L87 -4 C88 -133 -88 -133 -87 -4 Z',purple);
    for (const side of [-1,1]) box(side*95-18,-40,36,62,'#ba98ff');
  }
  if (outfit === 'magic' || outfit === 'explorer') {
    const magic = outfit === 'magic';
    if (magic) shape('M-54 -80 Q-44 -133 51 -161 L34 -131 L61 -80 Z',purple);
    else shape('M-68 -80 C-68 -154 68 -154 68 -80 Z','#f4cc83');
    box(-86,-88,172,21,magic ? '#534183' : '#ce8747');
    dot(0,-94,13,magic ? gold : '#68c59e');
  }
  if (outfit === 'scholar') {
    shape('M-56 -80 L-56 -118 H56 V-80 Q0 -66 -56 -80','#304679');
    shape('M-97 -117 L0 -150 L97 -117 L0 -87 Z','#425896');
    shape('M0 -118 L79 -107 V-50',null,'#d58b0c');
    dot(79,-48,10,gold);
  }
  if (outfit === 'knight') {
    shape('M0 -97 Q-16 -164 76 -145 Q38 -147 20 -97 Z',pink);
    shape('M-87 -37 C-83 -144 83 -144 87 -37 L15 -55 L0 -24 L-15 -55 Z','#9daec9');
    for (const xx of [-40,-20,0,20,40]) dot(xx,-74,5,LINE,null);
  }
  if (outfit === 'wings' || outfit === 'rainbow') {
    const colors = outfit === 'wings' ? ['#8fcfff','#6eb4ed','#5298df'] : ['#ff8293','#ffd16c','#64dcbc','#8890fa'];
    for (const side of [-1,1]) {
      ctx.save(); ctx.scale(side,1);
      colors.forEach((color,i)=>{
        ctx.beginPath(); ctx.ellipse(114-i*5,4+16*i,44-i*5,13,-.65+i*.2,0,Math.PI*2); paint(color);
      });
      ctx.restore();
    }
  }
  ctx.restore();
}

export function portrait(canvas, outfit) {
  drawBadgeBird(canvas.getContext('2d'),canvas.width*.46,canvas.height*.57,canvas.width*.28,outfit);
}
