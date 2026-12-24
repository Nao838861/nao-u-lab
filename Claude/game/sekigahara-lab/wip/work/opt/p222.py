# p222：被写界深度の奥行きの復元を、逆行列の掛け算から「視線の長さ × 奥行き」に替える（同じ値。丸めの差だけ）
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
e=J('engine')
e.R("float zz(vec2 q){float d=textureLod(tDepth,q,0.).r;return d>=1.?20000.:length(worldPos(q,d)-uCam);}","uniform vec4 uRayK; /* (tan×縦横比, tan, 近×遠, 遠−近) */ uniform float uFarK; float zz(vec2 q){float d=textureLod(tDepth,q,0.).r;vec2 a=(q*2.-1.)*uRayK.xy;return d>=1.?20000.:sqrt(1.+dot(a,a))*uRayK.z/(uFarK-d*uRayK.w);}")
e.R("uFocus: T(100), uAper: T(0) }","uFocus: T(100), uAper: T(0), uRayK: T(new THREE.Vector4()), uFarK: T(1) }")
e.R("u.uAper.value = this.dofK; p.dof.run","u.uAper.value = this.dofK; { const k = Math.tan(cam.fov * Math.PI / 360) / (cam.zoom || 1); u.uRayK.value.set(k * cam.aspect, k, cam.near * cam.far, cam.far - cam.near); u.uFarK.value = cam.far; } p.dof.run").save()
