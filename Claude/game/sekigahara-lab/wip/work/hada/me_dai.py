# 眼球の暗さの切り分け用の台を hikari.html から作る（hikari_me.html）。s.nuku：影を落とさない物 [まぶた,兜と金物,毛] 0/1
s=open('w_n/site/hikari.html',encoding='utf-8').read()
s=s.replace('globalThis.__AWASE=true;','globalThis.__AWASE=true;if(location.hash)globalThis.__ME=location.hash.slice(1).split(",").map(Number);')
def R(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
R("vertexShader:hp+'in vec3 m4,m5;uniform vec2 uMorph;void main(){","vertexShader:hp+'in vec3 m4,m5;in vec4 a0;uniform vec2 uMorph;out vec3 vq;flat out vec2 vk;void main(){vq=position;vk=vec2(a0.y,a0.w);")
R("uniforms:uL,vertexShader:hp","uniforms:{...uL,uNuku:{value:new THREE.Vector4()}},vertexShader:hp")
R("fragmentShader:hp+'out vec4 o;void main(){o=vec4(1);}'","fragmentShader:hp+'out vec4 o;in vec3 vq;flat in vec2 vk;uniform vec4 uNuku;void main(){bool hd=vk.x<.5&&vk.y>.225&&vk.y<.42,eye=vk.x<.5&&vk.y>=.42&&vk.y<.55;bool lid=hd&&abs(abs(vq.x)-.0317)<.020&&abs(vq.y-1.545)<.016&&vq.z>.03;if(uNuku.x>.5&&lid)discard;if(uNuku.y>.5&&vk.x>.5)discard;if(uNuku.z>.5&&!hd&&!eye&&vk.x<.5)discard;if(uNuku.w>.5&&hd&&!lid)discard;o=vec4(1);}'")
R("const K=gbuf(s,w*2,h*2);light(K,s.L);","sm.uniforms.uNuku.value.set(...(s.nuku??[0,0,0,0]));const K=gbuf(s,w*2,h*2);light(K,s.L);")
R('window.__ready=1;','window.kitDump=(id)=>{const g=kit(id).m.geometry,P=g.attributes.position,A=g.attributes.a0,I=g.index.array,o={v:[],f:[]},M=new Map();const inb=(i)=>Math.abs(P.getY(i)-1.545)<.045&&P.getZ(i)>.0&&Math.abs(P.getX(i))<.07;const ad=(i)=>{if(!M.has(i)){M.set(i,o.v.length);o.v.push([i,P.getX(i),P.getY(i),P.getZ(i),A.getX(i),A.getY(i),A.getZ(i),A.getW(i)].map((q)=>+q.toFixed(5)));}return M.get(i);};for(let k=0;k<I.length;k+=3)if(inb(I[k])&&inb(I[k+1])&&inb(I[k+2]))o.f.push([ad(I[k]),ad(I[k+1]),ad(I[k+2])]);return o;};window.__ready=1;')
open('w_n/site/hikari_me.html','w',encoding='utf-8').write(s)
