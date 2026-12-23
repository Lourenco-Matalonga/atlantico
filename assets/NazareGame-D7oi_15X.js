import{c as Ie,s as At,r as K,i as on,j as b,a as sn,b as an,H as Mo,W as nn,A as aa}from"./index-CSSFA5EH.js";import{m as na,S as rn,a as hn,C as As,T as cn,b as Ts,c as ko,Z as ln,V as un}from"./BufferGeometryUtils-DHfZqbIv.js";import{D as ia,c as ra,e as We,d as qo,L as dn,V as k,h as ct,a6 as dt,H as fn,aq as pn,C as ha,a as ca,ar as mn,l as Z,S as ht,u as ce,a0 as wn,a3 as vn,a1 as gn,as as xn,b as ft,at as la,r as It,B as pt,m as it,G as Xt,M as Zt,$ as ua,ab as ts,aa as bn,Q as He,E as es,i as Yt,P as Go,au as da,ae as Vo,F as bt,av as yn,ai as os,aw as fa,k as _t,p as ye,ag as pa,j as no,n as lt,ax as Ps,af as he,ah as Mn,o as kn,aj as Sn,q as ma,a9 as wa,a5 as zn,am as An,ao as Tn,X as Pn,ap as Cn}from"./three-AqhFxyeR.js";import"./react-BpaniaUk.js";/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Rn=[["path",{d:"M12 5v14",key:"s699le"}],["path",{d:"m19 12-7 7-7-7",key:"1idqje"}]],Ln=Ie("arrow-down",Rn);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Dn=[["path",{d:"m12 19-7-7 7-7",key:"1l729n"}],["path",{d:"M19 12H5",key:"x3x0zl"}]],va=Ie("arrow-left",Dn);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Nn=[["path",{d:"M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973",key:"1cez44"}],["path",{d:"m13 12-3 5h4l-3 5",key:"1t22er"}]],_n=Ie("cloud-lightning",Nn);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const En=[["path",{d:"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8",key:"1357e3"}],["path",{d:"M3 3v5h5",key:"1xhq8a"}]],Fn=Ie("rotate-ccw",En);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Wn=[["path",{d:"M6 9H4.5a2.5 2.5 0 0 1 0-5H6",key:"17hqa7"}],["path",{d:"M18 9h1.5a2.5 2.5 0 0 0 0-5H18",key:"lmptdp"}],["path",{d:"M4 22h16",key:"57wxv0"}],["path",{d:"M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22",key:"1nw9bq"}],["path",{d:"M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22",key:"1np0yb"}],["path",{d:"M18 2H6v7a6 6 0 0 0 12 0V2Z",key:"u46fv3"}]],In=Ie("trophy",Wn);function Ae(e){let t=e>>>0;return()=>{t=t+1831565813>>>0;let s=t;return s=Math.imul(s^s>>>15,s|1),s^=s+Math.imul(s^s>>>7,s|61),((s^s>>>14)>>>0)/4294967296}}function Ko(e,t){return Float32Array.from({length:e*e},t)}function Hn(e,t,s,o){const a=Math.floor(s),n=Math.floor(o),i=s-a,r=o-n,h=i*i*i*(i*(i*6-15)+10),c=r*r*r*(r*(r*6-15)+10),l=(m,p)=>e[p%t*t+m%t]??0,u=l(a,n)*(1-h)+l(a+1,n)*h,d=l(a,n+1)*(1-h)+l(a+1,n+1)*h;return u*(1-c)+d*c}function Cs(e,t,s,o){const a=new Float32Array(e*e);let n=1;for(let i=0;i<s;i+=1){const r=t*2**i,h=Ko(r,o);for(let c=0;c<e;c+=1)for(let l=0;l<e;l+=1){const u=c*e+l;a[u]=(a[u]??0)+n*Hn(h,r,l/e*r,c/e*r)}n*=.52}return Bn(a)}function Rs(e,t,s){const o=Ko(t,s),a=Ko(t,s),n=new Float32Array(e*e);for(let i=0;i<e;i+=1)for(let r=0;r<e;r+=1){const h=r/e*t,c=i/e*t;let l=81,u=81;for(let d=-1;d<=1;d+=1)for(let m=-1;m<=1;m+=1){const p=Math.floor(h)+m,f=Math.floor(c)+d,w=(f+t)%t*t+(p+t)%t,v=p+(o[w]??0)-h,g=f+(a[w]??0)-c,M=v*v+g*g;M<l?(u=l,l=M):M<u&&(u=M)}n[i*e+r]=1-Math.min((Math.sqrt(u)-Math.sqrt(l))*2.4,1)}return n}function Bn(e){let t=1/0,s=-1/0;for(const o of e)t=Math.min(t,o),s=Math.max(s,o);return e.map(o=>(o-t)/(s-t))}const Ls=new Map;function Un(e){const t=Ls.get(e);if(t)return t;const s=Ae(1911),o=Cs(e,4,6,s),a=Cs(e,10,5,s),n=Rs(e,12,s),i=Rs(e,27,s),r=new Uint8Array(e*e*4),h=e/64,c=l=>(l+e)%e;for(let l=0;l<e;l+=1)for(let u=0;u<e;u+=1){const d=l*e+u,m=(a[l*e+c(u+1)]??0)-(a[l*e+c(u-1)]??0),p=(a[c(l+1)*e+u]??0)-(a[c(l-1)*e+u]??0),f=(n[d]??0)*.62+(i[d]??0)*.38;r[d*4]=Math.round((o[d]??0)*255),r[d*4+1]=Math.round(Math.min(Math.max(.5+m*h,0),1)*255),r[d*4+2]=Math.round(Math.min(Math.max(.5+p*h,0),1)*255),r[d*4+3]=Math.round(f*255)}return Ls.set(e,r),r}function On(e,t){const s=Un(t),o=new ia(s,t,t,ra);return o.wrapS=We,o.wrapT=We,o.magFilter=qo,o.minFilter=dn,o.generateMipmaps=!0,o.anisotropy=e,o.needsUpdate=!0,o}const Ge={leg:[.004,.504,.496,.996],arm:[.504,.504,.996,.996],trunk:[.004,.004,.496,.496],vest:[.504,.004,.996,.496]};function ga(e,t,s,o){const a=document.createElement("canvas");a.width=e,a.height=t;const n=a.getContext("2d");if(!n)throw new Error("gear: 2D canvas is unavailable");s(n);const i=new ha(a);return i.colorSpace=ca,i.anisotropy=o,i}const So="#1a1e27",jn="#24304a",zo="#1d4fae";function qn(e){return ga(1024,1024,o=>{const a=(r,h="rgba(150,170,205,0.5)",c=2.5)=>{o.strokeStyle=h,o.lineWidth=c,o.beginPath(),r.forEach(([l,u],d)=>d?o.lineTo(l,u):o.moveTo(l,u)),o.stroke()},n=(r,h,c)=>{o.save(),o.beginPath(),o.rect(r,h,512,512),o.clip(),o.translate(r,h),c(),o.restore()};n(0,0,()=>{o.fillStyle=So,o.fillRect(0,0,512,512);for(const r of[512*.25,512*.75]){o.fillStyle=zo,o.beginPath(),o.moveTo(r-26,512),o.bezierCurveTo(r-34,512*.7,r-14,512*.5,r-18,512*.12),o.lineTo(r+18,512*.12),o.bezierCurveTo(r+14,512*.5,r+34,512*.7,r+26,512),o.fill();for(const h of[-1,1])a([[r+h*26,512],[r+h*27,512*.76],[r+h*18,512*.5],[r+h*18,512*.12]])}o.fillStyle="#0d1016",o.beginPath(),o.ellipse(512/2,512*.505,62,58,0,0,Math.PI*2),o.fill();for(let r=-4;r<=4;r+=1)a([[512/2-50,512*.505+r*11],[512/2+50,512*.505+r*11]],"rgba(120,135,165,0.45)",3);o.fillStyle="#0d1016",o.fillRect(0,512*.05,512,10)}),n(512,0,()=>{o.fillStyle=So,o.fillRect(0,0,512,512),o.fillStyle=zo,o.beginPath(),o.moveTo(0,512),o.lineTo(0,512*.58),o.quadraticCurveTo(512/2,512*.44,512,512*.58),o.lineTo(512,512),o.fill(),a([[0,512*.58],[512*.25,512*.52],[512*.5,512*.507],[512*.75,512*.52],[512,512*.58]]);for(const r of[512*.24,512*.76])a([[r,512*.5],[r-8,512*.04]]);o.fillStyle="#eef2f4",o.fillRect(0,512*.79,512,9),o.fillStyle="#0d1016",o.fillRect(0,512*.03,512,12)}),n(0,512,()=>{o.fillStyle=So,o.fillRect(0,0,512,512),o.fillStyle=jn;for(const r of[512*.25,512*.75])o.fillRect(r-34,0,68,512);for(const r of[512*.25,512*.75])for(const h of[-34,34])a([[r+h,0],[r+h,512]]);o.fillStyle=zo,o.fillRect(0,0,512,512*.26),a([[0,512*.26],[512,512*.26]])}),n(512,512,()=>{const r=o.createLinearGradient(0,0,0,512);r.addColorStop(0,"#ff7a1f"),r.addColorStop(1,"#f4460f"),o.fillStyle=r,o.fillRect(0,0,512,512);for(let h=1;h<9;h+=1){const c=512*h/9;o.fillStyle="rgba(90,20,0,0.55)",o.fillRect(0,c,512,5),o.fillStyle="rgba(255,205,150,0.4)",o.fillRect(0,c+5,512,3)}for(const h of[512*.25,512*.75]){o.fillStyle="#171a21",o.fillRect(h-24,0,48,512);for(const c of[512*.35,512*.6,512*.84])o.fillStyle="#ffd21c",o.fillRect(h-28,c,56,13)}for(const h of[512*.27,512*.66]){o.fillStyle="#f2f6ee",o.fillRect(0,h,512,26),o.fillStyle="rgba(120,130,135,0.55)";for(let c=0;c<512;c+=10)o.fillRect(c,h,2,26)}o.fillStyle="#12151a",o.fillRect(512/2-8,0,16,512),o.fillStyle="#c8ced2";for(let h=0;h<512;h+=9)o.fillRect(512/2-3,h,6,4);o.fillStyle="#171a21",o.fillRect(0,512*.08,22,512*.84),o.fillRect(490,512*.08,22,512*.84),o.fillRect(0,0,512,12),o.fillRect(0,498,512,14)});const i=Ae(303);for(let r=0;r<26e3;r+=1)o.fillStyle=i()<.5?"rgba(255,255,255,0.035)":"rgba(0,0,0,0.07)",o.fillRect(i()*1024,i()*1024,1+i()*5,1.5)},e)}function Gn(e){return ga(1024,512,o=>{const a="#ffc200",n="#ff4e0a",i="#13161c",r=(h,c,l,u,d,m)=>{o.fillStyle=m,o.beginPath(),o.moveTo(h,c),o.lineTo(h+u,c+l/2),o.lineTo(h,c+l),o.lineTo(h+d,c+l),o.lineTo(h+u+d,c+l/2),o.lineTo(h+d,c),o.fill()};for(const h of[!0,!1]){const c=h?0:256,l=512/2;o.save(),o.beginPath(),o.rect(0,c,1024,l),o.clip(),o.fillStyle=h?a:"#fdfbf2",o.fillRect(0,c,1024,l),o.fillStyle=n,o.fillRect(1024*.87,c,1024*.13,l),o.fillRect(0,c,1024*.11,l),r(1024*.8,c,l,74,46,n),r(1024*.775,c,l,74,12,i),r(1024*.86,c,l,74,12,i),r(1024*.1,c,l,40,10,i),r(1024*.14,c,l,40,26,n),o.fillStyle="rgba(90,60,20,0.55)",o.fillRect(0,c+l/2-1.5,1024,3),o.textAlign="center",o.textBaseline="middle",o.fillStyle=i,o.font='900 italic 64px "Arial Black", Arial, sans-serif',h?(o.translate(0,c+l/2),o.scale(1,-1),o.fillText("NAZARÉ",1024*.728,3,170)):(o.font='900 italic 120px "Arial Black", Arial, sans-serif',o.fillText("NAZARÉ",1024*.45,c+l/2+6,420)),o.restore()}},e)}function Vn(e){const o=new Uint16Array(32768),a=mn.toHalfFloat,n=new k,i=new ct;for(let h=0;h<64;h+=1){const c=Math.sin(((h+.5)/64-.5)*Math.PI),l=Math.sqrt(1-c*c);for(let u=0;u<128;u+=1){const d=((u+.5)/128-.5)*Math.PI*2;if(n.set(Math.cos(d)*l,c,Math.sin(d)*l),c<0)i.copy(e.sea).lerp(e.horizon,.35*(1+c)**6);else{i.copy(e.horizon).lerp(e.zenith,c**.52);const p=dt.smoothstep(Math.sin(d*3+c*5)*Math.sin(d*7+1.7)+.5*Math.sin(c*21+d*2),.1,.9);i.lerp(i.clone().setScalar(.85),p*(.35+.4*e.cloud));const f=Math.max(n.dot(e.sun),0),w=(.35*f**8+14*f**700)*(1-.9*e.cloud*e.cloud);i.r+=e.sunColor.r*w,i.g+=e.sunColor.g*w,i.b+=e.sunColor.b*w}const m=(h*128+u)*4;o[m]=a(Math.min(i.r,1e3)),o[m+1]=a(Math.min(i.g,1e3)),o[m+2]=a(Math.min(i.b,1e3)),o[m+3]=a(1)}}const r=new ia(o,128,64,ra,fn);return r.mapping=pn,r.minFilter=qo,r.magFilter=qo,r.wrapS=We,r.needsUpdate=!0,r}const ee=`
float safePow(float base, float e) { return pow(max(base, 0.00001), e); }
vec3 safeUnit(vec3 v) { float l = length(v); return l > 0.00001 ? v / l : vec3(0.0, 1.0, 0.0); }
vec2 safeUnit(vec2 v) { float l = length(v); return l > 0.00001 ? v / l : vec2(0.0, 1.0); }
/** 0 looking straight at a surface, 1 along it. */
float grazing(vec3 n, vec3 v, float e) { return safePow(1.0 - clamp(dot(n, v), 0.0, 1.0), e); }
`,xa={golden:{sun:[.36,.27,.86],sunColor:"#ffc27a",sunPower:3.1,zenith:"#1d64a6",horizon:"#ffc987",haze:"#e8b48a",hazeDensity:62e-5,cloud:.33,cloudLight:"#ffe2b8",cloudDark:"#8d97a8",deep:"#04152f",mid:"#084a60",glow:"#1fbd8c",glowPower:1.02,ripple:.85,whitecaps:.25,hemiSky:"#ffdcb0",hemiGround:"#1c4a5c",hemi:1.25,exposure:1.02},storm:{sun:[.3,.42,.85],sunColor:"#c9d6dc",sunPower:1.1,zenith:"#3b4a58",horizon:"#a3b2b8",haze:"#8c9ca4",hazeDensity:.00115,cloud:.98,cloudLight:"#b4c0c6",cloudDark:"#36424e",deep:"#06172a",mid:"#173f4e",glow:"#2f9c84",glowPower:.8,ripple:1.35,whitecaps:1,hemiSky:"#c3d0d8",hemiGround:"#2b3f48",hemi:1.7,exposure:1.05},glassy:{sun:[.24,.62,.7],sunColor:"#fff3dc",sunPower:3.2,zenith:"#1a62bb",horizon:"#a3d4ef",haze:"#9ccae4",hazeDensity:4e-4,cloud:.24,cloudLight:"#ffffff",cloudDark:"#9fb8cc",deep:"#032050",mid:"#066387",glow:"#12c9b0",glowPower:.9,ripple:.5,whitecaps:.05,hemiSky:"#d8efff",hemiGround:"#1f5d74",hemi:1.5,exposure:.98}},Mt=`
${ee}
uniform sampler2D uNoise;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uHaze;
uniform float uHazeDensity;
uniform float uCloud;
uniform vec3 uCloudLight;
uniform vec3 uCloudDark;
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uGlow;
uniform float uGlowPower;
uniform float uRipple;
uniform float uWhitecaps;
uniform float uClock;
uniform float uUnder;

vec3 skyGradient(vec3 dir) {
  float up = max(dir.y, 0.0);
  float sun = max(dot(dir, uSunDir), 0.0);
  float rise = safePow(up, 0.52);
  vec3 c = mix(uHorizon, uZenith, rise);
  // Between a warm horizon and a blue zenith a clear sky passes through pale green, not mauve.
  c += vec3(-0.1, 0.15, 0.02) * rise * (1.0 - rise) * (1.0 - uCloud * uCloud);
  c = mix(uHaze, c, smoothstep(0.0, 0.16, up));
  float clear = 1.0 - 0.75 * uCloud * uCloud;
  c += uSunColor * (0.16 * safePow(sun, 5.0) + 0.3 * safePow(sun, 40.0)) * clear;
  return c;
}

/** What the sea sees overhead: the same gradient with the bigger clouds in it. */
vec3 skyMirror(vec3 dir) {
  vec3 c = skyGradient(dir);
  float up = max(dir.y, 0.0);
  vec2 uv = dir.xz / (up + 0.2);
  float a = texture2D(uNoise, uv * 0.085 + vec2(0.004, 0.0016) * uClock).r;
  float edge = mix(0.68, 0.2, uCloud);
  float cover = smoothstep(edge, edge + 0.24, a) * smoothstep(0.03, 0.22, up);
  vec3 cloud = mix(uCloudDark, uCloudLight, clamp(0.85 - 1.6 * (a - edge), 0.15, 0.9));
  return mix(c, cloud, cover * 0.85);
}

vec3 applyHaze(vec3 color, vec3 toPoint) {
  float dist = length(toPoint);
  vec3 dir = toPoint / max(dist, 0.001);
  float k = dist * uHazeDensity;
  vec3 flatDir = vec3(dir.x, 0.0, dir.z);
  float flatLen = length(flatDir);
  vec3 horiz = flatLen > 0.001 ? flatDir / flatLen : vec3(0.0, 0.0, 1.0);
  vec3 hazeColor = skyGradient(horiz);
  color = mix(color, hazeColor, 1.0 - exp(-k * k * 1.6 - k * 0.12));
  if (uUnder < 0.001) return color;
  // Below the surface: bottle green overhead, falling away to the dark of the canyon.
  vec3 murk = mix(vec3(0.0, 0.075, 0.115), uGlow * 0.6, smoothstep(-0.75, 0.75, dir.y));
  // Daylight finds its way down through broken water in slow shafts, all leaning out from overhead.
  float turn = (abs(dir.x) + abs(dir.z) > 0.0001 ? atan(dir.z, dir.x) : 0.0) * 0.31831;
  float shaft = textureLod(uNoise, vec2(turn, 0.1 * dir.y + 0.021 * uClock), 2.0).r * textureLod(uNoise, vec2(2.0 * turn + 0.4, 0.3 - 0.034 * uClock), 2.0).r;
  murk += uGlow * 0.4 * smoothstep(0.14, 0.46, shaft) * smoothstep(-0.5, 0.5, dir.y) * (1.0 - smoothstep(0.8, 1.0, abs(dir.y)));
  return mix(color, murk, uUnder * (1.0 - exp(-dist * 0.13)));
}
`,Kn=`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`,Xn=`
${Mt}
varying vec3 vDir;
void main() {
  vec3 dir = safeUnit(vDir);
  vec3 color = skyGradient(dir);
  float sun = max(dot(dir, uSunDir), 0.0);
  float up = max(dir.y, 0.0);

  // Two sheets of cloud on a flat ceiling, lit from the sun side.
  vec2 uv = dir.xz / (up + 0.13);
  vec2 drift = vec2(0.004, 0.0016) * uClock;
  // High cirrus first: combed ice, far above the weather.
  vec2 comb = vec2(uv.x * 0.052 + uv.y * 0.021, uv.y * 0.19) + drift * 0.6;
  float ice = texture2D(uNoise, comb + texture2D(uNoise, uv * 0.03).gb * 0.12).r;
  color = mix(color, uCloudLight, smoothstep(0.5, 0.86, ice) * 0.42 * smoothstep(0.05, 0.35, up) * (1.0 - uCloud * uCloud));
  // Cumulus: billows folded into billows, thin and torn at the rim.
  vec2 fold = (texture2D(uNoise, uv * 0.16 + drift).gb - 0.5) * 0.11;
  float a = texture2D(uNoise, uv * 0.085 + drift + fold * 0.35).r;
  float b = texture2D(uNoise, uv * 0.23 + drift * 1.7 + 0.37 + fold).r;
  float c = texture2D(uNoise, uv * 0.71 + drift * 2.6 + 0.11 + fold * 2.0).r;
  float body = a * 0.6 + b * 0.27 + c * 0.13;
  vec2 toSun = safeUnit(uSunDir.xz) * 0.03;
  float lit = texture2D(uNoise, uv * 0.085 + drift + toSun).r * 0.6 + texture2D(uNoise, uv * 0.23 + drift * 1.7 + 0.37 + fold + toSun * 1.6).r * 0.27 + c * 0.13;
  float edge = mix(0.68, 0.2, uCloud);
  float cover = smoothstep(edge, edge + mix(0.13, 0.26, uCloud), body) * smoothstep(0.012, 0.12, up);
  float thick = smoothstep(edge + 0.04, edge + 0.3, body);
  float shade = clamp((body - lit) * 4.2 + 0.72 - 0.5 * thick, 0.0, 1.0);
  vec3 cloud = mix(uCloudDark, uCloudLight, shade * mix(1.0, 0.72, uCloud * uCloud));
  // Silver lining where the sun shines through the torn rim.
  cloud += uSunColor * (0.42 * safePow(sun, 10.0) + 0.1 * safePow(sun, 2.0)) * (1.0 - thick * 0.85) * (1.0 - 0.8 * uCloud * uCloud);
  color = mix(color, cloud, cover * 0.94);

  float disc = smoothstep(0.9993, 0.99975, sun) * (1.0 - cover * 0.85) * (1.0 - 0.95 * smoothstep(0.7, 0.95, uCloud));
  color += uSunColor * disc * 7.0;
  if (uUnder > 0.001) color = applyHaze(color, dir * 40.0);
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function $n(e){const t=()=>({value:new ct});return{uNoise:{value:e},uSunDir:{value:new k(0,1,0)},uSunColor:t(),uZenith:t(),uHorizon:t(),uHaze:t(),uHazeDensity:{value:0},uCloud:{value:0},uCloudLight:t(),uCloudDark:t(),uDeep:t(),uMid:t(),uGlow:t(),uGlowPower:{value:1},uRipple:{value:1},uWhitecaps:{value:0},uClock:{value:0},uUnder:{value:0}}}function Ds(e){const t=xa[e];return Vn({sun:new k(...t.sun).normalize(),sunColor:new ct(t.sunColor),zenith:new ct(t.zenith),horizon:new ct(t.horizon),sea:new ct(t.deep).lerp(new ct(t.mid),.5),cloud:t.cloud})}const Zn=new ct("#0d6470");class Yn{constructor(t,s,o,a){if(this.scene=t,this.uniforms=$n(s),this.dome=new Z(new ht(10,32,20),new ce({vertexShader:Kn,fragmentShader:Xn,uniforms:{...this.uniforms},side:wn,depthWrite:!1})),this.dome.frustumCulled=!1,this.dome.renderOrder=-10,a>0){this.sun.castShadow=!0,this.sun.shadow.mapSize.set(a,a);const n=this.sun.shadow.camera;n.left=-5,n.right=5,n.top=5,n.bottom=-5,n.near=1,n.far=60,this.sun.shadow.bias=-.002,this.sun.shadow.normalBias=.03}t.fog=this.fog,t.add(this.dome,this.sun,this.sun.target,this.hemi),this.blend(o,1)}uniforms;fog=new vn(16777215,.001);sun=new gn(16777215,1);hemi=new xn(16777215,2245717,1);exposure=1;dome;scratch=new ct;sunTarget=new k;hazeBase=new ct;update(t,s,o,a,n){this.blend(t,1-Math.exp(-2.4*n)),this.uniforms.uClock.value=a,this.uniforms.uUnder.value=o,this.fog.color.copy(this.hazeBase).lerp(Zn,o),this.fog.density=dt.lerp(this.uniforms.uHazeDensity.value*1.25,.09,o*o),this.sun.target.position.copy(s),this.sun.position.copy(s).addScaledVector(this.uniforms.uSunDir.value,30)}dispose(){this.scene.remove(this.dome,this.sun,this.sun.target,this.hemi),this.scene.fog=null,this.dome.geometry.dispose(),this.dome.material.dispose(),this.sun.dispose(),this.hemi.dispose()}blend(t,s){const o=xa[t],a=this.uniforms,n=(r,h,c=1)=>{r.lerp(this.scratch.set(h).multiplyScalar(c),s)},i=(r,h)=>{r.value=dt.lerp(r.value,h,s)};this.sunTarget.set(...o.sun).normalize(),a.uSunDir.value.lerp(this.sunTarget,s).normalize(),n(a.uSunColor.value,o.sunColor,o.sunPower),n(a.uZenith.value,o.zenith),n(a.uHorizon.value,o.horizon),n(a.uHaze.value,o.haze),n(this.hazeBase,o.haze),n(a.uCloudLight.value,o.cloudLight),n(a.uCloudDark.value,o.cloudDark),n(a.uDeep.value,o.deep),n(a.uMid.value,o.mid),n(a.uGlow.value,o.glow),i(a.uGlowPower,o.glowPower),i(a.uHazeDensity,o.hazeDensity),i(a.uCloud,o.cloud),i(a.uRipple,o.ripple),i(a.uWhitecaps,o.whitecaps),n(this.sun.color,o.sunColor),n(this.hemi.color,o.hemiSky),n(this.hemi.groundColor,o.hemiGround),this.sun.intensity=dt.lerp(this.sun.intensity,o.sunPower,s),this.hemi.intensity=dt.lerp(this.hemi.intensity,o.hemi,s),this.exposure=dt.lerp(this.exposure,o.exposure,s)}}const Ht=`
uniform float uAmp;
uniform float uWidth;
uniform float uPower;
uniform float uBreakRight;
uniform float uBreakLeft;
uniform float uHollow;
uniform float uSlab;
uniform float uBowl;
uniform float uBowlAt;
uniform float uBowlSpan;
uniform float uWind;
uniform float uChannelRight;
uniform float uChannelLeft;
uniform float uFlow;
uniform float uTime;
`,Te=`
float bell(float v) { return exp(-v * v); }

float wavePocket(float x) {
  float across = 2.0 * x - uBreakRight - uBreakLeft;
  return 0.5 * (uBreakLeft - uBreakRight + sqrt(across * across + 576.0));
}

float waveLineX(float dir, float q) {
  float reach = max(2.0 * q + uBreakRight - uBreakLeft, 24.0);
  return 0.5 * (uBreakRight + uBreakLeft + dir * sqrt(reach * reach - 576.0));
}

float waveSwellSize(float q) {
  float collapse = mix(0.5, 1.0, smoothstep(-36.0, 5.0, q));
  float converge = 1.0 + 0.16 * bell((q - 26.0) / 62.0);
  float shoulder = mix(1.0, 0.34, smoothstep(55.0, 280.0, q));
  return collapse * converge * shoulder;
}

float waveBowl(float x) {
  return uBowl * bell((sqrt(x * x + 4.0) - uBowlAt) / uBowlSpan);
}

float waveHollow(float x) {
  return uHollow * (1.0 + 0.3 * waveBowl(x));
}

float wavePower(float x) {
  return uPower * (1.0 + 0.1 * uSlab + 0.16 * waveBowl(x));
}

float lipLanding() {
  return 0.64 + 0.035 * uSlab;
}

float waveChannel(float x) {
  float right = smoothstep(uChannelRight - 40.0, uChannelRight + 190.0, x);
  float left = smoothstep(-uChannelLeft - 40.0, -uChannelLeft + 190.0, -x);
  return 1.0 - 0.8 * (right + left);
}

float waveWidth(float q) {
  return uWidth * (1.0 + 0.4 * smoothstep(45.0, 240.0, q) + 0.15 * (1.0 - smoothstep(-40.0, 0.0, q)));
}

float waveCrestZ(float x) {
  float bow = x / 80.0;
  return 10.0 * (sqrt(1.0 + bow * bow) - 1.0);
}

float waveProfile(float d, float width, float power) {
  float r = 0.07 * width;
  float u = (0.5 * (d + sqrt(d * d + r * r))) / width;
  float face = pow(max(1.0 - u, 0.0001), power);
  float back = bell(min(d, 0.0) / (1.7 * width));
  return face * back - 0.07 * bell((u - 1.15) / 0.45);
}

float waveFoam(float x, float z) {
  float q = wavePocket(x);
  float d = waveCrestZ(x) - z;
  float width = waveWidth(q);
  float front = 1.0 - smoothstep(-12.0, 1.0, q + 5.0 * abs(d / width - 0.55));
  float top = smoothstep(-14.0, -3.0, d);
  float reach = width + 9.0 + clamp(-0.35 * q, 0.0, 70.0);
  float bottom = 1.0 - smoothstep(reach - 12.0, reach + 8.0, d);
  float alive = smoothstep(0.22, 0.5, waveChannel(x));
  return front * top * bottom * alive;
}

float waveHeight(float x, float z) {
  float q = wavePocket(x);
  float d = waveCrestZ(x) - z;
  float width = waveWidth(q);
  float channel = waveChannel(x);
  float size = uAmp * waveSwellSize(q) * channel * (1.0 + 0.06 * waveBowl(x));
  float h = size * waveProfile(d, width, wavePower(x));
  float broken = (1.0 - smoothstep(-30.0, 2.0, q)) * smoothstep(0.22, 0.5, channel);
  h += size * 0.32 * broken * bell((d / width - 0.72) / 0.34);
  float e = d + 0.46 * (q - 30.0);
  h += size * 0.24 * bell(e / (0.62 * uWidth)) * (1.0 - smoothstep(-46.0, -9.0, d)) * bell((q - 30.0) / 190.0);
  h += uAmp * 0.4 * bell((d + 235.0) / 40.0);
  h += uAmp * 0.045 * sin(0.043 * d) * (1.0 - smoothstep(-320.0, -90.0, d));
  float zg = z - uFlow;
  float near = bell((q - 30.0) / 190.0);
  h += near * uWind * (0.1 * sin(0.52 * x + 0.33 * zg) + 0.08 * sin(0.87 * zg - 0.24 * x + 1.7) + 0.05 * sin(1.13 * x - 0.71 * zg + 0.6));
  float churn = broken * smoothstep(-8.0, 4.0, d) * (1.0 - smoothstep(width, width + 22.0, d));
  h += churn * (1.7 * sin(0.19 * x + 0.9 * uTime) * sin(0.23 * zg + 0.7) + 1.3 * sin(0.37 * x - 0.7 * uTime) * sin(0.33 * zg) + 0.7 * sin(0.83 * x - 0.6 * zg));
  return h;
}

float lipThrow(float x) {
  float q = wavePocket(x);
  float hollow = waveHollow(x);
  return (1.0 - smoothstep(0.62 * hollow, 1.3 * hollow, q)) * smoothstep(0.6, 0.85, waveChannel(x));
}

float lipOut(float x, float s) {
  return s * lipThrow(x) * lipLanding() * waveWidth(wavePocket(x));
}

float lipHeightAt(float x, float s) {
  float crest = waveCrestZ(x);
  float width = waveWidth(wavePocket(x));
  float top = waveHeight(x, crest + 0.03 * width);
  float land = waveHeight(x, crest - lipLanding() * width);
  float thrown = s * lipThrow(x);
  float jet = 1.0 - thrown * thrown;
  float arch = mix(jet, sqrt(max(jet, 0.0)), 0.55);
  return land + (top - land) * (arch + 0.1 * thrown * (1.0 - thrown));
}
`;function Qn(){const e=()=>({value:0});return{uAmp:e(),uWidth:{value:30},uPower:{value:2},uBreakRight:e(),uBreakLeft:e(),uHollow:{value:24},uSlab:e(),uBowl:e(),uBowlAt:{value:300},uBowlSpan:{value:60},uWind:{value:1},uChannelRight:{value:600},uChannelLeft:{value:-600},uFlow:e(),uTime:e()}}function Jn(e,t){e.uAmp.value=t.amp,e.uWidth.value=t.width,e.uPower.value=t.power,e.uBreakRight.value=t.breakRightX,e.uBreakLeft.value=t.breakLeftX,e.uHollow.value=t.hollow,e.uSlab.value=t.slab,e.uBowl.value=t.bowl,e.uBowlAt.value=t.bowlAt,e.uBowlSpan.value=t.bowlSpan,e.uWind.value=t.wind,e.uChannelRight.value=t.channelRightX,e.uChannelLeft.value=t.channelLeftX,e.uFlow.value=t.flow,e.uTime.value=t.time}const ss=`
vec3 foamLight(vec3 n, float grain) {
  float sun = clamp(dot(n, uSunDir) * 0.75 + 0.25, 0.0, 1.0);
  // Whitewater stays white: it only borrows half the warmth of a low sun.
  vec3 sunTint = mix(vec3(dot(uSunColor, vec3(0.3, 0.55, 0.15))), uSunColor, 0.5);
  // From below it is lit by the bright sea it hangs over.
  vec3 ambient = mix(uZenith, uHorizon, clamp(0.5 + 0.22 * n.y, 0.4, 0.75)) * 0.46 + 0.22;
  vec3 hollow = uMid * 0.72 + uZenith * 0.17 + 0.075;
  return mix(hollow, ambient + sunTint * 0.27 * sun, smoothstep(0.12, 0.72, grain));
}

float glint(vec3 n, vec3 v, float sharp) {
  vec3 halfVec = v + uSunDir;
  float hLen = length(halfVec);
  vec3 h = hLen > 0.001 ? halfVec / hLen : vec3(0.0, 1.0, 0.0);
  return safePow(max(dot(n, h), 0.0), sharp);
}
`,t0=`
${ee}
${Ht}
uniform vec2 uCenter;
varying vec3 vWorld;
varying vec3 vNormalW;
${Te}
void main() {
  // Rows hug the crest line, so the triangles are dense exactly where the wall is.
  float x = uCenter.x + position.x;
  float z = waveCrestZ(x) - position.z * (uWidth / 30.0);
  float y = waveHeight(x, z);
  float e = 0.3;
  float hx = waveHeight(x + e, z) - y;
  float hz = waveHeight(x, z + e) - y;
  vNormalW = safeUnit(vec3(-hx, e, -hz));
  vWorld = vec3(x, y, z);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`,e0=`
${Ht}
${Mt}
uniform vec4 uRider;
uniform float uShoreZ;
varying vec3 vWorld;
varying vec3 vNormalW;
${Te}
${ss}
void main() {
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  vec3 v = -toPoint / dist;
  vec3 ng = safeUnit(vNormalW);

  // Coordinates that ride with the water, not with the wave.
  vec2 g = vec2(vWorld.x, vWorld.z - uFlow);
  // The same water at an odd angle: mixing both keeps the noise tile from showing across the bay.
  vec2 skew = mat2(0.82, 0.57, -0.57, 0.82) * g;
  float q = wavePocket(vWorld.x);
  float d = waveCrestZ(vWorld.x) - vWorld.z;
  float width = waveWidth(q);
  float u = d / width;
  float channel = waveChannel(vWorld.x);
  float size = waveSwellSize(q) * channel * (1.0 + 0.06 * waveBowl(vWorld.x));
  float hollow = waveHollow(vWorld.x);
  float h01 = clamp((vWorld.y + 0.04 * uAmp) / max(uAmp * 1.02, 0.001), 0.0, 1.0);
  float steep = clamp(1.0 - ng.y, 0.0, 1.0);
  float onFace = smoothstep(-0.05, 0.12, u) * (1.0 - smoothstep(0.8, 1.25, u));

  // ---- ripples: long chop, short chop, then capillaries that only resolve up close
  float fine = 1.0 / (1.0 + dist * 0.012);
  vec4 s1 = texture2D(uNoise, g * 0.0127 + vec2(0.006, 0.004) * uTime);
  vec4 s2 = texture2D(uNoise, g.yx * 0.047 - vec2(0.011, 0.007) * uTime);
  vec4 s3 = texture2D(uNoise, g * vec2(0.19, 0.13) + vec2(0.021, 0.013) * uTime);
  vec2 bump = (s1.gb - 0.5) * 0.5 + (s2.gb - 0.5) * 0.5 + (s3.gb - 0.5) * 0.55 * fine;
#ifdef RICH_WATER
  float close = 1.0 / (1.0 + dist * dist * 0.0011);
  vec4 s4 = texture2D(uNoise, g.yx * vec2(0.52, 0.43) - vec2(0.045, 0.03) * uTime);
  vec4 s5 = texture2D(uNoise, g * vec2(1.13, 0.94) + vec2(0.08, -0.06) * uTime + s3.rg * 0.05);
  // Capillaries: a crisp skin of tiny wind ripples, alive in gusts and slick in between.
  vec4 s6 = texture2D(uNoise, g.yx * vec2(2.9, 2.3) + vec2(0.16, 0.11) * uTime + s4.rg * 0.06);
  float gust = 0.35 + 1.1 * smoothstep(0.32, 0.68, s2.r);
  bump += ((s4.gb - 0.5) * 0.7 + (s5.gb - 0.5) * 0.62 * gust) * close;
  bump += (s6.gb - 0.5) * 0.42 * gust / (1.0 + dist * dist * 0.012);
#else
  vec4 s4 = s3;
#endif
  bump *= uRipple * mix(1.0, 0.62, onFace);
  // Gravity ribs: the wind sea wraps up the wall as long ridges lying along the wave.
  float ribAt = g.y * 1.05 + (s1.r - 0.5) * 16.0 + (s2.r - 0.5) * 5.0;
  float ribFade = onFace * smoothstep(0.08, 0.35, steep) * (1.0 - smoothstep(30.0, 230.0, dist)) * (0.35 + 0.65 * uRipple);
  bump.y += (cos(ribAt) * 0.6 + cos(ribAt * 2.3 + s1.r * 9.0) * 0.4) * 0.23 * ribFade * smoothstep(0.2, 0.75, s2.a + s1.r * 0.6);
  vec3 tz = safeUnit(vec3(0.0, -ng.z, ng.y));
  vec3 n = safeUnit(ng + vec3(1.0, 0.0, 0.0) * bump.x + tz * bump.y);
  // Never let a ripple face away from the eye: it would sparkle black.
  n = safeUnit(n + v * max(0.0, 0.06 - dot(n, v)));

  // ---- the body of water
  float facing = clamp(dot(n, v), 0.0, 1.0);
  float fresnel = 0.02 + 0.98 * grazing(n, v, 5.0);
  // A wind-roughened sea never becomes a mirror, however low you look across it.
  fresnel = min(fresnel, 0.52) * mix(1.0, 0.58, onFace * smoothstep(0.1, 0.5, steep));
  vec3 r = reflect(-v, n);
  r.y = abs(r.y) + 0.15 + 0.08 * uRipple;
  vec3 sky = skyMirror(safeUnit(r)) * 0.9;
  // What a ruffled sea mirrors is mostly the high sky, not the glow on the horizon.
  sky = mix(sky, uZenith * 1.05, 0.42);
  // Light that has bounced off the sea comes back a little greener than the sky that sent it.
  sky *= vec3(0.74, 0.94, 0.98);
  // Under the lip there is no sky, only light that has already come through the water overhead.
  float hit = lipThrow(vWorld.x);
  float ceiling = lipLanding() * hit;
  float roofed = smoothstep(0.3, 0.85, hit) * smoothstep(0.0, 0.1, u) * (1.0 - smoothstep(ceiling - 0.14, ceiling + 0.03, u)) * smoothstep(-16.0, -4.0, q);
  float deepIn = 1.0 - smoothstep(-6.0, 0.75 * hollow, q);
  sky = mix(sky, (uGlow * uGlowPower * 0.5 + uMid * 0.7) * mix(1.0, 0.55, deepIn), roofed * 0.85);

  // Cobalt in the flats, indigo where the trough drops away over the canyon.
  float front = smoothstep(-7.0, 3.0, d);
  float trough = smoothstep(0.5, 0.95, u) * (1.0 - smoothstep(1.5, 3.2, u)) * smoothstep(0.35, 0.8, size);
  vec3 abyss = mix(uDeep * vec3(0.9, 0.95, 1.22), uDeep * vec3(0.72, 0.5, 1.02), trough);
  vec3 body = mix(abyss, uMid, smoothstep(0.02, 0.62, h01) * mix(0.42, 0.88, front) + 0.16 * s1.r);
  // Water drawn up the face: long vertical filaments of light and shade.
  float streak = texture2D(uNoise, vec2(g.x * 0.055, g.y * 0.0085)).r * 0.6 + texture2D(uNoise, vec2(g.x * 0.17 + 0.3, g.y * 0.021)).r * 0.4;
  body *= mix(1.0, 0.62 + 0.8 * streak, onFace);

  // Sun coming through the thin upper wall.
  float fvLen = length(v.xz);
  vec2 flatView = fvLen > 0.001 ? -v.xz / fvLen : vec2(0.0, 1.0);
  float through = max(dot(flatView, safeUnit(uSunDir.xz)), 0.0);
  float thin = smoothstep(0.36, 1.0, h01);
  float lens = thin * smoothstep(0.08, 0.42, steep) * step(-2.0, d) * smoothstep(0.35, 0.8, size);
  // Each ripple is a little lens: the light in the wall is broken up, never a smooth gradient.
  float ripple = clamp(0.5 + 0.9 * bump.y + 0.7 * bump.x, 0.0, 1.0);
  float scatter = lens * (0.36 + 0.85 * through * through) * (0.2 + 0.95 * streak + 0.35 * s4.r) * (0.45 + 1.1 * ripple);
  vec3 glow = uGlow * uGlowPower * scatter;
  // The last metre under the crest goes warm, almost yellow-green.
  glow += (uGlow * 0.5 + uSunColor * vec3(0.05, 0.075, 0.02)) * smoothstep(0.84, 1.0, h01) * lens * through;
  glow += uGlow * 0.1 * onFace * h01 * (0.4 + facing);

  vec3 color = body * (0.55 + 0.5 * max(dot(n, uSunDir), 0.0) * (1.0 - 0.8 * roofed)) + glow * (1.0 - 0.6 * fresnel) * mix(1.0, 0.8, roofed);
  color = mix(color, sky, fresnel);

  float open = 1.0 - 0.85 * uCloud * uCloud;
  float sparkle = glint(n, v, 420.0) * 2.6 + glint(n, v, 60.0) * 0.16;
  // Glitter: stray facets of the chop catch the sun for an instant.
  float facet = texture2D(uNoise, skew * 0.71 + vec2(0.05, -0.04) * uTime).r * (0.3 + 0.7 * s3.r) * (0.45 + 1.1 * texture2D(uNoise, skew * 0.021).r);
  sparkle += smoothstep(0.36, 0.6, facet) * glint(n, v, 26.0) * 0.8 / (1.0 + dist * dist * 0.0012);
  color += uSunColor * sparkle * open * (1.0 - 0.85 * roofed);

  // ---- foam
  float cover = waveFoam(vWorld.x, vWorld.z);
  float churn = clamp(0.5 + 0.8 * (texture2D(uNoise, g * 0.041 + vec2(0.05, 0.03) * uTime).r - 0.5) + 0.75 * (texture2D(uNoise, skew * 0.0091).r - 0.5), 0.0, 1.0);
  float lace = texture2D(uNoise, g * 0.052 + bump * 0.02).a;
  float laceFine = texture2D(uNoise, skew * 0.165 - bump * 0.02).a;
  float web = lace * 0.55 + laceFine * 0.45;
#ifdef RICH_WATER
  // Bubbles inside the lace, so foam still has a grain a metre from the lens.
  float froth = texture2D(uNoise, g * 0.61 + bump * 0.03).a;
  web = mix(web, web * (0.6 + 0.75 * froth), close);
#endif

  // Everything the breaker has already run over stays marbled behind it.
  float wake = smoothstep(-6.0, 30.0, -q - max(-d, 0.0) * 0.8) * (1.0 - smoothstep(-20.0, 8.0, d)) * exp(min(d, 0.0) / 150.0) * smoothstep(0.3, 0.6, channel);
  // Old foam sucked up the wall, combed into streaks.
  float combed = texture2D(uNoise, vec2(g.x * 0.078 + 0.21, g.y * 0.0065)).r * 0.65 + 0.35 * texture2D(uNoise, vec2(g.x * 0.26, g.y * 0.034)).r;
  float dregs = onFace * (0.26 + 0.4 * exp(-max(q, 0.0) / 45.0)) * smoothstep(0.3, 0.7, size);
  // The feathering edge about to throw.
  float feather = smoothstep(-7.0, -1.0, d) * (1.0 - smoothstep(0.02, 0.16, u)) * (1.0 - smoothstep(15.0, 110.0, q)) * smoothstep(0.55, 0.8, size);
  float caps = uWhitecaps * smoothstep(0.66, 0.82, s1.r) * (1.0 - onFace) * 0.75;
  float surf = (1.0 - smoothstep(uShoreZ + 20.0, uShoreZ + 150.0, vWorld.z)) * smoothstep(0.35, 0.8, sin(vWorld.z * 0.13 + uTime * 0.5 + s1.r * 5.0));

  float solid = smoothstep(1.02 - cover * 1.22, 1.3 - cover * 1.1, 0.62 * churn + 0.5 * web + cover * 0.22);
  solid *= smoothstep(0.03, 0.2, cover);
  solid = max(solid, smoothstep(0.82, 1.0, cover) * 0.96);
  float thinFoam = max(wake * 0.62, max(feather * 0.85, max(caps, surf)));
  float marbled = smoothstep(0.92 - thinFoam * 0.62, 1.12 - thinFoam * 0.42, web + 0.18 * churn);
  // Veins: threads of foam that break off the crest and stream down the steep wall.
  vec2 stream = vec2(g.x * 0.085 + (s1.r - 0.5) * 0.22, g.y * 0.0085 + s2.r * 0.02);
  float vein = texture2D(uNoise, stream).a * 0.6 + texture2D(uNoise, stream * vec2(2.7, 1.9) + 0.37).a * 0.4;
  float veins = smoothstep(0.55, 0.95, vein + 0.3 * (streak - 0.5)) * onFace * smoothstep(0.12, 0.45, steep) * smoothstep(0.35, 0.75, size)
    * (0.12 + 0.5 * exp(-max(q, 0.0) / 38.0)) * (0.4 + 0.6 * h01);
  // Where the lip comes down the trough is beaten white and stays aerated all round it.
  float landing = bell((d - lipOut(vWorld.x, 1.0)) / (0.2 * width)) * smoothstep(0.72, 1.0, hit) * (1.0 - smoothstep(0.1 * hollow, 0.6 * hollow, q));
  solid = max(solid, smoothstep(0.75 - 0.72 * landing, 1.1 - 0.6 * landing, web * 0.7 + churn * 0.5) * smoothstep(0.02, 0.3, landing));
  float combing = smoothstep(0.52, 0.78, combed) * dregs * (0.35 + 0.65 * smoothstep(0.3, 0.75, web));
  float foam = clamp(max(solid, max(marbled * min(thinFoam * 1.5, 1.0), max(combing, veins))), 0.0, 1.0);

  if (foam > 0.003) {
    vec2 rough = (texture2D(uNoise, g * 0.09).gb - 0.5) * 1.5 + (s3.gb - 0.5) * 1.1 * fine;
    vec3 fn = safeUnit(ng + vec3(rough.x, 0.0, 0.0) + tz * rough.y);
    vec2 toLight = safeUnit(uSunDir.xz) * 0.013;
    float relief = (texture2D(uNoise, g * 0.052).a - texture2D(uNoise, g * 0.052 + toLight).a) * 0.55 + (texture2D(uNoise, g * 0.041 + vec2(0.05, 0.03) * uTime).r - texture2D(uNoise, g * 0.041 + vec2(0.05, 0.03) * uTime + toLight).r) * 1.3;
    vec3 white = foamLight(fn, 0.42 + 0.3 * web + 0.25 * churn + relief);
    // Thin foam still lets the green through.
    white = mix(white * 0.82 + uGlow * 0.08, white, solid);
    white = mix(white, white * vec3(0.5, 0.74, 0.7) + uGlow * 0.06, roofed * mix(0.6, 1.0, deepIn));
    color = mix(color, white, foam);
  }

  // ---- contact shadow under the board
  vec2 toRider = vWorld.xz - uRider.xz;
  color *= 1.0 - uRider.w * 0.55 * exp(-dot(toRider, toRider) * 0.55);

  color = applyHaze(color, toPoint);
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function o0(e){const t=Math.round(e*.58),s=-13,o=46,a=(o-s)/t,n=[];for(let u=0;u<=t;u+=1)n.push(s+a*u);const i=(u,d)=>{let m=1.0001,p=3;for(let g=0;g<60;g+=1){const M=(m+p)/2;a*(M**u-1)/(M-1)<d?m=M:p=M}const f=[];let w=0,v=a;for(let g=0;g<u;g+=1)w+=v,v*=m,f.push(w);return f},r=e-t,h=Math.round(r*.52),c=i(h,3200).map(u=>s-u),l=i(r-h,1500).map(u=>o+u);return[...c.reverse(),...n,...l]}function s0(e){const t=[];for(let o=0;o<=e;o+=1)t.push(Math.sinh(6.2*(o/e*2-1))/Math.sinh(6.2)*3200);return t}function a0(e){const t=s0(e),s=o0(e),o=new Float32Array(t.length*s.length*3);let a=0;for(const h of s)for(const c of t)o[a]=c,o[a+2]=h,a+=3;const n=[],i=t.length;for(let h=0;h<s.length-1;h+=1)for(let c=0;c<i-1;c+=1){const l=h*i+c;n.push(l,l+1,l+i,l+1,l+i+1,l+i)}const r=new pt;return r.setAttribute("position",new it(o,3)),r.setIndex(n),r}const ba=-560;function ya(e){return e.tier==="low"?{}:{RICH_WATER:1}}class n0{mesh;center=new ft;rider=new la;constructor(t,s,o){const a=new ce({vertexShader:t0,fragmentShader:e0,uniforms:{...s,...o,uCenter:{value:this.center},uRider:{value:this.rider},uShoreZ:{value:ba}},side:It,defines:ya(t)});this.mesh=new Z(a0(t.oceanSegments),a),this.mesh.frustumCulled=!1}follow(t,s,o){this.center.set(t,0),this.rider.set(s.x,s.y,s.z,o)}dispose(){this.mesh.geometry.dispose(),this.mesh.material.dispose()}}const as=`
vec4 calm(vec2 uv) { return textureLod(uNoise, uv, 5.0); }
`,i0=`
${ee}
${Ht}
uniform sampler2D uNoise;
uniform float uDir;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec4 vLip;
varying vec2 vJet;
${Te}
${as}
vec3 lipPoint(float x, float s) {
  return vec3(x, lipHeightAt(x, s), waveCrestZ(x) - lipOut(x, s));
}
void main() {
  // Columns crowd toward the mouth, where the lip opens like an eye and every edge is a silhouette.
  float along = 1.0 - safePow(1.0 - position.x, 1.45);
  // While the peak is still whole both lips fold into its middle and stay hidden.
  float x = waveLineX(uDir, mix(-30.0, 1.3 * uHollow * (1.0 + 0.3 * uBowl), along));
  float q = wavePocket(x);
  float thrown = lipThrow(x);
  float arc = position.y;
  // Ragged leading edge: fingers of water reach further than the rest, until they all go in.
  float ragged = calm(vec2(x * 0.021, uTime * 0.02)).r;
  float finger = calm(vec2(x * 0.083 + 0.4, uTime * 0.05)).r;
  float shred = calm(vec2(x * 0.13 + 0.1, uTime * 0.09)).r;
  float hung = 0.86 + 0.13 * ragged + 0.15 * (finger - 0.5) + 0.09 * (shred - 0.5);
  float landed = smoothstep(0.72, 0.97, thrown);
  float s = sin(1.5707963 * arc) * mix(hung, 1.02 + 0.03 * (finger - 0.5), landed);
  vec3 p = lipPoint(x, s);
  float e = 0.03;
  vec3 side = lipPoint(x + 0.5, s) - lipPoint(x - 0.5, s);
  vec3 fall = lipPoint(x, s + e) - lipPoint(x, max(s - e, 0.0));
  float fallLen = length(fall);
  fall = fallLen > 0.0001 ? fall / fallLen : vec3(0.0, 0.0, -1.0);
  vec3 out_ = safeUnit(cross(side, fall));

  // Swells out of the crest without a seam, thins as it falls, then gathers into a heavy nose.
  float body = smoothstep(0.0, 0.4, arc) * mix(1.0, 0.55, smoothstep(0.35, 0.8, arc));
  float nose = smoothstep(0.72, 1.0, arc);
  float thick = uAmp * (0.055 * body + 0.036 * nose * max(1.6 * finger - 0.2 + 0.5 * (shred - 0.5), 0.12)) * (0.25 + 0.75 * thrown) * smoothstep(0.02, 0.25, thrown);
  // Lumps of water travel down the outside of the curtain.
  float lump = calm(vec2(x * 0.045, arc * 0.5 * thrown - uTime * 0.16)).r;
  float round_ = 3.14159265 * position.z;
  float ca = cos(round_);
  float sa = sin(round_);
  p += out_ * thick * (0.5 + 0.5 * ca) * (1.0 + 0.7 * (lump - 0.5) * smoothstep(0.1, 0.4, arc));
  p += fall * thick * 0.62 * sa;
  // The nose curls back under itself.
  p.z += thick * 0.35 * nose * position.z * position.z;
  // Broken water has no smooth skin: heave it about where it is white. Both sides of the sheet go
  // together, or the inside would come through the outside in chips.
  vec4 rough = calm(vec2(x * 0.11, arc * 0.5 - uTime * 0.2));
  p += (vec3(rough.g, rough.r, rough.b) - 0.5) * vec3(0.6, 1.3, 1.3) * uAmp * 0.075 * nose * (0.4 + 0.6 * thrown);
  p.y -= 0.35 * (1.0 - smoothstep(0.0, 0.14, arc));

  vNormalW = safeUnit(out_ * ca + fall * sa + vec3(0.0, 0.0001, 0.0));
  vWorld = p;
  vLip = vec4(q, arc, thrown, position.z);
  // Metres down the jet, so threads keep their length however far the lip has thrown.
  vJet = vec2(x, arc * uAmp * (0.35 + 1.15 * thrown));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`,r0=`
${Ht}
${Mt}
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec4 vLip;
varying vec2 vJet;
${ss}
void main() {
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  vec3 v = -toPoint / dist;
  vec3 smoothN = safeUnit(vNormalW);
  if (dot(smoothN, v) < 0.0) smoothN = -smoothN;
  float q = vLip.x;
  float arc = vLip.y;
  float thrown = vLip.z;
  float inside = smoothstep(0.4, 0.75, vLip.w);

  // ---- the jet: threads of water drawn out along the throw, four scales of them, all falling
  vec2 jet = vec2(vJet.x, vJet.y - 7.0 * uTime);
  vec4 wide = texture2D(uNoise, jet * vec2(0.046, 0.014));
  vec4 tight = texture2D(uNoise, jet * vec2(0.17, 0.045) + wide.r * 0.09);
  vec4 thread = texture2D(uNoise, jet * vec2(0.55, 0.12) + (wide.gb - 0.5) * 0.16 + 0.31);
#ifdef RICH_WATER
  vec4 hair = texture2D(uNoise, jet * vec2(1.7, 0.42) + (tight.gb - 0.5) * 0.22 + 0.73);
  // A skin of ripples that only shows when the ceiling is within arm's reach.
  vec4 film = texture2D(uNoise, jet * vec2(3.9, 1.5) + (thread.gb - 0.5) * 0.3);
  vec2 skinRipple = (film.gb - 0.5) * 0.9 / (1.0 + dist * dist * 0.012);
#else
  vec4 hair = thread;
  vec2 skinRipple = vec2(0.0);
#endif
  float near = 1.0 / (1.0 + dist * dist * 0.004);
  float weave = smoothstep(0.3, 0.7, 0.2 * wide.r + 0.28 * tight.r + 0.3 * thread.r + 0.22 * mix(0.5, hair.r, near));
  vec2 bump = (wide.gb - 0.5) * 0.5 + (tight.gb - 0.5) * 0.6 + (thread.gb - 0.5) * 0.6 + (hair.gb - 0.5) * 0.75 * near + skinRipple;
  // Threads run down the jet, so the skin ripples across it far more than along it.
  vec3 n = safeUnit(smoothN + vec3(bump.x, bump.y * 0.3, bump.y * 0.6) * mix(0.55, 0.42, inside));

  // ---- bottle glass: the sky behind the sheet, filtered by however much water is in the way
  float metres = mix(3.4, 0.62, smoothstep(0.03, 0.55, arc)) + 1.5 * smoothstep(0.8, 1.0, arc);
  metres *= 0.35 + 1.5 * weave;
  vec3 bent = -v + n * 0.5;
  vec3 behind = skyGradient(safeUnit(vec3(bent.x, abs(bent.y) + 0.12, bent.z)));
  vec3 filtered = behind * exp(-metres * vec3(1.7, 0.5, 0.8) - vec3(1.0, 0.2, 0.3));
  float sunThrough = safePow(clamp(dot(-v, uSunDir) * 0.5 + 0.5, 0.0, 1.0), 2.5);
  vec3 jade = uGlow * uGlowPower * vec3(0.86, 1.06, 0.94);
  // Every ripple is a lens: it gathers the daylight behind it or turns it away.
  filtered *= max(1.0 + 1.5 * (bump.x + bump.y), 0.0);
  // Light rattling about inside the water comes out green, brightest where the sheet is thin.
  float scatter = (1.0 - exp(-metres * 1.1)) * exp(-metres * 0.42) * (0.5 + 0.95 * sunThrough);
  vec3 dark = uDeep * 0.5 + uMid * 0.5;
  vec3 glass = filtered * 0.5 + jade * scatter * 0.72 + dark * (1.0 - exp(-metres * 0.55)) * 0.85;
  // Bright seams where neighbouring threads part and only a film is left.
  float seam = smoothstep(0.62, 0.95, 1.0 - weave) * smoothstep(0.12, 0.4, arc);
  glass += (behind * vec3(0.12, 0.24, 0.18) + jade * 0.16) * seam;

  // From outside it is the back of the wave: solid green water with the sky lying on it.
  float fresnel = mix(0.13, 0.03, inside) + 0.8 * grazing(n, v, 4.0);
  vec3 r = reflect(-v, n);
  vec3 mirror = skyMirror(safeUnit(vec3(r.x, abs(r.y) + 0.1, r.z)));
  vec3 skin = mix(dark * 1.1, uMid * 0.9 + jade * 0.42, clamp(0.12 + 0.9 * scatter + 0.5 * (weave - 0.5), 0.0, 1.0));
  skin = mix(skin, glass, 0.32) * (0.7 + 0.42 * clamp(dot(n, uSunDir), 0.0, 1.0));
  // Deep in the tube the light has a long way to come.
  vec3 roof = glass * mix(0.42, 1.0, smoothstep(-16.0, 12.0, q));
  vec3 color = mix(mix(skin, mirror, fresnel * 0.72), mix(roof, mirror * vec3(0.55, 0.9, 0.8), fresnel * 0.34), inside);
  float open = 1.0 - 0.85 * uCloud * uCloud;
  color += uSunColor * (glint(n, v, 260.0) * 1.5 + glint(n, v, 40.0) * 0.12) * open * mix(1.0, 0.45, inside);

  // ---- white water: strands that thicken down the jet until the nose is solid froth
  float strand = 0.2 * tight.a + 0.3 * thread.a + 0.22 * thread.r + 0.28 * mix(thread.r, hair.a, near);
  float torn = mix(1.02, 0.52, smoothstep(0.45, 1.0, arc)) + 0.1 * inside - 0.25 * (wide.r - 0.5);
  float strands = smoothstep(torn - 0.06, torn + 0.26, strand + 0.14 * smoothstep(0.8, 1.0, arc));
  // Measured in metres from the edge, so the young lip at the mouth has as thick a hem as the old one.
  float fromTip = (1.0 - arc) * uAmp * (0.35 + 1.15 * thrown);
  float froth = 1.0 - smoothstep(0.3, 3.4, fromTip + 3.4 * (weave - 0.5) + 2.4 * (tight.r - 0.5));
  // The nose itself, where the sheet folds under: nothing but churned water.
  float cap = smoothstep(0.02, 0.2, vLip.w) * (1.0 - smoothstep(0.72, 0.96, vLip.w));
  froth = max(froth, cap);
  // Spray combed off the crest as it pitches.
  float crest = (1.0 - smoothstep(0.03, 0.3, arc)) * smoothstep(0.48, 0.7, 0.5 * tight.r + 0.5 * thread.r) * (1.0 - inside) * 0.75;
  float broken = 1.0 - smoothstep(-19.0, 1.0, q + 9.0 * (wide.r - 0.5) + 7.0 * (thread.r - 0.5));
  float foam = clamp(max(max(froth, broken), max(strands * 0.9, crest)), 0.0, 1.0);
  // Froth is grainy whichever way it faces: these coordinates run through it, not along it.
  vec2 lumps = vec2(vWorld.x * 0.12 + vWorld.z * 0.09, vWorld.y * 0.085 + vWorld.z * 0.05 + uTime * 0.42);
  vec4 clot = texture2D(uNoise, lumps);
  vec4 curds = texture2D(uNoise, lumps * vec2(3.7, 3.1) + clot.gb * 0.12);
  float heavy = max(froth, broken);
  float relief = mix(0.42 + 0.36 * tight.r + 0.32 * thread.r, 0.6 + 1.5 * (clot.r - 0.5) + 1.7 * (curds.r - 0.5), heavy);
  vec2 heap = (clot.gb - 0.5) * 1.4 + (curds.gb - 0.5) * 1.1;
  // Light gets into froth from all sides: soften its facing until only the lumps shade it.
  vec3 fluffy = safeUnit(mix(n, n * 0.45 + vec3(0.0, 0.45, 0.0), heavy) + vec3(heap.x, heap.y, 0.6 * (heap.x - heap.y)) * heavy);
  vec3 white = foamLight(fluffy, max(relief, 0.34));
  // Foam over the tube is lit from behind, so it picks up the green.
  white = mix(white, white * vec3(0.62, 0.8, 0.76) + jade * 0.3, inside * (1.0 - 0.5 * froth));
  color = mix(color, white, foam);

  // ---- the root: the sheet is pulled off the back of the wave, so it leaves as that same dark
  // marbled water, its lace drawn in the ocean's own coordinates, and only then stretches to glass
  float root = (1.0 - inside) * (1.0 - smoothstep(0.0, 0.3, arc + 0.24 * (tight.r - 0.5) + 0.3 * (thread.r - 0.5)));
  vec2 g = vec2(vWorld.x, vWorld.z - uFlow);
  vec2 skew = mat2(0.82, 0.57, -0.57, 0.82) * g;
  float web = 0.55 * texture2D(uNoise, g * 0.052).a + 0.45 * texture2D(uNoise, skew * 0.165).a;
  web *= 0.6 + 0.75 * texture2D(uNoise, g * 0.61).a;
  vec3 back = mix(uDeep, uMid, 0.78 + 0.4 * (tight.r - 0.5)) * (0.55 + 0.5 * clamp(dot(n, uSunDir), 0.0, 1.0)) + jade * 0.07;
  back = mix(back, mix(mirror, uZenith, 0.42) * vec3(0.67, 0.85, 0.88), min(fresnel, 0.45) * 0.7);
  back = mix(back, foamLight(n, 0.42 + 0.5 * web), smoothstep(0.42, 0.72, web + 0.16 * (thread.r - 0.5)));
  color = mix(color, back, root);

  // ---- no outline anywhere: the hem comes apart into threads, and each thread into nothing
  float landed = smoothstep(0.8, 1.0, thrown);
  float hem = smoothstep(0.8, 1.0, arc) * (1.0 - 0.6 * landed);
  float rags = 0.3 * thread.r + 0.24 * tight.r + 0.46 * curds.r;
  // Seen edge-on a real nose has no surface at all, only drops leaving it. Along the fold the smooth
  // normal swings through edge-on while the water still faces the lens, so the true facing decides.
  float square = abs(dot(safeUnit(cross(dFdx(vWorld), dFdy(vWorld))), v));
  float rim = (1.0 - smoothstep(0.05, 0.6, clamp(dot(smoothN, v), 0.0, 1.0))) * (1.0 - smoothstep(0.1, 0.4, square));
  float fray = clamp((1.0 - smoothstep(0.0, 1.5, fromTip)) * (1.0 - cap) * 0.5 * (1.0 - landed) + max(hem * rim, cap * rim), 0.0, 1.0);
  float spume = texture2D(uNoise, lumps * vec2(9.1, 7.3) + curds.gb * 0.2).r;
  float alpha = 1.0 - fray * (1.0 - smoothstep(0.22 + 0.24 * fray, 0.5 + 0.24 * fray, 0.4 * rags + 0.6 * spume + 0.03));
  float veil = heavy * (1.0 - smoothstep(2.5, 9.0, dist));
  alpha *= 1.0 - veil * (1.0 - smoothstep(0.42, 0.75, curds.r));
  // What is left of a thread is all spray: bright, never a dark edge.
  color = mix(foamLight(uSunDir, 0.95), color, smoothstep(0.1, 0.75, alpha));
  alpha *= smoothstep(0.03, 0.2, thrown) * smoothstep(-30.0, -14.0, q);
  alpha *= smoothstep(0.7, 2.6, dist);
  if (alpha < 0.03) discard;

  gl_FragColor = vec4(applyHaze(color, toPoint), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,h0=`
${ee}
${Ht}
uniform sampler2D uNoise;
uniform float uDir;
varying vec3 vWorld;
varying vec4 vStrip;
${Te}
${as}
void main() {
  float x = waveLineX(uDir, mix(-32.0, 0.5 * uHollow * (1.0 + 0.3 * uBowl), position.x));
  float q = wavePocket(x);
  float h = waveHollow(x);
  float width = waveWidth(q);
  float hit = smoothstep(0.74, 0.98, lipThrow(x)) * smoothstep(-32.0, -17.0, q) * (1.0 - smoothstep(0.02 * h, 0.5 * h, q));
  float heave = calm(vec2(x * 0.037, uTime * 0.34)).r;
  float knot = calm(vec2(x * 0.11 + 0.3, position.y * 0.23 - uTime * 0.5)).r;
  float d = lipOut(x, 1.0) + width * (0.035 + position.y * (0.12 + 0.12 * step(0.0, position.y)));
  float z = waveCrestZ(x) - d;
  float dome = safePow(max(1.0 - position.y * position.y, 0.0), 1.3);
  vec3 p = vec3(x, waveHeight(x, z), z);
  p.y += dome * hit * uAmp * (0.03 + 0.26 * heave * knot + 0.07 * knot) - 0.12 * (1.0 - dome);
  p.x += (knot - 0.5) * 2.4 * dome;
  vWorld = p;
  // Metres from the curtain at this height (+ = beach side), so the splash can thin out where they
  // meet instead of being sliced by it. This is the arch of lipHeightAt, solved for its reach.
  float rise = clamp((p.y - waveHeight(x, waveCrestZ(x) - lipOut(x, 1.0))) / max(uAmp, 0.01), 0.0, 1.0);
  float root = (sqrt(0.3025 + 1.8 * rise) - 0.55) / 0.9;
  vStrip = vec4(position.y, hit, heave, d - lipOut(x, 1.0) * sqrt(max(1.0 - root * root, 0.0)));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`,c0=`
${Ht}
${Mt}
varying vec3 vWorld;
varying vec4 vStrip;
${ss}
void main() {
  vec3 toPoint = vWorld - cameraPosition;
  vec2 at = vec2(vWorld.x, vWorld.y * 1.3 + vWorld.z);
  vec4 roll = texture2D(uNoise, at * 0.06 + vec2(0.05, -0.55) * uTime);
  vec4 grain = texture2D(uNoise, at * 0.21 + roll.gb * 0.12 + vec2(-0.1, -0.8) * uTime);
  // Clots of foam thrown up and falling back: solid in the middle, single gobs at the edge.
  vec4 gob = texture2D(uNoise, at * 0.63 + grain.gb * 0.1 + vec2(0.0, -1.1) * uTime);
  float mass = 0.44 * roll.r + 0.34 * grain.r + 0.22 * gob.r;
  float edge = 0.22 + 0.44 * smoothstep(0.1, 1.0, abs(vStrip.x)) + 0.32 * (1.0 - smoothstep(0.05, 0.6, vStrip.y));
  float a = smoothstep(edge, edge + 0.22, mass) * (1.0 - smoothstep(0.86, 1.0, abs(vStrip.x))) * smoothstep(0.02, 0.2, vStrip.y);
  a *= smoothstep(3.0, 13.0, length(toPoint));
  a *= smoothstep(0.0, mix(2.6, 0.7, step(0.0, vStrip.w)), abs(vStrip.w));
  if (a < 0.02) discard;
  vec3 n = safeUnit(vec3((roll.g - 0.5) * 2.0 + (grain.g - 0.5) * 1.8 + (gob.g - 0.5), 0.75, -vStrip.x * 0.8 + (roll.b - 0.5) * 2.0 + (grain.b - 0.5) * 1.2));
  vec3 color = foamLight(n, 0.1 + 1.6 * (mass - 0.2));
  gl_FragColor = vec4(applyHaze(color, toPoint), a * 0.96);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,l0=`
${Ht}
uniform sampler2D uNoise;
uniform float uDir;
uniform float uRipple;
varying vec3 vWorld;
varying vec4 vDrift;
varying float vClear;
${Te}
${as}
void main() {
  float x = waveLineX(uDir, mix(-60.0, 3.0 * uHollow, position.x));
  float q = wavePocket(x);
  float t = position.y;
  float size = waveSwellSize(q) * waveChannel(x);
  float gust = calm(vec2(x * 0.013 + uTime * 0.02, uTime * 0.045)).r;
  float flap = calm(vec2(x * 0.03 - uTime * 0.05, t * 0.4 - uTime * 0.35)).r;
  float reach = uWidth * (0.55 + 0.9 * gust) * (0.7 + 0.4 * uRipple) * uWind;
  float lift = uAmp * (0.16 + 0.3 * gust) * (1.75 * t - 1.05 * t * t) * (0.7 + 0.3 * uWind);
  float crest = waveCrestZ(x);
  vec3 p = vec3(x, 0.0, crest - 0.02 * uWidth + t * reach);
  p.y = lipHeightAt(x, 0.0) - 0.3 + lift + (flap - 0.5) * 4.5 * t;
  p.x += (flap - 0.5) * 3.0 * t;
  // It blows over the back of the wave, never into it: skim the water, and thin out where it does.
  float water = waveHeight(p.x, p.z);
  p.y = max(p.y, water + 2.5 * t);
  vClear = p.y - water;
  vWorld = p;
  float broken = 1.0 - smoothstep(-55.0, -18.0, q);
  float ahead = 1.0 - smoothstep(1.2 * uHollow, 3.0 * uHollow, q);
  vDrift = vec4(x, t, smoothstep(0.45, 0.85, size) * ahead * (1.0 - broken), gust);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`,u0=`
${Ht}
${Mt}
varying vec3 vWorld;
varying vec4 vDrift;
varying float vClear;
void main() {
  float t = vDrift.y;
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  // Long combed streaks tearing off the crest, breaking into cloud further back.
  float run = t * 0.55 - uTime * 0.62;
  float comb = texture2D(uNoise, vec2(vDrift.x * 0.09 + t * 0.12, run * 0.5)).r;
  float hair = texture2D(uNoise, vec2(vDrift.x * 0.31 + comb * 0.1, run * 1.3)).r;
  float puff = texture2D(uNoise, vec2(vDrift.x * 0.028, run * 0.8 + 0.3)).r;
  float body = 0.42 * comb + 0.26 * hair + 0.32 * puff;
  float a = smoothstep(0.3 + 0.3 * t, 0.72 + 0.16 * t, body) * safePow(1.0 - t, 1.25) * smoothstep(0.0, 0.16, t);
  a *= vDrift.z * (0.7 + 0.8 * vDrift.w) * (0.62 + 0.4 * uRipple);
  a *= smoothstep(2.0, 9.0, dist) * smoothstep(0.1, 2.2, vClear);
  if (a < 0.005) discard;
  float back = safePow(max(dot(toPoint / dist, uSunDir), 0.0), 4.0);
  vec3 color = mix(uZenith, uHorizon, 0.62) * 0.6 + 0.2 + uSunColor * (0.13 * body + 0.3 * back);
  gl_FragColor = vec4(applyHaze(color, toPoint), clamp(a, 0.0, 0.85));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function d0(e,t){const s=[];for(let o=0;o<=e;o+=1)s.push({s:o/e,round:0});for(let o=1;o<t;o+=1)s.push({s:1,round:o/t});for(let o=e;o>=0;o-=1)s.push({s:o/e,round:1});return s}function Ao(e,t,s){const o=new Float32Array((e+1)*t*3),a=[];for(let i=0;i<t;i+=1){const[r,h]=s(i);for(let c=0;c<=e;c+=1)o.set([c/e,r,h],(i*(e+1)+c)*3);if(i===t-1)break;for(let c=0;c<e;c+=1){const l=i*(e+1)+c,u=l+e+1;a.push(l,l+1,u,l+1,u+1,u)}}const n=new pt;return n.setAttribute("position",new it(o,3)),n.setIndex(a),n}const f0={high:{along:180,down:44,nose:11},medium:{along:132,down:34,nose:9},low:{along:96,down:26,nose:7}};function Ns(e,t,s,o){const{along:a,down:n,nose:i}=f0[t.tier],r={...s,...o,uDir:{value:e}},h=(d,m,p,f,w)=>{const v=new ce({vertexShader:m,fragmentShader:p,uniforms:r,transparent:!0,depthWrite:f,side:It,defines:ya(t)}),g=new Z(d,v);return g.frustumCulled=!1,g.renderOrder=w,g},c=d0(n,i),l=t.tier==="low"?8:14,u=new Xt;return u.add(h(Ao(a,c.length,d=>[c[d].s,c[d].round]),i0,r0,!0,2),h(Ao(a,l+1,d=>[d/l*2-1,0]),h0,c0,!1,3),h(Ao(Math.round(a*.8),l+1,d=>[(d/l)**1.4,0]),l0,u0,!1,4)),u}function ns(e,t,s,o,a){e.fog=!1,e.defines={...e.defines,...o.defines},e.customProgramCacheKey=()=>`nazare-${a}`,e.onBeforeCompile=n=>{Object.assign(n.uniforms,t,{uUnit:{value:s}}),n.vertexShader=n.vertexShader.replace("#include <common>",`#include <common>
attribute vec3 shade;
varying vec3 vShade;
varying vec3 vPlace;
varying vec3 vUpright;
varying vec3 vSeen;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vShade = shade;
vPlace = position;
vUpright = normal;
vSeen = (modelMatrix * vec4(position, 1.0)).xyz;`),n.fragmentShader=n.fragmentShader.replace("#include <common>",`#include <common>
${Mt}
uniform float uUnit;
varying vec3 vShade;
varying vec3 vPlace;
varying vec3 vUpright;
varying vec3 vSeen;`).replace("#include <map_fragment>",`#include <map_fragment>
float coastWet = 0.0;
float coastSoft = 0.0;
{
${o.color}
}`).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.3, coastWet);`).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
normal = safeUnit(mix(normal, nonPerturbedNormal, coastSoft));`).replace("#include <opaque_fragment>",`outgoingLight = applyHaze(outgoingLight, vSeen - cameraPosition);
#include <opaque_fragment>`)}}const p0=`
  float metres = vPlace.y * uUnit;
  vec2 ground = vPlace.xz * uUnit;
  vec4 broad = texture2D(uNoise, ground * 0.0021 + metres * 0.0013);
  vec4 local = texture2D(uNoise, vMapUv * 0.37 + 0.21);
  // The same rock again at another scale, so the tile never shows.
  vec3 far = texture2D(map, vMapUv * 0.231 + 0.37).rgb;
  vec3 rock = diffuseColor.rgb * (0.55 + 2.5 * dot(far, vec3(0.333)));

  // Strata: colour runs along the beds, which dip and wander with the coast.
  float bed = metres + 13.0 * (broad.r - 0.5) + 2.4 * (local.r - 0.5);
  float layer = texture2D(uNoise, vec2(0.137, bed * 0.0093)).r;
  float leaf = texture2D(uNoise, vec2(0.613, bed * 0.047)).r;
  vec3 tint = mix(vec3(0.86, 0.73, 0.6), vec3(1.42, 1.32, 1.14), smoothstep(0.46, 0.68, layer));
  tint = mix(tint, vec3(0.88, 0.6, 0.42), smoothstep(0.52, 0.72, leaf) * 0.5);
  tint = mix(tint, vec3(0.46, 0.44, 0.43), (1.0 - smoothstep(0.36, 0.54, layer)) * 0.62 * smoothstep(0.35, 0.6, leaf));
#ifdef SHORE
  tint = mix(tint, vec3(1.02, 0.84, 0.62), 0.4);
  float black = 0.0;
#else
  float black = 1.0 - smoothstep(17.0, 38.0, bed + 9.0 * (local.r - 0.5));
#endif
  tint = mix(tint, vec3(0.27, 0.275, 0.29), black * 0.9);
  rock *= tint;
  // Rain and rust draw dark curtains down from the ledges.
  float curtain = texture2D(uNoise, vec2(vMapUv.x * 0.83, vMapUv.y * 0.05)).r;
  rock *= 1.0 - 0.38 * smoothstep(0.52, 0.74, curtain);

  // Plants hold on wherever it is flat enough, and own the plateau.
  float flat_ = safeUnit(vUpright).y;
  float bushy = texture2D(uNoise, ground * 0.031).r;
  float fine = texture2D(uNoise, ground * 0.19).r;
  float room = smoothstep(0.42, 0.72, flat_ + 0.5 * (bushy - 0.5)) * smoothstep(0.1, 0.5, vShade.y);
  float ledge = smoothstep(0.45, 0.8, flat_) * smoothstep(0.5, 0.66, bushy) * smoothstep(22.0, 40.0, metres) * 0.8;
  float green = clamp(max(room, ledge), 0.0, 1.0);
  vec3 grass = mix(vec3(0.16, 0.17, 0.06), vec3(0.34, 0.27, 0.12), smoothstep(0.35, 0.68, broad.r + 0.5 * (fine - 0.5)));
  grass = mix(grass, vec3(0.07, 0.095, 0.036), smoothstep(0.42, 0.72, bushy + 0.3 * (fine - 0.5)) * 0.85);
  grass *= 0.65 + 0.7 * fine;
  // Footpaths worn down to the sandy soil.
  grass = mix(grass, vec3(0.44, 0.33, 0.2), (1.0 - smoothstep(0.012, 0.035, abs(broad.r - 0.52))) * 0.7);
  rock = mix(rock, grass, green);
  coastSoft = green * 0.7;

  // Sand: wind-combed and pale above the tide, dark and mirror-wet where the swash has been.
  float sandy = smoothstep(0.3, 0.75, vShade.z + 0.5 * (bushy - 0.5) + 0.25 * (local.r - 0.5)) * step(0.004, vShade.z);
  if (sandy > 0.001) {
    float comb = texture2D(uNoise, ground * vec2(0.045, 0.21)).r;
    vec3 sand = mix(vec3(0.68, 0.5, 0.31), vec3(0.8, 0.64, 0.43), comb) * (0.86 + 0.24 * fine);
    float reach = 1.1 + 1.0 * sin(uClock * 0.32 + broad.r * 21.0) + 1.5 * (bushy - 0.5);
    float damp_ = 1.0 - smoothstep(1.7, 4.4, metres + 2.4 * (bushy - 0.5));
    sand = mix(sand, sand * vec3(0.42, 0.38, 0.36), damp_);
    float wash = texture2D(uNoise, ground * 0.043 + vec2(0.0, uClock * 0.01)).a;
    float lip = (1.0 - smoothstep(reach - 0.1, reach + 0.25, metres)) * smoothstep(0.25, 0.7, wash + smoothstep(reach - 0.9, reach, metres) * 0.5);
    sand = mix(sand, vec3(0.86, 0.88, 0.88), lip * 0.9);
    rock = mix(rock, sand, sandy);
    coastWet = damp_ * (1.0 - lip) * sandy * 0.9;
    coastSoft = max(coastSoft, sandy * 0.95);
  }
#ifndef SHORE
  // Every set throws water up the shelves; it runs back off in white threads.
  float surge = 0.5 + 0.5 * sin(uClock * 0.55 + broad.g * 30.0 + local.r * 4.0);
  float soaked = 1.0 - smoothstep(5.0, 15.0, metres + 9.0 * (local.r - 0.5));
  rock *= 1.0 - 0.5 * soaked;
  coastWet = max(coastWet, soaked * 0.85);
  float thread = texture2D(uNoise, vec2(vMapUv.x * 0.9, vMapUv.y * 0.45 + uClock * 0.05)).r;
  float lace = texture2D(uNoise, vMapUv * 0.9 + vec2(0.0, uClock * 0.05)).a;
  float climb = 2.5 + 6.5 * surge;
  float white = (1.0 - smoothstep(climb * 0.25, climb, metres)) * smoothstep(0.5, 0.86, 0.5 * thread + 0.55 * lace + 0.3 * (1.0 - smoothstep(0.0, climb, metres)));
  rock = mix(rock, vec3(0.8, 0.84, 0.85), white * 0.92);
  coastWet *= 1.0 - white;
#endif
  diffuseColor.rgb = rock * vShade.x;
`,m0=`
  float metres = vPlace.y * uUnit;
  vec4 broad = texture2D(uNoise, vMapUv * 0.13 + 0.4);
  float curtain = texture2D(uNoise, vec2(vMapUv.x * 0.9, vMapUv.y * 0.07)).r;
  vec3 stone = diffuseColor.rgb * (0.95 + 0.7 * broad.r);
  stone = mix(stone, vec3(dot(stone, vec3(0.3, 0.55, 0.15))), 0.22);
  // Salt-bleached to windward, soot and lichen under the ledges.
  stone = mix(stone, stone * vec3(0.52, 0.5, 0.46), smoothstep(0.5, 0.8, curtain) * 0.55);
  stone = mix(stone, stone * vec3(0.95, 0.82, 0.58), smoothstep(0.52, 0.7, broad.a) * 0.25);
  diffuseColor.rgb = stone * vShade.x;
`,w0=`
  float grime = texture2D(uNoise, vec2(vPlace.x + vPlace.z, vPlace.y * 0.22) * 0.043).r;
  float blotch = texture2D(uNoise, vec2(vPlace.x - vPlace.z, vPlace.y) * 0.09).r;
  diffuseColor.rgb *= vShade.x * (0.8 + 0.3 * blotch) * (1.0 - 0.3 * smoothstep(0.5, 0.78, grime));
`;function _s(e,t,s,o){const a=new Zt({...e,side:It,roughness:1});return a.normalScale.setScalar(o?1.3:1.15),ns(a,t,s,{color:p0,defines:o?{SHORE:1}:{}},o?"shore":"rock"),a}function v0(e,t,s){const o=new Zt({...e,vertexColors:!0,side:It});return ns(o,t,s,{color:m0},"masonry"),o}function g0(e,t,s){const o=new Zt({vertexColors:!0,roughness:s,side:It});return ns(o,e,t,{color:w0},"paint"),o}function uo(e,t,s){return new ce({vertexShader:t,fragmentShader:s,uniforms:{...e},transparent:!0,depthWrite:!1,side:It})}const x0=`
uniform sampler2D uNoise;
uniform float uClock;
attribute vec2 edge;
varying vec2 vEdge;
varying vec3 vWorld;
varying float vSurge;
void main() {
  vEdge = edge;
  float n = texture2D(uNoise, vec2(edge.y * 0.0041, uClock * 0.013)).r;
  float surge = 0.5 + 0.5 * sin(uClock * 0.7 + edge.y * 0.043 - edge.x * 3.4 + n * 9.0);
  float near = 1.0 - edge.x;
  vec3 p = position;
  float lump = texture2D(uNoise, vec2(edge.y * 0.017, edge.x * 0.4 - uClock * 0.02)).r;
  p.y += near * near * (0.4 + 2.6 * surge) * (0.3 + 1.4 * lump) + 2.2 * (lump - 0.4) * near;
  vSurge = surge;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,b0=`
${Mt}
varying vec2 vEdge;
varying vec3 vWorld;
varying float vSurge;
void main() {
  vec2 at = vec2(vEdge.y, vEdge.x * 62.0);
  vec2 roll = vec2(0.0, -uClock * 0.9);
  vec4 big = texture2D(uNoise, (at + roll) * 0.0125);
  vec4 mid = texture2D(uNoise, (at + roll * 1.6) * vec2(0.037, 0.045) + big.gb * 0.08);
  vec4 tiny = texture2D(uNoise, (at + roll * 0.6) * 0.13 + mid.gb * 0.05);
  float web = 0.55 * mid.a + 0.45 * tiny.a;
  float reach = 0.1 + 0.62 * big.r + 0.16 * vSurge;
  float boil = 1.0 - smoothstep(reach * 0.18, reach, vEdge.x + 0.22 * (mid.r - 0.5));
  float veil = (1.0 - smoothstep(0.25, 1.0, vEdge.x)) * smoothstep(0.42, 0.78, web + 0.7 * (big.r - 0.5));
  float a = clamp(max(boil * smoothstep(0.22, 0.62, web + boil * 0.4), veil * 0.8), 0.0, 1.0);
  a *= 1.0 - smoothstep(0.8, 1.0, vEdge.x);
  // Heaped water: the relief of the foam catches the low sun.
  vec2 slope = (mid.gb - 0.5) * 1.5 + (tiny.gb - 0.5) * 1.1;
  vec3 n = safeUnit(vec3(slope.x, 1.0, slope.y));
  float sun = clamp(dot(n, uSunDir) * 0.8 + 0.25, 0.0, 1.0);
  vec3 sunTint = mix(vec3(dot(uSunColor, vec3(0.3, 0.55, 0.15))), uSunColor, 0.5);
  vec3 color = mix(uZenith, uHorizon, 0.5) * 0.46 + 0.17 + sunTint * 0.3 * sun;
  color *= 0.45 + 0.62 * smoothstep(0.25, 0.75, 0.5 * mid.r + 0.4 * tiny.r + 0.15 * boil);
  color = mix(uMid * 0.9 + uGlow * 0.22, color, smoothstep(0.1, 0.65, a));
  gl_FragColor = vec4(applyHaze(color, vWorld - cameraPosition), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,y0=`
uniform float uClock;
attribute vec4 puff;
attribute vec4 burst;
varying vec2 vUv;
varying vec4 vPuff;
varying vec3 vWorld;
void main() {
  vUv = uv;
  float life = fract(uClock * burst.x + burst.y);
  float turn = floor(uClock * burst.x + burst.y);
  float wild = fract(sin(turn * 12.9898 + burst.y * 78.233) * 43758.5453);
  float up = mix(life, 1.0 - (1.0 - life) * (1.0 - life) - 0.55 * life * life * life, burst.w);
  float size = puff.w * mix(0.85 + 0.4 * life, (0.45 + 1.05 * sqrt(life)) * (0.65 + 0.6 * wild), burst.w);
  vec3 p = puff.xyz;
  p.x += burst.w * (wild - 0.5) * puff.w * 1.4;
  p.y += burst.z * up * mix(1.0, 0.55 + 0.75 * wild, burst.w);
  // Offshore wind carries it back out to sea.
  p.z += life * puff.w * 0.42;
  vec4 center = modelMatrix * vec4(p, 1.0);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  float wide = mix(2.3, 1.0, burst.w);
  vec3 w = center.xyz + right * position.x * size * wide + vec3(0.0, position.y * size, 0.0);
  vWorld = w;
  float fade = mix(smoothstep(0.0, 0.3, life) * (1.0 - smoothstep(0.55, 1.0, life)), smoothstep(0.0, 0.07, life) * (1.0 - life) * (1.0 - life) * 1.5, burst.w);
  vPuff = vec4(burst.y * 7.31 + wild, life, fade, burst.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`,M0=`
${Mt}
varying vec2 vUv;
varying vec4 vPuff;
varying vec3 vWorld;
void main() {
  vec2 c = vUv * 2.0 - 1.0;
  float r = length(c);
  float n = texture2D(uNoise, vUv * vec2(0.4, 0.26) + vec2(vPuff.x + uClock * 0.006, vPuff.x * 1.7 - vPuff.y * 0.12)).r;
  float m = texture2D(uNoise, vUv * 0.9 + vec2(vPuff.x * 2.3, -vPuff.y * 0.35)).r;
  float veil = (1.0 - smoothstep(0.15, 1.0, r)) * smoothstep(0.25, 0.85, n) * (0.42 + 0.3 * uCloud);
  float blast = (1.0 - smoothstep(0.25, 1.0, r + 0.95 * (0.5 - n) + 0.4 * (0.5 - m))) * (0.55 + 0.5 * m);
  float a = clamp(mix(veil, blast, vPuff.w) * vPuff.z, 0.0, 1.0) * (1.0 - smoothstep(0.85, 1.0, r));
  if (a < 0.004) discard;
  vec3 toPoint = vWorld - cameraPosition;
  float top = clamp(0.5 + c.y * 0.4 + (n - 0.5) * 0.9, 0.0, 1.0);
  vec3 color = mix(uZenith, uHorizon, 0.62) * 0.55 + 0.19;
  color = color * mix(0.72, 1.08, top) + uSunColor * 0.16 * top;
  gl_FragColor = vec4(applyHaze(color, toPoint), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function k0(e){return uo(e,x0,b0)}function S0(e){return uo(e,y0,M0)}const z0=`
${ee}
uniform float uLength;
varying vec2 vBeam;
varying vec3 vWorld;
varying float vAim;
void main() {
  vBeam = position.xy;
  vec3 from = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 axis = safeUnit((modelMatrix * vec4(position.z, 0.0, 0.0, 0.0)).xyz);
  vec3 p = from + axis * position.x * uLength;
  vec3 side = cross(axis, cameraPosition - p);
  float sideLen = length(side);
  side = sideLen > 0.001 ? side / sideLen : vec3(0.0, 1.0, 0.0);
  vec3 eye = cameraPosition - from;
  vAim = dot(axis, eye / max(length(eye), 0.001));
  p += side * position.y * (1.6 + position.x * uLength * 0.055);
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`,A0=`
${Mt}
uniform float uStrength;
varying vec2 vBeam;
varying vec3 vWorld;
varying float vAim;
void main() {
  float across = exp(-vBeam.y * vBeam.y * 5.5) - 0.004;
  float along = (1.0 - vBeam.x) * (1.0 - vBeam.x) / (1.0 + vBeam.x * 5.0);
  float drift = texture2D(uNoise, vWorld.xy * 0.006 + uClock * 0.01).r;
  // Forward scattering: brightest when it swings toward the lens.
  float swing = 0.45 + 0.75 * safePow(clamp(vAim * 0.5 + 0.5, 0.0, 1.0), 3.0);
  float a = max(across, 0.0) * along * swing * (0.55 + 0.7 * drift) * smoothstep(0.0, 0.012, vBeam.x) * uStrength;
  gl_FragColor = vec4(1.0, 0.86, 0.6, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function T0(e,t){const s=uo(e,z0,A0);return s.uniforms.uLength={value:t},s.uniforms.uStrength={value:.5},s.blending=ua,s}const P0=`
${ee}
uniform float uSweep;
varying vec2 vUv;
varying float vFlash;
void main() {
  vUv = position.xy;
  vec4 center = viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec3 eye = cameraPosition - (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float len = max(length(eye.xz), 0.001);
  // The headland is mirrored in x, and so is the way its light turns.
  float facing = abs(dot(eye.xz / len, vec2(-cos(uSweep), -sin(uSweep))));
  vFlash = safePow(facing, 60.0);
  center.xy += position.xy * (9.0 + 26.0 * vFlash);
  center.z += 6.0;
  gl_Position = projectionMatrix * center;
}
`,C0=`
${ee}
uniform float uStrength;
varying vec2 vUv;
varying float vFlash;
void main() {
  float r = length(vUv);
  float halo = safePow(max(1.0 - r, 0.0), 3.0);
  float core = safePow(max(1.0 - r * 3.2, 0.0), 2.0);
  float a = (halo * (0.5 + 0.7 * vFlash) + core * (0.5 + vFlash)) * (0.35 + uStrength);
  if (a < 0.003) discard;
  gl_FragColor = vec4(1.0, 0.8, 0.5, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function R0(e){const t=uo(e,P0,C0);return t.uniforms.uStrength={value:.5},t.uniforms.uSweep={value:0},t.blending=ua,t}function Vt(e,t,s){const o=Math.min(Math.max((s-e)/(t-e),0),1);return o*o*(3-2*o)}function Dt(e,t,s,o,a){const n=new Float32Array(e*e);let i=1,r=0;for(let h=0;h<o;h+=1){const c=t*2**h,l=s*2**h;if(c>e/2||l>e/2)break;const u=Float32Array.from({length:c*l},a);for(let d=0;d<e;d+=1){const m=d/e*l,p=Math.floor(m),f=m-p,w=f*f*(3-2*f),v=p*c,g=(p+1)%l*c;for(let M=0;M<e;M+=1){const S=M/e*c,T=Math.floor(S),D=S-T,C=D*D*(3-2*D),U=(T+1)%c,j=u[v+T]*(1-C)+u[v+U]*C,B=u[g+T]*(1-C)+u[g+U]*C;n[d*e+M]+=i*(j*(1-w)+B*w)}}r+=i,i*=.55}return n.map(h=>h/r)}function Ma(e,t,s,o){e[t*4]=s[0]*o,e[t*4+1]=s[1]*o,e[t*4+2]=s[2]*o,e[t*4+3]=255}function ka(e,t,s){return[e[0]+(t[0]-e[0])*s,e[1]+(t[1]-e[1])*s,e[2]+(t[2]-e[2])*s]}function L0(e){const t=Ae(4711),s=Dt(e,3,2,3,t),o=Dt(e,10,26,5,t),a=Dt(e,7,7,5,t),n=Dt(e,40,40,2,t),i=Dt(e,9,4,3,t),r=Dt(e,14,3,3,t),h=Dt(e,48,64,3,t),c=[];for(let f=0;f<1;f+=.022+t()**2*.085)c.push({from:f,hard:t(),tint:t()});const l=new Uint8Array(e*2);for(let f=0,w=0;f<l.length;f+=1){for(;w<c.length-1&&c[w+1].from<=f/l.length;)w+=1;l[f]=w}const u=new Float32Array(e*e),d=new Float32Array(e*e),m=new Uint8ClampedArray(e*e*4),p=[[186,168,142],[160,142,120],[204,190,164],[138,126,114],[174,156,132]];for(let f=0;f<e;f+=1)for(let w=0;w<e;w+=1){const v=f*e+w;let g=f/e+(s[v]-.5)*.11+(o[v]-.5)*.012;g-=Math.floor(g);const M=l[Math.floor(g*l.length)],S=c[M],T=M+1<c.length?c[M+1].from:1,D=Math.min(g-S.from,T-g)*e,C=(1-Vt(.2,5.5,D+5*a[v]))*Vt(.3,.62,r[v]+.25*S.hard),U=(1-Vt(.012,.05,Math.abs(i[v]-.42-.16*S.hard)))*Vt(.35,.7,S.hard),j=.44*S.hard+.3*a[v]+.26*o[v]-.34*C-.32*U-.2*Vt(.62,.8,n[v]);u[v]=j;const B=ka(p[Math.floor(S.tint*p.length)],[128,118,108],Vt(.5,.78,r[v])*.75),P=(.5+.78*(j-.05)+.34*(h[v]-.5))*(1-.3*C)*(1-.34*U);Ma(m,v,B,P),d[v]=.78+.2*a[v]}return{size:e,relief:u,albedo:m,rough:d,depth:e/46}}function D0(e){const t=Ae(1577),s=Dt(e,12,12,4,t),o=Dt(e,60,60,2,t),a=Dt(e,18,2,3,t),n=16,i=7,r=new Float32Array(e*e),h=new Float32Array(e*e),c=new Uint8ClampedArray(e*e*4),l=[[206,192,166],[192,174,144],[216,204,180],[178,162,138],[198,178,144]],u=Array.from({length:n},()=>{const d=t(),m=Array.from({length:i},(p,f)=>(f+.28*(t()-.5)+d)%i/i).sort((p,f)=>p-f);return{cuts:m,looks:m.map(()=>({stone:Math.floor(t()*l.length),light:.88+t()*.18,out:t()}))}});for(let d=0;d<e;d+=1){const m=d/e*n,p=Math.floor(m),f=Math.min(m-p,1-(m-p))*(e/n),{cuts:w,looks:v}=u[p];for(let g=0;g<e;g+=1){const M=d*e+g,S=g/e;let T=w.findIndex(W=>W>S);T<0&&(T=0);const D=w[T]<S?w[T]+1:w[T],C=w[(T+w.length-1)%w.length],U=C>S?C-1:C,j=Math.min(f,(S-U)*e,(D-S)*e)+(s[M]-.5)*3,B=Vt(.4,3.4,j),P=v[T],_=B*(.55+.25*P.out)+.22*s[M]+.1*o[M];r[M]=_;const R=Vt(.5,.8,a[M])*.34,E=ka([158,146,124],l[P.stone],B);Ma(c,M,E,(.72+.3*s[M])*P.light*(1-R)*(.8+.2*B)),h[M]=.86+.12*s[M]-.06*B}}return{size:e,relief:r,albedo:c,rough:h,depth:e/100}}const Es=new Map;function To(e,t,s){const o=document.createElement("canvas");o.width=e,o.height=e;const a=o.getContext("2d");if(!a)throw new Error("coastTextures: 2D canvas is unavailable");const n=a.createImageData(e,e);t(n.data),a.putImageData(n,0,0);const i=new ha(o);return i.wrapS=We,i.wrapT=We,i.anisotropy=s,i}function N0({size:e,relief:t,albedo:s,rough:o,depth:a},n){const i=l=>(l+e)%e,r=To(e,l=>l.set(s),n);r.colorSpace=ca;const h=To(e,l=>{for(let u=0;u<e;u+=1)for(let d=0;d<e;d+=1){const m=u*e+d,p=(t[u*e+i(d-1)]-t[u*e+i(d+1)])*a,f=(t[i(u+1)*e+d]-t[i(u-1)*e+d])*a,w=Math.hypot(p,f,1);l[m*4]=(.5+.5*p/w)*255,l[m*4+1]=(.5+.5*f/w)*255,l[m*4+2]=(.5+.5/w)*255,l[m*4+3]=255}},n),c=To(e,l=>{for(let u=0;u<o.length;u+=1)l[u*4]=255,l[u*4+1]=o[u]*255,l[u*4+2]=0,l[u*4+3]=255},n);return{map:r,normalMap:h,roughnessMap:c}}const _0={rock:L0,masonry:D0};function Fs(e,t,s){const o=`${e}${t}`,a=Es.get(o)??_0[e](t);return Es.set(o,a),N0(a,s)}function E0(e){e.map.dispose(),e.normalMap.dispose(),e.roughnessMap.dispose()}const F0=new Yt,Ws=new k,Is=new He,W0=new es,Hs=new k;function z(e,t,s={}){const o=e.index?e.toNonIndexed():e.clone();e.dispose(),Ws.set(...s.at??[0,0,0]),Is.setFromEuler(W0.set(...s.turn??[0,0,0])),Hs.set(...s.scale??[1,1,1]),o.applyMatrix4(F0.compose(Ws,Is,Hs));for(const r of Object.keys(o.attributes))r!=="position"&&r!=="normal"&&o.deleteAttribute(r);const a=new ct(t),n=o.getAttribute("position").count,i=new Float32Array(n*3);for(let r=0;r<n;r+=1)a.toArray(i,r*3);return o.setAttribute("color",new it(i,3)),o}function Et(e){const t=na(e,!1);if(!t)throw new Error("meshKit: parts do not share the same attributes");for(const s of e)s.dispose();return t}function Me(e){e.traverse(t=>{if(t instanceof ts&&t.dispose(),t instanceof Z||t instanceof bn){const{geometry:s,material:o}=t;s.dispose();for(const a of Array.isArray(o)?o:[o])a.dispose()}})}function Lt(e,t,s){let o=Math.imul(e,374761393)^Math.imul(t,668265263)^Math.imul(s,2147483647);return o=Math.imul(o^o>>>13,1274126177),((o^o>>>16)>>>0)/4294967295}function Po(e){return e*e*e*(e*(e*6-15)+10)}function Gt(e,t,s){return e+(t-e)*s}function io(e,t,s=0){const o=Math.floor(e),a=Math.floor(t),n=Math.floor(s),i=Po(e-o),r=Po(t-a),h=Po(s-n),c=Gt(Gt(Lt(o,a,n),Lt(o+1,a,n),i),Gt(Lt(o,a+1,n),Lt(o+1,a+1,n),i),r),l=Gt(Gt(Lt(o,a,n+1),Lt(o+1,a,n+1),i),Gt(Lt(o,a+1,n+1),Lt(o+1,a+1,n+1),i),r);return Gt(c,l,h)}function nt(e,t,s,o){let a=0,n=.5,i=0,r=1;for(let h=0;h<o;h+=1)a+=n*(io(e*r+h*17.3,t*r-h*9.1,s*r+h*5.7)*2-1),i+=n,n*=.5,r*=2.03;return a/i}function ro(e,t,s){const o=e/t,a=Math.floor(o),n=o-a,i=Math.min(Math.max((n-.78)/.22,0),1);return Gt(Lt(a,s,7),Lt(a+1,s,7),i*i*(3-2*i))}const Y=38,Bs=470,be=26,Nt=-7;function q(e,t,s){return dt.smoothstep(s,e,t)}function is(e){return Y+48*q(95,330,-e)}function ke(e,t){return is(t)+2.6*q(78,130,-t)*nt(e*.035,3.1,t*.035,3)}function ho(e){return 23+24*q(60,170,e)+62*q(150,430,e)}class rs{constructor(t,s){this.columns=t,this.rows=s;const o=t*s;this.position=new Float32Array(o*3),this.shade=new Float32Array(o*3),this.uv=new Float32Array(o*2)}position;shade;uv;set(t,s,o,a,n,i,r,h,c){const l=s*this.columns+t;this.position.set([o,a,n],l*3),this.shade.set([1,h,c],l*3),this.uv.set([i,r],l*2)}occlude(t,s){for(let o=0;o<this.rows;o+=1)for(let a=0;a<this.columns;a+=1){const n=t(a,o);let i=0;for(let h=1;h<=5&&o+h<this.rows;h+=1)i+=Math.max(t(a,o+h)-n,0)/(h+1);let r=0;for(const h of[2,4]){const c=t(Math.max(a-h,0),o),l=t(Math.min(a+h,this.columns-1),o);r+=Math.max((c+l)/2-n,0)/h}this.shade[(o*this.columns+a)*3]=1/(1+s*(i*.55+r*.6))}}build(){const t=[];for(let o=0;o<this.rows-1;o+=1)for(let a=0;a<this.columns-1;a+=1){const n=o*this.columns+a,i=n+this.columns;t.push(n,n+1,i+1,n,i+1,i)}const s=new pt;return s.setAttribute("position",new it(this.position,3)),s.setAttribute("shade",new it(this.shade,3)),s.setAttribute("uv",new it(this.uv,2)),s.setIndex(t),s.computeVertexNormals(),s}}function Sa(e,t,s,o){const a=t+3.2*nt(e*.012,1.7,0,2),n=5.2*(ro(a,5.4,11)-.45)+1.9*(ro(a+1.1,1.9,23)-.5),i=.45+.95*io(e*.05,a*.11,5),r=1-Math.abs(nt(e*.021,8.3,t*.004,3)),h=-13*q(.78,1,r)*(1-.35*s),c=7*nt(e*.034+4,t*.012,2.2,3),l=2.6*nt(e*.13,t*.15,9.4,3)+1.1*nt(e*.42,t*.5,1.3,2);return(n*i+h+c+l)*o}function I0(){const e=[];for(let t=0;t<=26;t+=1){const s=Bs*(1-t/26)**1.25;e.push(new ft(-ho(s),-s-12))}for(let t=1;t<8;t+=1){const s=Math.PI*(1-t/8);e.push(new ft(Math.cos(s)*23,-12+Math.sin(s)*17))}for(let t=0;t<=18;t+=1){const s=Bs*(t/18)**1.25;e.push(new ft(ho(s),-s-12))}return e}function H0(e){const t=new yn(I0());t.arcLengthDivisions=600;const s=t.getLength(),o=.5,a=new ft,n=new ft,i=[],r=.72;for(let h=0;h<e;h+=1){const c=h/(e-1),l=c<r?o*(1-(1-c/r)**1.35):o+(1-o)*((c-r)/(1-r))**1.5;t.getPointAt(Math.min(l,1),a),t.getTangentAt(Math.min(l,1),n),i.push({x:a.x,z:a.y,nx:-n.y,nz:n.x,along:l*s})}return i}const za={high:{columns:420,rows:78,shoreColumns:460,shoreRows:62},medium:{columns:280,rows:56,shoreColumns:300,shoreRows:46},low:{columns:170,rows:34,shoreColumns:190,shoreRows:30}},Co=9;function Xo(e,t){const s=is(e.z),o=Nt+(s-Nt)*t,a=17*(1-t)**1.9,n=-4.5*Math.exp(-(((o-3.5)/2.6)**2)),i=-4*q(.9,1,t)**2,r=a+n+i+Sa(e.along,o,t,1),h=q(108,70,-e.z),c=Math.min(Math.max(r,1.5+a*.4),a+9-5*q(.6,.85,t));return r+(c-r)*h}function B0(e){const t=H0(e.columns),s=e.rows+Co,o=new rs(t.length,s),a=new Float32Array(t.length*s);return t.forEach((n,i)=>{const r=is(n.z);let h=0,c=0,l=Nt,u=0;for(let m=0;m<e.rows;m+=1){const p=m/(e.rows-1),f=Xo(n,p),w=n.x+n.nx*f,v=n.z+n.nz*f,g=p<1?Nt+(r-Nt)*p+.8*nt(n.along*.2,p*9,3,2):ke(w,v);m>0&&(c+=Math.hypot(g-l,(f-u)*.35)),l=g,u=f,h=f,a[m*t.length+i]=f,o.set(i,m,w,g,v,n.along/be,c/be,q(.9,1,p),0)}const d=ho(Math.max(-n.z-12,0));for(let m=1;m<=Co;m+=1){const p=h-(d+h)*(m/Co)**1.6,f=n.x+n.nx*p,w=n.z+n.nz*p,v=e.rows-1+m;a[v*t.length+i]=p,o.set(i,v,f,ke(f,w),w,n.along/be,(c+(h-p)*.6)/be,1,0)}}),o.occlude((n,i)=>a[i*t.length+n],.42),{geometry:o.build(),feet:t}}const U0=[{x:-30,z:22,radius:8.5,height:17},{x:-47,z:9,radius:5.5,height:9},{x:8,z:32,radius:6.5,height:10},{x:29,z:25,radius:9,height:14},{x:-62,z:-22,radius:6.5,height:7.5},{x:-74,z:-70,radius:7.5,height:10}];function O0(e,t,s){return Array.from({length:t},(o,a)=>{const n=a/(t-1)*Math.PI*2,i=Math.cos(-n),r=Math.sin(-n),h=1+.35*nt(i*1.1+s,r*1.1,s*3.3,2);return{x:e.x+i*e.radius*h,z:e.z+r*e.radius*h*.8,nx:i,nz:r,along:n*e.radius}})}function j0(e,t,s){const o=Math.round(s.columns*.12)+9,a=Math.round(s.rows*.42),n=O0(e,o,t),i=new rs(o,a),r=new Float32Array(o*a);return n.forEach((h,c)=>{const l=c===o-1?n[0]:h;for(let u=0;u<a;u+=1){const d=u/(a-1),m=Nt+(e.height*(1+.5*nt(l.nx*1.4+t*7,l.nz*1.4,1,2)*d)-Nt)*d,p=Math.sqrt(1-d**7),f=2.2*d*d,w=t*40+(l.nx+1)*9+(l.nz+1)*14,v=3*(1-d)**2-e.radius*.34*d+Sa(w,m*1.3+t*11,d,.5),g=e.x+(l.x-e.x+l.nx*v)*p+f,M=e.z+(l.z-e.z+l.nz*v)*p;r[u*o+c]=v-(1-p)*e.radius,i.set(c,u,g,m,M,h.along/be+t*.31,(m-Nt)/be,0,0)}}),i.occlude((h,c)=>r[c*o+h],.3),{geometry:i.build(),feet:n}}function Us(e,t,s,o){const a=[0,.1,.24,.45,.7,1],n=e.filter((l,u)=>u%s===0||u===e.length-1),i=[],r=[],h=[];n.forEach((l,u)=>{const d=o(l)-3;for(const m of a){const p=d+(t+3)*m;i.push(l.x+l.nx*p,1.5-.95*m,l.z+l.nz*p),r.push(m,l.along*1.55)}if(u!==n.length-1)for(let m=0;m<a.length-1;m+=1){const p=u*a.length+m,f=p+a.length;h.push(p,p+1,f,p+1,f+1,f)}});const c=new pt;return c.setAttribute("position",new bt(i,3)),c.setAttribute("edge",new bt(r,2)),c.setIndex(h),c}function Os(e){const t=na(e,!1);if(!t)throw new Error("terrain: parts do not share the same attributes");for(const s of e)s.dispose();return t}function q0(e){const t=za[e],s=B0(t),o=(.8-Nt)/(Y-Nt),a=[s.geometry],n=e==="low"?2:3,i=[Us(s.feet,44,n,h=>Xo(h,o))],r=s.feet.filter(h=>h.x<26&&h.z>-250).map(h=>{const c=Xo(h,o)+2;return{...h,x:h.x+h.nx*c,z:h.z+h.nz*c}});return U0.forEach((h,c)=>{const l=j0(h,c+1,t);a.push(l.geometry),i.push(Us(l.feet,15,2,()=>1.5)),r.push(...l.feet.filter(u=>u.nz>.2))}),{rock:Os(a),apron:Os(i),impacts:r}}function G0(e,t){const s=za[e],o=s.shoreColumns,a=Math.round(s.shoreRows*.62),n=Math.round(s.shoreRows*.24),i=[8,26,60,130,260,480,800,1300,2e3],r=n+a+i.length,h=new rs(o,r),c=new Float32Array(o*r),l=[[48,-5],[26,-2.2],[6,.1],[-14,1.8],[-44,4.4],[-128,8.2],[-172,13]],u=p=>{const f=p*(l.length-1),w=Math.min(Math.floor(f),l.length-2),v=l[w],g=l[w+1];return[v[0]+(g[0]-v[0])*(f-w),v[1]+(g[1]-v[1])*(f-w)]},d=46,m=260;for(let p=0;p<o;p+=1){const f=m+2900*Math.sinh(2.6*(p/(o-1)*2-1))/Math.sinh(2.6),w=26*Math.sin(f*.0042)+9*Math.sin(f*.019),v=q(-620,-60,f),g=q(260,900,f),M=q(420,1050,f)*(.75+.25*Math.sin(f*.0067)),S=34+16*Math.sin(f*.0031+1.2)+9*Math.sin(f*.013)+84*v+62*M+9*nt(f*.011,2,0,3),T=t+w+60*g;let D=0,C=0,U=T+l[0][0],j=l[0][1];const B=(R,E,W,O,$)=>{C+=Math.hypot(R-U,E-j)*($>.5?1:.9),U=R,j=E,c[D*o+p]=W,h.set(p,D,f,E,R,f/d,C/d,O,$),D+=1};for(let R=0;R<n;R+=1){const E=R/n,[W,O]=u(E),$=3.2*q(.62,.95,E)*nt(f*.03,W*.03,4,3)+.35*nt(f*.02,W*.05,8,2)*q(.3,.6,E);B(T+W,O+$,0,q(.88,1,E)*.5,1)}const P=T-176;for(let R=0;R<a;R+=1){const E=R/(a-1),W=12+(S+2)*E,O=58*(.55*q(0,.34,E)+.45*E),$=1-Math.abs(nt(f*.0085,5.1,E*.35,4)),A=-34*q(.7,1,$)*q(0,.3,E),F=q(.16,.36,E),V=9*(ro(W+6*nt(f*.006,1,0,2),11.5,31)-.5)+3.4*(ro(W,4.1,47)-.5),st=.4+io(f*.018,W*.05,2),at=9*nt(f*.024,W*.02,6,4)+2.4*nt(f*.1,W*.12,3,2),mt=A+F*V*st+at*(.35+.65*F)-6*q(.92,1,E)**2,rt=1-q(.1,.34,E+.2*(io(f*.02,4.4)-.5));B(P-O+mt,W,mt,Math.max(q(.93,1,E),.42*rt),rt)}const _={z:U,y:j};for(const R of i){const E=_.z-R,W=26*q(200,1300,R)*(.5+nt(f*.0021,E*.0021,1,3))+2.4*nt(f*.02,E*.02,1,2);B(E,_.y+(W+R*.012)*q(0,60,R),-R,1,0)}}return h.occlude((p,f)=>c[f*o+p],.11),h.build()}function V0(e,t,s){const o=Ae(907),a=new Go(1,1),n=new da;n.index=a.index,n.setAttribute("position",a.getAttribute("position")),n.setAttribute("uv",a.getAttribute("uv"));const i=t+s,r=new Float32Array(i*4),h=new Float32Array(i*4);for(let c=0;c<i;c+=1){const l=e[Math.floor(o()*e.length)];c<t?(r.set([l.x+l.nx*(4+o()*14),6+o()*9,l.z+l.nz*6,26+o()*26],c*4),h.set([.028+o()*.03,o(),7+o()*9,0],c*4)):(r.set([l.x+l.nx*o()*3,2+o()*2,l.z+l.nz*o()*3,9+o()*13],c*4),h.set([.13+o()*.12,o(),7+o()*15,1],c*4))}return n.setAttribute("puff",new Vo(r,4)),n.setAttribute("burst",new Vo(h,4)),n.instanceCount=i,n}const js=11,xe=13,qs=-9;function K0(e,t){const s=e.getAttribute("position"),o=e.getAttribute("normal"),a=new Float32Array(s.count*2),n=new Float32Array(s.count*3);for(let i=0;i<s.count;i+=1){const r=s.getX(i),h=s.getY(i),c=s.getZ(i),l=i-i%3;let u=0,d=0,m=0;for(let w=0;w<3;w+=1)u+=o.getX(l+w),d+=o.getY(l+w),m+=o.getZ(l+w);const p=Math.hypot(u,m),f=Math.abs(d)>p*1.4;a[i*2]=(f?r:(r*-m+c*u)/Math.max(p,1e-6))/js,a[i*2+1]=(f?c:h)/js,n.set([t(r,h,c)*(d<-.5*Math.hypot(u,d,m)?.45:1),0,0],i*3)}return e.setAttribute("uv",new it(a,2)),e.setAttribute("shade",new it(n,3)),e}const N=(e,t,s,o,a)=>z(new no(e,t,s),o,a);function Kt(e,t,s){const o=[];for(let a=0;a<e.length-1;a+=1){const[n,i,r]=e[a],[h,c]=e[a+1],l=new pa([new ft(Math.max(n,.001),i),new ft(Math.max(h,.001),c)],t);o.push(z(l,r,{at:s}))}return o}const de=[[-18,-80],[-21.5,-66],[-18,-58],[-18,-40],[-20.5,-30],[-13,-13],[-4.5,-3],[4.5,-3],[13,-13],[20.5,-30],[18,-40],[18,-58],[21.5,-66],[18,-80]],X0=[1,4,6,7,9,12],Ve=[0,-42];function se([e,t],s){return[Ve[0]+(e-Ve[0])*s,Ve[1]+(t-Ve[1])*s]}function $0(){const e=[],t=(r,h,c,l,u,d,m,p)=>{e.push(r[0],h,r[1],c[0],l,c[1],u[0],d,u[1],r[0],h,r[1],u[0],d,u[1],m[0],p,m[1])},s=[],o=Y+xe,a=[[qs,1.24],[3.2,1.085],[10.2,1.012],[10.5,1.032],[11.1,1.04],[11.7,1.03],[12,1],[xe,1]];for(let r=0;r<de.length;r+=1){const h=de[r],c=de[(r+1)%de.length];for(let f=0;f<a.length-1;f+=1){const[w,v]=a[f],[g,M]=a[f+1];t(se(h,v),Y+w,se(c,v),Y+w,se(c,M),Y+g,se(h,M),Y+g)}const l=Math.hypot(c[0]-h[0],c[1]-h[1]),u=Math.max(Math.round(l/3.3),1),d=Math.atan2(-(c[1]-h[1]),c[0]-h[0]);for(let f=0;f<u;f+=1){const w=(f+.5)/u,[v,g]=se([h[0]+(c[0]-h[0])*w,h[1]+(c[1]-h[1])*w],.966),M=l/u*.66;s.push(N(M,1.7,1.25,"#fbf3e4",{at:[v,o+.85,g],turn:[0,d,0]})),s.push(N(M+.16,.22,1.5,"#f4e8cf",{at:[v,o+1.78,g],turn:[0,d,0]}))}const[m,p]=se([(h[0]+c[0])/2,(h[1]+c[1])/2],.955);s.push(N(l*.97,.9,.9,"#efe4cd",{at:[m,o+.3,p],turn:[0,d,0]}))}const n=new pt;n.setAttribute("position",new bt(e,3)),n.computeVertexNormals(),s.push(z(n,"#fff8ec"));const i=new os(de.map(([r,h])=>new ft(r,-h)));s.push(z(new fa(i),"#e6d9bd",{at:[0,o-.1,0],turn:[-Math.PI/2,0,0]}));for(const r of X0){const[h,c]=se(de[r],1.035),l="#fdf5e6";s.push(...Kt([[.2,-4.2,l],[.75,-2.9,l],[1.15,-1.7,l],[1.65,-.9,"#fbf0d8"],[1.72,-.55,l],[1.45,-.4,l],[1.42,2.5,"#fbf0d8"],[1.78,2.65,"#fbf0d8"],[1.78,2.95,"#e8d6b6"],[1.35,3.7,"#e8d6b6"],[.6,4.35,"#e8d6b6"],[.16,4.6,"#fbf0d8"],[.3,4.95,"#fbf0d8"],[0,5.2,l]],12,[h,o+.4,c]));for(let u=0;u<4;u+=1){const d=u/4*Math.PI*2+.5;s.push(N(.16,1.1,.36,"#1d1610",{at:[h+Math.cos(d)*1.43,o+1.7,c+Math.sin(d)*1.43],turn:[0,-d,0]}))}}for(const r of[-1,1]){const h=r*19.4,c=[0,0,r*.03];s.push(N(2.6,9.4,9.6,"#fff1d2",{at:[h,Y+4.5,-49],turn:c})),s.push(N(3.2,.7,10.8,"#fff6df",{at:[h,Y+9.4,-49],turn:c}));for(const u of[-3.9,3.9])s.push(N(3.1,8.8,1.2,"#fff6df",{at:[h,Y+4.4,-49+u],turn:c}));const l=h+r*1.36;s.push(N(.16,4.6,4,"#120d09",{at:[l,Y+2.1,-49]})),s.push(z(new _t(2,2,.16,20,1,!1,0,Math.PI),"#120d09",{at:[l,Y+4.4,-49],turn:[Math.PI/2,0,Math.PI/2]}));for(let u=0;u<=8;u+=1){const d=u/8*Math.PI;s.push(N(.5,.92,.72,u===4?"#ffffff":"#f6ead0",{at:[l,Y+4.4+Math.sin(d)*2.4,-49+Math.cos(d)*2.4],turn:[Math.PI/2-d,0,0]}))}s.push(N(.5,1.5,1.9,"#fffaf0",{at:[l,Y+8.1,-49]}));for(let u=0;u<5;u+=1)s.push(N(1.3,.5,5.4+u*.5,"#ece0c6",{at:[l+r*(.6+u*1.1),Y-.4-u*.5,-49]}));for(const u of[-34,-62,-72])s.push(N(1.1,1.3,1.7,"#fff1d2",{at:[r*19.5,Y+6.6,u]})),s.push(N(1.3,.8,1.1,"#120d09",{at:[r*19.6,Y+6.6,u]}))}s.push(N(17,6.5,26,"#fff6e6",{at:[0,o+3.1,-61]})),s.push(N(18.4,.7,27.4,"#fff3d6",{at:[0,o+6.6,-61]})),s.push(N(17.4,1,26.4,"#f0e4ca",{at:[0,o+7.3,-61]}));for(const r of[-1,1])for(let h=0;h<5;h+=1){const c=-51.5-h*4.7;s.push(N(.3,2.3,1.7,"#fff6df",{at:[r*8.55,o+3.6,c]})),s.push(N(.36,1.7,1.1,"#1a1512",{at:[r*8.57,o+3.6,c]}))}return s.push(N(6.5,4.2,9,"#f8ecd4",{at:[0,o+9.4,-64]})),K0(Et(s),(r,h,c)=>{const l=h-Y,u=.38*q(8,10.3,l)*(1-q(10.35,10.5,l)),d=.42*(1-q(qs,5,l)),m=Math.hypot(r/19,(c+42)/40)<.9&&l>xe-.5?.24*(1-q(xe,xe+3,l)):0;return 1-Math.max(u,d,m)})}const Ot="#c3261b",jt="#f7f2e6",et="#8f1d15",Aa=[0,Y+xe-.2,-24],re=18,Z0=3.2+re+3.4;function Y0(){const e=Aa,[t,s,o]=e,a=3.2,n=a+re,i=[];i.push(...Kt([[6.6,-.4,"#d9ccb2"],[6.4,.5,jt],[5.6,.6,jt],[5.2,2.8,"#d9ccb2"],[5.7,2.95,"#d9ccb2"],[5.7,a,jt],[4,a+.05,jt]],8,e));const r=7,h=m=>3.02+1.05*(1-m)**1.7,c=[];for(let m=0;m<r;m+=1){const p=m%2?jt:Ot,f=m%2?0:.055;for(let w=0;w<4;w+=1){const v=(m+w/4)/r;w===0?c.push([h(v)+f,a+re*v,p]):c.push([h(v)+f,a+re*v,p])}c.push([h((m+1)/r)+f,a+re*(m+1)/r-.001,p])}i.push(...Kt(c,36,e)),i.push(N(1.7,3,.5,"#d9ccb2",{at:[t,s+1.7,o+5.25]})),i.push(N(1.1,2.4,.6,"#23201d",{at:[t,s+1.5,o+5.28]}));for(const m of[-1,1])for(let p=0;p<3;p+=1){const f=.2+p*.28,w=m>0?.35:Math.PI-.35,v=h(f);i.push(N(.4,1.5,.95,"#e5dcc8",{at:[t+Math.cos(w)*v,s+a+re*f,o+Math.sin(w)*v],turn:[0,-w,0]})),i.push(N(.5,1.1,.55,"#1c2126",{at:[t+Math.cos(w)*v,s+a+re*f,o+Math.sin(w)*v],turn:[0,-w,0]}))}i.push(...Kt([[3.05,n-.9,jt],[3.4,n-.5,jt],[4.25,n-.05,Ot],[4.6,n,Ot],[4.6,n+.35,"#7d776c"],[2.4,n+.36,"#7d776c"]],36,e));const l=s+n+.35,u=20;for(let m=0;m<u;m+=1){const p=m/u*Math.PI*2,f=Math.cos(p),w=Math.sin(p);i.push(z(new _t(.055,.07,1.5,6),et,{at:[t+f*4.4,l+.75,o+w*4.4]})),i.push(z(new ht(.11,6,5),et,{at:[t+f*4.4,l+1.55,o+w*4.4]})),m%2&&i.push(N(.8,.5,.18,jt,{at:[t+f*3.75,s+n-.42,o+w*3.75],turn:[0,-p,0]}))}for(const m of[.45,.95,1.45])i.push(z(new ye(4.4,m>1.2?.075:.04,5,40),et,{at:[t,l+m,o],turn:[Math.PI/2,0,0]}));i.push(...Kt([[2.35,n+.35,Ot],[2.35,n+1.5,et],[2.5,n+1.55,et],[2.5,n+1.72,et],[2,n+1.73,et]],28,e));const d=10;for(let m=0;m<d;m+=1){const p=m/d*Math.PI*2;for(const f of[-1,1])i.push(z(new _t(.05,.05,3.45,5),et,{at:[t+Math.cos(p)*2.24,s+n+3.4,o+Math.sin(p)*2.24],turn:[f*.21*Math.sin(p+Math.PI/2),0,-f*.21*Math.cos(p+Math.PI/2)]}))}return i.push(z(new ye(2.24,.05,5,32),et,{at:[t,s+n+3.4,o],turn:[Math.PI/2,0,0]})),i.push(...Kt([[2.2,n+5.05,et],[2.75,n+5.1,Ot],[2.75,n+5.35,Ot],[2.35,n+5.95,Ot],[1.65,n+6.55,Ot],[.75,n+6.95,et],[.5,n+7,et],[.5,n+7.4,et],[.72,n+7.6,et],[.6,n+7.95,et],[.1,n+8.2,et],[.05,n+11.4,et]],24,e)),i.push(N(1.7,.1,.1,et,{at:[t,s+n+9.8,o]})),i.push(N(.5,.5,.05,et,{at:[t+.8,s+n+9.8,o]})),Ta(Et(i),(m,p)=>1-.3*q(n-2.4,n-.4,p-s)*(1-q(n-.1,n,p-s)))}function Q0(){const e=[];for(let o=0;o<9;o+=1){const a=o/8,n=.62+.72*Math.sin(Math.PI*(.12+.76*a)),i=-1.45+2.9*a;e.push(new ft(n*.86,i-.13),new ft(n,i),new ft(n*.9,i+.13))}const s=new pa(e,24);return s.normalizeNormals(),s}function Ta(e,t){const s=e.getAttribute("position"),o=new Float32Array(s.count*3);for(let a=0;a<s.count;a+=1)o[a*3]=t(s.getX(a),s.getY(a),s.getZ(a));return e.setAttribute("shade",new it(o,3)),e}const J0=["#b0532f","#bd6138","#a24a2a","#c4703f"],ti=["#f7f3ea","#fbf8f1","#f2ecdf","#f7f3ea","#efe0bd"],ei=["#2f66a8","#e0b23c","#7d8a8f","#2f66a8","#a5402b"];function $o(e,t,s){const o=e/2,a=s/2,n=[[-o,0,a],[o,0,a],[0,t,a],[o,0,-a],[-o,0,-a],[0,t,-a],[-o,0,-a],[-o,0,a],[0,t,a],[-o,0,-a],[0,t,a],[0,t,-a],[o,0,a],[o,0,-a],[0,t,-a],[o,0,a],[0,t,-a],[0,t,a]].flat(),i=new pt;return i.setAttribute("position",new bt(n,3)),i.computeVertexNormals(),i}function oi(e,t,s){const o=f=>f[Math.floor(s()*f.length)],a=6+s()*4.5,n=7+s()*6,i=s()<.45?1:s()<.75?2:3,r=1+i*2.7,h=ke(e,t)-.6,c=Math.round(s()*2)*(Math.PI/2)+(s()-.5)*.35,l=Math.cos(c),u=Math.sin(c),d=(f,w,v)=>({at:[e+f*l+v*u,h+w,t-f*u+v*l],turn:[0,c,0]}),m=o(ei),p=[N(a,r,n,o(ti),d(0,r/2,0)),N(a+.08,.9,n+.08,m,d(0,.7,0)),z($o(a+1,1.5+s()*.9,n+1),o(J0),d(0,r,0)),N(.8,1.8,.8,"#f7f3ea",d(a*.24,r+1.2,n*.2))];for(let f=0;f<i;f+=1){const w=1.9+f*2.7;for(const v of[-a*.25,a*.25])for(const g of[-1,1])p.push(N(1.05,1.5,.12,f===0&&v<0?m:"#2a3038",d(v,w,g*(n/2+.03))));for(const v of[-n*.27,n*.27])for(const g of[-1,1])p.push(N(.12,1.5,1.05,"#2a3038",d(g*(a/2+.03),w,v)))}return p}function si(e,t){const s=ke(e,t)-.5,o=(r,h,c)=>({at:[e+r,s+h,t+c]}),a="#fbf8f1",n="#d8c7a4",i=[N(17,14,34,a,o(0,7,-17)),z($o(18.4,5,35),"#b0532f",o(0,14,-17)),N(17.4,.7,1.2,n,o(0,14,.2)),z($o(13,5.5,1.2),a,o(0,14.3,.2)),N(3.4,5.6,.5,n,o(0,2.8,.4)),N(2.4,4.8,.6,"#3a2a20",o(0,2.4,.45)),N(2.6,3,.5,n,o(0,9.8,.3)),N(1.8,2.3,.6,"#2a3038",o(0,9.8,.35)),N(26,1,8,n,o(0,0,4)),N(30,1,11,n,o(0,-.8,5)),...Kt([[5,14,a],[5,18,n],[5.3,18.3,"#b9c0c0"],[4.4,20.6,"#b9c0c0"],[2.6,22.4,"#b9c0c0"],[.8,23.2,n],[.7,24.6,n],[0,25.4,n]],12,[e,s,t-26])];for(const r of[-1,1]){const h=r*11;i.push(N(6,20,6,a,o(h,10,-2))),i.push(N(6.7,.7,6.7,n,o(h,14,-2))),i.push(N(6.8,.8,6.8,n,o(h,20,-2)));for(const c of[-1,1])i.push(N(.5,20,.5,n,o(h+c*2.95,10,1))),i.push(N(.2,3.2,1.7,"#2a3038",o(h+c*3,17,-2)));i.push(N(1.7,3.2,.2,"#2a3038",o(h,17,1.02))),i.push(...Kt([[3.1,20.4,a],[2.7,21.4,"#c8cfcf"],[3,22.6,"#c8cfcf"],[2.5,24.4,"#c8cfcf"],[1.3,26,"#c8cfcf"],[.6,27.6,"#c8cfcf"],[.2,30,n],[.05,32,n]],8,[e+h,s,t-2])),i.push(N(1.2,.16,.16,n,o(h,31.4,-2)))}return i}const Ke=[-34,-262];function ai(e,t){const s=si(...Ke),o=[];for(let n=0;o.length<t&&n<t*14;n+=1){const i=205+235*e()**1.15,r=ho(i-12)-13,h=-r+r*1.7*e()**1.6,c=-i;Math.abs(h-Ke[0])<22&&c>Ke[1]-46&&c<Ke[1]+26||o.some(([u,d])=>Math.hypot(u-h,d-c)<11.5)||(o.push([h,c]),s.push(...oi(h,c,e)))}const a=new Map;return Ta(Et(s),(n,i,r)=>{const h=`${Math.round(n/6)},${Math.round(r/6)}`,c=a.get(h)??ke(n,r);return a.set(h,c),.68+.32*q(0,5,i-c)})}const ni=-172,fe=1.55,ii=420,ri={high:{maps:512,anisotropy:8,veils:16,blasts:46,houses:92},medium:{maps:512,anisotropy:4,veils:11,blasts:28,houses:70},low:{maps:256,anisotropy:2,veils:6,blasts:12,houses:44}};function hi(){const e=[],t=[];for(const a of[-1,1])for(let n=0;n<=14;n+=1){const i=e.length/3;e.push((n/14)**1.6,-1,a,(n/14)**1.6,1,a),n<14&&t.push(i,i+1,i+2,i+1,i+3,i+2)}const o=new pt;return o.setAttribute("position",new bt(e,3)),o.setIndex(t),o}class ci{group=new Xt;headland=new Xt;beams;glare;crowd;fans=[];flag;matrix=new Yt;maps;constructor(t,s){const o=Ae(1577),a=ri[t.tier],n=Fs("rock",a.maps,a.anisotropy),i=Fs("masonry",a.maps,a.anisotropy);this.maps=[n,i];const r=q0(t.tier),h=new Z(r.rock,_s(n,s,fe,!1)),c=new Z($0(),v0(i,s,fe)),l=g0(s,fe,.72),u=new Z(Y0(),l),d=new Z(ai(o,a.houses),l),m=new Z(r.apron,k0(s));m.renderOrder=1;const p=new Z(V0(r.impacts,a.veils,a.blasts),S0(s));p.frustumCulled=!1,p.renderOrder=1;const[f,w,v]=Aa,g=w+Z0,M=new Z(Q0(),new Zt({color:"#fff3d0",emissive:"#ffb648",emissiveIntensity:1.7,roughness:.18,flatShading:!0,fog:!1}));M.position.set(f,g,v);const S=new Z(new _t(2.2,2.2,3.4,20,1,!0),new Zt({color:"#bcd6dc",transparent:!0,opacity:.24,roughness:.08,metalness:.4,depthWrite:!1,fog:!1}));S.position.copy(M.position),this.beams=new Z(hi(),T0(s,ii)),this.beams.position.copy(M.position),this.beams.frustumCulled=!1,this.beams.renderOrder=1,this.glare=new Z(new Go(2,2),R0(s)),this.glare.position.copy(M.position),this.glare.frustumCulled=!1,this.glare.renderOrder=1;const T=Et([z(new lt(.3,.6,3,8),"#ffffff",{at:[0,1.15,0],scale:[1.1,1,.8]}),z(new lt(.13,.6,2,6),"#2c3140",{at:[-.15,.4,0]}),z(new lt(.13,.6,2,6),"#2c3140",{at:[.15,.4,0]}),z(new ht(.2,8,7),"#d9a47c",{at:[0,1.95,0]}),z(new lt(.09,.6,2,5),"#ffffff",{at:[-.45,1.75,0],turn:[0,0,.45]}),z(new lt(.09,.6,2,5),"#ffffff",{at:[.45,1.75,0],turn:[0,0,-.45]})]),D=Math.round(130*t.particleScale);this.crowd=new ts(T,new Ps({vertexColors:!0}),D),this.crowd.frustumCulled=!1;const C=["#e4572e","#f5bd60","#1e64b7","#22a48c","#f7f4ec","#c4223f","#2b2d42","#5b6478"],U=new ct;for(let W=0;W<D;W+=1){const O=W<D*.72,$=O?-11-o()*64:-86-o()*80,A=$>-30?5+15*((-$-3)/27)**.85:$>-58?17.5:18.5,F=O?-(A-2.4-o()*2.2):-14-o()*13,V=O?Y+13.1:ke(F,$)-.1;this.fans.push({x:F,y:V,z:$,phase:o()*6.28,pace:3+o()*4}),this.crowd.setColorAt(W,U.set(C[Math.floor(o()*C.length)]??"#ffffff"))}const j=new Ps({vertexColors:!0,side:It}),B=new Z(Et([z(new _t(.1,.16,13,8),"#e4e2dc"),z(new ht(.26,8,6),"#d9b44a",{at:[0,6.6,0]})]),j);B.position.set(0,Y+27,-50);const P=new Go(7.5,5,18,6);P.translate(3.75,0,0);const _=[],R=P.getAttribute("position");for(let W=0;W<R.count;W+=1){const O=Math.hypot(R.getX(W)-3,R.getY(W));U.set(O<1?"#f2d64b":R.getX(W)<3?"#0a6b32":"#c9101d").toArray(_,W*3)}P.setAttribute("color",new bt(_,3)),this.flag=new Z(P,j),this.flag.position.set(0,Y+30.7,-50),this.flag.rotation.y=-2.3,this.headland.add(h,c,u,d,m,p,M,S,this.beams,this.glare,this.crowd,B,this.flag),this.headland.scale.set(-fe,fe,fe),this.headland.position.set(0,0,ni);const E=new Z(G0(t.tier,ba),_s(n,s,1,!0));this.group.add(this.headland,E)}update(t,s,o){this.group.position.x=t,this.beams.rotation.y=s*.42;const a=.1+.55*o;this.beams.material.uniforms.uStrength.value=a,this.glare.material.uniforms.uStrength.value=a,this.glare.material.uniforms.uSweep.value=s*.42,this.fans.forEach((i,r)=>{const h=Math.max(Math.sin(s*i.pace+i.phase),0)*.35;this.crowd.setMatrixAt(r,this.matrix.makeRotationY(i.phase).setPosition(i.x,i.y+h,i.z))}),this.crowd.instanceMatrix.needsUpdate=!0;const n=this.flag.geometry.getAttribute("position");for(let i=0;i<n.count;i+=1){const r=n.getX(i);n.setZ(i,Math.sin(r*1.1-s*7+n.getY(i)*.4)*.12*r)}n.needsUpdate=!0}dispose(){Me(this.group);for(const t of this.maps)E0(t);this.group.removeFromParent()}}const ot={classic15:{id:"classic15",label:"15m",faceHeight:15,faceWidth:23,power:2,peelSpeed:12.5,waveSpeed:11,hollow:21,rideLength:470,push:.0375,grip:.2,restLine:.48,scoreScale:1},nazare22:{id:"nazare22",label:"22m",faceHeight:22,faceWidth:30,power:2.2,peelSpeed:15.5,waveSpeed:13.5,hollow:24,rideLength:610,push:.0355,grip:.17,restLine:.56,scoreScale:1.5},giant30:{id:"giant30",label:"30m",faceHeight:30,faceWidth:37,power:2.35,peelSpeed:18.5,waveSpeed:16,hollow:30,rideLength:730,push:.0345,grip:.15,restLine:.6,scoreScale:2.2}},Ro=["classic15","nazare22","giant30"],li=.64,Fe=24,Pa=6.8,Zo={right:{rate:.42,phase:0},left:{rate:.37,phase:.8}},Ca=.3;function L(e,t,s){return Math.min(Math.max(e,t),s)}function y(e,t,s){return e+(t-e)*s}function x(e,t,s){const o=L((s-e)/(t-e),0,1);return o*o*(3-2*o)}function Wt(e){return Math.exp(-e*e)}const Ra={seed:0,height:1,hollow:1,slab:0,bowl:0,bowlAt:.5,bowlSpan:60,wind:1,phase:0};function qt(e,t){let s=Math.imul((e|0)^2654435769,2246822507)^Math.imul(t+1,3266489909);return s=Math.imul(s^s>>>15,739982445),s=Math.imul(s^s>>>12,695872825),((s^s>>>15)>>>0)/4294967296}let Xe=Ra;function fo(e){return e===0?Ra:(e===Xe.seed||(Xe={seed:e,height:y(.88,1.06,qt(e,0)),hollow:y(.9,1.16,qt(e,1)),slab:y(-1,1,qt(e,2)),bowl:y(.35,1,qt(e,3)),bowlAt:y(.34,.66,qt(e,4)),bowlSpan:y(45,80,qt(e,5)),wind:y(.7,1.35,qt(e,6)),phase:y(-.6,.6,qt(e,7))}),Xe)}function ui(e){const t=fo(e);return e===0?"Textbook peak":t.slab>.5?t.height>1?"Heavy slab":"Shallow slab":t.bowl>.78?t.bowlAt<.5?"Early bowl":"Late bowl":t.hollow>1.08?"Long tube":t.slab<-.55?"Rolling wall":t.height>1?"Set wave":t.wind>1.1?"Wind-combed wall":"Clean wall"}function yt(e,t){const s=2*t-e.breakRightX-e.breakLeftX;return .5*(e.breakLeftX-e.breakRightX+Math.sqrt(s*s+Fe*Fe))}function ae(e,t,s){const o=Math.max(2*s+e.breakRightX-e.breakLeftX,Fe);return .5*(e.breakRightX+e.breakLeftX+t*Math.sqrt(o*o-Fe*Fe))}function $t(e){return .5*(e.breakRightX+e.breakLeftX)}function hs(e){const t=y(.5,1,x(-36,5,e)),s=1+.16*Wt((e-26)/62),o=y(1,.34,x(55,280,e));return t*s*o}function po(e,t){return e.bowl*Wt((Math.sqrt(t*t+4)-e.bowlAt)/e.bowlSpan)}function co(e,t){return e.hollow*(1+.3*po(e,t))}function di(e,t){return e.power*(1+.1*e.slab+.16*po(e,t))}function cs(e){return li+.035*e.slab}function mo(e,t){const s=x(e.channelRightX-40,e.channelRightX+190,t),o=x(-e.channelLeftX-40,-e.channelLeftX+190,-t);return 1-.8*(s+o)}function Be(e,t){return e.width*(1+.4*x(45,240,t)+.15*(1-x(-40,0,t)))}function J(e){const t=e/80;return 10*(Math.sqrt(1+t*t)-1)}function La(e,t,s){const o=.07*t,a=.5*(e+Math.sqrt(e*e+o*o))/t,n=Math.pow(Math.max(1-a,1e-4),s),i=Wt(Math.min(e,0)/(1.7*t));return n*i-.07*Wt((a-1.15)/.45)}function fi(e,t,s){const o=yt(e,t),a=J(t)-s,n=Be(e,o),i=1-x(-12,1,o+5*Math.abs(a/n-.55)),r=x(-14,-3,a),h=n+9+L(-.35*o,0,70),c=1-x(h-12,h+8,a),l=x(.22,.5,mo(e,t));return i*r*c*l}function Q(e,t,s){const o=yt(e,t),a=J(t)-s,n=Be(e,o),i=mo(e,t),r=e.amp*hs(o)*i*(1+.06*po(e,t));let h=r*La(a,n,di(e,t));const c=(1-x(-30,2,o))*x(.22,.5,i);h+=r*.32*c*Wt((a/n-.72)/.34);const l=a+.46*(o-30);h+=r*.24*Wt(l/(.62*e.width))*(1-x(-46,-9,a))*Wt((o-30)/190),h+=e.amp*.4*Wt((a+235)/40),h+=e.amp*.045*Math.sin(.043*a)*(1-x(-320,-90,a));const u=s-e.flow,d=Wt((o-30)/190);h+=d*e.wind*(.1*Math.sin(.52*t+.33*u)+.08*Math.sin(.87*u-.24*t+1.7)+.05*Math.sin(1.13*t-.71*u+.6));const m=c*x(-8,4,a)*(1-x(n,n+22,a));return h+=m*(1.7*Math.sin(.19*t+.9*e.time)*Math.sin(.23*u+.7)+1.3*Math.sin(.37*t-.7*e.time)*Math.sin(.33*u)+.7*Math.sin(.83*t-.6*u)),h}function Se(e,t){const s=yt(e,t),o=co(e,t);return(1-x(.62*o,1.3*o,s))*x(.6,.85,mo(e,t))}function Da(e,t,s){return s*Se(e,t)*cs(e)*Be(e,yt(e,t))}function Na(e,t,s){const o=J(t),a=Be(e,yt(e,t)),n=Q(e,t,o+.03*a),i=Q(e,t,o-cs(e)*a),r=s*Se(e,t),h=1-r*r,c=y(h,Math.sqrt(Math.max(h,0)),.55);return i+(n-i)*(c+.1*r*(1-r))}function Lo(e){let t=1/0,s=-1/0;for(let a=-e.faceWidth;a<e.faceWidth*2.5;a+=.1){const n=La(a,e.faceWidth,e.power);t=Math.min(t,n),s=Math.max(s,n)}let o=0;for(let a=-40;a<200;a+=.5)o=Math.max(o,hs(a));return{amp:e.faceHeight/((s-t)*o),peakSize:o}}const pi={classic15:Lo(ot.classic15),nazare22:Lo(ot.nazare22),giant30:Lo(ot.giant30)};function _a(e,t,s,o){const{rate:a}=Zo[s],n=Zo[s].phase+fo(o).phase;return t.peelSpeed*(e-Pa+Ca*(Math.sin(a*e+n)-Math.sin(n)))}function mi(e,t,s=0){return _a(e,t,"right",s)}function wi(e,t,s=0){return-_a(e,t,"left",s)}function Yo(e,t,s,o=0){const{rate:a,phase:n}=Zo[s];return t.peelSpeed*(1+Ca*a*Math.cos(a*e+n+fo(o).phase))}function Qt(e,t,s=0){const{amp:o,peakSize:a}=pi[t.id],n=fo(s),i=y(.62,1,x(0,Pa,e))*n.height,r=1-.2*Math.cos(.42*e+n.phase);return{amp:o*i,width:t.faceWidth,power:t.power,breakRightX:mi(e,t,s),breakLeftX:wi(e,t,s),hollow:t.hollow*n.hollow*r,slab:n.slab,bowl:n.bowl,bowlAt:n.bowlAt*t.rideLength,bowlSpan:n.bowlSpan,wind:n.wind,section:x(.85,1.15,r),channelRightX:t.rideLength,channelLeftX:-t.rideLength,flow:t.waveSpeed*e,time:e,faceScale:t.faceHeight*i/a}}const pe=.2;function Jt(e,t,s){const o=Q(e,t,s),a=(Q(e,t+pe,s)-Q(e,t-pe,s))/(2*pe),n=(Q(e,t,s+pe)-Q(e,t,s-pe))/(2*pe),i=Math.hypot(a,1,n),r=yt(e,t),h=Be(e,r),c=mo(e,t),l=po(e,t),u=co(e,t),d=J(t)-s,m=d/h,p=hs(r)*c*(1+.06*l),f=e.faceScale*p,w=e.amp*p*.97,v=cs(e),g=x(-10,-3,r)*(1-x(.5*u,.9*u,r)),M=x(.08,.22,m)*(1-x(v-.02,v+.16,m)),S=g*M*x(.6,.85,c);return{height:o,nx:-a/i,ny:1/i,nz:-n/i,gradX:a,gradZ:n,slope:n,faceProgress:L((o-(w-f))/Math.max(f,.01),0,1),faceU:m,crestDistance:d,side:t<$t(e)?"left":"right",pocket:r,bowl:l,foamIntensity:fi(e,t,s),inBarrelZone:S>.3,barrelDepth:S,lipHeight:Na(e,t,1),lipOverhang:Da(e,t,1),localFaceHeight:f}}function ne(e,t,s){return{y:Na(e,t,s),z:J(t)-Da(e,t,s)}}const vi=1/120,gi={steer:0,trim:0,pump:!1,release:!1},lo=9.81,xi=.022,ze=Math.PI/2,Ea=25,bi=34,yi=13,Mi=21,ki=12,Gs=14,Si=7,zi=13,Ai=6,Ti=60,Pi=70,Ne=1.1,Ci=3.1,Ri=6,Li=1.7,Di=3.7,Ni=6,_i=.3,Ei=1.6;function I(e,t,s,o){return e+(t-e)*(1-Math.exp(-s*o))}function Vs(e){return Number.isFinite(e)?L(e,-1,1):0}function Fa(e,t,s){return 3.6*Math.hypot(.75*t,.92*e.waveSpeed-.35*s)}function Wa(e){const t=(e-bi)/yi;return Math.exp(-t*t)}function ls(e,t){return(t===0?Math.abs(e):t*e)-ze}function Ks(e,t=0){const s=ot[e],o=Qt(0,s,t),a=0,n=J(a)+Ia,i=Jt(o,a,n);return{swell:e,waveSeed:t,phase:"tow",t:0,phaseTime:0,x:a,y:i.height,z:n,speed:3,heading:0,headingRate:0,direction:0,rideSide:"right",towAim:0,lean:0,crouch:.2,speedKmh:3.6*s.waveSpeed,carveG:0,turnLoad:0,pumpPhase:0,pumpDrive:0,rhythm:0,lipPlay:"none",air:0,airSpeed:0,airTime:0,floatTime:0,carveIntensity:0,lipProximity:0,wave:i,towSweetSpot:Wa(i.pocket),releaseQuality:0,inBarrel:!1,barrelRun:0,barrelTime:0,bestSingleBarrel:0,foamExposure:0,turnCooldown:0,dropDepth:0,climbedFrom:0,lipTurn:0,topClimb:0,topReach:1,cutbackSwing:0,cutbackPocket:1/0,flow:0,multiplier:1,score:0,rideTime:0,distance:0,topSpeedKmh:0,peakWaveM:0,underwater:!1,wipeoutCause:null,exit:null,events:[]}}function Xs(e,t,s){if(!Number.isFinite(s)||s<=0)return e;const o={steer:Vs(t.steer),trim:Vs(t.trim),pump:t.pump,release:t.release};switch(e.phase){case"tow":return Wi(e,o,s);case"drop":case"riding":return e.lipPlay==="none"?qi(e,o,s):Gi(e,o,s);case"wipeout":return Ki(e,s);case"complete":return Xi(e,s)}}function us(e){return(1-x(4,62,Math.abs(e.pocket)))*(1-.5*x(.8,1.6,e.faceU))}const Ia=15,Fi=4.5;function Wi(e,t,s){const o=ot[e.swell],a=e.t+s,n=Qt(a,o,e.waveSeed),i=Math.abs(t.steer)>.15?I(e.towAim,Math.sign(t.steer),16,s):e.towAim,r=I(e.lean,t.steer*.7,5,s),h=Si*r,c=L(e.x+h*s,-Gs,Gs),l=J(c)+y(Ia,Fi,x(0,4.2,a)),u=I(e.z,l,4,s),d=Jt(n,c,u),m=Wa(d.pocket),p=I(e.speedKmh,3.6*Math.hypot(h,o.waveSpeed),4,s),f={...e,t:a,phaseTime:e.phaseTime+s,x:c,y:d.height,z:u,speed:Math.hypot(h,3),heading:I(e.heading,.55*r,5,s),headingRate:0,rideSide:d.side,towAim:i,lean:r,crouch:I(e.crouch,.25,5,s),speedKmh:p,carveIntensity:I(e.carveIntensity,.12+.3*Math.abs(r),6,s),lipProximity:.6*us(d),wave:d,towSweetSpot:m,events:[]},w=yt(n,$t(n))<Mi||f.phaseTime>ki;if(!t.release&&!w)return f;const v=t.release?m:.25*m,g=Ii(t.steer,i);return{...f,phase:"drop",phaseTime:0,direction:g,speed:.72*o.peelSpeed+2.5*v,heading:.35*g,releaseQuality:v,flow:.3*v,score:Math.round(400*v*o.scoreScale),events:[{type:"release",sweetSpot:v,auto:!t.release}]}}function Ii(e,t){return Math.abs(e)>.2?e>0?1:-1:Math.abs(t)>.3?t>0?1:-1:0}function Hi(e,t,s){if(e.phase!=="drop")return e.direction===0?e.rideSide==="left"?-1:1:e.direction;const o=e.x-$t(s),a=yt(s,$t(s))-zi;if(Math.abs(t.steer)>.2){const n=t.steer>0?1:-1;if(n*o>-(11+.6*a)&&(a>0||e.direction===0))return n}return e.direction!==0?e.direction:a>0&&e.phaseTime<.7?0:o<-3?-1:1}function Ha(e,t,s){if(e.phase!=="riding")return 0;const o=x(3.5,13,e.wave.pocket)*(1-x(.85,1.15,e.wave.faceU));return Math.max(-t.steer*s,0)*o*(t.pump?.5:1)}function Bi(e,t){if(e.pumpPhase===0||e.phase!=="riding")return 0;const s=t.steer*(e.direction||1)<0,o=Math.max(Math.abs(t.trim),Math.abs(t.steer)*(s?1:.15));return .62*Math.sin(e.pumpPhase)*(1-L(o,0,1))*(1-x(.05,.3,e.wave.barrelDepth))}function Ui(e,t,s,o){const{faceU:a,barrelDepth:n,pocket:i}=e.wave,r=Math.max(t.steer*s,0),h=Ha(e,t,s),c=y(y(o.restLine,.4,n),.33,r),l=L((a-c)*y(1.5,2.4,r),-.45,y(.6,1,r)),u=Math.atan2(J(e.x+s)-J(e.x-s),2),d=1-x(.75,1.3,a),m=t.trim>0?-.75*t.trim*(1-x(.45,.95,a)):-.85*t.trim*(1-.85*n);let p=l*(1-.85*Math.abs(t.trim))+u+m+Bi(e,t);e.phase==="riding"&&(p+=.3*e.turnLoad*(1-x(-.2,.1,-ls(e.heading,s))));const f=y(.9,2.15,x(12,32,i))*y(.35,1,d);if(p=y(p,-f,h),e.phase==="drop"){const w=1-x(.35,.8,a),v=1-x(-.05,.12,a);p=y(p,y(-.95+.4*r,-1.3+.35*r,v),.9*w)}return L(p,-2.2,1.1)*(1-.6*n)}function Oi(e,t,s,o,a,n){const i=Math.max(t.trim,0),r=Math.max(-t.trim,0),h=y(1.3,.52,n),c=(.85+.1*s)*h*(1-.6*Math.max(r,.6*o));return a.hollow*(c+1.15*i+.75*e.rhythm)}function ji(e,t,s,o,a){const{faceU:n,barrelDepth:i,pocket:r,slope:h}=e.wave,c=e.phase==="riding",l=e.inBarrel?1:x(.02,.2,i),u=t.pump&&l<.5,d=u?.5:Math.max(t.trim>.55?.6:0,.18+.3*Math.abs(e.lean)),m=L(d-(u?.95:.4)*s,.05,.95),p=I(e.crouch,y(m,1,l),y(6.5,9,l),a),f=(e.crouch-p)/a,w=e.carveG*(e.direction||1),v=o*e.speed/lo,g=Math.max(h,0),M=g/(g+.45)*(1-x(.85,1.15,n))*(1-l)*x(-2,5,r),S=c?L(f*w,0,4)*M:0,T=L(S/2.2,0,1),D=I(e.rhythm,T,T>e.rhythm?1.7:.45,a);let C=e.turnLoad*Math.exp(-.35*a);const U=x(.4,.7,n)*(1-x(1.5,2,n));v>.25&&s<.35&&(C+=(1-C)*3*L(v/2.2,0,1)*y(.15,1,U)*a);const j=C*(1-Math.exp(-2.6*x(.02,.35,s)*a));C=L(C-j,0,1);let B=0;return u&&c&&(B=e.pumpPhase===0?n<.45?Math.PI:.001:e.pumpPhase+Di*a),{crouch:p,turnLoad:C,pumpPhase:B,pumpDrive:I(e.pumpDrive,T,7,a),rhythm:D,push:Li*S,sling:Ni*j}}function qi(e,t,s){const o=ot[e.swell],a=[],n=e.wave,i=Qt(e.t,o,e.waveSeed),r=Hi(e,t,i),h=r===0?e.x<$t(i)?-1:1:r,c=Math.max(t.steer*h,0),l=Ha(e,t,h),u=Math.max(-t.trim,0),d=r===0?0:h*(ze+Ui(e,t,r,o)),m=(3.2+1.1*e.turnLoad)*(1-.25*x(1.1,1.6,e.speed/o.peelSpeed));let p=Math.max(e.lipTurn-s,0);const f=p>0?I(e.heading,h*(ze-.85),11,s):I(e.heading,d,m,s),w=(f-e.heading)/s,v=w*h,g=ls(f,h),M=ji(e,t,g,p>0?0:v,s),{crouch:S}=M,T=n.gradX*Math.sin(f)-n.gradZ*Math.cos(f),D=Math.max(n.slope,0),C=-lo*T/(1+D*D),U=o.push*o.peelSpeed*o.peelSpeed*(D/(D+.45)),j=xi*(1-.16*S+.7*u+.5*l);let B=C+U+M.push-j*e.speed*e.speed;const P=1-x(.9,1.5,n.faceU),{section:_}=i,R=Oi(e,t,c,l,o,_)-n.pocket,E=R>0?1:e.phase==="drop"?.1:y(.1,1,x(0,1.8,e.phaseTime));B+=o.grip*(1+.9*_)*L(R,-20,20)*E*P*Math.max(Math.cos(g),0);const W=.9*x(.35,.8,S)*x(.05,.4,n.barrelDepth);if(W>0){const gt=t.pump?Ri:Ci,Ct=u*(1-x(9,13,e.barrelRun)),yo=Math.max(e.barrelRun-gt,0)*(1-Ct),qe=(t.pump?.2:.29)*i.hollow+9*yo-2.4*Ct*e.barrelRun,zs=Math.max(t.trim,.9*c*x(1.2,2.4,e.barrelRun),x(9,13,e.barrelRun)),en=Yo(e.t,o,n.side,e.waveSeed)+L(.9*(qe-n.pocket),-5.5,6)*(1-zs)+4.6*zs;B=y(B,3*(en/Math.max(Math.cos(g),.5)-e.speed),W)}let O=L(e.speed+B*s+M.sling,3,Math.min(1.62*o.peelSpeed,Ea));const $=I(e.lean,L(w*.5+t.steer*.4,-1,1),9,s),A=e.t+s,F=Qt(A,o,e.waveSeed),V=O*Math.sin(f),st=-O*Math.cos(f),at=e.x+V*s,mt=J(at);let rt=e.z+st*s,H=Math.max(e.turnCooldown-s,0),kt=0,ut=e.flow,Tt=null,wt=Math.max(e.climbedFrom,n.faceU);const le=gt=>{const Ct=Math.round(gt*o.scoreScale);return kt+=Ct,Ct},ps=e.rideTime+s;let{lipPlay:Ue,airSpeed:ms}=e;const Xa=h>0?at>F.channelRightX:at<F.channelLeftX,ws=mt-.04*o.faceWidth;if(rt>ws&&g>0&&e.phase==="riding")if((Xa||yt(F,at)>Ti)&&ps>Ai)rt>mt+6&&(Tt="kickout");else{const Ct=O/o.peelSpeed,yo=t.trim>.35||t.steer*h<-.3,qe=p===0&&!yo&&!e.inBarrel&&n.barrelDepth<.1&&wt>.3;qe&&t.pump&&Ct>.78&&g>.25?(Ue="air",ms=2.4+L(.3*O*Math.sin(g)*D,0,2.6),wt=0):qe&&c>.25&&Ct>.7&&Se(F,at)>.1?(Ue="floater",wt=0):p===0&&(H===0&&wt>.32&&Ct>.55&&(a.push({type:"snap",bonus:le(260+240*L(Ct-.55,0,1))}),H=Ne,wt=0,ut+=.12),p=_i,O*=.93),rt=ws}rt=Math.max(rt,mt-2.6*o.faceWidth);const tt=Jt(F,at,rt),vs=I(e.speedKmh,Fa(o,V,st),8,s),vo=e.phase==="riding";let{topClimb:Bt,topReach:ue}=e;if(tt.faceU>.5||!vo||p>0||Ue!=="none")Bt=0,ue=1;else if((tt.faceU<.38||Bt>0)&&(Bt=Math.max(Bt,g),ue=Math.min(ue,tt.faceU),Bt>.2&&g<Bt-.9&&g<-.35&&e.carveG*h<-3)){if(H===0&&O>.6*o.peelSpeed){const gt=ue<.13?"snap":"carve";a.push({type:gt,bonus:le(240+220*L(O/o.peelSpeed-.6,0,1)+120*L(-v/3,0,1))}),H=Ne,wt=0,ut+=.12}Bt=0,ue=1}let go=g<-.25?Math.max(e.dropDepth,tt.faceU):e.dropDepth;H===0&&go>y(.5,.68,e.rhythm)&&g>.2&&v>.2&&(a.push({type:"bottomTurn",bonus:le(150+180*L(O/o.peelSpeed-.8,0,1))}),H=Ne,ut+=.1,go=0);let{turnLoad:Oe}=M,oe=vo&&l>.3?Math.max(e.cutbackSwing,-g):e.cutbackSwing,xo=oe>0?Math.min(e.cutbackPocket,tt.pocket):1/0;g>-.45&&oe>0&&(oe>1.15&&H===0&&tt.pocket<45&&(xo<.68*F.hollow?(a.push({type:"roundhouse",bonus:le(520+200*L(oe-1.15,0,1))}),O=Math.max(O,Yo(e.t,o,n.side,e.waveSeed))+1.5,Oe=Math.max(Oe,.7),ut+=.2):(a.push({type:"cutback",bonus:le(320+160*L(oe-1.15,0,1))}),ut+=.14),H=Ne),oe=0,xo=1/0);const $a=L(Math.abs(w)/1.9+.35*Math.abs(t.steer)+.3*Oe,0,1),Za=p>0||a.some(gt=>gt.type==="snap"||gt.type==="carve"||gt.type==="roundhouse")?1:I(e.carveIntensity,$a*L(O/o.peelSpeed,0,1),7,s);let{inBarrel:vt,barrelRun:Pt,barrelTime:gs,bestSingleBarrel:bo}=e;const xs=gt=>le(300+420*Math.min(gt,8));vo&&(vt?tt.barrelDepth>.12:tt.inBarrelZone)?(vt||(vt=!0,Pt=0,a.push({type:"barrelEnter"})),Pt+=s,gs+=s,bo=Math.max(bo,Pt)):vt&&tt.foamIntensity<.35&&(vt=!1,Pt>=.5&&(a.push({type:"barrelExit",seconds:Pt,bonus:xs(Pt)}),ut+=.2));const bs=Math.exp(-(((tt.pocket-20)/42)**2)),Ya=vt&&t.pump;ut=L(ut+(bs>.45?.05:-.05)*s+(vt?.12:.09*M.rhythm)*s,0,1);const ys=1+2*ut+(vt?1+tt.barrelDepth:0)+(Ya?1:0),Qa=L(O/o.peelSpeed,0,1.6),Ja=(12+(55*bs+45*M.rhythm)*Qa)*ys+(vt?260*tt.barrelDepth:0);let Ms=e.score+Ja*o.scoreScale*s;const ks=tt.foamIntensity>.55?e.foamExposure+s*(1+2*(tt.foamIntensity-.55)):Math.max(e.foamExposure-2*s,0),Ut=ks>.45?vt?"closeout":"whitewater":null,tn=h>0?at-F.channelRightX:F.channelLeftX-at;Tt===null&&tn>Pi&&(Tt="shoulder");const Ss=e.phase==="drop"&&tt.faceU<.6&&e.phaseTime<4&&g<.15,je=Ut!==null||Tt!==null;return Tt&&!Ut&&vt&&Pt>=.5&&a.push({type:"barrelExit",seconds:Pt,bonus:xs(Pt)}),Ut?a.push({type:"wipeout",cause:Ut}):Tt&&(a.push({type:"complete",exit:Tt}),kt+=Math.round(600*o.scoreScale)),Ms+=kt,{...e,phase:Ut?"wipeout":Tt?"complete":Ss?"drop":"riding",phaseTime:je||e.phase==="drop"&&!Ss?0:e.phaseTime+s,t:A,x:at,y:tt.height,z:rt,speed:O,heading:f,headingRate:w,direction:r,rideSide:tt.side,lean:$,crouch:S,speedKmh:vs,carveG:I(e.carveG,L(w*O/lo,-6,6),6,s),turnLoad:Oe,pumpPhase:M.pumpPhase,pumpDrive:M.pumpDrive,rhythm:M.rhythm,lipPlay:je?"none":Ue,air:0,airSpeed:ms,airTime:0,floatTime:0,carveIntensity:Za,lipProximity:us(tt),wave:tt,towSweetSpot:0,inBarrel:vt&&!je,barrelRun:Pt,barrelTime:gs,bestSingleBarrel:bo,foamExposure:ks,turnCooldown:H,dropDepth:go,climbedFrom:wt,lipTurn:p,topClimb:Bt,topReach:ue,cutbackSwing:oe,cutbackPocket:xo,flow:ut,multiplier:je?1:ys,score:Ms,rideTime:ps,distance:e.distance+Math.hypot(V,.45*o.waveSpeed-.75*st)*s,topSpeedKmh:Math.max(e.topSpeedKmh,vs),peakWaveM:Math.max(e.peakWaveM,tt.localFaceHeight),underwater:Ut!==null,wipeoutCause:Ut,exit:Ut?null:Tt,events:a}}function Gi(e,t,s){const o=ot[e.swell],a=e.t+s,n=Qt(a,o,e.waveSeed),i=e.direction===0?1:e.direction,r=Yo(a,o,i<0?"left":"right",e.waveSeed),h=e.lipPlay==="floater";let c=Math.max(e.speed-(h?1.6:.4)*s,Math.min(e.speed,1.04*r));const l=I(e.heading,i*(ze-(h?.05:.5)),h?7:3.4,s),u=e.x+c*Math.sin(l)*s,d=J(u);let{lipPlay:m,airSpeed:p,airTime:f,floatTime:w,turnLoad:v,crouch:g,foamExposure:M,flow:S}=e,T,D=0,C;const U=[];let j=e.score;if(h){w+=s,T=I(e.z,d-.012*o.faceWidth,8,s),C=Jt(n,u,T),g=I(g,.45+.2*Math.sin(9*w),7,s);const _=Se(n,u)<.06,R=t.trim>.35||t.steer*i<-.3;(w>Ei||w>.4&&(_||R))&&(m="air",p=.9)}else if(f+=s,p-=lo*s,T=e.z-(w>0?3.4:1.3)*s,C=Jt(n,u,T),D=e.y+e.air+p*s-C.height,g=I(g,D<1.2&&p<0?.35:.8,7,s),D<=0&&f>.1){const _=w>0?w+f:f,R=w>0?340+200*_:380+260*_,E=Math.round(R*o.scoreScale);U.push({type:w>0?"floater":"air",seconds:_,bonus:E}),j+=E,S=L(S+.18,0,1),m="none",c=Math.min(Math.max(c,r)+1,1.62*o.peelSpeed,Ea),v=.55,M=-.6,D=0,p=0}else D=Math.max(D,0);const B=I(e.speedKmh,Fa(o,c*Math.sin(l),-c*Math.cos(l)),8,s),P=m==="none";return{...e,phase:"riding",phaseTime:e.phaseTime+s,t:a,x:u,y:C.height,z:T,speed:c,heading:l,headingRate:(l-e.heading)/s,rideSide:C.side,lean:I(e.lean,.35*t.steer,6,s),crouch:P?Math.max(g,.75):g,speedKmh:B,carveG:I(e.carveG,0,6,s),turnLoad:v,pumpPhase:0,pumpDrive:I(e.pumpDrive,0,5,s),rhythm:I(e.rhythm,0,.3,s),lipPlay:m,air:D,airSpeed:p,airTime:P?0:f,floatTime:P?0:w,carveIntensity:I(e.carveIntensity,h?.75:0,h?8:5,s),lipProximity:us(C),wave:C,foamExposure:M,turnCooldown:P?.6:Ne,dropDepth:0,climbedFrom:0,lipTurn:0,topClimb:0,topReach:1,cutbackSwing:0,cutbackPocket:1/0,flow:S,multiplier:1+2*S,score:j,rideTime:e.rideTime+s,distance:e.distance+Math.hypot(c,.45*o.waveSpeed)*s,topSpeedKmh:Math.max(e.topSpeedKmh,B),peakWaveM:Math.max(e.peakWaveM,C.localFaceHeight),events:U}}const Vi=1.7;function Ki(e,t){const s=ot[e.swell],o=e.t+t,a=Qt(o,s,e.waveSeed),n=e.phaseTime+t,i=I(e.speed,1.5,1.6,t),r=e.x+i*Math.sin(e.heading)*t,h=s.waveSpeed*.75*x(.3,2.2,n),c=Math.min(e.z+h*t,J(r)+78),l=Jt(a,r,c);return{...e,t:o,phaseTime:n,x:r,y:l.height,z:c,speed:i,heading:I(e.heading,(e.direction||1)*ze,2,t),headingRate:0,lean:I(e.lean,0,3,t),speedKmh:I(e.speedKmh,0,3,t),carveIntensity:I(e.carveIntensity,0,6,t),lipProximity:I(e.lipProximity,.15,.9,t),wave:l,underwater:n<Vi,events:[]}}function Xi(e,t){const s=ot[e.swell],o=e.t+t,a=Qt(o,s,e.waveSeed),n=e.phaseTime+t,i=I(e.speed,3,.7,t),r=I(e.heading,(e.direction||1)*(ze+.25),1.5,t),h=e.x+i*Math.sin(r)*t,c=s.waveSpeed*.6*x(0,2.5,n),l=Math.min(e.z+(c-i*Math.cos(r))*t,J(h)+70),u=Jt(a,h,l);return{...e,t:o,phaseTime:n,x:h,y:u.height,z:l,speed:i,heading:r,headingRate:0,lean:I(e.lean,0,3,t),crouch:I(e.crouch,0,3,t),speedKmh:I(e.speedKmh,i*3.6,2,t),carveIntensity:I(e.carveIntensity,0,4,t),lipProximity:I(e.lipProximity,.05,1.5,t),wave:u,events:[]}}function $i(e){return e.phase!=="wipeout"&&e.phase!=="complete"?null:{outcome:e.phase,cause:e.wipeoutCause,exit:e.exit,side:e.direction<0?"left":"right",peakWaveM:e.peakWaveM,topSpeedKmh:e.topSpeedKmh,distanceM:e.distance,barrelSec:e.barrelTime,bestBarrelSec:e.bestSingleBarrel,rideSec:e.rideTime,score:Math.round(e.score)}}const Zi=1.5,Yi=-2.1;function Qi(e){if(e.phase==="tow")return{yaw:.3*Math.abs(e.towAim),pitch:-.12*x(3,6,e.t)};const t=e.direction;if(t===0||e.phase==="wipeout")return{yaw:0,pitch:-.25};const s=ls(e.heading,t),{faceU:o,barrelDepth:a}=e.wave,n=L(e.carveG*t/2.5,0,1);let i=0,r=y(0,-.3,x(.2,1,-s));const h=Math.max(n,.8*e.turnLoad)*x(.3,.7,o);i=y(i,1.05,h),r=y(r,.6,h);const c=(1-x(.1,.35,o))*x(.15,.6,s);i=y(i,-.7,c),r=y(r,-.35,c);const l=x(.3,1,e.cutbackSwing);i=y(i,-Math.PI,l),r=y(r,.05,l);const u=e.inBarrel?x(.1,.6,a):0;return i=y(i,0,u),r=y(r,.06,u),e.lipPlay!=="none"&&(i=y(i,-.35,.8),r=-.45),{yaw:L(i-s,Yi,Zi),pitch:r}}const $s=1.25;function Ji(e,t,s){let o=t+(e-t)*s;return o=L(o,e-$s,e+$s),{shoulders:o,head:e}}function tr(e,t,s,o=0){const a=Math.abs(e),n=Math.atan(.75*a),i=(1-.5*o)*L(.3*Math.abs(t)+.62*n,0,1.02)*x(0,.12,Math.abs(t)+.2*a),r=t+.25*e<0?-1:1,h=L(a/3.2,0,1);return{edge:r*i,incline:r*i*y(.62,-.9,o),dig:.13*h+.03*s,stomp:.05+.13*Math.max(h,s)}}function er(e,t,s,o,a){const n=Math.hypot(s,o),i=n>1e-6?s/n:0,r=n>1e-6?o/n:1,h=t.y-.3*a;let c={x:t.x+i*a*.8,y:t.y-.5*a,z:t.z+r*a*.8,hold:0},l=1/0;for(let u=3;u<=14;u+=1){const d=u/14*a,m=t.x+i*d,p=t.z+r*d,f=e(m,p),w=Math.hypot(d,f-t.y),v=1-x(.96*a,1.35*a,w),g=Math.abs(f-h)+2*Math.max(w-a,0);g<l&&(l=g,c={x:m,y:f,z:p,hold:v})}return c}const $e=["hip","chest","frontHand","backHand","frontFoot","backFoot"],Zs=(e,t)=>({hip:e.clone(),chest:t.clone(),frontHand:t.clone(),backHand:t.clone(),frontFoot:e.clone(),backFoot:e.clone()}),or={hip:[-.04,-.62,-.02],chest:[.06,-.2,.02],frontHand:[.34,.5,.24],backHand:[-.5,-.12,.2],frontFoot:[.16,-1.22,.16],backFoot:[-.3,-1.26,-.16]},sr=[["hip","chest",.42,.45],["chest","frontHand",.16,.6],["chest","backHand",.16,.6],["hip","frontFoot",.3,.86],["hip","backFoot",.3,.86],["frontFoot","backFoot",.16,1.2]],Ze={hip:.35,chest:.4,frontHand:1,backHand:1,frontFoot:.9,backFoot:.9},St=1/90;class ar{at=Zs(new k,new k(0,.44,0));was=Zs(new k,new k(0,.44,0));centre=new k;arm=new k;push=new k;spin=new k;rest=0;time=0;start(t,s){for(const o of $e)this.at[o].copy(t[o]),this.was[o].copy(t[o]);this.spin.set(-4.5*s,1.6*s,-7.5),this.time=0,this.rest=0}step(t,s){for(this.rest=Math.min(this.rest+t,.1);this.rest>=St;)this.rest-=St,this.tick(s)}tick(t){const{at:s,was:o,centre:a,arm:n,push:i,spin:r}=this;this.time+=St;const h=this.time;a.set(0,0,0);for(const u of $e)a.addScaledVector(s[u],1/$e.length);r.multiplyScalar(Math.exp(-(.9+3*t)*St));const c=(1-t)*(9+16*Math.exp(-1.2*h)),l=Math.exp(-(2.4+2.2*t)*St);for(const[u,d]of $e.entries()){const m=s[d],p=o[d];n.subVectors(m,a),i.set(Math.sin(5.1*h+1.7*u)+.6*Math.sin(9.7*h+2.9*u),Math.sin(4.3*h+2.3*u+1)+.6*Math.sin(8.3*h+1.1*u),Math.sin(4.7*h+3.1*u+2)+.6*Math.sin(10.1*h+.7*u)).multiplyScalar(c),i.x+=(r.y*n.z-r.z*n.y)*14*(1-t),i.y+=(r.z*n.x-r.x*n.z)*14*(1-t),i.z+=(r.x*n.y-r.y*n.x)*14*(1-t);const f=or[d],w=t*.16,v=3+30*t,g=t>0?1:.4;i.x+=(f[0]*t+w*Math.sin(2.3*h+2.1*u)-m.x)*v*g,i.y+=(f[1]*t+(d==="frontHand"?w:.5*w)*Math.sin(3.1*h+1.3*u)-m.y)*v*g,i.z+=(f[2]*t+w*Math.cos(2.7*h+1.9*u)-m.z)*v*g;const M=(m.x-p.x)*l+i.x*St*St,S=(m.y-p.y)*l+i.y*St*St,T=(m.z-p.z)*l+i.z*St*St;p.copy(m),m.set(m.x+M,m.y+S,m.z+T)}for(let u=0;u<6;u+=1)for(const[d,m,p,f]of sr){n.subVectors(s[m],s[d]);const w=n.length();if(w<1e-6){s[m].y+=p;continue}const v=L(w,p,f),g=Ze[d]+Ze[m];n.multiplyScalar((v-w)/w/g),s[m].addScaledVector(n,Ze[m]),s[d].addScaledVector(n,-Ze[d])}}}const nr=`
${ee}
${Ht}
attribute vec2 corner;
attribute vec3 centre;
attribute vec3 motion;
attribute float size;
attribute vec4 look;
uniform float uPixels;
uniform float uMaxSize;
varying vec4 vLook;
varying vec3 vWorld;
varying vec3 vQuad;
varying float vDry;
${Te}
void main() {
  vLook = look;
  vWorld = centre;
  vQuad = vec3(corner, 1.0);
  vec4 mv = viewMatrix * vec4(centre, 1.0);
  float depth = max(-mv.z, 0.4);
  float pixels = size * uPixels / depth;
  // Clouds that would swallow the lens thin out instead of covering the screen.
  float shown = clamp(uMaxSize * 1.6 / max(pixels, 1.0), 0.0, 1.0) * smoothstep(0.6, 3.5, -mv.z);
  float radius = 0.5 * size * min(uMaxSize / max(pixels, 0.001), 1.0);
  // Never thinner than a pixel: distant drops fade instead of flickering.
  float least = 0.75 * depth / uPixels;
  shown *= clamp(radius / least, 0.0, 1.0);
  radius = max(radius, least);
  vec2 flight = (viewMatrix * vec4(motion, 0.0)).xy;
  float streak = min(length(flight) * 0.045 * mix(0.55, 1.0, look.w), radius * 3.2);
  vec2 along = safeUnit(flight);
  vec2 across = vec2(along.y, -along.x);
  float thin = mix(1.0, 0.72, look.w * smoothstep(0.0, radius, streak));
  vec2 reach = across * corner.x * radius * thin + along * corner.y * (radius + streak);
  mv.xy += reach;
  // A flat puff would be sliced where it meets the sea: it thins out over its own last stretch instead.
  vec3 tip = centre + transpose(mat3(viewMatrix)) * vec3(reach, 0.0);
  vDry = mix(1.0, (tip.y - waveHeight(tip.x, tip.z)) / max(radius * 0.6, 0.01), smoothstep(0.4, 1.0, radius));
  vQuad.z = 1.0 + streak / max(radius, 0.001);
  vLook.x = size > 0.0 ? look.x * shown : 0.0;
  gl_Position = size > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
}
`,ir=`
${Mt}
varying vec4 vLook;
varying vec3 vWorld;
varying vec3 vQuad;
varying float vDry;
void main() {
  if (vLook.x < 0.004) discard;
  vec2 c = vQuad.xy;
  float r = length(c);
  if (r > 1.0) discard;
  vec2 at = c * 0.5 + 0.5;
  float n = texture2D(uNoise, at * 0.31 + vLook.yz).r;
  float cloud = (1.0 - smoothstep(0.1, 1.0, r + (n - 0.5) * 1.1)) * (1.0 - smoothstep(0.62, 1.0, r));
  // look.w: 0 = billowing cloud, 1 = a handful of separate drops, drawn out along their flight.
  vec2 g = at * 11.0 + vLook.yz * 37.0;
  g.y += 3.0 * texture2D(uNoise, vec2(floor(g.x) * 0.173, vLook.z)).r;
  vec4 seed = texture2D(uNoise, (floor(g) + 0.5) * 0.137);
  float drop = length(fract(g) - 0.5 - (seed.gb - 0.5) * 0.5) / (0.12 + 0.28 * fract(seed.r * 7.0));
  float drops = (1.0 - smoothstep(0.3, 1.0, drop)) * step(0.42, fract(seed.r * 13.0)) * (1.0 - smoothstep(0.35, 1.0, r));
  float a = vLook.x * mix(cloud, drops, vLook.w) * clamp(vDry, 0.0, 1.0);
  if (a < 0.01) discard;
  float top = clamp(0.5 + c.y * 0.45 * (1.0 - vLook.w) + (n - 0.5) * 0.7, 0.0, 1.0);
  vec3 toPoint = vWorld - cameraPosition;
  float back = safePow(max(dot(safeUnit(toPoint), uSunDir), 0.0), 6.0);
  vec3 color = (mix(uZenith, uHorizon, 0.6) * 0.62 + 0.18) * mix(0.72, 1.05, top) + uSunColor * (0.17 * top + 0.32 * back);
  // Single drops are little lenses: brighter than the mist they fly in.
  color += uSunColor * 0.09 * vLook.w;
  gl_FragColor = vec4(applyHaze(color, toPoint), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;class rr{mesh;count;position;size;look;velocity;spec;live;cursor=0;constructor(t,s,o){this.count=t,this.position=new Float32Array(t*3),this.size=new Float32Array(t),this.look=new Float32Array(t*4),this.velocity=new Float32Array(t*3),this.spec=new Float32Array(t*7);const a=new da;a.instanceCount=t;const n=new Float32Array([-1,-1,1,-1,1,1,-1,1]);a.setAttribute("position",new it(new Float32Array(12),3)),a.setAttribute("corner",new it(n,2)),a.setIndex([0,1,2,0,2,3]);const i=(h,c,l)=>{const u=new Vo(c,l);return u.setUsage(he),a.setAttribute(h,u),u};this.live=[i("centre",this.position,3),i("motion",this.velocity,3),i("size",this.size,1),i("look",this.look,4)];const r=new ce({vertexShader:nr,fragmentShader:ir,uniforms:{...s,...o,uPixels:{value:1},uMaxSize:{value:256}},transparent:!0,depthWrite:!1});this.mesh=new Z(a,r),this.mesh.frustumCulled=!1,this.mesh.renderOrder=5}setLens(t,s){const{uPixels:o,uMaxSize:a}=this.mesh.material.uniforms;o&&(o.value=t),a&&(a.value=s)}emit(t){const s=this.cursor;this.cursor=(s+1)%this.count;const o=s*3;this.position[o]=t.x,this.position[o+1]=t.y,this.position[o+2]=t.z,this.velocity[o]=t.vx,this.velocity[o+1]=t.vy,this.velocity[o+2]=t.vz;const a=s*7;this.spec[a]=0,this.spec[a+1]=t.life,this.spec[a+2]=t.size,this.spec[a+3]=t.grow,this.spec[a+4]=t.alpha,this.spec[a+5]=t.gravity,this.spec[a+6]=t.drag;const n=s*4;this.look[n]=0,this.look[n+1]=Math.random(),this.look[n+2]=Math.random(),this.look[n+3]=t.wet}update(t){const{position:s,velocity:o,spec:a,size:n,look:i}=this;for(let r=0;r<this.count;r+=1){const h=r*7,c=a[h+1]??0;if(c<=0)continue;const l=(a[h]??0)+t;if(a[h]=l,l>=c){a[h+1]=0,n[r]=0,i[r*4]=0;continue}const u=r*3,d=Math.exp(-(a[h+6]??0)*t),m=(o[u]??0)*d,p=(o[u+1]??0)*d-(a[h+5]??0)*t,f=(o[u+2]??0)*d;o[u]=m,o[u+1]=p,o[u+2]=f,s[u]=(s[u]??0)+m*t,s[u+1]=(s[u+1]??0)+p*t,s[u+2]=(s[u+2]??0)+f*t;const w=l/c;n[r]=(a[h+2]??0)*(1+(a[h+3]??0)*w),i[r*4]=(a[h+4]??0)*Math.min(w*9,1)*(1-w)**1.3}for(const r of this.live)r.needsUpdate=!0}clear(){this.spec.fill(0),this.size.fill(0),this.look.fill(0)}dispose(){this.mesh.geometry.dispose(),this.mesh.material.dispose(),this.mesh.removeFromParent()}}const Pe=48,xt=9,Do=1.2,hr=9.8,Ys=.9,cr=`
attribute vec4 fan;
varying vec4 vFan;
varying vec3 vWorld;
void main() {
  vFan = fan;
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`,lr=`
${Mt}
varying vec4 vFan;
varying vec3 vWorld;
void main() {
  // fan: throw 0 (at the rail) .. 1 (the lip of the fan), age 0..1, strength, metres along the turn.
  float reach = vFan.x;
  float age = vFan.y;
  // Threads run out along the throw and never slide: each belongs to the water that left the rail.
  float comb = texture2D(uNoise, vec2(vFan.w * 0.21, reach * 0.16 + 0.1)).r;
  float hair = texture2D(uNoise, vec2(vFan.w * 0.73 + comb * 0.1, reach * 0.43 + 0.6)).r;
  float bead = texture2D(uNoise, vec2(vFan.w * 1.9, reach * 1.7)).r;
  float body = 0.42 * comb + 0.34 * hair + 0.24 * bead;
  // A sheet of green water at the rail, ropes halfway out, beads at the edge.
  float torn = mix(0.22, 0.64, smoothstep(0.0, 0.85, reach * 0.8 + age * 0.6));
  float a = smoothstep(torn, torn + 0.24, body + 0.04) * mix(0.95, 0.7, reach);
  a *= smoothstep(0.0, 0.42, vFan.z) * (1.0 - smoothstep(0.55, 1.0, age)) * (1.0 - smoothstep(0.62, 1.0, reach + 0.3 * (hair - 0.5)));
  // Once it has left the rail the trailing hem is as torn as the leading one.
  a *= mix(1.0, smoothstep(0.02, 0.34, reach + 0.3 * (comb - 0.5)), smoothstep(0.04, 0.2, age));
  vec3 toPoint = vWorld - cameraPosition;
  a *= smoothstep(0.8, 3.0, length(toPoint));
  if (a < 0.01) discard;
  float back = safePow(max(dot(safeUnit(toPoint), uSunDir), 0.0), 5.0);
  vec3 white = mix(uZenith, uHorizon, 0.6) * 0.66 + 0.2 + uSunColor * (0.16 + 0.12 * body + 0.35 * back);
  vec3 glass = uMid * 0.8 + uGlow * uGlowPower * (0.28 + 0.4 * back);
  vec3 color = mix(glass, white * (0.62 + 0.7 * hair), smoothstep(0.1, 0.62, reach * 0.6 + body * 0.6));
  gl_FragColor = vec4(applyHaze(color, toPoint), clamp(a, 0.0, 0.94));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function No(e,t,s,o,a){const n=(1-Math.exp(-Ys*o))/Ys;return e+t*s*n-.5*a*o*o}class ur{mesh;points=[];position=new Float32Array(Pe*xt*3);fan=new Float32Array(Pe*xt*4);sinceLast=0;mark=0;constructor(t){const s=new pt;s.setAttribute("position",new it(this.position,3).setUsage(he)),s.setAttribute("fan",new it(this.fan,4).setUsage(he));const o=[];for(let a=0;a<Pe-1;a+=1)for(let n=0;n<xt-1;n+=1){const i=a*xt+n;o.push(i,i+1,i+xt,i+1,i+xt+1,i+xt)}s.setIndex(o),s.setDrawRange(0,0),this.mesh=new Z(s,new ce({vertexShader:cr,fragmentShader:lr,uniforms:{...t},transparent:!0,depthWrite:!1,side:It})),this.mesh.frustumCulled=!1,this.mesh.renderOrder=4}update(t,s,o){let a=0;for(const h of this.points)h.age+=o,h.age<Do&&(this.points[a++]=h);this.points.length=a,this.sinceLast+=o;const n=this.points[0];(s.power>.02||n&&n.power>.02)&&(!n||this.sinceLast>=Do/(Pe-2)?(this.sinceLast=0,this.mark+=n?Math.hypot(s.x-n.x,s.z-n.z):0,this.points.unshift({...s,age:0,mark:this.mark}),this.points.length>Pe&&this.points.pop()):Object.assign(n,s,{age:0}));const i=this.points.length;for(let h=0;h<i;h+=1){const c=this.points[h],l=c.power*Math.min((i-1-h)/4,1);for(let u=0;u<xt;u+=1){const d=u/(xt-1),m=(h*xt+u)*3,p=No(c.x,c.vx,d,c.age,0),f=No(c.y,c.vy,d,c.age,hr),w=No(c.z,c.vz,d,c.age,0);this.position[m]=p,this.position[m+1]=f,this.position[m+2]=w;const v=c.age>.05?x(-.05,.7,f-Q(t,p,w)):1,g=(h*xt+u)*4;this.fan[g]=d,this.fan[g+1]=c.age/Do,this.fan[g+2]=l*v,this.fan[g+3]=c.mark}}const{geometry:r}=this.mesh;r.setDrawRange(0,Math.max(i-1,0)*(xt-1)*6),r.getAttribute("position").needsUpdate=!0,r.getAttribute("fan").needsUpdate=!0}clear(){this.points=[],this.mesh.geometry.setDrawRange(0,0)}dispose(){this.mesh.geometry.dispose(),this.mesh.material.dispose(),this.mesh.removeFromParent()}}const Ce=84,_o=2.6,dr=`
attribute vec3 trail;
varying vec3 vTrail;
varying vec3 vWorld;
void main() {
  vTrail = trail;
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  gl_Position.z -= 0.0006 * gl_Position.w;
}
`,fr=`
${Mt}
uniform float uBeam;
varying vec3 vTrail;
varying vec3 vWorld;
void main() {
  float side = abs(vTrail.x);
  // Measured in metres across as well as along, so the froth keeps its grain as the line spreads.
  float across = vTrail.x * uBeam;
  float lace = texture2D(uNoise, vec2(across * 0.21, vTrail.z * 0.093)).a;
  float curd = texture2D(uNoise, vec2(across * 0.57 + 0.2, vTrail.z * 0.27 + across * 0.05)).a;
  float soft = texture2D(uNoise, vec2(vTrail.x * 0.09 + 0.4, vTrail.z * 0.05)).r;
  float web = 0.45 * lace + 0.35 * curd + 0.2 * soft;
  // Boiling white behind the fins, two torn seams where the rails cut, and dead water between them.
  float fresh = smoothstep(0.02, 0.6, vTrail.y);
  float seam = smoothstep(0.42, 0.72, side + 0.3 * (soft - 0.5)) * (1.0 - smoothstep(0.78, 1.0, side));
  float boil = 1.0 - smoothstep(0.0, 0.75, side + 0.5 * (soft - 0.5));
  float cover = max(boil * fresh, 0.42 * seam) * min(vTrail.y * 1.3, 1.0);
  // As it ages it comes apart into lace instead of fading like smoke.
  float a = 0.9 * smoothstep(0.78 - 0.75 * cover, 1.08 - 0.62 * cover, web + 0.15) * smoothstep(0.0, 0.12, cover);
  a *= smoothstep(1.5, 5.0, length(vWorld - cameraPosition));
  if (a < 0.01) discard;
  vec3 color = (mix(uZenith, uHorizon, 0.6) * 0.62 + uSunColor * 0.2 + 0.16) * (0.72 + 0.5 * web);
  gl_FragColor = vec4(applyHaze(color, vWorld - cameraPosition), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;class Eo{constructor(t,s=1,o=4){this.beam=s,this.reach=o;const a=new pt;a.setAttribute("position",new it(this.position,3).setUsage(he)),a.setAttribute("trail",new it(this.trail,3).setUsage(he));const n=[];for(let i=0;i<Ce-1;i+=1){const r=i*2;n.push(r,r+1,r+2,r+1,r+3,r+2)}a.setIndex(n),a.setDrawRange(0,0),this.mesh=new Z(a,new ce({vertexShader:dr,fragmentShader:fr,uniforms:{...t,uBeam:{value:s}},transparent:!0,depthWrite:!1,side:It})),this.mesh.frustumCulled=!1,this.mesh.renderOrder=1}mesh;points=[];position=new Float32Array(Ce*6);trail=new Float32Array(Ce*6);sinceLast=0;mark=0;update(t,s,o,a,n,i){let r=0;for(let u=0;u<this.points.length;u+=1){const d=this.points[u];d.z+=n*i,d.age+=i,d.age<_o&&d.z<J(d.x)+this.reach&&(this.points[r]=d,r+=1)}this.points.length=r,this.sinceLast+=i;const h=this.points[0];a>0&&(!h||this.sinceLast>_o/Ce)?(this.sinceLast=0,this.mark+=h?Math.hypot(s-h.x,o-h.z):0,this.points.unshift({x:s,z:o,age:0,power:a,mark:this.mark}),this.points.length>Ce&&this.points.pop()):a>0&&h&&(h.x=s,h.z=o);const c=this.points.length;for(let u=0;u<c;u+=1){const d=this.points[u],m=this.points[Math.max(u-3,0)],p=this.points[Math.min(u+3,c-1)],f=p.x-m.x,w=p.z-m.z,v=Math.hypot(f,w)||1,g=this.beam*(.32+d.age*(.5+1.1*d.power)*(this.beam>1?.6:1)),M=Math.min(.3+d.power,1)*(1-d.age/_o)**1.4*Math.min(u/2,(c-1-u)/5,1);for(const S of[-1,1]){const T=u*6+(S>0?3:0),D=d.x-w/v*g*S,C=d.z+f/v*g*S;this.position[T]=D,this.position[T+1]=Q(t,D,C)+.07,this.position[T+2]=C,this.trail[T]=S,this.trail[T+1]=M,this.trail[T+2]=d.mark}}const{geometry:l}=this.mesh;l.setDrawRange(0,Math.max(c-1,0)*6),l.getAttribute("position").needsUpdate=!0,l.getAttribute("trail").needsUpdate=!0}clear(){this.points=[],this.mesh.geometry.setDrawRange(0,0)}dispose(){this.mesh.geometry.dispose(),this.mesh.material.dispose(),this.mesh.removeFromParent()}}const me=22,pr=new k(0,1,0);function mr(e,t,s){let o=0;for(;o<e.length-2&&e[o+1][0]<t;)o+=1;const a=e[o],n=e[o+1],i=dt.smoothstep(t,a[0],n[0]);for(let r=0;r<3;r+=1)s[r]=a[r+1]+(n[r+1]-a[r+1])*i}class _e{constructor(t,s,o,a,n=.16){this.bend=n,this.rows=s,this.shape=new Float32Array((s+1)*3);const i=me+1,r=(s+1)*i,h=new Float32Array(r*2),c=[],l=[0,0,0];for(let d=0;d<=s;d+=1){mr(t,d/s,l),this.shape.set(l,d*3);for(let m=0;m<=me;m+=1){if(h[(d*i+m)*2]=o[0]+(o[2]-o[0])*m/me,h[(d*i+m)*2+1]=o[1]+(o[3]-o[1])*d/s,d===s||m===me)continue;const p=d*i+m;c.push(p,p+1,p+i,p+1,p+i+1,p+i)}}const u=new pt;this.position=new it(new Float32Array(r*3),3).setUsage(he),this.normal=new it(new Float32Array(r*3),3).setUsage(he),u.setAttribute("position",this.position),u.setAttribute("normal",this.normal),u.setAttribute("uv",new it(h,2)),u.setIndex(c),this.mesh=new Z(u,a),this.mesh.castShadow=!0,this.mesh.receiveShadow=!0,this.mesh.frustumCulled=!1}mesh;position;normal;rows;shape;point=new k;ahead=new k;tangent=new k;side=new k;face=new k;spine(t,s,o,a,n,i){const r=a-this.bend,h=a+this.bend;if(n<=r)i.lerpVectors(t,s,n/a);else if(n>=h)i.lerpVectors(s,o,(n-a)/(1-a));else{const c=(n-r)/(h-r),l=r/a,u=(h-a)/(1-a),d=(1-c)*(1-c),m=2*c*(1-c),p=c*c;i.set(d*(t.x+(s.x-t.x)*l)+m*s.x+p*(s.x+(o.x-s.x)*u),d*(t.y+(s.y-t.y)*l)+m*s.y+p*(s.y+(o.y-s.y)*u),d*(t.z+(s.z-t.z)*l)+m*s.z+p*(s.z+(o.z-s.z)*u))}}set(t,s,o,a,n){const{point:i,ahead:r,tangent:h,side:c,face:l,shape:u,rows:d}=this,m=t.distanceTo(s),p=dt.clamp(m/Math.max(m+s.distanceTo(o),1e-5),.2,.8),f=this.position.array,w=this.normal.array;let v=0;for(let g=0;g<=d;g+=1){const M=g/d;this.spine(t,s,o,p,M,i),this.spine(t,s,o,p,Math.min(M+.02,1),r),this.spine(t,s,o,p,Math.max(M-.02,0),h),h.subVectors(r,h).normalize(),l.lerpVectors(a,n,dt.smoothstep(M,.1,.9)),l.addScaledVector(h,-l.dot(h)),l.lengthSq()<1e-8&&l.set(0,0,1).addScaledVector(h,-h.z),l.normalize(),c.crossVectors(h,l);const S=u[g*3],T=u[g*3+1],D=u[g*3+2],C=Math.max(g-1,0),U=Math.min(g+1,d),j=(u[U*3]-u[C*3])*d/Math.max((U-C)*(m+s.distanceTo(o)),1e-5);for(let B=0;B<=me;B+=1){const P=B/me*Math.PI*2+Math.PI,_=Math.sin(P),R=Math.cos(P),E=R>0?T:D;f[v]=i.x+c.x*_*S+l.x*R*E,f[v+1]=i.y+c.y*_*S+l.y*R*E,f[v+2]=i.z+c.z*_*S+l.z*R*E;const W=_/Math.max(S,.001),O=R/Math.max(E,.001),$=1/Math.max(Math.hypot(W,O),1e-5),A=c.x*W*$+l.x*O*$-h.x*j,F=c.y*W*$+l.y*O*$-h.y*j,V=c.z*W*$+l.z*O*$-h.z*j,st=1/Math.max(Math.hypot(A,F,V),1e-5);w[v]=A*st,w[v+1]=F*st,w[v+2]=V*st,v+=3}}this.position.needsUpdate=!0,this.normal.needsUpdate=!0}}const Ba=[[0,.02,.02,.02],[.03,.082,.078,.108],[.09,.1,.098,.138],[.17,.101,.108,.116],[.28,.091,.104,.086],[.41,.071,.08,.064],[.47,.063,.076,.056],[.53,.061,.066,.058],[.6,.063,.056,.079],[.69,.066,.055,.09],[.79,.055,.05,.068],[.9,.042,.043,.047],[1,.043,.046,.05]],Ua=[[0,.02,.02,.02],[.04,.054,.056,.056],[.12,.071,.069,.068],[.26,.056,.065,.062],[.42,.045,.047,.052],[.5,.044,.042,.048],[.59,.052,.048,.047],[.76,.039,.038,.037],[.93,.029,.024,.024],[1,.031,.024,.024]],Oa=[[0,.02,.02,.02],[.04,.098,.083,.082],[.11,.148,.106,.112],[.22,.158,.106,.116],[.4,.138,.1,.1],[.58,.158,.118,.11],[.74,.185,.13,.122],[.86,.178,.108,.112],[.94,.108,.076,.082],[1,.062,.062,.062]],ja=[[0,.15,.114,.12],[.05,.173,.138,.142],[.3,.171,.142,.14],[.6,.2,.158,.152],[.82,.203,.15,.15],[.93,.178,.12,.132],[1,.12,.088,.1]];function Ee(e,t){const s=[],o=[],a=[],n=new ct;for(const{at:l,wide:u,tall:d,color:m,square:p=1}of e){n.set(m);for(let f=0;f<t;f+=1){const w=f/t*Math.PI*2,v=Math.cos(w),g=Math.sin(w);s.push(l[0],l[1]+Math.sign(g)*Math.abs(g)**p*d,l[2]+Math.sign(v)*Math.abs(v)**p*u),o.push(n.r,n.g,n.b)}}const i=e.length-1;for(let l=0;l<i;l+=1)for(let u=0;u<t;u+=1){const d=l*t+u,m=l*t+(u+1)%t;a.push(d,d+t,m,m,d+t,m+t)}for(const[l,u]of[[0,!1],[i,!0]]){const{at:d,color:m}=e[l],p=s.length/3;s.push(...d),n.set(m),o.push(n.r,n.g,n.b);for(let f=0;f<t;f+=1){const w=l*t+f,v=l*t+(f+1)%t;u?a.push(p,v,w):a.push(p,w,v)}}const r=new pt;r.setAttribute("position",new bt(s,3)),r.setAttribute("color",new bt(o,3)),r.setIndex(a),r.computeVertexNormals();const h=r.toNonIndexed();r.dispose();const c=h.getAttribute("color");for(let l=0;l<i*t*6;l+=1)n.set(e[Math.floor(l/(t*6))].color),c.setXYZ(l,n.r,n.g,n.b);return h}function ao(e,t){const s=new Yt().compose(new k(...t.at??[0,0,0]),new He().setFromEuler(new es(...t.turn??[0,0,0])),new k(...t.scale??[1,1,1]));return e.applyMatrix4(s)}const Qs="#c48a63",Js="#2b1d13";function qa(e,t){const s=new ht(1,28,22),o=s.getAttribute("position");for(let n=0;n<o.count;n+=1){const i=o.getX(n),r=o.getY(n),h=o.getZ(n),c=1-.3*Math.max(-r,0)**1.4,l=h>0?.9+.1*Math.max(-r,0):1.06-.2*Math.max(-r,0),u=h>0?.13*Math.exp(-(((r+.82)/.2)**2)):0,d=h>.4?.05*Math.exp(-(((r-.18)/.12)**2)):0,m=h>.4?-.1*Math.exp(-(((Math.abs(i)-.34)/.16)**2)-((r-.02)/.12)**2):0;o.setXYZ(n,i*.094*c,r*.128,(h*l+u+d+m)*.108)}s.computeVertexNormals();const a=new ht(.128,28,16,0,Math.PI*2,0,Math.PI*.56);return Et([z(s,Qs,{at:[0,.11,.012]}),z(new Mn(.017,.05,8),Qs,{at:[0,.103,.118],turn:[-.35,0,0],scale:[.85,1,1]}),z(new ht(.02,10,8),"#a8604e",{at:[0,.056,.106],scale:[1.25,.42,.5]}),...[-1,1].flatMap(n=>[z(new ht(.0125,10,8),"#f4efe8",{at:[n*.033,.114,.1]}),z(new ht(.0072,8,6),"#22170f",{at:[n*.033,.114,.109]}),z(new lt(.005,.03,3,6),Js,{at:[n*.034,.135,.108],turn:[0,0,Math.PI/2-n*.12]})]),z(new ht(.1,16,12),Js,{at:[0,.07,-.035],scale:[.94,1.05,.86]}),z(a,e,{at:[0,.128,0],turn:[-.2,0,0],scale:[.93,1.02,1.08]}),z(new ye(.1235,.0085,8,36),t,{at:[0,.107,-.002],turn:[Math.PI/2-.2,0,0],scale:[.945,1.085,1]}),...[-1,1].flatMap(n=>[z(new ht(.05,14,10),e,{at:[n*.1,.075,-.012],scale:[.42,1.12,.95]}),z(new lt(.0055,.07,3,6),"#15181d",{at:[n*.071,.034,.03],turn:[.7,0,n*.5]}),z(new lt(.007,.055,3,6),"#101216",{at:[n*.036,.246,.012],turn:[Math.PI/2-.15,0,0]})]),z(new ht(.128,24,4,Math.PI*1.5-.17,.34,.12,1.3),t,{at:[0,.1295,0],turn:[-.2,0,0],scale:[.94,1.03,1.09]}),z(new _t(.05,.062,.12,14),"#14171d",{at:[0,-.02,-.008]})])}function Ga(e,t){const s=[z(new ht(.04,14,10),e,{at:[0,.046,0],scale:[.98,1.3,.46]}),z(new lt(.0115,.036,4,8),e,{at:[.041,.05,.012],turn:[.2,0,-.62]})],o=[[.027,.034,.05],[.0095,.04,.02],[-.0085,.037,-.02],[-.0255,.028,-.07]];for(const[a,n,i]of o){const r=t*.55,h=a+Math.sin(-i)*-n*.4;s.push(z(new lt(.0098,n*.8,4,8),e,{at:[h,.092+n/2*Math.cos(r),n/2*Math.sin(r)],turn:[r,0,-i]}));const c=.094+n*Math.cos(r),l=n*Math.sin(r);s.push(z(new lt(.0088,n*.7,4,8),e,{at:[h+i*n*.6,c+n/2*Math.cos(t*1.5),l+n/2*Math.sin(t*1.5)],turn:[t*1.5,0,-i]}))}return Et(s)}function Va(e,t){const s=Ee([{at:[-.074,.036,0],wide:.02,tall:.024,color:e},{at:[-.062,.042,0],wide:.034,tall:.041,color:e},{at:[-.03,.052,0],wide:.039,tall:.052,color:e},{at:[.01,.052,0],wide:.04,tall:.051,color:e},{at:[.055,.038,0],wide:.043,tall:.036,color:e},{at:[.11,.028,.003],wide:.05,tall:.026,color:e},{at:[.152,.023,.005],wide:.047,tall:.021,color:e},{at:[.178,.02,.006],wide:.034,tall:.016,color:e},{at:[.187,.018,.006],wide:.014,tall:.009,color:e}],16);return ao(Et([s,z(new _t(.043,.041,.075,16),e,{at:[-.018,.098,0]}),z(new lt(.043,.15,3,14),t,{at:[.055,.008,.002],turn:[0,0,Math.PI/2],scale:[1,1,1.04]}).scale(1,.24,1)]),{turn:[0,-Math.PI/2,0]})}function Ye(e,t,s,o,a,n){const i=new kn,r=new _e(e,18,[0,0,1,1],i);return r.set(t,s,o,a,a),i.dispose(),z(r.mesh.geometry,n)}function Fo(e,t,s){Rt.copy(t).normalize(),we.copy(s).addScaledVector(Rt,-s.dot(Rt)),we.lengthSq()<1e-8&&we.copy(Math.abs(Rt.y)<.9?pr:wr).addScaledVector(Rt,-(Math.abs(Rt.y)<.9?Rt.y:Rt.x)),we.normalize(),ta.crossVectors(Rt,we),e.quaternion.setFromRotationMatrix(vr.makeBasis(ta,Rt,we))}const wr=new k(1,0,0),ta=new k,Rt=new k,we=new k,vr=new Yt,te=-1.42,wo=1.78,ie=[[0,.006],[.03,.05],[.1,.112],[.22,.182],[.38,.238],[.54,.256],[.68,.24],[.8,.192],[.9,.122],[.96,.066],[.99,.028],[1,.004]];function Ka(e){let t=0;for(;t<ie.length-2&&ie[t+1][0]<e;)t+=1;const s=ie[Math.max(t-1,0)],o=ie[t],a=ie[t+1],n=ie[Math.min(t+2,ie.length-1)],i=a[0]-o[0],r=(e-o[0])/i,h=(a[1]-s[1])/Math.max(a[0]-s[0],1e-6)*i,c=(n[1]-o[1])/Math.max(n[0]-o[0],1e-6)*i,l=r*r,u=l*r;return Math.max((2*u-3*l+1)*o[1]+(u-2*l+r)*h+(3*l-2*u)*a[1]+(u-l)*c,.003)}function ds(e){return .33*Math.max((e-.46)/.54,0)**2.5+.075*Math.max((.36-e)/.36,0)**2}function fs(e){return .046*Math.min(1,(Math.max(e,0)/.2)**.6*.72+.28)*Math.min(1,((1-e)/.34)**.7*.8+.2)}function Re(e,t,s){const o=Math.cos(t),a=Math.sin(t),n=Ka(e),i=fs(e),r=Math.sign(o)*Math.abs(o)**.62,h=a>=0?a**.85*i:-((-a)**.55)*i*.72+.006*(1-r*r)*Math.sin(Math.PI*e);return s.set(te+(wo-te)*e,.05+ds(e)+h,r*n)}function gr(){const s=[],o=[],a=[],n=[],i=new k,r=new k,h=new k,c=new k,l=new k;for(const d of[!0,!1]){const m=d?0:Math.PI,p=s.length/3;for(let f=0;f<=64;f+=1){const w=.5-.5*Math.cos(Math.PI*f/64);for(let v=0;v<=28;v+=1){const g=m+Math.PI*v/28;if(Re(w,g,i),c.subVectors(Re(Math.min(w+.004,1),g,r),Re(Math.max(w-.004,0),g,h)),l.subVectors(Re(w,g+.03,r),Re(w,g-.03,h)),c.cross(l),c.lengthSq()<1e-16&&c.set(f===0?-1:1,0,0),c.normalize().multiplyScalar(1),c.y*Math.sin(g)+c.z*Math.cos(g)<0&&c.negate(),s.push(i.x,i.y,i.z),o.push(c.x,c.y,c.z),a.push(w,(d?.75:.25)+i.z/.27*.25),f===64||v===28)continue;const S=p+f*29+v;n.push(S,S+28+1,S+1,S+1,S+28+1,S+28+2)}}}const u=new pt;return u.setAttribute("position",new bt(s,3)),u.setAttribute("normal",new bt(o,3)),u.setAttribute("uv",new bt(a,2)),u.setIndex(n),u}function Ft(e){const t=(e-te)/(wo-te);return .05+ds(t)+fs(t)}function Wo(e,t,s,o){const a=new os;a.moveTo(.075,0),a.bezierCurveTo(.05,-.05,.005,-.12,-.075,-.155),a.bezierCurveTo(-.05,-.1,-.05,-.04,-.055,0),a.closePath();const n=new Sn(a,{depth:.002,bevelEnabled:!0,bevelThickness:.004,bevelSize:.004,bevelSegments:2,curveSegments:10});n.translate(0,0,-.001);const i=(e-te)/(wo-te);return z(n,"#1c2a38",{at:[e,.05+ds(i)-fs(i)*.55,t],turn:[t*-.9,o,0],scale:[s,s,1.2]})}function xr(e,t){const s=a=>{const n=Ft(a),i=[],r=9;for(let h=0;h<r;h+=1){const c=Math.PI*(h+.5)/r,l=Math.sin(c);i.push(z(new lt(.012+.007*l,.038,3,8),h%4===0?"#e8551c":"#14171c",{at:[a+.1*Math.cos(c),n+.108*Math.sin(c)-.004,.03*Math.cos(c)],turn:[0,.29,c],scale:[.75,1,2.3]}))}return i},o=(a,n,i,r)=>Array.from({length:7},(h,c)=>{const l=a+(c/6-.5)*n;return z(new no(n/7.7,.012,i*2*Math.min(1,Ka((l-te)/(wo-te))/.21)),r,{at:[l,Ft(l)-.003,0],turn:[0,0,Math.atan((Ft(l+.02)-Ft(l-.02))/.04)]})});return Et([...o(t-.02,.5,.15,"#20242b"),...o(e,.42,.15,"#20242b"),z(new no(.05,.035,.24),"#171a20",{at:[t-.3,Ft(t-.3)+.014,0],turn:[0,0,-.35]}),...s(e),...s(t),Wo(-.86,.125,.92,-.06),Wo(-.86,-.125,.92,.06),Wo(-1.14,0,.98,0),z(new _t(.018,.018,.01,12),"#101216",{at:[-1.24,Ft(-1.24),0]})])}const Qe=[[-1.62,.9,.12,.44],[-1.5,.97,.08,.46],[-1,1.02,.05,.47],[-.4,1.03,.04,.49],[.2,1,.05,.53],[.7,.9,.09,.6],[1.1,.73,.17,.67],[1.42,.5,.29,.74],[1.66,.25,.43,.79],[1.78,.05,.58,.8]],Le=[[0,0,"#f3f4f2"],[.17,.16,"#f3f4f2"],[.4,.34,"#f3f4f2"],[.43,.42,"#14171c"],[.545,.56,"#14171c"],[.555,.66,"#d3202a"],[.52,.86,"#d3202a"],[.44,1,"#f3f4f2"],[.33,1.02,"#2a2e35"],[.31,.72,"#2a2e35"],[0,.72,"#2a2e35"]];function br(){const e=(r,[h,c],l)=>[r[0],r[2]+(r[3]-r[2])*c,l*h*r[1]],t=[],s=Qe.map(r=>new la(...r)),o=[];for(let r=0;r<s.length-1;r+=1)for(let h=0;h<4;h+=1){const c=h/4,[l,u,d,m]=[s[Math.max(r-1,0)],s[r],s[r+1],s[Math.min(r+2,s.length-1)]],p=["x","y","z","w"].map(f=>{const[w,v,g,M]=[l[f],u[f],d[f],m[f]];return v+.5*c*(g-w+c*(2*w-5*v+4*g-M+c*(3*(v-g)+M-w)))});o.push(p)}o.push([...Qe[Qe.length-1]]);for(const r of[-1,1])for(let h=0;h<Le.length-1;h+=1){const c=Le[h],l=Le[h+1],u=[],d=[];o.forEach((p,f)=>{if(u.push(...e(p,[c[0],c[1]],r),...e(p,[l[0],l[1]],r)),f===o.length-1)return;const w=f*2;r>0?d.push(w,w+2,w+1,w+1,w+2,w+3):d.push(w,w+1,w+2,w+1,w+3,w+2)});const m=new pt;m.setAttribute("position",new bt(u,3)),m.setIndex(d),m.computeVertexNormals(),t.push(z(m,l[2]))}const a=Qe[0],n=[...Le.slice(0,9).map(([r,h])=>e(a,[r,h],1)),...Le.slice(1,9).reverse().map(([r,h])=>e(a,[r,h],-1))],i=new fa(new os(n.map(([,r,h])=>new ft(h,r))));return t.push(z(i,"#d3202a",{at:[a[0],0,0],turn:[0,-Math.PI/2,0]})),t}function yr(){const e=(r,h,c)=>new k(r,h,c),t=e(1,.1,0),s="#171b23",o=e(-.5,1,0),a=e(-.45,1.27,0),n=e(-.24,1.54,0),i=[Ye(Oa,o,a,n,t,s),Ye(ja,e(-.485,1.13,0),e(-.43,1.31,0),e(-.262,1.51,0),t,"#c9f01e"),z(new ye(.178,.014,6,28),"#eef2f4",{at:[-.42,1.31,0],turn:[Math.PI/2,.42,0],scale:[.84,1.06,1]}),ao(qa("#d3202a","#f3f4f2"),{at:[-.19,1.6,0],turn:[0,Math.PI/2,0]})];for(const r of[-1,1]){const h=e(-.12,.98,r*.3),c=e(-.26,.56,r*.37);i.push(Ye(Ba,e(-.5,.98,r*.1),h,c,e(1,.5,r*.3),s)),i.push(ao(Va("#101318","#2d333c"),{at:[-.25,.46,r*.37],turn:[0,Math.PI/2,0]}));const l=e(.16,1.27,r*.35);i.push(Ye(Ua,e(-.3,1.47,r*.19),e(-.12,1.25,r*.36),l,e(.3,1,0),s)),i.push(ao(Ga("#22262e",1.1),{at:[.17,1.275,r*.35],turn:[0,0,-Math.PI/2-.1]}))}return i}function Mr(){const e="#d3202a",t="#f3f4f2",s="#14171c",o="#2a2e35",a=(r,h,c,l,u)=>z(new no(r,h,c),l,u),n=(r,h,c,l)=>z(new lt(r,h,4,10),c,l),i=[...br(),Ee([{at:[1.74,.79,0],wide:.03,tall:.02,color:e,square:.8},{at:[1.55,.79,0],wide:.13,tall:.06,color:e,square:.8},{at:[1.25,.79,0],wide:.25,tall:.13,color:e,square:.8},{at:[.9,.79,0],wide:.32,tall:.23,color:e,square:.8},{at:[.62,.8,0],wide:.31,tall:.31,color:e,square:.8},{at:[.42,.8,0],wide:.26,tall:.36,color:t,square:.85},{at:[.26,.76,0],wide:.2,tall:.33,color:t,square:.9},{at:[.16,.7,0],wide:.17,tall:.24,color:s,square:.9}],22),Ee([{at:[.74,1.08,0],wide:.13,tall:.02,color:"#20262e"},{at:[.6,1.17,0],wide:.19,tall:.05,color:"#20262e"},{at:[.48,1.21,0],wide:.17,tall:.05,color:"#20262e"},{at:[.42,1.19,0],wide:.1,tall:.02,color:"#20262e"}],18),a(.02,.07,.16,"#86d6e8",{at:[.41,1.2,0],turn:[0,0,.5]}),Ee([{at:[-1.4,.68,0],wide:.13,tall:.1,color:s,square:.75},{at:[-1.3,.73,0],wide:.19,tall:.19,color:s,square:.75},{at:[-.96,.75,0],wide:.21,tall:.21,color:s,square:.75},{at:[-.8,.74,0],wide:.2,tall:.18,color:e,square:.75},{at:[-.74,.72,0],wide:.2,tall:.15,color:o,square:.75},{at:[-.4,.71,0],wide:.18,tall:.16,color:o,square:.75},{at:[-.05,.73,0],wide:.15,tall:.19,color:o,square:.75},{at:[.22,.76,0],wide:.13,tall:.24,color:s,square:.8}],20),n(.045,.24,s,{at:[.32,1.14,0],turn:[0,0,.55]}),...[-1,1].flatMap(r=>[n(.02,.22,o,{at:[.26,1.27,r*.14],turn:[r*1.35,0,.15]}),n(.029,.12,s,{at:[.22,1.28,r*.35],turn:[r*1.52,r*.18,0]}),n(.014,.12,s,{at:[.72,1.04,r*.33],turn:[r*.9,0,0]}),z(new ht(.075,14,10),e,{at:[.72,1.1,r*.42],scale:[.55,.7,1.15]}),z(new ht(.06,12,8),"#eaf6ff",{at:[1.34,.83,r*.17],turn:[0,r*-.5,.3],scale:[1.5,.42,.6]}),a(.34,.05,.02,s,{at:[.72,.9,r*.325],turn:[0,r*-.06,.25]}),a(.95,.06,.012,t,{at:[-.7,.36,r*.565],turn:[r*.1,0,.02]}),a(1.5,.03,.17,"#4a515c",{at:[-.6,.38,r*.24]})]),z(new _t(.1,.075,.22,16,1,!0),"#8a939c",{at:[-1.7,.18,0],turn:[0,0,Math.PI/2]}),a(.3,.05,.75,s,{at:[-1.62,.42,0]}),z(new ye(.17,.022,8,18,Math.PI),"#c9d0d6",{at:[-1.42,.8,0],turn:[0,Math.PI/2,0]}),n(.03,.2,"#c9d0d6",{at:[-1.55,.6,0]}),Ee([{at:[-1.68,.26,0],wide:.26,tall:.04,color:"#1d5fc0",square:.5},{at:[-1.78,.27,0],wide:.4,tall:.062,color:"#ffc21a",square:.5},{at:[-2,.27,0],wide:.46,tall:.066,color:"#ffc21a",square:.5},{at:[-2.9,.28,0],wide:.46,tall:.066,color:"#ffc21a",square:.5},{at:[-3.06,.29,0],wide:.42,tall:.06,color:"#ffc21a",square:.5},{at:[-3.12,.3,0],wide:.34,tall:.03,color:"#1d5fc0",square:.5}],24),...[-1,1].flatMap(r=>[n(.085,1.18,"#1d5fc0",{at:[-2.4,.33,r*.46],turn:[0,0,Math.PI/2]}),...[-2.8,-2.45,-2.1].map(h=>z(new ye(.075,.014,6,12,Math.PI),s,{at:[h,.4,r*.46]}))]),...[-2.75,-2.45,-2.15].map(r=>a(.04,.012,.76,"#e09a08",{at:[r,.34,0]})),...yr()];return Et(i)}const kr={stand:{hip:[-.08,.68,-.13],chest:[.05,1.11,.03],frontHand:[.58,.98,.26],backHand:[-.6,1,-.06],shoulders:.72,hips:.4},tow:{hip:[-.22,.62,-.12],chest:[-.32,1.08,-.05],frontHand:[.2,.98,.05],backHand:[.18,.95,-.05],shoulders:1.2,hips:.75},tuck:{hip:[-.22,.38,-.2],chest:[.12,.66,.05],frontHand:[.62,.66,.3],backHand:[-.12,.13,-.27],shoulders:1,hips:.5},carveUp:{hip:[-.14,.44,.04],chest:[.1,.76,.36],frontHand:[.6,.92,.6],backHand:[-.42,.2,.88],shoulders:1.15,hips:.35},carveDown:{hip:[-.12,.46,-.34],chest:[.12,.88,-.32],frontHand:[.6,1.02,-.52],backHand:[-.44,.44,-.86],shoulders:1.62,hips:.8},fly:{hip:[-.1,.44,-.1],chest:[.12,.82,.04],frontHand:[.66,1.06,.3],backHand:[-.62,1.22,-.1],shoulders:1.05,hips:.55},cheer:{hip:[-.03,.78,-.05],chest:[.02,1.26,0],frontHand:[.36,1.84,.26],backHand:[-.34,1.86,-.24],shoulders:.7,hips:.4}},Je=.4,to=-.42,Sr=.45,zr=.43,Ar=.3,Tr=.27,Io=.56,Ho=.1,Pr=new ct(.42,.74,.66),eo=.52,Cr=new es,zt=new k,De=new k;function ea(e,t,s,o,a,n){zt.subVectors(t,e);const i=dt.clamp(zt.length(),Math.abs(s-o)+.02,(s+o)*.992);zt.lengthSq()<1e-10&&zt.set(0,-1,0),zt.normalize(),t.copy(e).addScaledVector(zt,i);const r=(s*s-o*o+i*i)/(2*i),h=Math.sqrt(Math.max(s*s-r*r,0));De.copy(a).addScaledVector(zt,-a.dot(zt)),De.lengthSq()<1e-10&&De.set(zt.y,-zt.x,0),De.normalize(),n.copy(e).addScaledVector(zt,r).addScaledVector(De,h)}const Rr=[.35,.3,.88],Lr=[.5,.2,.84],Dr=[-.1,-.85,.15],Nr=[-.3,-.8,-.1];class _r{group=new Xt;hands=new k;fingertips=new k;backShoulder=new k;roll=new Xt;body=new Xt;board=new Xt;glass;suit;paint;art;trunk;vest;head;doll=new ar;fallen=0;arms;legs;hip=new k;chest=new k;frontHand=new k;backHand=new k;neck=new k;waist=new k;mid=new k;end=new k;root=new k;spine=new k;shoulderFront=new k;hipFront=new k;shoulderSide=new k;hipSide=new k;target=new k;pole=new k;bone=new k;tilt=new Yt;basis=new Yt;turn=new He;plumb=new k;ankles={front:new k,back:new k};eyes={yaw:0,pitch:0};held=0;facing=1;constructor(t,s=4){const o=qn(s),a=Gn(s);this.art=[o,a],this.glass=new ma({map:a,roughness:.38,clearcoat:1,clearcoatRoughness:.06,envMapIntensity:eo}),this.suit=new Zt({map:o,roughness:.42,envMapIntensity:eo}),this.paint=new Zt({vertexColors:!0,roughness:.45,envMapIntensity:eo});const n=(h,c=this.paint)=>{const l=new Z(h,c);return l.castShadow=!0,l.receiveShadow=!0,l};this.board.add(n(gr(),this.glass),n(xr(Je,to))),this.trunk=new _e(Oa,26,Ge.trunk,this.suit,.3),this.vest=new _e(ja,22,Ge.vest,this.suit,.3),this.head=n(qa("#f4f1e6","#ff4e0a"));const i=()=>({sleeve:new _e(Ua,24,Ge.arm,this.suit,.13),hand:n(Ga("#c48a63",.35))}),r=()=>({sleeve:new _e(Ba,30,Ge.leg,this.suit,.12),foot:n(Va("#14181f","#39414d"))});this.arms={front:i(),back:i()},this.legs={front:r(),back:r()},this.body.add(this.trunk.mesh,this.vest.mesh,this.head);for(const{sleeve:h,hand:c}of Object.values(this.arms))this.body.add(h.mesh,c);for(const{sleeve:h,foot:c}of Object.values(this.legs))this.body.add(h.mesh,c);this.roll.add(this.board,this.body),this.group.add(this.roll),this.group.scale.setScalar(t)}setSky(t){for(const s of[this.glass,this.suit,this.paint])s.envMap=t}showBody(t){const s=t==="all";for(const o of[this.trunk.mesh,this.vest.mesh,this.head])o.visible=s}update(t){for(const P of[this.glass,this.suit,this.paint])P.color.setRGB(1,1,1).lerp(Pr,t.shade),P.envMapIntensity=eo*(1-.55*t.shade);const{stand:s,tow:o,tuck:a,carveUp:n,carveDown:i,cheer:r,fly:h}=kr,{smoothstep:c,lerp:l}=dt,u=c(Math.abs(t.lean),.04,.85)*(1-.45*t.crouch*t.crouch);this.facing=t.facing;const d=t.tumble,m=1-Math.exp(-7*t.dt);this.eyes.yaw+=(t.gaze.yaw-this.eyes.yaw)*m,this.eyes.pitch+=(t.gaze.pitch-this.eyes.pitch)*m,this.held+=(t.drag-this.held)*(1-Math.exp(-9*t.dt)),this.seat(t);const p=t.lean*t.facing>0?n:i,f=1-t.towing,w=(P,_)=>{_(P(s),1),_(P(a),t.crouch*f),_(P(p),u*f),_(P(h),t.aloft*f),_(P(o),t.towing),_(P(r),t.cheering)},v=(P,_)=>{w(R=>R[P],(R,E)=>_.lerp(this.target.set(...R),E)),_.z*=t.facing},g=P=>{let _=0;return w(R=>R[P],(R,E)=>_=l(_,R,E)),_};v("hip",this.hip),v("chest",this.chest),v("frontHand",this.frontHand),v("backHand",this.backHand);const M=Math.sin(t.clock*13)*.01+Math.sin(t.clock*7.3)*.016;this.hip.y+=M,this.chest.y+=M*.5;const S=(1-.75*t.crouch)*f,T=Math.sin(t.clock*2.1)*.6+Math.sin(t.clock*3.7+1)*.4;this.frontHand.y+=(.06*T+Math.sin(t.clock*5.1)*.02)*S,this.backHand.y+=(-.07*T+Math.sin(t.clock*4.3+1)*.02)*S,this.backHand.x+=.05*T*S;const D=Math.sin(t.stroke)*t.drive;this.hip.y+=.07*D,this.hip.x-=.05*Math.cos(t.stroke)*t.drive,this.chest.y+=.09*D,this.chest.x+=.08*Math.cos(t.stroke)*t.drive,this.frontHand.y+=.24*D,this.backHand.y+=.2*D,this.hip.x-=.5*t.rail.stomp*f*(1-t.crouch),t.cheering>0&&(this.frontHand.x+=Math.sin(t.clock*8)*.1*t.cheering,this.backHand.x-=Math.sin(t.clock*8+.6)*.1*t.cheering,this.hip.y+=Math.abs(Math.sin(t.clock*4))*.03*t.cheering),this.group.updateWorldMatrix(!0,!1),this.plumb.set(0,1,0).applyQuaternion(this.turn.setFromRotationMatrix(this.basis.extractRotation(this.group.matrixWorld)).invert());const C=(.55-.3*Math.min(Math.abs(t.g)/2.5,1))*f*(1-t.aloft);for(const P of[this.hip,this.chest,this.frontHand]){const _=C*Math.max(P.y-.1,0);P.x+=this.plumb.x*_,P.z+=this.plumb.z*_}this.held>.01&&(this.roll.updateWorldMatrix(!0,!1),this.roll.worldToLocal(this.target.copy(t.wall)),this.backHand.lerp(this.target,this.held),this.chest.addScaledVector(this.pole.subVectors(this.target,this.chest).setX(0),.08*this.held)),this.ankles.front.set(Je,Ft(Je)+Ho,-.05*t.facing).applyMatrix4(this.tilt),this.ankles.back.set(to,Ft(to)+Ho,-.05*t.facing).applyMatrix4(this.tilt),d>0?this.fall(t):this.fallen=0;const U=(P,_)=>_.set(Math.sin(P),0,Math.cos(P)*t.facing),j=Ji(Math.PI/2-this.eyes.yaw,g("shoulders"),.42*f*(1-d));this.spine.subVectors(this.chest,this.hip).normalize(),U(g("hips")+.3*(j.shoulders-g("shoulders")),this.hipFront),U(j.shoulders,this.shoulderFront);for(const P of[this.hipFront,this.shoulderFront])P.addScaledVector(this.spine,-P.dot(this.spine)),P.lengthSq()<1e-6&&P.set(0,0,1),P.normalize();this.shoulderSide.crossVectors(this.spine,this.shoulderFront).multiplyScalar(t.facing<0?-1:1),this.hipSide.crossVectors(this.spine,this.hipFront).multiplyScalar(t.facing<0?-1:1),this.neck.copy(this.hip).addScaledVector(this.spine,Io),this.waist.lerpVectors(this.hip,this.neck,.5).addScaledVector(this.shoulderFront,.012-.075*t.crouch-.03*u),this.end.copy(this.hip).addScaledVector(this.spine,-.095),this.trunk.set(this.end,this.waist,this.neck,this.hipFront,this.shoulderFront),this.root.lerpVectors(this.hip,this.waist,.42),this.end.lerpVectors(this.waist,this.neck,.9),this.vest.set(this.root,this.waist,this.end,this.hipFront,this.shoulderFront),this.poseArm(this.arms.front,1,this.frontHand,Dr,t),this.poseArm(this.arms.back,-1,this.backHand,Nr,t),this.head.position.copy(this.neck).addScaledVector(this.spine,.045),this.head.position.y+=.02*(1-d);const B=Math.cos(this.eyes.pitch);this.pole.set(Math.sin(j.head)*B,Math.sin(this.eyes.pitch)+.25*t.cheering,Math.cos(j.head)*B*t.facing).normalize(),this.pole.lerp(this.shoulderFront,d*(1-.6*t.afloat)).normalize(),this.bone.set(0,1,0).lerp(this.spine,.35+.6*d*(1-t.afloat)),this.bone.z-=Math.sin(t.rail.incline)*.3*(1-d),Fo(this.head,this.bone,this.pole),this.poseLeg(this.legs.front,"front",Je,.082,Rr,.42,d),this.poseLeg(this.legs.back,"back",to,-.082,Lr,.05,d),this.group.updateMatrixWorld(!0),this.hands.addVectors(this.frontHand,this.backHand).multiplyScalar(.5),this.body.localToWorld(this.hands),this.arms.back.hand.localToWorld(this.fingertips.set(0,.15,0)),this.body.localToWorld(this.backShoulder.copy(this.hip).addScaledVector(this.spine,Io*.845).addScaledVector(this.shoulderSide,-.172))}seat(t){const s=1-t.tumble,o=1-t.aloft,{edge:a,incline:n,dig:i,stomp:r}=t.rail;this.roll.rotation.x=n*s,this.roll.position.y=-i*s*o,this.board.rotation.set((a-n)*s,0,(r*o+.22*t.aloft+.05*Math.cos(t.stroke)*t.drive)*s),this.board.position.set(0,-Math.sin(this.board.rotation.z)*.3,0),this.board.updateMatrix(),this.tilt.copy(this.board.matrix)}fall(t){const s={hip:this.hip,chest:this.chest,frontHand:this.frontHand,backHand:this.backHand,frontFoot:this.ankles.front,backFoot:this.ankles.back},o=t.facing<0?-1:1;this.fallen===0&&this.doll.start(s,o),this.fallen+=t.dt,this.doll.step(t.dt,t.afloat);for(const[r,h]of Object.entries(s))h.lerp(this.doll.at[r],dt.smoothstep(t.tumble,0,.35));const a=this.fallen,n=1-Math.exp(-1.15*a),i=t.afloat;this.board.position.set(-2.1*n,.9*Math.sin(Math.PI*Math.min(a/1.6,1))-.1*i+.05*i*Math.sin(1.9*a),-1.35*o*n),this.board.rotation.set(Math.PI*4*n*o+.09*i*Math.sin(1.6*a),(.7+Math.PI*2*n)*o*Math.min(a,1),-Math.PI*2*n+.05*i*Math.sin(2.1*a+1))}dispose(){Me(this.group);for(const t of this.art)t.dispose();this.group.removeFromParent()}mirrored([t,s,o]){return this.pole.set(t,s,o*this.facing).normalize()}poseArm({sleeve:t,hand:s},o,a,n,i){this.root.copy(this.hip).addScaledVector(this.spine,Io*.845).addScaledVector(this.shoulderSide,.172*o),this.end.copy(a),ea(this.root,this.end,Ar,Tr,this.mirrored(n),this.mid),a.copy(this.end),this.target.set(0,1,0).addScaledVector(this.shoulderFront,.4),t.set(this.root,this.mid,this.end,this.shoulderFront,this.target),this.bone.subVectors(this.end,this.mid).normalize(),s.position.copy(this.end),this.target.set(0,-1,0).addScaledVector(this.shoulderFront,.9*i.cheering+.2),Fo(s,this.bone,this.target),s.scale.x=o*this.facing>0?-1:1}poseLeg({sleeve:t,foot:s},o,a,n,i,r,h){this.root.copy(this.hip).addScaledVector(this.hipSide,n).addScaledVector(this.spine,.035),this.end.copy(this.ankles[o]),ea(this.root,this.end,Sr,zr,this.mirrored(i),this.mid),s.position.set(a,Ft(a)+.004,-.055*this.facing).applyMatrix4(this.tilt),s.quaternion.setFromEuler(Cr.set(0,this.facing<0?Math.PI-r:r,0)).premultiply(this.board.quaternion),h>0&&(this.bone.subVectors(this.mid,this.end).normalize(),this.target.crossVectors(this.bone,this.hipSide).addScaledVector(this.bone,-1.1),Fo(s,this.bone,this.target),s.position.copy(this.end).addScaledVector(this.bone,-Ho)),this.target.set(Math.sin(r),.1,Math.cos(r)*this.facing),t.set(this.root,this.mid,this.end,this.mirrored(i),this.target)}}const Bo=18;class Er{group=new Xt;rope;paint;hitch=new k;from=new k;to=new k;middle=new k;span=new k;stretch=new k(1,1,1);turn=new He;matrix=new Yt;constructor(t){this.paint=new ma({vertexColors:!0,roughness:.42,clearcoat:.7,clearcoatRoughness:.12,envMapIntensity:.7});const s=new Z(Mr(),this.paint);s.castShadow=!0,s.receiveShadow=!0,this.group.add(s),this.group.scale.setScalar(t),this.rope=new ts(new _t(.02,.02,1,7),new Zt({color:"#ffd84a",roughness:.7}),Bo),this.rope.frustumCulled=!1}setSky(t){this.paint.envMap=t}drawRope(t,s,o,a){this.group.updateMatrixWorld(!0),this.group.localToWorld(this.hitch.set(-1.56,.72,0));const n=(i,r)=>{r.lerpVectors(this.hitch,t,i),r.y-=Math.sin(Math.PI*i)*s;const h=o*i*Math.sin(i*9-a*15);return r.y+=h*.8,r.z+=h,r};n(0,this.from);for(let i=0;i<Bo;i+=1)n((i+1)/Bo,this.to),this.span.subVectors(this.to,this.from),this.stretch.y=this.span.length()*1.03,this.turn.setFromUnitVectors(wa.DEFAULT_UP,this.span.normalize()),this.middle.addVectors(this.from,this.to).multiplyScalar(.5),this.rope.setMatrixAt(i,this.matrix.compose(this.middle,this.turn,this.stretch)),this.from.copy(this.to);this.rope.instanceMatrix.needsUpdate=!0}dispose(){Me(this.group),Me(this.rope),this.group.removeFromParent(),this.rope.removeFromParent()}}const Uo=["chase","barrel","heli"],Qo=1.45,Oo=12,Fr=.08,Wr=3.2,Ir=.68*Qo,Hr=.05,Br=Math.PI/2,Ur=85;function Or(e){return e>0?.62*e-270:e-270-130*x(0,260,-e)+190*x(330,760,-e)}const jr=["yaw","back","side","up","ahead","lookSide","lookUp"];function oa(){return{yaw:0,back:12,side:0,up:5,ahead:10,lookSide:0,lookUp:0,fov:64}}function ve(e,t,s,o,a){e.yaw=t,e.back=s,e.side=o,e.up=a}function ge(e,t,s,o,a){e.ahead=t,e.lookSide=s,e.lookUp=o,e.fov=a}const qr={plume:"plumeL",fringe:"fringeL",impact:"impactL",rubble:"rubbleL"},Gr={plume:"plumeR",fringe:"fringeR",impact:"impactR",rubble:"rubbleR"};function G(e,t,s,o){return e+(t-e)*(1-Math.exp(-s*o))}function X(e){return(Math.random()-.5)*2*e}class Vr{controls={...gi};container;quality;events;renderer;scene=new zn;camera=new An(64,1,.2,7e3);noise;panorama;atmosphere;waveUniforms;ocean;leftLipMesh;rightLipMesh;coast;surfer;ski;spray;fan;trail;fingerTrail;wake;resizeObserver;handleContextLost;swell;weather;cameraMode;ride;wave;paused=!1;disposed=!1;lastFrame=0;clock=0;hudTimer=0;beyond=!0;outside=1;under=0;shake=0;tumble=0;cheer=0;towing=1;spitTimer=0;spitting=0;loaded=!1;mist=0;aloft=0;perch=0;shade=0;surge=0;drag=0;punch=0;lead=0;lift=0;slowFrames=0;resolutionScale=1;cutCamera=!0;lineUp=0;meshLead=0;frameTime=0;facing=1;facingGoal=1;pick=0;rig=oa();aim=oa();rider=new k;wall=new k;gaze={yaw:0,pitch:0};throwing={x:0,y:0,z:0,vx:0,vy:0,vz:0,power:0};skiAt={x:0,z:0,vx:0,vz:0,heading:0,relX:0,relZ:0,aim:1};ropeEnd=new k;budget={rail:0,ski:0,peak:0,plumeL:0,fringeL:0,impactL:0,rubbleL:0,plumeR:0,fringeR:0,impactR:0,rubbleR:0,wake:0,breath:0,spit:0,tip:0};drop={x:0,y:0,z:0,vx:0,vy:0,vz:0,life:1,size:1,grow:1,alpha:1,wet:0,gravity:0,drag:0};forward=new k;up=new k;right=new k;basis=new Yt;turn=new He;lookAt=new k;constructor(t){const{container:s,quality:o,session:a}=t;this.container=s,this.quality=o,this.events=t.events,this.swell=a?.swell??"nazare22",this.weather=a?.weather??"golden",this.cameraMode=a?.camera??"chase",this.ride=a?.ride??Ks(this.swell,t.waveSeed??1+Math.floor(Math.random()*9999)),this.wave=this.waveNow(),this.renderer=new Tn({antialias:o.antialias,powerPreference:"high-performance"}),this.renderer.toneMapping=Pn,this.renderer.shadowMap.enabled=o.shadows,this.renderer.shadowMap.type=Cn,this.renderer.domElement.className="game-canvas",this.renderer.domElement.setAttribute("aria-hidden","true"),this.handleContextLost=r=>{r.preventDefault(),!this.disposed&&(this.renderer.setAnimationLoop(null),At.stopAllLoops(),this.events.onContextLost?.())},this.renderer.domElement.addEventListener("webglcontextlost",this.handleContextLost),s.append(this.renderer.domElement);const n=Math.min(this.renderer.capabilities.getMaxAnisotropy(),o.tier==="low"?2:8);this.noise=On(n,o.tier==="low"?256:512),this.atmosphere=new Yn(this.scene,this.noise,this.weather,o.shadows?o.shadowMapSize:0);const i=this.atmosphere.uniforms;if(this.waveUniforms=Qn(),this.ocean=new n0(o,this.waveUniforms,i),this.leftLipMesh=Ns(-1,o,this.waveUniforms,i),this.rightLipMesh=Ns(1,o,this.waveUniforms,i),this.coast=new ci(o,i),this.surfer=new _r(Qo,n),this.ski=new Er(Qo),this.panorama=Ds(this.weather),this.surfer.setSky(this.panorama),this.ski.setSky(this.panorama),this.spray=new rr(Math.round(5200*o.particleScale),this.waveUniforms,i),this.fan=new ur(i),this.trail=new Eo(i),this.fingerTrail=new Eo(i,.3),this.wake=new Eo(i,2,60),this.scene.add(this.ocean.mesh,this.leftLipMesh,this.rightLipMesh,this.coast.group,this.surfer.group,this.ski.group,this.ski.rope,this.trail.mesh,this.fingerTrail.mesh,this.wake.mesh,this.fan.mesh,this.spray.mesh),this.towing=this.ride.phase==="tow"?1:0,this.lineUp=this.ride.phase==="riding"?1:0,this.facingGoal=this.ride.direction||1,this.ride.phase!=="tow"){const r=this.ride.direction||1;this.skiAt.x=this.ride.x-r*12,this.skiAt.z=this.ride.z+24,this.skiAt.vx=-r*6,this.skiAt.vz=15,this.skiAt.aim=r,this.skiAt.heading=r*2.5,this.ropeEnd.set(this.skiAt.x,Q(this.wave,this.skiAt.x,this.skiAt.z)+.3,this.skiAt.z-6)}this.resizeObserver=new ResizeObserver(()=>this.resize()),this.resizeObserver.observe(s),this.resize()}start(){At.startNazareAmbience(),this.emitHud(),this.renderer.setAnimationLoop(t=>{const s=t/1e3,o=this.lastFrame===0?1/60:s-this.lastFrame;this.lastFrame=s,this.watchFrameRate(o),this.frame(L(o,0,Hr))})}dispose(){this.disposed||(this.disposed=!0,this.renderer.setAnimationLoop(null),this.renderer.domElement.removeEventListener("webglcontextlost",this.handleContextLost),this.resizeObserver.disconnect(),this.ocean.dispose(),Me(this.leftLipMesh),Me(this.rightLipMesh),this.coast.dispose(),this.surfer.dispose(),this.ski.dispose(),this.spray.dispose(),this.fan.dispose(),this.trail.dispose(),this.fingerTrail.dispose(),this.wake.dispose(),this.atmosphere.dispose(),this.noise.dispose(),this.panorama.dispose(),this.scene.clear(),this.renderer.dispose(),this.renderer.forceContextLoss(),this.renderer.domElement.remove())}nextWave(){this.ride=Ks(this.swell,this.ride.waveSeed+1),this.wave=this.waveNow(),this.controls.release=!1,this.towing=1,this.tumble=0,this.cheer=0,this.under=0,this.shake=0,this.lineUp=0,this.facingGoal=1,this.pick=0,this.cutCamera=!0,this.skiAt.vx=0,this.skiAt.vz=0,this.skiAt.aim=1,this.trail.clear(),this.fingerTrail.clear(),this.wake.clear(),this.fan.clear(),this.spray.clear(),this.spitting=0,this.loaded=!1,this.mist=0,this.aloft=0,this.perch=0,this.shade=0,this.surge=0,this.drag=0,this.punch=0,this.lead=0,this.lift=0,this.emitHud()}dropIn(t=0){if(this.ride.phase!=="tow")return;this.controls.release=!0;const s=this.controls.steer;this.pick=t||(Math.abs(s)>.2?s<0?-1:1:0)}get phase(){return this.ride.phase}get settings(){return{swell:this.swell,weather:this.weather,camera:this.cameraMode}}setSwell(t){t!==this.swell&&(this.swell=t,this.nextWave())}setWeather(t){if(t!==this.weather){const s=this.panorama;this.panorama=Ds(t),this.surfer.setSky(this.panorama),this.ski.setSky(this.panorama),s.dispose()}this.weather=t,this.emitHud()}setCamera(t){this.cameraMode=t,this.cutCamera=!0,this.emitHud()}cycleCamera(){const t=Uo[(Uo.indexOf(this.cameraMode)+1)%Uo.length];this.setCamera(t??"chase")}setPaused(t){this.paused=t}exportSession(){return{swell:this.swell,weather:this.weather,camera:this.cameraMode,ride:this.ride}}waveNow(){return Qt(this.ride.t,ot[this.swell],this.ride.waveSeed)}frame(t){const s=this.paused?0:t;this.clock+=s,s>0&&this.simulate(s);const{ride:o,wave:a}=this;this.perch=G(this.perch,o.lipPlay==="floater"?1:0,6,s),this.rider.set(o.x,o.y+o.air+.045*a.amp*Se(a,o.x)*this.perch,o.z),Jn(this.waveUniforms,a),this.under=G(this.under,o.underwater?1:0,o.underwater?9:2.6,s),this.placeSurfer(s),this.placeSki(s),this.emitSpray(s),s>0&&this.spray.update(s);const n=o.phase==="drop"||o.phase==="riding"||o.phase==="tow",i=ot[this.swell].waveSpeed;s>0&&(this.trail.update(a,o.x,o.z,n&&o.air<.1?.35+.65*o.carveIntensity:0,i,s),this.fingerTrail.update(a,this.surfer.fingertips.x,this.surfer.fingertips.z,this.drag>.35?this.drag:0,i,s)),s>0&&this.wake.update(a,this.ski.group.position.x,this.ski.group.position.z,this.ski.group.visible?.9:0,i,s),this.placeCamera(t),this.meshLead=G(this.meshLead,o.phase==="tow"?0:12*o.direction,2,s),this.ocean.follow(o.x+this.meshLead,this.rider,o.phase==="wipeout"?0:1),s>0&&this.coast.update(Or(o.x),this.clock,this.weather==="glassy"?.1:this.weather==="storm"?1:.5);const{position:r}=this.camera,h=Math.max(this.under,x(-.15,.2,Q(a,r.x,r.z)-r.y));this.coast.group.visible=h<.5,this.atmosphere.update(this.weather,this.rider,h,this.clock,t),this.renderer.toneMappingExposure=this.atmosphere.exposure,this.renderer.render(this.scene,this.camera),At.updateNazareAudio({speedKmh:this.paused?0:o.speedKmh,carveIntensity:this.paused?0:o.carveIntensity,lipProximity:this.paused?.1:o.lipProximity,barrelDepth:o.inBarrel?o.wave.barrelDepth:0,towActive:o.phase==="tow"&&!this.paused,underwater:o.underwater}),this.hudTimer-=t,this.hudTimer<=0&&this.emitHud()}simulate(t){const{ride:s}=this;let o=1;s.inBarrel&&(o=y(1,.8,s.wave.barrelDepth)),s.phase==="wipeout"&&(o=y(.45,1,x(0,.6,s.phaseTime)));const a=t*o,n=Math.max(Math.ceil(a/vi),1);for(let i=0;i<n;i+=1)this.pick!==0&&this.ride.phase==="tow"?this.ride=Xs(this.ride,{...this.controls,steer:this.pick},a/n):this.ride=Xs(this.ride,this.controls,a/n),this.ride.events.length>0&&this.react(this.ride.events);this.controls.release=!1,this.pick=0,this.wave=this.waveNow()}react(t){for(const s of t){switch(s.type){case"release":At.playRopeRelease(),this.punch=4,this.skiAt.vz=3,this.ropeEnd.copy(this.surfer.hands);break;case"barrelExit":At.playBarrelBonus(),this.spitting=1.1,this.punch=9,this.mist=1;break;case"snap":this.railBurst(1.15),this.punch=Math.max(this.punch,3),this.shake=Math.max(this.shake,.35);break;case"carve":this.railBurst(1);break;case"bottomTurn":this.railBurst(.8),this.punch=Math.max(this.punch,5);break;case"cutback":this.railBurst(.95);break;case"roundhouse":this.railBurst(1.25),this.foamBurst(40),this.punch=Math.max(this.punch,5),this.shake=Math.max(this.shake,.4);break;case"floater":case"air":this.foamBurst(s.type==="floater"?46:28),this.punch=Math.max(this.punch,4),this.shake=Math.max(this.shake,.45);break;case"wipeout":At.playWipeoutSplash(),this.wipeoutBurst(),this.shake=1;break}if(this.events.onMoment(s),s.type==="wipeout"||s.type==="complete"){const o=$i(this.ride);o&&this.events.onRideEnd(o),this.emitHud()}}}orient(t,s,o,a,n,i,r,h=0){const c=Jt(this.wave,s,o),l=.2*ot[this.swell].waveSpeed,u=Math.max(this.ride.speed,6),d=Math.sin(a)*u,m=-Math.cos(a)*u-(this.ride.phase==="wipeout"?0:l);this.forward.set(d,y(c.gradX*d+c.gradZ*m,.55*this.ride.airSpeed,h),m).normalize(),this.up.set(c.nx,c.ny,c.nz).lerp(wa.DEFAULT_UP,y(n,1,h)),this.up.addScaledVector(this.forward,-this.up.dot(this.forward)).normalize(),this.right.crossVectors(this.forward,this.up),this.turn.setFromRotationMatrix(this.basis.makeBasis(this.forward,this.up,this.right)),t.quaternion.slerp(this.turn,i>=1e3?1:1-Math.exp(-i*r))}placeSurfer(t){const{ride:s}=this;this.towing=G(this.towing,s.phase==="tow"?1:0,5,t),this.tumble=G(this.tumble,s.phase==="wipeout"?1:0,9,t),this.cheer=G(this.cheer,s.phase==="complete"?1:0,3,t);const o=s.phase==="tow"?s.towAim<-.3?-1:1:s.direction||this.facingGoal;this.facingGoal=o,this.facing=this.cutCamera?o:G(this.facing,o,6,t),this.aloft=G(this.aloft,s.lipPlay==="air"||s.air>.25?1:0,9,t);const a=s.phase==="wipeout",n=a?x(1.3,2.9,s.phaseTime):0;this.surfer.group.position.copy(this.rider),a&&(this.surfer.group.position.y-=y(1.7,0,n)*x(0,.35,s.phaseTime)),this.orient(this.surfer.group,s.x,s.z,s.heading,a?y(.4,.85,n):.3,this.cutCamera?1e3:13,t,this.aloft);const i=this.cameraMode==="barrel"&&!a&&s.phase!=="complete";this.surfer.showBody(i?"arms":"all"),this.shade=G(this.shade,s.inBarrel?.75*s.wave.barrelDepth:0,4,t),this.reachForWall(t),this.gaze=Qi(s);const r=s.lean*s.direction<0?x(.5,1.6,Math.hypot(s.wave.gradX,s.wave.gradZ)):0;this.surfer.update({lean:s.lean,facing:this.facing,crouch:s.crouch,towing:this.towing,cheering:this.cheer,gaze:this.gaze,rail:tr(s.phase==="tow"?0:s.carveG,s.lean,s.turnLoad,r),g:s.carveG,drive:s.pumpDrive,stroke:s.pumpPhase,drag:this.drag,wall:this.wall,aloft:this.aloft,shade:this.shade,tumble:this.tumble,afloat:n,clock:this.clock,dt:t})}reachForWall(t){const{ride:s,wave:o,surfer:a}=this,n=s.direction;let i=0;if(s.phase==="riding"&&n!==0&&s.air===0){const r=s.wave,h=s.inBarrel&&this.controls.pump,c=s.inBarrel&&!h?x(.2,.6,r.barrelDepth):0,l=x(.9,2.2,s.carveG*n)*x(.3,.6,r.faceU);if(i=Math.max(c,.95*l),i>.01){const u=Math.max(Math.hypot(r.gradX,r.gradZ),1e-4),d=.85*r.gradX/u-.55*Math.sin(s.heading),m=.85*r.gradZ/u+.55*Math.cos(s.heading),p=er((f,w)=>Q(o,f,w),a.backShoulder,d,m,Ir);i*=p.hold,this.wall.set(p.x,p.y,p.z)}}this.drag=G(this.drag,i,8,t)}placeSki(t){const{ride:s,skiAt:o,ski:a,wave:n}=this,i=s.phase==="wipeout"&&s.phaseTime>1.3||s.phase==="complete"&&s.phaseTime>1;let r=!0,h=0,c=!1;if(s.phase==="tow"){const l=s.z-J(s.x),u=Math.acos(L((l-1.5)/Oo,0,1)),d=G(o.aim,s.towAim<-.3?-1:1,3,t);o.aim=d;const m=u*d,p=s.x+Oo*Math.sin(m),f=Math.max(s.z-Oo*Math.cos(m),J(p)+1)+.5*Math.sin(this.clock*.9);o.vx=9*d,o.x=this.cutCamera?p:G(o.x,p,6,t),o.z=this.cutCamera?f:G(o.z,f,6,t),o.heading=m*.85+.06*Math.cos(this.clock*.9),c=!0}else if(i){const l=this.facingGoal;a.group.visible||(o.relX=70*l,o.relZ=34,o.heading=-l*1.1),o.relX=G(o.relX,5*l,1.1,t),o.relZ=G(o.relZ,1.5,1.1,t),o.x=s.x+o.relX,o.z=s.z+o.relZ,o.heading=G(o.heading,-l*1.2,.8,t)}else if(s.phase==="wipeout"||s.phase==="complete")r=!1;else{const l=s.rideTime;o.vz=G(o.vz,15,1.4,t),o.x+=o.vx*t,o.z+=o.vz*t,o.heading=G(o.heading,o.aim*2.5,1.5,t),r=l<5,h=x(0,.35,l)*(1-x(.7,1.5,l)),c=l<1.5}a.group.visible=r,a.rope.visible=r&&c,r&&(a.group.position.set(o.x,Q(n,o.x,o.z)+.05,o.z),this.orient(a.group,o.x,o.z,o.heading,.35,this.cutCamera?1e3:8,t),c&&(s.phase==="tow"?(this.ropeEnd.copy(this.surfer.hands),a.drawRope(this.ropeEnd,.35+.18*Math.sin(this.clock*2.3),0,this.clock)):(this.ropeEnd.x+=o.vx*.8*t,this.ropeEnd.z+=(o.z-this.ropeEnd.z)*1.6*t,this.ropeEnd.y=G(this.ropeEnd.y,Q(n,this.ropeEnd.x,this.ropeEnd.z)+.3,5,t),a.drawRope(this.ropeEnd,.6,h,this.clock))))}quota(t,s,o){this.budget[t]+=s*this.quality.particleScale*o;const a=Math.floor(this.budget[t]);return this.budget[t]-=a,a}puff(t,s,o,a,n,i,r,h,c,l,u,d,m){const p=this.drop;p.x=t,p.y=s,p.z=o,p.vx=a,p.vy=n,p.vz=i,p.life=r,p.size=h,p.grow=c,p.alpha=l,p.wet=u,p.gravity=d,p.drag=m,this.spray.emit(p)}emitSpray(t){if(t===0)return;const{ride:s}=this,a=ot[this.swell].faceHeight/22;if(this.railSpray(t),this.drag>.3){const{fingertips:n}=this.surfer;for(let i=this.quota("tip",260*this.drag,t);i>0;i-=1){const r=.5+Math.random();this.puff(n.x+X(.08),n.y+X(.08),n.z+X(.08),.45*s.speed*Math.sin(s.heading)+2.6*r*s.wave.nx+X(.9),1.2+2*r*s.wave.ny+X(.7),2.4-2.6*r+X(.9),.28+Math.random()*.34,.1+Math.random()*.22,1.3,.85,Math.random()<.8?1:.2,9.8,.9)}}if(this.wallSpray(-1,t,a),this.wallSpray(1,t,a),this.peakPlume(t,a),this.ski.group.visible){const n=this.ski.group.position;this.forward.set(1,0,0).applyQuaternion(this.ski.group.quaternion);for(let i=this.quota("ski",95,t);i>0;i-=1){const r=3+Math.random()*4;this.puff(n.x-this.forward.x*4.4+X(.4),n.y+.15,n.z-this.forward.z*4.4+X(.4),-this.forward.x*r+X(.8),2.2+Math.random()*3.6,3-this.forward.z*r+X(.8),.35+Math.random()*.4,.3+Math.random()*.7,1.8,.5,Math.random()<.65?.9:.2,9,.6)}for(let i=this.quota("wake",60,t);i>0;i-=1){const r=Math.random()<.5?-1:1,h=1.4-Math.random()*2.6,c=2+Math.random()*2.4;this.puff(n.x+this.forward.x*h-this.forward.z*r*.85,n.y+.1,n.z+this.forward.z*h+this.forward.x*r*.85,-this.forward.z*r*c,.8+Math.random()*1.4,this.forward.x*r*c+2,.35+Math.random()*.35,.3+Math.random()*.5,1.8,.42,Math.random()<.6?.9:.2,9.8,.5)}}this.spit(t)}spit(t){const{ride:s,wave:o}=this,a=s.direction!==0&&s.phase==="riding"&&s.wave.pocket<2.2*o.hollow,n=o.section>.55;if(n&&!this.loaded&&a&&(this.spitting=Math.max(this.spitting,.95)),this.loaded=n,s.inBarrel){this.spitTimer-=t,this.spitTimer<=0&&(this.spitTimer=1.9+Math.random()*1.4,this.spitting=Math.max(this.spitting,.5));for(let h=this.quota("breath",34*s.wave.barrelDepth,t);h>0;h-=1)this.spitDrop(.45)}else this.spitTimer=.8;const i=this.spitting>0;if(i){this.spitting-=t;for(let h=this.quota("spit",760,t);h>0;h-=1)this.spitDrop(1)}const r=a&&this.cameraMode!=="heli"?x(0,.4,Math.max(s.wave.barrelDepth,this.mist)):0;this.mist=G(this.mist,i?.85*r:0,i?5:1.1,t)}wallSpray(t,s,o){const{wave:a}=this,n=ot[this.swell],i=ae(a,t,0),r=1-x(150,420,Math.abs(i-this.ride.x));if(r<=0)return;const h=t<0?qr:Gr,c=yt(a,$t(a)),l=a.wind*(this.weather==="storm"?1.35:this.weather==="glassy"?.7:1);for(let d=this.quota(h.plume,130*r*l,s);d>0;d-=1){const m=y(-60,n.hollow*2.3,Math.random()**.8);if(m<c)continue;const p=ae(a,t,m),f=ne(a,p,0);this.puff(p,f.y+Math.random(),f.z+X(1.5),X(2),3+Math.random()*5*o,(9+Math.random()*11)*l,1.2+Math.random()*1.6,1.4+Math.random()*3*o,2.8,.26,Math.random()<.3?.8:.1,3,.45)}if(c>0)return;const u=a.hollow*(1+.3*a.bowl);for(let d=this.quota(h.fringe,330*r,s);d>0;d-=1){const m=y(.1,1.25,Math.random())*u,p=ae(a,t,m);if(m>1.25*co(a,p))continue;const f=ne(a,p,.8+.2*Math.random());this.puff(p+X(.8),f.y+X(.9),f.z+X(.8),X(1.4)+t,X(1.6)-1,-(1+Math.random()*5),.5+Math.random()*.7,.5+Math.random()*1.2,1.6,.55,Math.random()<.55?.95:.15,9.8,.4)}for(let d=this.quota(h.impact,300*r,s);d>0;d-=1){const m=y(-34,.48*u,Math.sqrt(Math.random()));if(m<c)continue;const p=ae(a,t,m);if(m>.48*co(a,p))continue;const f=ne(a,p,1),w=.6+Math.random()*.8;this.puff(p,f.y+.4,f.z-Math.random()*3,X(2.5)-2*t,(4+7*Math.random())*w*o,-(2+6*Math.random()),.8+Math.random()*.9,(2+Math.random()*3.4)*o,1.5,.62,Math.random()<.3?.9:.12,9,.7)}for(let d=this.quota(h.rubble,200*r,s);d>0;d-=1){const m=-4-Math.random()**1.6*110;if(m<c)continue;const p=ae(a,t,m),f=J(p)-n.faceWidth*y(.12,1.35,Math.random());this.puff(p,Q(a,p,f)+.2,f,X(3),2.5+Math.random()*6*o,-1-Math.random()*6,.8+Math.random()*1.1,(2.4+Math.random()*4)*o,1.1,.62,Math.random()<.25?.8:.1,8,.6)}}peakPlume(t,s){const{wave:o}=this,a=$t(o),n=yt(o,a),i=x(16,2,n)*x(-150,-20,n);if(i<=0)return;const r=L(8-n,8,60);for(let h=this.quota("peak",150*i,t);h>0;h-=1){const c=a+X(r),l=J(c)-ot[this.swell].faceWidth*Math.random()*.9,u=.5+Math.random();this.puff(c,Q(o,c,l)+1,l,X(4),9*u*s,2+Math.random()*7,1.6+Math.random()*1.8,(3.5+Math.random()*5)*s,1.9,.42,Math.random()<.2?.7:.05,5,.6)}}railSpray(t){const{ride:s,throwing:o}=this,a=(s.phase==="drop"||s.phase==="riding")&&s.air<.1,n=L(s.speed/ot[this.swell].peelSpeed,0,1.35),i=Math.max(L((Math.abs(s.carveG)-.5)/1.9,0,1),s.lipTurn>0?1:0,this.surge);this.surge=Math.max(this.surge-2.6*t,0);const r=a?i*n:0;if(this.throwRail(r,o),this.fan.update(this.wave,o,t),!a&&s.phase!=="tow")return;const h=26*n;for(let c=this.quota("rail",h+820*r*r+120*r,t);c>0;c-=1)this.railDrop(r)}throwRail(t,s){const{ride:o,rider:a}=this,n=o.lean+.2*o.carveG>0?-1:1;this.right.set(0,0,1).applyQuaternion(this.surfer.group.quaternion),this.forward.set(1,0,0).applyQuaternion(this.surfer.group.quaternion),this.up.set(0,1,0).applyQuaternion(this.surfer.group.quaternion);const i=2.4+7.5*t,r=2.8+8.6*t,h=.3*o.speed;s.x=a.x-this.forward.x*1.15+this.right.x*n*.12,s.y=a.y-this.forward.y*1.15+this.right.y*n*.12+.04,s.z=a.z-this.forward.z*1.15+this.right.z*n*.12,s.vx=Math.sin(o.heading)*h+this.right.x*n*i+this.up.x*r,s.vy=this.right.y*n*i*.6+this.up.y*r+2.4*t,s.vz=-Math.cos(o.heading)*h+this.right.z*n*i+this.up.z*r+3,s.power=L(t*1.15,0,1)}railDrop(t){const{throwing:s}=this,o=.35+.85*Math.random()**.6,a=-Math.random()*1.1,n=Math.random()<.78?1:.15;this.puff(s.x+this.forward.x*a,s.y+this.forward.y*a,s.z+this.forward.z*a,s.vx*o+X(.7+1.1*t),s.vy*o+X(.7+1.1*t),s.vz*o+X(.7+1.1*t),.4+Math.random()*(.35+.5*t),(n>.5?.14:.3)+Math.random()*(.2+.75*t),1.5,.45+.45*t,n,9.8,.8)}railBurst(t){this.surge=Math.max(this.surge,t),this.throwRail(t,this.throwing);for(let s=0;s<26*t*this.quality.particleScale;s+=1)this.railDrop(t)}foamBurst(t){const{rider:s,ride:o}=this;for(let a=0;a<t*this.quality.particleScale;a+=1){const n=Math.random()*Math.PI*2,i=1.5+Math.random()*4;this.puff(s.x+Math.cos(n)*.7,s.y+.1,s.z+Math.sin(n)*.7,.4*o.speed*Math.sin(o.heading)+Math.cos(n)*i,2+Math.random()*5,Math.sin(n)*i+1.5,.5+Math.random()*.7,.4+Math.random()*1.3,1.7,.6,Math.random()<.55?1:.15,9.8,.7)}}spitDrop(t){const{wave:s,ride:o}=this,a=o.direction<0?-1:1,n=ot[this.swell].faceWidth,i=ae(s,a,Math.random()*7-1),r=J(i)-n*.38,h=Q(s,i,r),c=Math.max(ne(s,i,.6).y-h,2)*.5,l=Math.random()*Math.PI*2,u=c*(.35+.5*Math.random()),d=(3+5*Math.random())*t;this.puff(i,h+c+Math.sin(l)*u*.9,r+Math.cos(l)*u,a*(o.speed+16+(10+16*Math.random())*t),Math.cos(l)*d,-Math.sin(l)*d,.9+Math.random()*.8,.8+Math.random()*1.4,2.6,.12+.2*t,Math.random()<.45?.9:.12,.8,.55)}wipeoutBurst(){const{rider:t}=this;for(let s=0;s<130*this.quality.particleScale;s+=1){const o=Math.random()*Math.PI*2,a=2+Math.random()*8;this.puff(t.x+X(1.5),t.y+.3,t.z+X(1.5),Math.cos(o)*a,4+Math.random()*11,Math.sin(o)*a,.9+Math.random()*1.2,.8+Math.random()*2.8,1.6,.7,Math.random()<.4?1:.15,9.8,.5)}}aimCamera(){const{ride:t,aim:s}=this,o=ot[this.swell],a=L(t.speed/o.peelSpeed,0,1.6),{faceU:n,barrelDepth:i}=t.wave,r=t.direction||this.facingGoal,h=L(1.25-this.camera.aspect,0,.8);if(t.phase==="wipeout"){const w=x(1.3,3,t.phaseTime);ve(s,r*1.35,y(6.5,11,w),r*y(-2,5,w),y(1.2,5.2,w)),ge(s,2,0,y(.2,1.4,w),66);return}if(t.phase==="complete"){const w=Math.min(t.phaseTime*.1,.5);ve(s,r*y(1.2,.75,w*2),12,r*4,3.4+w*3),ge(s,10,0,3.4,64);return}const c=this.cameraMode==="heli";if(t.phase==="tow"){const w=x(1.5,5,t.t),v=.2*t.lean-.24*(1-h);if(c){ve(s,v,30,0,y(20,30,w)*(o.faceHeight/22)**.5),ge(s,48,0,0,60);return}ve(s,v,y(12.5,10,w),0,y(4.8,7.4,w)),ge(s,13,0,y(2.4,1.2,w)-4*h,66);return}const l=t.direction===0?0:y(.45,.9,x(0,.6,n));this.lineUp=t.phase==="riding"?G(this.lineUp,1,2.5,this.frameTime):Math.max(l,this.lineUp);const u=this.lineUp;if(c){const w=.5+.5*Math.sin(this.clock*.16-.9),v=20+o.faceHeight*1.05,g=y(y(.35,y(-2.1,-2.45,w),u),-1.98,x(.35,.8,i));ve(s,r*g,v*y(1,.62,i),0,o.faceHeight*y(y(.85,.62,w),.2,i)),ge(s,o.faceHeight*.55*(1-i),0,o.faceHeight*.1,52);return}const d=x(.15,.85,n),m=y(7.2,7.9,d)-1.4*i,p=y(2.6,4.1,d)*(1-.8*i)*(1-.85*h),f=Math.max(this.perch,.7*this.aloft);ve(s,r*y(.3,Br,u),m+2*f,r*(4.5*f-p*(1-f))*u,y(y(y(y(8.5,4.4,u),4.4,x(0,.3,n)),2.6,d),1.8,i)-1.2*f),ge(s,9,r*u*(y(-.4,3,d)-1.9*i-3.4*h*d*(1-i)),y(-3.4*(1-u)-.4,3.4,d)*(1-.4*i)+.8*i-4*h,58+15*x(.7,1.45,a)+4*t.rhythm*t.pumpDrive+9*i)}rideOnBoard(){const{ride:t,camera:s}=this;this.forward.set(1,0,0).applyQuaternion(this.surfer.group.quaternion),this.up.set(0,1,0).applyQuaternion(this.surfer.group.quaternion),s.position.copy(this.rider).addScaledVector(this.forward,.1).addScaledVector(this.up,1.75-.35*t.crouch),s.position.y=Math.max(s.position.y,Q(this.wave,s.position.x,s.position.z)+.75),this.lookAt.copy(this.rider).addScaledVector(this.forward,7).addScaledVector(this.up,1.1),t.phase!=="tow"&&(this.lookAt.x+=6*Math.sin(t.heading)),this.lookAt.y+=1.2+1.4*t.wave.barrelDepth}placeCamera(t){const{rig:s,aim:o,ride:a,wave:n,camera:i}=this;this.frameTime=t,this.aimCamera();const r=this.cameraMode==="barrel"&&(a.phase==="drop"||a.phase==="riding"||a.phase==="tow"),h=this.cutCamera;for(const g of jr)s[g]=h?o[g]:G(s[g],o[g],g==="yaw"?3.2:3.8,t);const c=L(1.25-i.aspect,0,.8),l=Math.min((r?84:o.fov)+c*24,94);s.fov=h?l:G(s.fov,l,3,t),this.punch=G(this.punch,0,2.2,t);const u=a.phase==="riding"||a.phase==="drop",d=u&&!a.inBarrel?L(.2*a.headingRate,-.26,.26):0;if(this.lead=h?d:G(this.lead,d,2.6,t),this.cutCamera=!1,r)this.rideOnBoard();else{const g=1+c*.35,M=Math.sin(s.yaw),S=Math.cos(s.yaw);i.position.set(this.rider.x+(-M*s.back+S*s.side)*g,this.rider.y+s.up*g,this.rider.z+(S*s.back+M*s.side)*g);const T=Math.sin(s.yaw+this.lead),D=Math.cos(s.yaw+this.lead);this.lookAt.set(this.rider.x+T*s.ahead+S*s.lookSide,this.rider.y+s.lookUp,this.rider.z-D*s.ahead+M*s.lookSide),this.cameraMode==="heli"?i.position.y=Math.max(i.position.y,Q(n,i.position.x,i.position.z)+6):this.keepInTheOpen(Math.abs(M),h),this.keepInSight(h,t)}if(this.under>.05&&a.underwater){const g=Q(n,i.position.x,i.position.z);i.position.y=y(i.position.y,g-1.6,this.under),this.lookAt.y=y(this.lookAt.y,g-1.2,this.under)}this.shake=G(this.shake,0,2.2,t);const p=((a.phase==="riding"||a.phase==="drop"?a.lipProximity**3*.14:0)+this.shake*.55)*(this.cameraMode==="heli"?.4:r?.35:1)*(this.paused?0:1),f=this.clock;i.position.x+=Math.sin(f*31)*p*.5,i.position.y+=(Math.sin(f*37+1)+Math.sin(f*53))*p*.4,this.lookAt.y+=Math.sin(f*29+2)*p*1.3,this.lookAt.z+=Math.sin(f*23)*p*1.3,i.up.set(0,1,0),i.lookAt(this.lookAt);const w=u?L(a.carveG,-3,3):0;i.rotateZ(r?-a.lean*.13-w*.035:(-a.lean*.035-w*.022)*(this.cameraMode==="heli"?.3:1));const v=Math.min(s.fov+this.punch,98);Math.abs(i.fov-v)>.01&&(i.fov=v,i.updateProjectionMatrix(),this.updateLens())}keepInSight(t,s){const{camera:o,wave:a,ride:n}=this,i=o.position;let r=0;if(n.wave.barrelDepth<.15&&n.phase!=="wipeout"){const h=this.rider.y+1.5;for(let c=0;c<=8;c+=1){const l=c/9.5,u=y(i.x,this.rider.x,l),d=y(i.z,this.rider.z,l);r=Math.max(r,(Q(a,u,d)+.5-y(i.y,h,l))/(1-l))}}r=Math.min(r,14),this.lift=t?r:G(this.lift,r,r>this.lift?7:1.8,s),i.y+=this.lift}keepInTheOpen(t,s){const{camera:o,wave:a,ride:n}=this,i=o.position;if((n.phase==="drop"||n.phase==="riding")&&n.direction!==0){const d=n.direction,m=x(.12,.5,n.wave.faceU),p=ae(a,d,Math.min(n.wave.pocket-y(1,5,m),y(1.2*a.hollow,1.5,n.phase==="drop"?m:1))),f=Math.max((p-i.x)*d,0);i.x+=d*f*x(.35,.85,t);const w=x(0,.14,n.wave.faceU);i.z=Math.min(i.z,J(i.x)+y(9,-.05*a.width,w))}const r=ne(a,i.x,1),h=J(i.x),c=(n.phase==="drop"||n.phase==="riding"?1:0)*x(.3,.7,Se(a,i.x))*(1-this.perch);if(c>0){const d=h-r.z,m=h-i.z,{crestDistance:p}=n.wave,f=this.beyond?p>d+.4:p>d+1.4;f!==this.beyond&&c>.5&&!s&&(this.mist=1,this.hudTimer=0),this.beyond=f,this.outside=s?Number(f):G(this.outside,Number(f),9,this.frameTime);const{outside:w}=this;i.z=h-y(m,y(Math.min(m,d-2.4),Math.max(m,d+3),w),c)}else this.beyond=!0,this.outside=1;const l=Q(a,i.x,i.z)+1.15;if(i.y=Math.max(i.y,l),this.perch>.5){i.y=Math.max(i.y,ne(a,i.x,0).y+2.6);return}const u=(h-i.z)/Math.max(h-r.z,.1);if(h-r.z>3&&u>0&&u<1.15){const d=ne(a,i.x,Math.min(u,1)).y-1.1;i.y>d&&(i.y=Math.max(d,l-.6))}}barView(){const{ride:t,wave:s}=this,o=$t(s),a=Math.max(-yt(s,o),0),n=.31*(1-Math.exp(-a/110)),i=(.5-n)/Ur,r=(u,d)=>L(.5+u*(n+d*i),0,1),h=Math.abs(t.x-o),c=a>0?t.wave.pocket>0?r(t.x<o?-1:1,t.wave.pocket):.5+(t.x-o)/Math.max(a,h,1)*n:r(t.x<o?-1:1,h),l=.85*s.hollow*i;return{foamFrom:.5-n,foamTo:.5+n,leftBarrel:.5-n-l,rightBarrel:.5+n,barrelWidth:l,surfer:c}}emitHud(){this.hudTimer=Fr;const{ride:t}=this,s=t.phase==="riding"||t.phase==="drop";this.events.onHud({phase:t.phase,swell:this.swell,weather:this.weather,camera:this.cameraMode,waveHeightM:t.wave.localFaceHeight,speedKmh:t.speedKmh,score:Math.round(t.score),multiplier:t.multiplier,direction:t.phase==="tow"?Math.abs(t.towAim)<.3?"peak":t.towAim<0?"left":"right":t.direction===0?"peak":t.direction<0?"left":"right",towSweetSpot:t.towSweetSpot,bar:this.barView(),inBarrel:t.inBarrel,barrelDepth:t.inBarrel?t.wave.barrelDepth:0,barrelRun:t.barrelRun,danger:s&&(t.foamExposure>.05||t.wave.pocket<1.5),drive:s?t.rhythm:0,mist:this.mist,waveName:t.t<Wr?ui(t.waveSeed):null})}resize(){const t=Math.max(this.container.clientWidth,1),s=Math.max(this.container.clientHeight,1);this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,this.quality.maxDpr)*this.resolutionScale),this.renderer.setSize(t,s,!1),this.camera.aspect=t/s,this.camera.updateProjectionMatrix(),this.updateLens()}updateLens(){const t=this.renderer.domElement.height;this.spray.setLens(t/(2*Math.tan(this.camera.fov*Math.PI/360)),t*(this.quality.tier==="low"?.24:.38))}watchFrameRate(t){this.paused||t>.25||this.resolutionScale<=.6||(this.slowFrames=Math.max(this.slowFrames+(t>1/26?1:-1.5),0),!(this.slowFrames<75)&&(this.slowFrames=0,this.resolutionScale*=.84,this.resize()))}}const Kr={desktop:[{keys:["A","D","←","→"],action:"Turn left / right. On the rope: pick your wall"},{keys:["Space","W"],action:"Drop in"},{keys:["W","↑"],action:"Lean forward: down the face, faster. On the lip: float it"},{keys:["S","↓"],action:"Lean back: climb to the lip, stall for the barrel"},{keys:["Shift"],action:"Pump rail to rail for speed. Off the lip: air. In the barrel: grab the rail"},{keys:["C"],action:"Camera: chase, barrel, heli"},{keys:["R"],action:"Next wave"}],mobile:[{keys:["Left stick"],action:"Left and right turn, up drops, down climbs"},{keys:["Drop In"],action:"Let go of the rope"},{keys:["Pump"],action:"Hold for speed. Off the lip: air. In the barrel: grab the rail"},{keys:["Cam"],action:"Change camera"},{keys:["New"],action:"Skip to the next wave"}],tip:"The peak breaks both ways: left runs at the lighthouse, right down the open wall. Turn hard at the bottom and the wave slings you back up. When the lip throws over you, you tuck by yourself."},sa={golden:{label:"Golden",next:"storm"},storm:{label:"Storm",next:"glassy"},glassy:{label:"Glassy",next:"golden"}},Xr={chase:"Chase",barrel:"Barrel",heli:"Heli"},$r={whitewater:"Caught by the whitewater",closeout:"The tube closed on you"},Zr={wipeout:1500,complete:1100},Yr=1500,Qr=.7,Jr={phase:"tow",swell:"nazare22",weather:"golden",camera:"chase",waveHeightM:0,speedKmh:0,score:0,multiplier:1,direction:"peak",towSweetSpot:0,bar:{foamFrom:.5,foamTo:.5,leftBarrel:.4,rightBarrel:.5,barrelWidth:.1,surfer:.5},inBarrel:!1,barrelDepth:0,barrelRun:0,danger:!1,drive:0,mist:0,waveName:null};function th(e){switch(e.type){case"release":return!e.auto&&e.sweetSpot>.85?{text:"Perfect drop",bonus:0,tone:"gold"}:null;case"bottomTurn":return{text:"Bottom turn",bonus:e.bonus,tone:"azure"};case"snap":return{text:"Off the lip",bonus:e.bonus,tone:"azure"};case"carve":return{text:"Power carve",bonus:e.bonus,tone:"azure"};case"cutback":return{text:"Cutback",bonus:e.bonus,tone:"azure"};case"roundhouse":return{text:"Roundhouse",bonus:e.bonus,tone:"gold"};case"floater":return{text:"Floater",bonus:e.bonus,tone:"seafoam"};case"air":return{text:"Air",bonus:e.bonus,tone:"gold"};case"barrelExit":return{text:`${e.seconds.toFixed(1)}s barrel`,bonus:e.bonus,tone:"gold"};case"barrelEnter":case"wipeout":case"complete":return null}}const Jo=new Intl.NumberFormat("en-US");function uh(e){const{quality:t,progress:s,onUpdateProgress:o}=e,a=K.useMemo(()=>on(),[]),n=K.useRef(null),i=K.useRef(null),r=K.useRef(null),h=K.useRef(!1),c=K.useRef(()=>{}),l=K.useRef(null),u=K.useRef(0),[d,m]=K.useState(Jr),[p,f]=K.useState(null),[w,v]=K.useState(null),[g,M]=K.useState(0),S=K.useRef({progress:s,onUpdateProgress:o});K.useEffect(()=>{S.current={progress:s,onUpdateProgress:o}});const T=K.useCallback(()=>{l.current!==null&&window.clearTimeout(l.current),l.current=null,v(null)},[]),D=K.useCallback(A=>{const F=S.current.progress.nazare,V=Math.round(A.peakWaveM*10)/10,at=(A.outcome==="complete"||A.cause!=="closeout")&&A.bestBarrelSec>=.5?Math.round(A.bestBarrelSec*10)/10:0,mt=A.outcome==="complete"||A.distanceM>=35,rt={summary:A,bestScore:A.score>F.bestScore,bestWave:mt&&V>F.biggestWaveM,bestBarrel:at>=.5&&at>F.longestBarrelSec};S.current.onUpdateProgress(H=>({...H,nazare:{biggestWaveM:mt?Math.max(H.nazare.biggestWaveM,V):H.nazare.biggestWaveM,bestScore:Math.max(H.nazare.bestScore,A.score),longestBarrelSec:Math.max(H.nazare.longestBarrelSec,at),wavesRidden:H.nazare.wavesRidden+1}})),l.current!==null&&window.clearTimeout(l.current),l.current=window.setTimeout(()=>v(rt),Zr[A.outcome])},[]);K.useEffect(()=>{const A=n.current;if(!A)return;const F=new Vr({container:A,quality:t,session:r.current,events:{onHud:m,onMoment:V=>{const st=th(V);st&&(u.current+=1,f({...st,id:u.current}))},onRideEnd:D,onContextLost:()=>M(V=>V+1)}});return i.current=F,F.setPaused(h.current),F.start(),()=>{r.current=F.exportSession(),i.current=null,F.dispose()}},[t,g,D]),K.useEffect(()=>()=>{l.current!==null&&window.clearTimeout(l.current)},[]),K.useEffect(()=>{if(!p)return;const A=window.setTimeout(()=>f(null),Yr);return()=>window.clearTimeout(A)},[p]);const C=K.useCallback(()=>{At.unlock(),T(),f(null),i.current?.nextWave()},[T]),U=K.useCallback((A=0)=>{At.unlock(),i.current?.dropIn(A)},[]),j=K.useCallback(()=>{const A=i.current;if(!A)return;At.playUiTap();const F=Ro[(Ro.indexOf(A.settings.swell)+1)%Ro.length];T(),A.setSwell(F??"nazare22")},[T]),B=K.useCallback(()=>{const A=i.current;A&&(At.playUiTap(),A.setWeather(sa[A.settings.weather].next))},[]),P=K.useCallback(()=>{At.playUiTap(),i.current?.cycleCamera()},[]);K.useEffect(()=>{const A=new Set,F=(...H)=>H.some(kt=>A.has(kt))?1:0,V=()=>{const H=i.current?.controls;H&&(H.steer=F("KeyD","ArrowRight")-F("KeyA","ArrowLeft"),H.trim=F("KeyW","ArrowUp")-F("KeyS","ArrowDown"),H.pump=F("ShiftLeft","ShiftRight")===1)},st=()=>{A.size!==0&&(A.clear(),V())};c.current=st;const at=H=>{const kt=i.current;if(!kt||h.current||H.ctrlKey||H.metaKey||H.altKey)return;const{target:ut}=H;if(ut instanceof HTMLElement&&ut.closest("button, a, input, dialog")!==null&&(H.code==="Space"||H.code==="Enter"))return;const wt=!H.repeat;switch(H.code){case"KeyW":case"ArrowUp":A.add(H.code),V(),wt&&kt.phase==="tow"&&U();break;case"KeyA":case"ArrowLeft":case"KeyD":case"ArrowRight":case"KeyS":case"ArrowDown":case"ShiftLeft":case"ShiftRight":A.add(H.code),V();break;case"Space":if(!wt)break;kt.phase==="tow"?U():(kt.phase==="wipeout"||kt.phase==="complete")&&C();break;case"KeyR":wt&&C();break;case"KeyC":wt&&P();break;default:return}H.preventDefault()},mt=H=>{A.delete(H.code)&&V()},rt=()=>{document.hidden&&st()};return window.addEventListener("keydown",at),window.addEventListener("keyup",mt),window.addEventListener("blur",st),document.addEventListener("visibilitychange",rt),()=>{window.removeEventListener("keydown",at),window.removeEventListener("keyup",mt),window.removeEventListener("blur",st),document.removeEventListener("visibilitychange",rt)}},[P,U,C]);const _=K.useCallback(A=>{h.current=A,A&&c.current();const F=i.current;F&&(F.setPaused(A),A&&Object.assign(F.controls,{steer:0,trim:0,pump:!1}))},[]),R=d.phase==="tow",E=d.phase==="drop"||d.phase==="riding",W=d.phase==="wipeout"||d.phase==="complete",O=d.towSweetSpot>Qr,$=d.weather==="golden"?b.jsx(rn,{size:14}):d.weather==="storm"?b.jsx(_n,{size:14}):b.jsx(hn,{size:14});return b.jsxs(sn,{game:"nazare",className:`nz${t.tier==="low"?" is-lowfx":""}`,children:[b.jsx("div",{ref:n,className:"nz-view"}),b.jsx("div",{className:"hud-vignette","aria-hidden":"true"}),b.jsx(ah,{depth:d.barrelDepth,soaked:d.phase==="wipeout"}),b.jsx("div",{className:"nz-mist",style:{opacity:d.mist.toFixed(2)},"aria-hidden":"true"}),b.jsxs(an,{game:"nazare",qualityTier:e.qualityTier,onChangeQuality:e.onChangeQuality,muted:e.muted,onToggleMute:e.onToggleMute,onGoHome:e.onGoHome,onSwitchGame:e.onSwitchGame,controls:Kr,onHelpOpenChange:_,children:[b.jsx(Mo,{icon:b.jsx(nn,{size:14}),label:"Swell",value:ot[d.swell].label,tone:"seafoam",onClick:j,title:"Change the swell (starts a new wave)"}),b.jsx(Mo,{icon:$,label:"Sky",value:sa[d.weather].label,tone:"gold",onClick:B,title:"Change the weather"}),b.jsx(Mo,{icon:b.jsx(As,{size:14}),label:"Cam",value:Xr[d.camera],onClick:P,title:"Change camera (C)"})]}),b.jsxs("div",{className:"hud-top-center nz-strip","data-barrel":d.inBarrel?"":void 0,children:[b.jsx(jo,{label:"Wave",value:d.waveHeightM.toFixed(1),unit:"m"}),b.jsx(jo,{label:"Speed",value:String(Math.round(d.speedKmh)),unit:"km/h"}),b.jsx(eh,{direction:d.direction}),b.jsx(jo,{label:d.multiplier>1.05?`Score ×${d.multiplier.toFixed(1)}`:"Score",value:Jo.format(d.score)})]}),d.inBarrel&&b.jsxs("div",{className:"nz-tube",role:"timer","aria-label":"Time in the barrel",children:[b.jsx("span",{className:"nz-tube__time mono",children:d.barrelRun.toFixed(1)}),b.jsx("span",{className:"nz-tube__label",children:"Barrel"})]}),R&&d.waveName&&!p&&b.jsx("p",{className:"nz-wave",children:d.waveName},d.waveName),p&&!d.inBarrel&&!w&&b.jsxs("p",{className:"nz-moment","data-tone":p.tone,children:[p.text,p.bonus>0&&b.jsxs("span",{className:"nz-moment__bonus mono",children:["+",Jo.format(p.bonus)]})]},p.id),!W&&b.jsxs("div",{className:"hud-bottom-center nz-deck",children:[R&&b.jsx(oh,{aim:d.direction,hot:O,touch:a,onDrop:U}),b.jsx(sh,{hud:d})]}),w&&W&&b.jsx(nh,{card:w,touch:a,onNext:C}),b.jsx(cn,{visible:a,left:W?null:b.jsx(un,{size:128,label:"Carve",onChange:(A,F)=>{const V=i.current?.controls;V&&(V.steer=A,V.trim=F)}}),right:b.jsxs("div",{className:"nz-pad",children:[b.jsxs("div",{className:"nz-pad__row",children:[b.jsx(Ts,{label:"Cam",icon:b.jsx(As,{size:17}),onPress:P}),b.jsx(Ts,{label:"New",icon:b.jsx(Fn,{size:17}),onPress:C})]}),R?b.jsx(ko,{label:d.towSweetSpot>.7?"Drop Now":"Drop In",size:"lg",variant:"accent",icon:b.jsx(Ln,{size:20,strokeWidth:2.6}),onChange:A=>A&&U()},"drop"):E?b.jsx(ko,{label:d.inBarrel?"Grab Rail":"Pump",size:"lg",icon:b.jsx(ln,{size:18,strokeWidth:2.4}),onChange:A=>{i.current&&(i.current.controls.pump=A)}},"pump"):b.jsx(ko,{label:"Next Wave",size:"lg",variant:"accent",onChange:A=>A&&C()},"next")]})})]})}function jo({label:e,value:t,unit:s}){return b.jsxs("div",{className:"hud-stat nz-stat",children:[b.jsx("span",{className:"hud-stat__label",children:e}),b.jsxs("span",{className:"hud-stat__value",children:[t,s&&b.jsx("span",{className:"hud-stat__unit",children:s})]})]})}function eh({direction:e}){return b.jsxs("div",{className:"nz-dir","data-direction":e,children:[e==="left"&&b.jsx(va,{size:15,strokeWidth:3,"aria-hidden":"true"}),b.jsx("span",{children:e}),e==="right"&&b.jsx(aa,{size:15,strokeWidth:3,"aria-hidden":"true"})]})}function oh({aim:e,hot:t,touch:s,onDrop:o}){return b.jsxs("div",{className:"nz-drop","data-hot":t?"":void 0,children:[b.jsxs("button",{type:"button",className:"nz-drop__side","data-on":e==="left"?"":void 0,"aria-label":"Drop in to the left",onClick:()=>o(-1),children:[b.jsx(va,{size:18,strokeWidth:2.8,"aria-hidden":"true"})," Left"]}),s?b.jsx("span",{className:"nz-drop__or","aria-hidden":"true",children:"or"}):b.jsxs("button",{type:"button",className:"nz-drop__go",onClick:()=>o(),children:["Drop In ",b.jsx("kbd",{className:"kbd",children:"Space"})]}),b.jsxs("button",{type:"button",className:"nz-drop__side","data-on":e==="right"?"":void 0,"aria-label":"Drop in to the right",onClick:()=>o(1),children:["Right ",b.jsx(aa,{size:18,strokeWidth:2.8,"aria-hidden":"true"})]})]})}const oo=e=>`${(e*100).toFixed(1)}%`;function sh({hud:e}){const{bar:t}=e,s=o=>({left:oo(o),width:oo(t.barrelWidth)});return b.jsxs("div",{className:"nz-peak","data-in":e.inBarrel?"":void 0,"data-danger":e.danger?"":void 0,role:"img","aria-label":"Your place on the wave: whitewater in the middle, a barrel on each side",children:[b.jsx("span",{className:"nz-peak__pocket","data-side":"left",style:s(t.leftBarrel)}),b.jsx("span",{className:"nz-peak__pocket","data-side":"right",style:s(t.rightBarrel)}),b.jsx("span",{className:"nz-peak__foam",style:{left:oo(t.foamFrom),width:oo(t.foamTo-t.foamFrom)}}),b.jsx("span",{className:"nz-peak__rail",style:{"--at":t.surfer.toFixed(3)},children:b.jsx("span",{className:"nz-peak__marker"})}),b.jsx("span",{className:"nz-peak__drive","data-on":e.drive>.08?"":void 0,style:{"--drive":e.drive.toFixed(2)}})]})}function ah({depth:e,soaked:t}){return b.jsx("div",{className:"nz-lens","data-soaked":t?"":void 0,style:{opacity:t?1:Math.min(e*1.1,1)},"aria-hidden":"true"})}function nh({card:e,touch:t,onNext:s}){const{summary:o}=e,a=o.outcome==="wipeout",n=a&&o.cause?$r[o.cause]:o.exit==="kickout"?"Clean kick-out":"You made the wave",i=e.bestScore||e.bestWave||e.bestBarrel;return b.jsxs("section",{className:"nz-card glass","aria-label":"Wave summary","aria-live":"polite","data-outcome":o.outcome,onClick:t?s:void 0,children:[b.jsxs("header",{className:"nz-card__head",children:[b.jsxs("div",{children:[b.jsx("p",{className:"eyebrow",children:a?"Wipeout":"Praia do Norte"}),b.jsx("h2",{className:"nz-card__title",children:n})]}),i&&b.jsxs("span",{className:"nz-card__record",children:[b.jsx(In,{size:13,strokeWidth:2.6,"aria-hidden":"true"})," New record"]})]}),b.jsxs("p",{className:"nz-card__score","data-best":e.bestScore?"":void 0,children:[Jo.format(o.score),b.jsx("span",{children:"points"})]}),b.jsxs("dl",{className:"nz-card__grid",children:[b.jsx(so,{label:"Peak wave",value:o.peakWaveM.toFixed(1),unit:"m",best:e.bestWave}),b.jsx(so,{label:"Direction",value:o.side==="left"?"← Left":"Right →"}),b.jsx(so,{label:"Top speed",value:String(Math.round(o.topSpeedKmh)),unit:"km/h"}),b.jsx(so,{label:"Best barrel",value:o.bestBarrelSec.toFixed(1),unit:"s",best:e.bestBarrel})]}),!t&&b.jsxs("button",{type:"button",className:"btn btn--cta nz-card__next",onClick:s,children:["Next Wave ",b.jsx("kbd",{className:"kbd",children:"Space"})]})]})}function so({label:e,value:t,unit:s,best:o}){return b.jsxs("div",{className:"nz-figure","data-best":o?"":void 0,children:[b.jsx("dt",{children:e}),b.jsxs("dd",{className:"mono",children:[t,s&&b.jsx("small",{children:s})]})]})}export{uh as NazareGame,uh as default};
