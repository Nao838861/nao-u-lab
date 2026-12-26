// R1 と R2 の間。骨、材質属性、武器の骨とアニメーションは既存のものを使用。
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {B} from './motion.js';
import {P,loft,chain,cloth,sashi,weapon,katana,st,footman,kiba} from './bodies.js';
import {horseL} from './horselod.js';
const W1='#ffffff',SKIN='#b98a63',CL='#3b3a44',KY='#26262c',WOOD='#6b4a2c',IRON='#b9bcc0',GOLD='#d9a53a',STRAW='#a58d55',LAQ='#15110f',A={arm:1,gl:.5};
const cyl=(a,b,h,n,open=true)=>new THREE.CylinderGeometry(a,b,h,n,1,open),box=(a,b,c)=>new THREE.BoxGeometry(a,b,c),ball=(r,s,t)=>new THREE.SphereGeometry(r,s,t);
const finish=ps=>{const g=mergeGeometries(ps),p=g.attributes.position,b=g.attributes.bn;for(let i=0;i<p.count;i++)if(b.getX(i)===B.HEA&&b.getY(i)===B.HEA)p.setXYZ(i,p.getX(i)*.92,1.44+(p.getY(i)-1.44)*.92,p.getZ(i)*.92);return g;};
const spine=(x,y)=>[B.PEL,B.CHE,st(.90,1.04,y)];
function leg(ps,s){const b=s>0?[9,10,11]:[12,13,14],x=s*.095,C=chain(b,[.465,.085],.03);
 // 袴は太腿と膝で断面を残す。脛は足首までのテーパーをそのままに。
 ps.push(P(loft([[x,.9,-.005,.098,.115],[x,.78,0,.108,.120],[x*1.02,.465,.018,.082,.086],[x,.375,.006,.056,.060]],4,false),CL,0,0,0,C,{t:3}),P(loft([[x,.41,.004,.055,.060],[x,.20,-.008,.050,.054],[x,.07,0,.040,.046]],4,false),KY,0,0,0,C),
 P(loft([[x,.035,-.065,.036,.034],[x,.046,.020,.042,.044],[x,.022,.155,.036,.018]],4),SKIN,0,0,0,b[2],{t:1}),P(box(.098,.016,.262),STRAW,x,.010,.050,b[2]));}
function arm(ps,s,rank){const b=s>0?[3,4,5]:[6,7,8],x=s*.20,C=chain([B.CHE,b[0],b[1]],[1.365,1.05],.03);
 ps.push(P(loft([[x*.86,1.375,0,.058,.066],[x*.98,1.33,0,.066,.072],[x,1.05,.006,.054,.058],[x,.96,.002,.050,.054]],4,false),CL,0,0,0,C,{t:3}), P(loft([[x,.95,.002,.046,.050],[x,.795,0,.032,.036]],4,false),'#1e1c20',0,0,0,b[1],{gl:.5}),
 P(ball(.045,4,2),SKIN,x,.725,0,b[2],{t:1}));
 if(rank) ps.push(P(box(.035,.29,.19),W1,s*.28,1.205,0,b[0],{...A,rz:s*.16}));
 else ps.push(P(box(.014,.17,.105),'#2b2825',s*.270,1.225,0,b[0],{gl:1}));
 // 腕の白い識別布は画面上で目立つので復元。元R1と同じ位置・属性。
 ps.push(P(loft([[x,1.155,.003,.067,.071],[x,1.115,.004,.066,.070]],4,false),W1,0,0,0,b[0],{t:6}),P(box(.012,.15,.085),W1,x+s*.072,1.075,0,b[0],{t:6,rz:s*.10}));
}
function torso(ps,rank){ps.push(P(loft([[0,.92,0,.178,.132],[0,1.0,.004,.172,.13],[0,1.15,.006,.186,.142],[0,1.30,0,.186,.130],[0,1.39,-.01,.108,.08]],6,false),W1,0,0,0,spine,A),
 P(loft([[0,1.36,-.005,.13,.095],[0,1.455,.004,.056,.058]],5,false),'#5a5650',0,0,0,B.CHE),
 P(loft([[0,.93,0,.185,.135],[0,.8,0,.17,.13]],5,false),CL,0,0,0,B.PEL));
 // 草摺の一枚ずつの裏面と厚みを統合し、外側の板・色・腰から腿のボーンを残す。
 const N=5;
 for(let i=0;i<N;i++){const a=i/N*6.283+.3,sx=Math.sin(a),cz=Math.cos(a),w=1.20/N,bw=(x,y)=>[B.PEL,x>0?9:12,st(.90,.62,y)*.55*(cz>-.3?1:.35)];
 const g=new THREE.PlaneGeometry(w,.23,1,1);ps.push(P(g,W1,sx*.235,.795,cz*.19,bw,{...A,ry:a}));}
 ps.push(P(loft([[.205,.985,.2,.015,.022],[.232,.94,0,.016,.024],[.258,.82,-.50,.010,.014]],3),rank?'#2a0f0c':LAQ,0,0,0,B.PEL,{gl:.5}));}
function head(ps,kind){const h=B.HEA;ps.push(P(ball(.100,5,4),SKIN,0,1.535,.008,h,{sx:[.88,1.18,1],t:1}),P(cyl(.052,.058,.13,4),SKIN,0,1.43,0,(x,y)=>[h,B.CHE,st(1.43,1.38,y)],{t:1}));
 const hat=(R,n)=>new THREE.LatheGeometry(R.map(([a,b])=>new THREE.Vector2(a,b)),n);
 if(kind==='hat'){ps.push(P(hat([[0,.150],[.13,.088],[.215,.034],[.256,0]],8),W1,0,1.592,0,h,A),
 P(hat([[.254,0],[.14,.065],[0,.133]],8),'#4a1812',0,1.588,0,h));}
 else {ps.push(P(new THREE.SphereGeometry(.128,7,3,0,6.2832,0,1.66),W1,0,1.578,-.006,h,{...A,sx:[.96,.98,1.06]}),
 P(loft([[0,1.578,.125,.105,.005],[0,1.556,.192,.060,.004]],4),W1,0,0,0,h,A),P(new THREE.CylinderGeometry(.145,.18,.085,6,1,true,1.02,4.24),W1,0,1.515,-.010,h,A));
 if(kind==='horn'){for(const s of [-1,1])ps.push(P(loft([[s*.015,1.60,.145,.016,.006],[s*.14,1.77,.15,.030,.006],[s*.15,2.03,.12,.004,.003]],3),GOLD,0,0,0,h,{gl:1}));} else ps.push(P(new THREE.TorusGeometry(.105,.015,3,6,3.5),GOLD,0,1.74,.125,h,{rz:2.96,gl:1}));}
}
function midWeapon(ps,w,bushi){
 if(w==='teppo'){const b=B.WEP;ps.push(P(loft([[0,-.405,.062,.015,.022],[0,-.31,.046,.017,.021],[0,-.19,.006,.018,.021],[0,.70,-.004,.014,.014]],3),'#4a2c17',0,0,0,b,{gl:.5}),P(cyl(.0115,.0145,.96,4,false),'#3a3d42',0,.32,-.026,b,{gl:1}),P(cyl(.005,.005,.92,3),WOOD,0,-.34,0,B.PRP));return;}
 if(w==='yumi'){const N=5,R=Array.from({length:N+1},(_,i)=>{const t=i/N,y=-.72+t*2.10;return [0,y,.02-.20*(1-Math.sin(Math.PI*Math.min(1,t*1.06))**.7)+.05*st(.86,1,t),.010,.015];});ps.push(P(loft(R,3),'#2b1610',0,0,0,B.WEP,{gl:.5}),P(cyl(.0022,.0022,2.06,3),'#e8e0c8',0,.33,-.175,B.WEP),P(cyl(.0045,.0045,.88,3),'#d6c08e',0,0,0,B.PRP),P(box(.15,.4,.09),'#3a1c12',.06,1.08,-.2,B.CHE,{rz:-.35,gl:.5}));return;}
 weapon(ps,w,['nob','uma','umafan'].includes(w)?2:1,bushi);
}
function midSashi(ps,w=.40,h=.82){ps.push(P(cyl(.010,.013,1.30,3),WOOD,0,1.92,-.185,B.CHE,{t:5}),P(cyl(.008,.008,w,3),WOOD,-w/2,2.555,-.185,B.CHE,{rz:1.57,t:5}));cloth(ps,w,h,0,2.13,-.185,2,3,B.CHE);}
const HORSE={tu:8,tt:[0,1.4,3,5,7,9,10,11.6,13.3,15.5,18],hu:6,ht:[0,1.4,3,5.6,8.3,10,11],lu:4,lv:5,tail:[4,4],mane:5,ear:[3,2],brid:3,rein:4,rs:3,band:3,tas:1,tp:2,pad:[4,2],sad:[3,2],aori:1,stir:3};
export function regularMid(w,rank=false){
 if(w==='taisho')return kiba(1,true); // 兜飾り全種の大将は独立。ここでは変更しない。
 const ps=[];if(w==='kiba'){horseL(ps,1,HORSE);rank=true;}
 for(const s of [1,-1]){leg(ps,s);arm(ps,s,rank);}torso(ps,rank);head(ps,w==='kiba'?'horn':rank?'crescent':'hat');
 if(w==='kiba'){midSashi(ps,.5,1.0);midWeapon(ps,'yari',true);}
 else{if(!['nob','uma','umafan','nimotsu'].includes(w)){midSashi(ps);katana(ps,2);}midWeapon(ps,w,rank);}
 return finish(ps);
}
