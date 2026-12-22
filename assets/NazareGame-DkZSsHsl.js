import{c as Ae,s as kt,r as I,i as Pn,j as x,a as Rn,b as Ln,H as Je,W as _n,A as Cs}from"./index-SvzhdsrN.js";import{m as As,S as Dn,a as Nn,C as Uo,T as En,b as Go,c as to,Z as Wn,V as Fn}from"./BufferGeometryUtils--XKEW-u9.js";import{a5 as Ts,a8 as Ps,R as Se,aa as go,a9 as In,V as S,a as ht,_ as it,H as Hn,aq as Bn,C as Rs,S as Ls,ar as On,c as V,e as rt,n as ue,I as jn,X as qn,J as Un,as as Gn,o as ut,at as _s,D as Ut,g as dt,d as ct,G as Bt,j as jt,z as Ds,a4 as ko,a3 as Ns,Q as Ue,E as Es,M as de,P as vo,au as Vn,af as Vo,F as mt,av as Kn,ai as So,aw as Ws,b as zt,i as ce,ag as Fs,B as He,f as lt,ax as Ko,ac as ze,ah as Xn,h as Zn,aj as $n,l as Is,a2 as Hs,Z as Yn,am as Qn,ao as Jn,A as t0,ap as e0}from"./three-y2s6-T3a.js";import"./react-BpaniaUk.js";/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const o0=[["path",{d:"M12 5v14",key:"s699le"}],["path",{d:"m19 12-7 7-7-7",key:"1idqje"}]],s0=Ae("arrow-down",o0);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const n0=[["path",{d:"m12 19-7-7 7-7",key:"1l729n"}],["path",{d:"M19 12H5",key:"x3x0zl"}]],Bs=Ae("arrow-left",n0);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const a0=[["path",{d:"M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973",key:"1cez44"}],["path",{d:"m13 12-3 5h4l-3 5",key:"1t22er"}]],i0=Ae("cloud-lightning",a0);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const r0=[["path",{d:"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8",key:"1357e3"}],["path",{d:"M3 3v5h5",key:"1xhq8a"}]],c0=Ae("rotate-ccw",r0);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const l0=[["path",{d:"M6 9H4.5a2.5 2.5 0 0 1 0-5H6",key:"17hqa7"}],["path",{d:"M18 9h1.5a2.5 2.5 0 0 0 0-5H18",key:"lmptdp"}],["path",{d:"M4 22h16",key:"57wxv0"}],["path",{d:"M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22",key:"1nw9bq"}],["path",{d:"M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22",key:"1np0yb"}],["path",{d:"M18 2H6v7a6 6 0 0 0 12 0V2Z",key:"u46fv3"}]],h0=Ae("trophy",l0);function fe(o){let t=o>>>0;return()=>{t=t+1831565813>>>0;let s=t;return s=Math.imul(s^s>>>15,s|1),s^=s+Math.imul(s^s>>>7,s|61),((s^s>>>14)>>>0)/4294967296}}function xo(o,t){return Float32Array.from({length:o*o},t)}function u0(o,t,s,e){const n=Math.floor(s),a=Math.floor(e),r=s-n,i=e-a,c=r*r*r*(r*(r*6-15)+10),h=i*i*i*(i*(i*6-15)+10),l=(m,f)=>o[f%t*t+m%t]??0,u=l(n,a)*(1-c)+l(n+1,a)*c,d=l(n,a+1)*(1-c)+l(n+1,a+1)*c;return u*(1-h)+d*h}function Xo(o,t,s,e){const n=new Float32Array(o*o);let a=1;for(let r=0;r<s;r+=1){const i=t*2**r,c=xo(i,e);for(let h=0;h<o;h+=1)for(let l=0;l<o;l+=1){const u=h*o+l;n[u]=(n[u]??0)+a*u0(c,i,l/o*i,h/o*i)}a*=.52}return d0(n)}function Zo(o,t,s){const e=xo(t,s),n=xo(t,s),a=new Float32Array(o*o);for(let r=0;r<o;r+=1)for(let i=0;i<o;i+=1){const c=i/o*t,h=r/o*t;let l=81,u=81;for(let d=-1;d<=1;d+=1)for(let m=-1;m<=1;m+=1){const f=Math.floor(c)+m,p=Math.floor(h)+d,w=(p+t)%t*t+(f+t)%t,g=f+(e[w]??0)-c,v=p+(n[w]??0)-h,b=g*g+v*v;b<l?(u=l,l=b):b<u&&(u=b)}a[r*o+i]=1-Math.min((Math.sqrt(u)-Math.sqrt(l))*2.4,1)}return a}function d0(o){let t=1/0,s=-1/0;for(const e of o)t=Math.min(t,e),s=Math.max(s,e);return o.map(e=>(e-t)/(s-t))}const $o=new Map;function f0(o){const t=$o.get(o);if(t)return t;const s=fe(1911),e=Xo(o,4,6,s),n=Xo(o,10,5,s),a=Zo(o,12,s),r=Zo(o,27,s),i=new Uint8Array(o*o*4),c=o/64,h=l=>(l+o)%o;for(let l=0;l<o;l+=1)for(let u=0;u<o;u+=1){const d=l*o+u,m=(n[l*o+h(u+1)]??0)-(n[l*o+h(u-1)]??0),f=(n[h(l+1)*o+u]??0)-(n[h(l-1)*o+u]??0),p=(a[d]??0)*.62+(r[d]??0)*.38;i[d*4]=Math.round((e[d]??0)*255),i[d*4+1]=Math.round(Math.min(Math.max(.5+m*c,0),1)*255),i[d*4+2]=Math.round(Math.min(Math.max(.5+f*c,0),1)*255),i[d*4+3]=Math.round(p*255)}return $o.set(o,i),i}function p0(o,t){const s=f0(t),e=new Ts(s,t,t,Ps);return e.wrapS=Se,e.wrapT=Se,e.magFilter=go,e.minFilter=In,e.generateMipmaps=!0,e.anisotropy=o,e.needsUpdate=!0,e}const Le={leg:[.004,.504,.496,.996],arm:[.504,.504,.996,.996],trunk:[.004,.004,.496,.496],vest:[.504,.004,.996,.496]};function Os(o,t,s,e){const n=document.createElement("canvas");n.width=o,n.height=t;const a=n.getContext("2d");if(!a)throw new Error("gear: 2D canvas is unavailable");s(a);const r=new Rs(n);return r.colorSpace=Ls,r.anisotropy=e,r}const eo="#1a1e27",m0="#24304a",oo="#1d4fae";function w0(o){return Os(1024,1024,e=>{const n=(i,c="rgba(150,170,205,0.5)",h=2.5)=>{e.strokeStyle=c,e.lineWidth=h,e.beginPath(),i.forEach(([l,u],d)=>d?e.lineTo(l,u):e.moveTo(l,u)),e.stroke()},a=(i,c,h)=>{e.save(),e.beginPath(),e.rect(i,c,512,512),e.clip(),e.translate(i,c),h(),e.restore()};a(0,0,()=>{e.fillStyle=eo,e.fillRect(0,0,512,512);for(const i of[512*.25,512*.75]){e.fillStyle=oo,e.beginPath(),e.moveTo(i-26,512),e.bezierCurveTo(i-34,512*.7,i-14,512*.5,i-18,512*.12),e.lineTo(i+18,512*.12),e.bezierCurveTo(i+14,512*.5,i+34,512*.7,i+26,512),e.fill();for(const c of[-1,1])n([[i+c*26,512],[i+c*27,512*.76],[i+c*18,512*.5],[i+c*18,512*.12]])}e.fillStyle="#0d1016",e.beginPath(),e.ellipse(512/2,512*.505,62,58,0,0,Math.PI*2),e.fill();for(let i=-4;i<=4;i+=1)n([[512/2-50,512*.505+i*11],[512/2+50,512*.505+i*11]],"rgba(120,135,165,0.45)",3);e.fillStyle="#0d1016",e.fillRect(0,512*.05,512,10)}),a(512,0,()=>{e.fillStyle=eo,e.fillRect(0,0,512,512),e.fillStyle=oo,e.beginPath(),e.moveTo(0,512),e.lineTo(0,512*.58),e.quadraticCurveTo(512/2,512*.44,512,512*.58),e.lineTo(512,512),e.fill(),n([[0,512*.58],[512*.25,512*.52],[512*.5,512*.507],[512*.75,512*.52],[512,512*.58]]);for(const i of[512*.24,512*.76])n([[i,512*.5],[i-8,512*.04]]);e.fillStyle="#eef2f4",e.fillRect(0,512*.79,512,9),e.fillStyle="#0d1016",e.fillRect(0,512*.03,512,12)}),a(0,512,()=>{e.fillStyle=eo,e.fillRect(0,0,512,512),e.fillStyle=m0;for(const i of[512*.25,512*.75])e.fillRect(i-34,0,68,512);for(const i of[512*.25,512*.75])for(const c of[-34,34])n([[i+c,0],[i+c,512]]);e.fillStyle=oo,e.fillRect(0,0,512,512*.26),n([[0,512*.26],[512,512*.26]])}),a(512,512,()=>{const i=e.createLinearGradient(0,0,0,512);i.addColorStop(0,"#ff7a1f"),i.addColorStop(1,"#f4460f"),e.fillStyle=i,e.fillRect(0,0,512,512);for(let c=1;c<9;c+=1){const h=512*c/9;e.fillStyle="rgba(90,20,0,0.55)",e.fillRect(0,h,512,5),e.fillStyle="rgba(255,205,150,0.4)",e.fillRect(0,h+5,512,3)}for(const c of[512*.25,512*.75]){e.fillStyle="#171a21",e.fillRect(c-24,0,48,512);for(const h of[512*.35,512*.6,512*.84])e.fillStyle="#ffd21c",e.fillRect(c-28,h,56,13)}for(const c of[512*.27,512*.66]){e.fillStyle="#f2f6ee",e.fillRect(0,c,512,26),e.fillStyle="rgba(120,130,135,0.55)";for(let h=0;h<512;h+=10)e.fillRect(h,c,2,26)}e.fillStyle="#12151a",e.fillRect(512/2-8,0,16,512),e.fillStyle="#c8ced2";for(let c=0;c<512;c+=9)e.fillRect(512/2-3,c,6,4);e.fillStyle="#171a21",e.fillRect(0,512*.08,22,512*.84),e.fillRect(490,512*.08,22,512*.84),e.fillRect(0,0,512,12),e.fillRect(0,498,512,14)});const r=fe(303);for(let i=0;i<26e3;i+=1)e.fillStyle=r()<.5?"rgba(255,255,255,0.035)":"rgba(0,0,0,0.07)",e.fillRect(r()*1024,r()*1024,1+r()*5,1.5)},o)}function g0(o){return Os(1024,512,e=>{const n="#ffc200",a="#ff4e0a",r="#13161c",i=(c,h,l,u,d,m)=>{e.fillStyle=m,e.beginPath(),e.moveTo(c,h),e.lineTo(c+u,h+l/2),e.lineTo(c,h+l),e.lineTo(c+d,h+l),e.lineTo(c+u+d,h+l/2),e.lineTo(c+d,h),e.fill()};for(const c of[!0,!1]){const h=c?0:256,l=512/2;e.save(),e.beginPath(),e.rect(0,h,1024,l),e.clip(),e.fillStyle=c?n:"#fdfbf2",e.fillRect(0,h,1024,l),e.fillStyle=a,e.fillRect(1024*.87,h,1024*.13,l),e.fillRect(0,h,1024*.11,l),i(1024*.8,h,l,74,46,a),i(1024*.775,h,l,74,12,r),i(1024*.86,h,l,74,12,r),i(1024*.1,h,l,40,10,r),i(1024*.14,h,l,40,26,a),e.fillStyle="rgba(90,60,20,0.55)",e.fillRect(0,h+l/2-1.5,1024,3),e.textAlign="center",e.textBaseline="middle",e.fillStyle=r,e.font='900 italic 64px "Arial Black", Arial, sans-serif',c?(e.translate(0,h+l/2),e.scale(1,-1),e.fillText("NAZARÉ",1024*.728,3,170)):(e.font='900 italic 120px "Arial Black", Arial, sans-serif',e.fillText("NAZARÉ",1024*.45,h+l/2+6,420)),e.restore()}},o)}function v0(o){const e=new Uint16Array(32768),n=On.toHalfFloat,a=new S,r=new ht;for(let c=0;c<64;c+=1){const h=Math.sin(((c+.5)/64-.5)*Math.PI),l=Math.sqrt(1-h*h);for(let u=0;u<128;u+=1){const d=((u+.5)/128-.5)*Math.PI*2;if(a.set(Math.cos(d)*l,h,Math.sin(d)*l),h<0)r.copy(o.sea).lerp(o.horizon,.35*(1+h)**6);else{r.copy(o.horizon).lerp(o.zenith,h**.52);const f=it.smoothstep(Math.sin(d*3+h*5)*Math.sin(d*7+1.7)+.5*Math.sin(h*21+d*2),.1,.9);r.lerp(r.clone().setScalar(.85),f*(.35+.4*o.cloud));const p=Math.max(a.dot(o.sun),0),w=(.35*p**8+14*p**700)*(1-.9*o.cloud*o.cloud);r.r+=o.sunColor.r*w,r.g+=o.sunColor.g*w,r.b+=o.sunColor.b*w}const m=(c*128+u)*4;e[m]=n(Math.min(r.r,1e3)),e[m+1]=n(Math.min(r.g,1e3)),e[m+2]=n(Math.min(r.b,1e3)),e[m+3]=n(1)}}const i=new Ts(e,128,64,Ps,Hn);return i.mapping=Bn,i.minFilter=go,i.magFilter=go,i.wrapS=Se,i.needsUpdate=!0,i}const js={golden:{sun:[.36,.27,.86],sunColor:"#ffc27a",sunPower:3.1,zenith:"#1d64a6",horizon:"#ffc987",haze:"#e8b48a",hazeDensity:62e-5,cloud:.33,cloudLight:"#ffe2b8",cloudDark:"#8d97a8",deep:"#04152f",mid:"#084a60",glow:"#1fbd8c",glowPower:1.02,ripple:.85,whitecaps:.25,hemiSky:"#ffdcb0",hemiGround:"#1c4a5c",hemi:1.25,exposure:1.02},storm:{sun:[.3,.42,.85],sunColor:"#c9d6dc",sunPower:1.1,zenith:"#3b4a58",horizon:"#a3b2b8",haze:"#8c9ca4",hazeDensity:.00115,cloud:.98,cloudLight:"#b4c0c6",cloudDark:"#36424e",deep:"#06172a",mid:"#173f4e",glow:"#2f9c84",glowPower:.8,ripple:1.35,whitecaps:1,hemiSky:"#c3d0d8",hemiGround:"#2b3f48",hemi:1.7,exposure:1.05},glassy:{sun:[.24,.62,.7],sunColor:"#fff3dc",sunPower:3.2,zenith:"#1a62bb",horizon:"#a3d4ef",haze:"#9ccae4",hazeDensity:4e-4,cloud:.24,cloudLight:"#ffffff",cloudDark:"#9fb8cc",deep:"#032050",mid:"#066387",glow:"#12c9b0",glowPower:.9,ripple:.5,whitecaps:.05,hemiSky:"#d8efff",hemiGround:"#1f5d74",hemi:1.5,exposure:.98}},xt=`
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
  float rise = pow(up, 0.52);
  vec3 c = mix(uHorizon, uZenith, rise);
  // Between a warm horizon and a blue zenith a clear sky passes through pale green, not mauve.
  c += vec3(-0.1, 0.15, 0.02) * rise * (1.0 - rise) * (1.0 - uCloud * uCloud);
  c = mix(uHaze, c, smoothstep(0.0, 0.16, up));
  float clear = 1.0 - 0.75 * uCloud * uCloud;
  c += uSunColor * (0.16 * pow(sun, 5.0) + 0.3 * pow(sun, 40.0)) * clear;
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
  vec3 murk = mix(vec3(0.0, 0.16, 0.2), uGlow * 0.55, 0.45 + 0.4 * dir.y);
  return mix(color, murk, uUnder * (1.0 - exp(-dist * 0.13)));
}
`,x0=`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`,b0=`
${xt}
varying vec3 vDir;
void main() {
  vec3 dir = normalize(vDir);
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
  vec2 toSun = normalize(uSunDir.xz) * 0.03;
  float lit = texture2D(uNoise, uv * 0.085 + drift + toSun).r * 0.6 + texture2D(uNoise, uv * 0.23 + drift * 1.7 + 0.37 + fold + toSun * 1.6).r * 0.27 + c * 0.13;
  float edge = mix(0.68, 0.2, uCloud);
  float cover = smoothstep(edge, edge + mix(0.13, 0.26, uCloud), body) * smoothstep(0.012, 0.12, up);
  float thick = smoothstep(edge + 0.04, edge + 0.3, body);
  float shade = clamp((body - lit) * 4.2 + 0.72 - 0.5 * thick, 0.0, 1.0);
  vec3 cloud = mix(uCloudDark, uCloudLight, shade * mix(1.0, 0.72, uCloud * uCloud));
  // Silver lining where the sun shines through the torn rim.
  cloud += uSunColor * (0.42 * pow(sun, 10.0) + 0.1 * pow(sun, 2.0)) * (1.0 - thick * 0.85) * (1.0 - 0.8 * uCloud * uCloud);
  color = mix(color, cloud, cover * 0.94);

  float disc = smoothstep(0.9993, 0.99975, sun) * (1.0 - cover * 0.85) * (1.0 - 0.95 * smoothstep(0.7, 0.95, uCloud));
  color += uSunColor * disc * 7.0;
  if (uUnder > 0.001) color = applyHaze(color, dir * 40.0);
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function y0(o){const t=()=>({value:new ht});return{uNoise:{value:o},uSunDir:{value:new S(0,1,0)},uSunColor:t(),uZenith:t(),uHorizon:t(),uHaze:t(),uHazeDensity:{value:0},uCloud:{value:0},uCloudLight:t(),uCloudDark:t(),uDeep:t(),uMid:t(),uGlow:t(),uGlowPower:{value:1},uRipple:{value:1},uWhitecaps:{value:0},uClock:{value:0},uUnder:{value:0}}}function Yo(o){const t=js[o];return v0({sun:new S(...t.sun).normalize(),sunColor:new ht(t.sunColor),zenith:new ht(t.zenith),horizon:new ht(t.horizon),sea:new ht(t.deep).lerp(new ht(t.mid),.5),cloud:t.cloud})}const M0=new ht("#0d6470");class k0{constructor(t,s,e,n){if(this.scene=t,this.uniforms=y0(s),this.dome=new V(new rt(10,32,20),new ue({vertexShader:x0,fragmentShader:b0,uniforms:{...this.uniforms},side:jn,depthWrite:!1})),this.dome.frustumCulled=!1,this.dome.renderOrder=-10,n>0){this.sun.castShadow=!0,this.sun.shadow.mapSize.set(n,n);const a=this.sun.shadow.camera;a.left=-5,a.right=5,a.top=5,a.bottom=-5,a.near=1,a.far=60,this.sun.shadow.bias=-.002,this.sun.shadow.normalBias=.03}t.fog=this.fog,t.add(this.dome,this.sun,this.sun.target,this.hemi),this.blend(e,1)}uniforms;fog=new qn(16777215,.001);sun=new Un(16777215,1);hemi=new Gn(16777215,2245717,1);exposure=1;dome;scratch=new ht;sunTarget=new S;hazeBase=new ht;update(t,s,e,n,a){this.blend(t,1-Math.exp(-2.4*a)),this.uniforms.uClock.value=n,this.uniforms.uUnder.value=e,this.fog.color.copy(this.hazeBase).lerp(M0,e),this.fog.density=it.lerp(this.uniforms.uHazeDensity.value*1.25,.09,e*e),this.sun.target.position.copy(s),this.sun.position.copy(s).addScaledVector(this.uniforms.uSunDir.value,30)}dispose(){this.scene.remove(this.dome,this.sun,this.sun.target,this.hemi),this.scene.fog=null,this.dome.geometry.dispose(),this.dome.material.dispose(),this.sun.dispose(),this.hemi.dispose()}blend(t,s){const e=js[t],n=this.uniforms,a=(i,c,h=1)=>{i.lerp(this.scratch.set(c).multiplyScalar(h),s)},r=(i,c)=>{i.value=it.lerp(i.value,c,s)};this.sunTarget.set(...e.sun).normalize(),n.uSunDir.value.lerp(this.sunTarget,s).normalize(),a(n.uSunColor.value,e.sunColor,e.sunPower),a(n.uZenith.value,e.zenith),a(n.uHorizon.value,e.horizon),a(n.uHaze.value,e.haze),a(this.hazeBase,e.haze),a(n.uCloudLight.value,e.cloudLight),a(n.uCloudDark.value,e.cloudDark),a(n.uDeep.value,e.deep),a(n.uMid.value,e.mid),a(n.uGlow.value,e.glow),r(n.uGlowPower,e.glowPower),r(n.uHazeDensity,e.hazeDensity),r(n.uCloud,e.cloud),r(n.uRipple,e.ripple),r(n.uWhitecaps,e.whitecaps),a(this.sun.color,e.sunColor),a(this.hemi.color,e.hemiSky),a(this.hemi.groundColor,e.hemiGround),this.sun.intensity=it.lerp(this.sun.intensity,e.sunPower,s),this.hemi.intensity=it.lerp(this.hemi.intensity,e.hemi,s),this.exposure=it.lerp(this.exposure,e.exposure,s)}}const Gt=`
uniform float uAmp;
uniform float uWidth;
uniform float uPower;
uniform float uBreakRight;
uniform float uBreakLeft;
uniform float uHollow;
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
  float size = uAmp * waveSwellSize(q) * channel;
  float h = size * waveProfile(d, width, uPower);
  float broken = (1.0 - smoothstep(-30.0, 2.0, q)) * smoothstep(0.22, 0.5, channel);
  h += size * 0.32 * broken * bell((d / width - 0.72) / 0.34);
  float e = d + 0.46 * (q - 30.0);
  h += size * 0.24 * bell(e / (0.62 * uWidth)) * (1.0 - smoothstep(-46.0, -9.0, d)) * bell((q - 30.0) / 190.0);
  h += uAmp * 0.4 * bell((d + 235.0) / 40.0);
  h += uAmp * 0.045 * sin(0.043 * d) * (1.0 - smoothstep(-320.0, -90.0, d));
  float zg = z - uFlow;
  float near = bell((q - 30.0) / 190.0);
  h += near * (0.1 * sin(0.52 * x + 0.33 * zg) + 0.08 * sin(0.87 * zg - 0.24 * x + 1.7) + 0.05 * sin(1.13 * x - 0.71 * zg + 0.6));
  float churn = broken * smoothstep(-8.0, 4.0, d) * (1.0 - smoothstep(width, width + 22.0, d));
  h += churn * (1.7 * sin(0.19 * x + 0.9 * uTime) * sin(0.23 * zg + 0.7) + 1.3 * sin(0.37 * x - 0.7 * uTime) * sin(0.33 * zg) + 0.7 * sin(0.83 * x - 0.6 * zg));
  return h;
}

float lipThrow(float x) {
  float q = wavePocket(x);
  return (1.0 - smoothstep(0.62 * uHollow, 1.3 * uHollow, q)) * smoothstep(0.6, 0.85, waveChannel(x));
}

float lipOut(float x, float s) {
  return s * lipThrow(x) * 0.64 * waveWidth(wavePocket(x));
}

float lipHeightAt(float x, float s) {
  float crest = waveCrestZ(x);
  float width = waveWidth(wavePocket(x));
  float top = waveHeight(x, crest + 0.03 * width);
  float land = waveHeight(x, crest - 0.64 * width);
  float thrown = s * lipThrow(x);
  float jet = 1.0 - thrown * thrown;
  float arch = mix(jet, sqrt(max(jet, 0.0)), 0.55);
  return land + (top - land) * (arch + 0.1 * thrown * (1.0 - thrown));
}
`;function S0(){const o=()=>({value:0});return{uAmp:o(),uWidth:{value:30},uPower:{value:2},uBreakRight:o(),uBreakLeft:o(),uHollow:{value:24},uChannelRight:{value:600},uChannelLeft:{value:-600},uFlow:o(),uTime:o()}}function z0(o,t){o.uAmp.value=t.amp,o.uWidth.value=t.width,o.uPower.value=t.power,o.uBreakRight.value=t.breakRightX,o.uBreakLeft.value=t.breakLeftX,o.uHollow.value=t.hollow,o.uChannelRight.value=t.channelRightX,o.uChannelLeft.value=t.channelLeftX,o.uFlow.value=t.flow,o.uTime.value=t.time}const zo=`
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
  return pow(max(dot(n, h), 0.0), sharp);
}
`,C0=`
${Gt}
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
  vNormalW = normalize(vec3(-hx, e, -hz));
  vWorld = vec3(x, y, z);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`,A0=`
${Gt}
${xt}
uniform vec4 uRider;
uniform float uShoreZ;
varying vec3 vWorld;
varying vec3 vNormalW;
${Te}
${zo}
void main() {
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  vec3 v = -toPoint / dist;
  vec3 ng = normalize(vNormalW);

  // Coordinates that ride with the water, not with the wave.
  vec2 g = vec2(vWorld.x, vWorld.z - uFlow);
  // The same water at an odd angle: mixing both keeps the noise tile from showing across the bay.
  vec2 skew = mat2(0.82, 0.57, -0.57, 0.82) * g;
  float q = wavePocket(vWorld.x);
  float d = waveCrestZ(vWorld.x) - vWorld.z;
  float width = waveWidth(q);
  float u = d / width;
  float channel = waveChannel(vWorld.x);
  float size = waveSwellSize(q) * channel;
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
  vec3 tz = normalize(vec3(0.0, -ng.z, ng.y));
  vec3 n = normalize(ng + vec3(1.0, 0.0, 0.0) * bump.x + tz * bump.y);
  // Never let a ripple face away from the eye: it would sparkle black.
  n = normalize(n + v * max(0.0, 0.06 - dot(n, v)));

  // ---- the body of water
  float facing = clamp(dot(n, v), 0.0, 1.0);
  float fresnel = 0.02 + 0.98 * pow(1.0 - facing, 5.0);
  // A wind-roughened sea never becomes a mirror, however low you look across it.
  fresnel = min(fresnel, 0.52) * mix(1.0, 0.58, onFace * smoothstep(0.1, 0.5, steep));
  vec3 r = reflect(-v, n);
  r.y = abs(r.y) + 0.15 + 0.08 * uRipple;
  vec3 sky = skyMirror(normalize(r)) * 0.9;
  // What a ruffled sea mirrors is mostly the high sky, not the glow on the horizon.
  sky = mix(sky, uZenith * 1.05, 0.42);
  // Light that has bounced off the sea comes back a little greener than the sky that sent it.
  sky *= vec3(0.74, 0.94, 0.98);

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
  float through = max(dot(flatView, normalize(uSunDir.xz)), 0.0);
  float thin = smoothstep(0.36, 1.0, h01);
  float lens = thin * smoothstep(0.08, 0.42, steep) * step(-2.0, d) * smoothstep(0.35, 0.8, size);
  // Each ripple is a little lens: the light in the wall is broken up, never a smooth gradient.
  float ripple = clamp(0.5 + 0.9 * bump.y + 0.7 * bump.x, 0.0, 1.0);
  float scatter = lens * (0.36 + 0.85 * through * through) * (0.2 + 0.95 * streak + 0.35 * s4.r) * (0.45 + 1.1 * ripple);
  vec3 glow = uGlow * uGlowPower * scatter;
  // The last metre under the crest goes warm, almost yellow-green.
  glow += (uGlow * 0.5 + uSunColor * vec3(0.05, 0.075, 0.02)) * smoothstep(0.84, 1.0, h01) * lens * through;
  glow += uGlow * 0.1 * onFace * h01 * (0.4 + facing);

  vec3 color = body * (0.55 + 0.5 * max(dot(n, uSunDir), 0.0)) + glow * (1.0 - 0.6 * fresnel);
  color = mix(color, sky, fresnel);

  float open = 1.0 - 0.85 * uCloud * uCloud;
  float sparkle = glint(n, v, 420.0) * 2.6 + glint(n, v, 60.0) * 0.16;
  // Glitter: stray facets of the chop catch the sun for an instant.
  float facet = texture2D(uNoise, skew * 0.71 + vec2(0.05, -0.04) * uTime).r * (0.3 + 0.7 * s3.r) * (0.45 + 1.1 * texture2D(uNoise, skew * 0.021).r);
  sparkle += smoothstep(0.36, 0.6, facet) * glint(n, v, 26.0) * 0.8 / (1.0 + dist * dist * 0.0012);
  color += uSunColor * sparkle * open;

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
  float hit = lipThrow(vWorld.x);
  float landing = bell((d - lipOut(vWorld.x, 1.0)) / (0.2 * width)) * smoothstep(0.72, 1.0, hit) * (1.0 - smoothstep(0.1 * uHollow, 0.6 * uHollow, q));
  solid = max(solid, smoothstep(0.75 - 0.72 * landing, 1.1 - 0.6 * landing, web * 0.7 + churn * 0.5) * smoothstep(0.02, 0.3, landing));
  float combing = smoothstep(0.52, 0.78, combed) * dregs * (0.35 + 0.65 * smoothstep(0.3, 0.75, web));
  float foam = clamp(max(solid, max(marbled * min(thinFoam * 1.5, 1.0), max(combing, veins))), 0.0, 1.0);

  if (foam > 0.003) {
    vec2 rough = (texture2D(uNoise, g * 0.09).gb - 0.5) * 1.5 + (s3.gb - 0.5) * 1.1 * fine;
    vec3 fn = normalize(ng + vec3(rough.x, 0.0, 0.0) + tz * rough.y);
    vec2 toLight = normalize(uSunDir.xz) * 0.013;
    float relief = (texture2D(uNoise, g * 0.052).a - texture2D(uNoise, g * 0.052 + toLight).a) * 0.55 + (texture2D(uNoise, g * 0.041 + vec2(0.05, 0.03) * uTime).r - texture2D(uNoise, g * 0.041 + vec2(0.05, 0.03) * uTime + toLight).r) * 1.3;
    vec3 white = foamLight(fn, 0.42 + 0.3 * web + 0.25 * churn + relief);
    // Thin foam still lets the green through.
    white = mix(white * 0.82 + uGlow * 0.08, white, solid);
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
`;function T0(o){const t=Math.round(o*.58),s=-13,e=46,n=(e-s)/t,a=[];for(let u=0;u<=t;u+=1)a.push(s+n*u);const r=(u,d)=>{let m=1.0001,f=3;for(let v=0;v<60;v+=1){const b=(m+f)/2;n*(b**u-1)/(b-1)<d?m=b:f=b}const p=[];let w=0,g=n;for(let v=0;v<u;v+=1)w+=g,g*=m,p.push(w);return p},i=o-t,c=Math.round(i*.52),h=r(c,3200).map(u=>s-u),l=r(i-c,1500).map(u=>e+u);return[...h.reverse(),...a,...l]}function P0(o){const t=[];for(let e=0;e<=o;e+=1)t.push(Math.sinh(6.2*(e/o*2-1))/Math.sinh(6.2)*3200);return t}function R0(o){const t=P0(o),s=T0(o),e=new Float32Array(t.length*s.length*3);let n=0;for(const c of s)for(const h of t)e[n]=h,e[n+2]=c,n+=3;const a=[],r=t.length;for(let c=0;c<s.length-1;c+=1)for(let h=0;h<r-1;h+=1){const l=c*r+h;a.push(l,l+1,l+r,l+1,l+r+1,l+r)}const i=new dt;return i.setAttribute("position",new ct(e,3)),i.setIndex(a),i}const qs=-560;function Us(o){return o.tier==="low"?{}:{RICH_WATER:1}}class L0{mesh;center=new ut;rider=new _s;constructor(t,s,e){const n=new ue({vertexShader:C0,fragmentShader:A0,uniforms:{...s,...e,uCenter:{value:this.center},uRider:{value:this.rider},uShoreZ:{value:qs}},side:Ut,defines:Us(t)});this.mesh=new V(R0(t.oceanSegments),n),this.mesh.frustumCulled=!1}follow(t,s,e){this.center.set(t,0),this.rider.set(s.x,s.y,s.z,e)}dispose(){this.mesh.geometry.dispose(),this.mesh.material.dispose()}}const Co=`
vec4 calm(vec2 uv) { return textureLod(uNoise, uv, 5.0); }
`,_0=`
${Gt}
uniform sampler2D uNoise;
uniform float uDir;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec4 vLip;
${Te}
${Co}
vec3 lipPoint(float x, float s) {
  return vec3(x, lipHeightAt(x, s), waveCrestZ(x) - lipOut(x, s));
}
void main() {
  // While the peak is still whole both lips fold into its middle and stay hidden.
  float x = waveLineX(uDir, mix(-30.0, 1.3 * uHollow, position.x));
  float q = wavePocket(x);
  float thrown = lipThrow(x);
  // Ragged leading edge: fingers of water reach further than the rest.
  float ragged = calm(vec2(x * 0.021, uTime * 0.02)).r;
  float finger = calm(vec2(x * 0.083 + 0.4, uTime * 0.05)).r;
  float shred = calm(vec2(x * 0.13 + 0.1, uTime * 0.09)).r;
  float s = position.y * (0.83 + 0.15 * ragged + 0.17 * (finger - 0.5) + 0.1 * (shred - 0.5));
  vec3 p = lipPoint(x, s);
  float e = 0.03;
  vec3 along = lipPoint(x + 0.5, s) - lipPoint(x - 0.5, s);
  vec3 fall = lipPoint(x, s + e) - lipPoint(x, max(s - e, 0.0));
  float fallLen = length(fall);
  fall = fallLen > 0.0001 ? fall / fallLen : vec3(0.0, 0.0, -1.0);
  vec3 out_ = cross(along, fall);
  float outLen = length(out_);
  out_ = outLen > 0.0001 ? out_ / outLen : vec3(0.0, 1.0, 0.0);

  // Swells out of the crest without a seam, thins as it falls, then gathers into a heavy nose.
  float body = smoothstep(0.0, 0.3, position.y) * mix(1.0, 0.62, smoothstep(0.3, 0.75, position.y));
  float nose = smoothstep(0.66, 1.0, position.y);
  float thick = uAmp * (0.062 * body + 0.04 * nose * max(1.6 * finger - 0.2 + 0.5 * (shred - 0.5), 0.1)) * (0.25 + 0.75 * thrown) * smoothstep(0.02, 0.25, thrown);
  // Lumps of water travel down the outside of the curtain.
  float lump = calm(vec2(x * 0.045, position.y * 0.5 * thrown - uTime * 0.16)).r;
  float round_ = 3.14159265 * position.z;
  float ca = cos(round_);
  float sa = sin(round_);
  p += out_ * thick * (0.5 + 0.5 * ca) * (1.0 + 0.7 * (lump - 0.5) * smoothstep(0.1, 0.4, position.y));
  p += fall * thick * 0.62 * sa;
  // The nose curls back under itself.
  p.z += thick * 0.35 * nose * position.z * position.z;
  // Broken water has no smooth skin: heave it about where it is white.
  vec4 rough = calm(vec2(x * 0.11, position.y * 0.5 + position.z * 0.2 - uTime * 0.2));
  p += (vec3(rough.g, rough.r, rough.b) - 0.5) * vec3(0.6, 1.3, 1.3) * uAmp * 0.06 * nose * (0.4 + 0.6 * thrown);
  p.y -= 0.35 * (1.0 - smoothstep(0.0, 0.12, position.y));

  vNormalW = normalize(out_ * ca + fall * sa + vec3(0.0, 0.0001, 0.0));
  vWorld = p;
  vLip = vec4(q, position.y, thrown, position.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`,D0=`
${Gt}
${xt}
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec4 vLip;
${zo}
void main() {
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  vec3 v = -toPoint / dist;
  vec3 smoothN = normalize(vNormalW);
  if (dot(smoothN, v) < 0.0) smoothN = -smoothN;
  float q = vLip.x;
  float s = vLip.y;
  float thrown = vLip.z;
  float inside = smoothstep(0.4, 0.75, vLip.w);
  float tipZone = smoothstep(0.02, 0.35, vLip.w) * (1.0 - smoothstep(0.65, 0.98, vLip.w));

  // Filaments running from the crest to the tip, measured along the jet.
  float slide = s * (0.12 + 0.43 * thrown) + 0.16 * vLip.w * smoothstep(0.8, 1.0, s) - uTime * 0.4;
  vec4 wide = texture2D(uNoise, vec2(vWorld.x * 0.043, slide * 0.55));
  vec4 tight = texture2D(uNoise, vec2(vWorld.x * 0.13 + wide.r * 0.06, slide * 1.5));
#ifdef RICH_WATER
  vec4 bead = texture2D(uNoise, vec2(vWorld.x * 0.42 + wide.g * 0.1, slide * 4.6));
#else
  vec4 bead = wide;
#endif
  float streak = 0.5 * wide.r + 0.32 * tight.r + 0.18 * bead.r;
  vec2 bump = (wide.gb - 0.5) * 0.8 + (tight.gb - 0.5) * 0.65 + (bead.gb - 0.5) * 0.5;
  vec3 n = smoothN + vec3(bump.x, bump.y * 0.4, bump.y) * mix(0.62, 0.5, inside);
  float nLen = length(n);
  n = nLen > 0.001 ? n / nLen : smoothN;

  float facing = clamp(dot(n, v), 0.0, 1.0);
  float fresnel = 0.03 + 0.9 * pow(1.0 - facing, 4.0);
  // Standing in the tube you look up through the lip at the sky: it glows like bottle glass.
  float through = pow(clamp(dot(-v, uSunDir) * 0.5 + 0.5, 0.0, 1.0), 2.0);
  float skylight = clamp(0.5 + 0.5 * -v.y, 0.0, 1.0);
  // Thickest at the root and at the nose, thinnest over the middle of the arch.
  float depth_ = mix(1.7, 0.42, smoothstep(0.02, 0.42, s)) + 0.7 * smoothstep(0.72, 1.0, s);
  float lens = 0.45 + 1.1 * streak + 0.55 * (tight.r - 0.5);
  float passed = exp(-depth_ * (1.7 - 0.9 * streak)) * (0.55 + 0.9 * through + 0.4 * skylight);

  vec3 jade = uGlow * uGlowPower * vec3(0.92, 1.04, 0.98);
  vec3 dark = uDeep * 0.55 + uMid * 0.42;
  vec3 ceiling = mix(dark, jade, clamp(passed * lens * 1.05, 0.0, 1.0));
  // Bright threads where the curtain is only a hand thick.
  ceiling += (jade * 0.5 + uSunColor * vec3(0.06, 0.085, 0.045)) * smoothstep(0.58, 0.8, streak) * passed * 0.8;
  ceiling *= mix(0.62, 1.0, smoothstep(-13.0, 9.0, q));
  vec3 mirror = skyMirror(normalize(vec3(reflect(-v, n)) * vec3(1.0, 0.0, 1.0) + vec3(0.0, abs(reflect(-v, n).y) + 0.08, 0.0)));

  vec3 back = mix(dark * 1.15, uMid + jade * 0.42, clamp(0.25 + 0.75 * passed * lens, 0.0, 1.0));
  back *= 0.7 + 0.45 * clamp(dot(n, uSunDir), 0.0, 1.0);
  vec3 color = mix(back, ceiling, inside);
  color = mix(color, mirror, fresnel * mix(0.8, 0.42, inside));
  float open = 1.0 - 0.85 * uCloud * uCloud;
  color += uSunColor * (glint(n, v, 220.0) * 1.7 + glint(n, v, 40.0) * 0.14) * open;

  // White where it tears apart: the nose, the trailing whitewater, and veins between.
  float tip = smoothstep(mix(0.72, 0.84, inside), mix(1.0, 1.06, inside), s + 0.6 * (streak - 0.5) + 0.12 * tipZone);
  float broken = 1.0 - smoothstep(-17.0, -3.0, q + 9.0 * (wide.r - 0.5));
  float vein = smoothstep(0.6, 0.88, 0.62 * tight.a + 0.38 * bead.a + 0.3 * (streak - 0.5) + 0.14 * s) * (0.12 + 0.55 * s) * mix(1.0, 0.55, inside);
  float crest = (1.0 - smoothstep(0.02, 0.2, s)) * smoothstep(0.35, 0.65, wide.r) * 0.75;
  float solid = smoothstep(0.86, 0.97, s + 0.12 * (streak - 0.5));
  tip = max(tip, solid);
  float foam = clamp(max(max(max(tip * (0.78 + 0.4 * bead.a), solid), broken), max(vein, crest)), 0.0, 1.0);
  // Froth is grainy whichever way it faces: these coordinates run through it, not along it.
  vec2 lumps = vec2(vWorld.x * 0.12 + vWorld.z * 0.09, vWorld.y * 0.052 + vWorld.z * 0.03 + uTime * 0.3);
  vec4 clot = texture2D(uNoise, lumps);
  vec4 curds = texture2D(uNoise, lumps * vec2(3.7, 2.6) + wide.gb * 0.1);
  float froth = smoothstep(0.72, 0.94, s);
  float relief = mix(0.3 + 0.45 * tight.r + 0.35 * bead.r, 0.6 + 0.95 * (clot.r - 0.5) + 1.0 * (curds.r - 0.5), froth);
  relief = max(relief, 0.42 * froth);
  vec2 heap = (clot.gb - 0.5) * 1.5 + (curds.gb - 0.5) * 1.2;
  vec3 clotN = smoothN + vec3(heap.x, heap.y, 0.6 * (heap.x - heap.y)) * froth;
  float clotLen = length(clotN);
  vec3 white = foamLight(clotLen > 0.001 ? mix(n, clotN / clotLen, froth) : n, relief);
  // Foam over the tube is lit from behind, so it picks up the green.
  white = mix(white, white * 0.6 + jade * 0.42, inside * (1.0 - tip) * 0.8);
  color = mix(color, white, foam);

  // Froth has no outline: it frays into rags at the tip, at its own silhouette and close to the lens.
  float rags = 0.55 * texture2D(uNoise, vec2((vWorld.x + vWorld.z * 0.8) * 0.23, vWorld.y * 0.035 + uTime * 0.22)).r + 0.45 * curds.r;
  float hem = smoothstep(0.86, 1.0, s);
  float rim = 1.0 - smoothstep(0.0, 0.5, clamp(dot(smoothN, v), 0.0, 1.0));
  float cut = -0.2 + hem * (0.5 + 0.3 * rim) + 1.4 * froth * (1.0 - smoothstep(2.5, 9.0, dist));
  float alpha = smoothstep(cut - 0.03, cut + 0.09, rags);
  alpha *= smoothstep(0.03, 0.16, thrown) * smoothstep(-30.0, -14.0, q);
  alpha *= smoothstep(0.7, 2.6, dist);
  if (alpha < 0.05) discard;

  gl_FragColor = vec4(applyHaze(color, toPoint), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,N0=`
${Gt}
uniform sampler2D uNoise;
uniform float uDir;
varying vec3 vWorld;
varying vec3 vStrip;
${Te}
${Co}
void main() {
  float x = waveLineX(uDir, mix(-32.0, 0.5 * uHollow, position.x));
  float q = wavePocket(x);
  float width = waveWidth(q);
  float hit = smoothstep(0.74, 0.98, lipThrow(x)) * smoothstep(-32.0, -17.0, q) * (1.0 - smoothstep(0.02 * uHollow, 0.5 * uHollow, q));
  float heave = calm(vec2(x * 0.037, uTime * 0.34)).r;
  float knot = calm(vec2(x * 0.11 + 0.3, position.y * 0.23 - uTime * 0.5)).r;
  float d = lipOut(x, 1.0) + width * (0.035 + position.y * (0.12 + 0.12 * step(0.0, position.y)));
  float z = waveCrestZ(x) - d;
  float dome = pow(max(1.0 - position.y * position.y, 0.0), 1.3);
  vec3 p = vec3(x, waveHeight(x, z), z);
  p.y += dome * hit * uAmp * (0.03 + 0.26 * heave * knot + 0.07 * knot) - 0.12 * (1.0 - dome);
  p.x += (knot - 0.5) * 2.4 * dome;
  vWorld = p;
  vStrip = vec3(position.y, hit, heave);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`,E0=`
${Gt}
${xt}
varying vec3 vWorld;
varying vec3 vStrip;
${zo}
void main() {
  vec3 toPoint = vWorld - cameraPosition;
  vec2 at = vec2(vWorld.x, vWorld.y * 1.3 + vWorld.z);
  vec4 roll = texture2D(uNoise, at * 0.06 + vec2(0.05, -0.55) * uTime);
  vec4 grain = texture2D(uNoise, at * 0.21 + roll.gb * 0.12 + vec2(-0.1, -0.8) * uTime);
  float edge = abs(vStrip.x) + 1.1 * (0.5 - roll.r) + 0.6 * (0.5 - grain.r);
  float a = (1.0 - smoothstep(0.1, 0.95, edge)) * (1.0 - smoothstep(0.8, 1.0, abs(vStrip.x))) * smoothstep(0.02, 0.5, vStrip.y);
  a *= smoothstep(3.0, 13.0, length(toPoint));
  if (a < 0.01) discard;
  vec3 n = normalize(vec3((roll.g - 0.5) * 1.8 + (grain.g - 0.5) * 1.2, 0.75, -vStrip.x * 0.8 + (roll.b - 0.5) * 1.6));
  vec3 color = foamLight(n, 0.18 + 0.5 * roll.r + 0.42 * grain.r);
  gl_FragColor = vec4(applyHaze(color, toPoint), a * 0.96);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,W0=`
${Gt}
uniform sampler2D uNoise;
uniform float uDir;
uniform float uRipple;
varying vec3 vWorld;
varying vec4 vDrift;
${Te}
${Co}
void main() {
  float x = waveLineX(uDir, mix(-60.0, 3.0 * uHollow, position.x));
  float q = wavePocket(x);
  float t = position.y;
  float size = waveSwellSize(q) * waveChannel(x);
  float gust = calm(vec2(x * 0.013 + uTime * 0.02, uTime * 0.045)).r;
  float flap = calm(vec2(x * 0.03 - uTime * 0.05, t * 0.4 - uTime * 0.35)).r;
  float reach = uWidth * (0.55 + 0.9 * gust) * (0.7 + 0.4 * uRipple);
  float lift = uAmp * (0.16 + 0.3 * gust) * (1.75 * t - 1.05 * t * t);
  float crest = waveCrestZ(x);
  vec3 p = vec3(x, 0.0, crest - 0.02 * uWidth + t * reach);
  p.y = lipHeightAt(x, 0.0) - 0.3 + lift + (flap - 0.5) * 4.5 * t;
  p.x += (flap - 0.5) * 3.0 * t;
  vWorld = p;
  float broken = 1.0 - smoothstep(-55.0, -18.0, q);
  float ahead = 1.0 - smoothstep(1.2 * uHollow, 3.0 * uHollow, q);
  vDrift = vec4(x, t, smoothstep(0.45, 0.85, size) * ahead * (1.0 - broken), gust);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`,F0=`
${Gt}
${xt}
varying vec3 vWorld;
varying vec4 vDrift;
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
  float a = smoothstep(0.3 + 0.3 * t, 0.72 + 0.16 * t, body) * pow(1.0 - t, 1.25) * smoothstep(0.0, 0.16, t);
  a *= vDrift.z * (0.7 + 0.8 * vDrift.w) * (0.62 + 0.4 * uRipple);
  a *= smoothstep(2.0, 9.0, dist);
  if (a < 0.005) discard;
  float back = pow(max(dot(toPoint / dist, uSunDir), 0.0), 4.0);
  vec3 color = mix(uZenith, uHorizon, 0.62) * 0.6 + 0.2 + uSunColor * (0.13 * body + 0.3 * back);
  gl_FragColor = vec4(applyHaze(color, toPoint), clamp(a, 0.0, 0.85));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function I0(o,t){const s=[];for(let e=0;e<=o;e+=1)s.push({s:e/o,round:0});for(let e=1;e<t;e+=1)s.push({s:1,round:e/t});for(let e=o;e>=0;e-=1)s.push({s:e/o,round:1});return s}function so(o,t,s){const e=new Float32Array((o+1)*t*3),n=[];for(let r=0;r<t;r+=1){const[i,c]=s(r);for(let h=0;h<=o;h+=1)e.set([h/o,i,c],(r*(o+1)+h)*3);if(r===t-1)break;for(let h=0;h<o;h+=1){const l=r*(o+1)+h,u=l+o+1;n.push(l,l+1,u,l+1,u+1,u)}}const a=new dt;return a.setAttribute("position",new ct(e,3)),a.setIndex(n),a}const H0={high:{along:110,down:30,nose:9},medium:{along:76,down:22,nose:7},low:{along:50,down:14,nose:5}};function Qo(o,t,s,e){const{along:n,down:a,nose:r}=H0[t.tier],i={...s,...e,uDir:{value:o}},c=(d,m,f,p,w)=>{const g=new ue({vertexShader:m,fragmentShader:f,uniforms:i,transparent:!0,depthWrite:p,side:Ut,defines:Us(t)}),v=new V(d,g);return v.frustumCulled=!1,v.renderOrder=w,v},h=I0(a,r),l=t.tier==="low"?8:14,u=new Bt;return u.add(c(so(n,h.length,d=>[h[d].s,h[d].round]),_0,D0,!0,2),c(so(n,l+1,d=>[d/l*2-1,0]),N0,E0,!1,3),c(so(Math.round(n*.8),l+1,d=>[(d/l)**1.4,0]),W0,F0,!1,4)),u}function Ao(o,t,s,e,n){o.fog=!1,o.defines={...o.defines,...e.defines},o.customProgramCacheKey=()=>`nazare-${n}`,o.onBeforeCompile=a=>{Object.assign(a.uniforms,t,{uUnit:{value:s}}),a.vertexShader=a.vertexShader.replace("#include <common>",`#include <common>
attribute vec3 shade;
varying vec3 vShade;
varying vec3 vPlace;
varying vec3 vUpright;
varying vec3 vSeen;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vShade = shade;
vPlace = position;
vUpright = normal;
vSeen = (modelMatrix * vec4(position, 1.0)).xyz;`),a.fragmentShader=a.fragmentShader.replace("#include <common>",`#include <common>
${xt}
uniform float uUnit;
varying vec3 vShade;
varying vec3 vPlace;
varying vec3 vUpright;
varying vec3 vSeen;`).replace("#include <map_fragment>",`#include <map_fragment>
float coastWet = 0.0;
float coastSoft = 0.0;
{
${e.color}
}`).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.3, coastWet);`).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
normal = normalize(mix(normal, nonPerturbedNormal, coastSoft));`).replace("#include <opaque_fragment>",`outgoingLight = applyHaze(outgoingLight, vSeen - cameraPosition);
#include <opaque_fragment>`)}}const B0=`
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
  float flat_ = normalize(vUpright).y;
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
`,O0=`
  float metres = vPlace.y * uUnit;
  vec4 broad = texture2D(uNoise, vMapUv * 0.13 + 0.4);
  float curtain = texture2D(uNoise, vec2(vMapUv.x * 0.9, vMapUv.y * 0.07)).r;
  vec3 stone = diffuseColor.rgb * (0.95 + 0.7 * broad.r);
  stone = mix(stone, vec3(dot(stone, vec3(0.3, 0.55, 0.15))), 0.22);
  // Salt-bleached to windward, soot and lichen under the ledges.
  stone = mix(stone, stone * vec3(0.52, 0.5, 0.46), smoothstep(0.5, 0.8, curtain) * 0.55);
  stone = mix(stone, stone * vec3(0.95, 0.82, 0.58), smoothstep(0.52, 0.7, broad.a) * 0.25);
  diffuseColor.rgb = stone * vShade.x;
`,j0=`
  float grime = texture2D(uNoise, vec2(vPlace.x + vPlace.z, vPlace.y * 0.22) * 0.043).r;
  float blotch = texture2D(uNoise, vec2(vPlace.x - vPlace.z, vPlace.y) * 0.09).r;
  diffuseColor.rgb *= vShade.x * (0.8 + 0.3 * blotch) * (1.0 - 0.3 * smoothstep(0.5, 0.78, grime));
`;function Jo(o,t,s,e){const n=new jt({...o,side:Ut,roughness:1});return n.normalScale.setScalar(e?1.3:1.15),Ao(n,t,s,{color:B0,defines:e?{SHORE:1}:{}},e?"shore":"rock"),n}function q0(o,t,s){const e=new jt({...o,vertexColors:!0,side:Ut});return Ao(e,t,s,{color:O0},"masonry"),e}function U0(o,t,s){const e=new jt({vertexColors:!0,roughness:s,side:Ut});return Ao(e,o,t,{color:j0},"paint"),e}function Ge(o,t,s){return new ue({vertexShader:t,fragmentShader:s,uniforms:{...o},transparent:!0,depthWrite:!1,side:Ut})}const G0=`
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
`,V0=`
${xt}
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
  vec3 n = normalize(vec3(slope.x, 1.0, slope.y));
  float sun = clamp(dot(n, uSunDir) * 0.8 + 0.25, 0.0, 1.0);
  vec3 sunTint = mix(vec3(dot(uSunColor, vec3(0.3, 0.55, 0.15))), uSunColor, 0.5);
  vec3 color = mix(uZenith, uHorizon, 0.5) * 0.46 + 0.17 + sunTint * 0.3 * sun;
  color *= 0.45 + 0.62 * smoothstep(0.25, 0.75, 0.5 * mid.r + 0.4 * tiny.r + 0.15 * boil);
  color = mix(uMid * 0.9 + uGlow * 0.22, color, smoothstep(0.1, 0.65, a));
  gl_FragColor = vec4(applyHaze(color, vWorld - cameraPosition), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,K0=`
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
`,X0=`
${xt}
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
`;function Z0(o){return Ge(o,G0,V0)}function $0(o){return Ge(o,K0,X0)}const Y0=`
uniform float uLength;
varying vec2 vBeam;
varying vec3 vWorld;
varying float vAim;
void main() {
  vBeam = position.xy;
  vec3 from = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 axis = normalize((modelMatrix * vec4(position.z, 0.0, 0.0, 0.0)).xyz);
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
`,Q0=`
${xt}
uniform float uStrength;
varying vec2 vBeam;
varying vec3 vWorld;
varying float vAim;
void main() {
  float across = exp(-vBeam.y * vBeam.y * 5.5) - 0.004;
  float along = (1.0 - vBeam.x) * (1.0 - vBeam.x) / (1.0 + vBeam.x * 5.0);
  float drift = texture2D(uNoise, vWorld.xy * 0.006 + uClock * 0.01).r;
  // Forward scattering: brightest when it swings toward the lens.
  float swing = 0.45 + 0.75 * pow(clamp(vAim * 0.5 + 0.5, 0.0, 1.0), 3.0);
  float a = max(across, 0.0) * along * swing * (0.55 + 0.7 * drift) * smoothstep(0.0, 0.012, vBeam.x) * uStrength;
  gl_FragColor = vec4(1.0, 0.86, 0.6, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function J0(o,t){const s=Ge(o,Y0,Q0);return s.uniforms.uLength={value:t},s.uniforms.uStrength={value:.5},s.blending=Ds,s}const ta=`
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
  vFlash = pow(facing, 60.0);
  center.xy += position.xy * (9.0 + 26.0 * vFlash);
  center.z += 6.0;
  gl_Position = projectionMatrix * center;
}
`,ea=`
uniform float uStrength;
varying vec2 vUv;
varying float vFlash;
void main() {
  float r = length(vUv);
  float halo = pow(max(1.0 - r, 0.0), 3.0);
  float core = pow(max(1.0 - r * 3.2, 0.0), 2.0);
  float a = (halo * (0.5 + 0.7 * vFlash) + core * (0.5 + vFlash)) * (0.35 + uStrength);
  if (a < 0.003) discard;
  gl_FragColor = vec4(1.0, 0.8, 0.5, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function oa(o){const t=Ge(o,ta,ea);return t.uniforms.uStrength={value:.5},t.uniforms.uSweep={value:0},t.blending=Ds,t}function Ft(o,t,s){const e=Math.min(Math.max((s-o)/(t-o),0),1);return e*e*(3-2*e)}function Mt(o,t,s,e,n){const a=new Float32Array(o*o);let r=1,i=0;for(let c=0;c<e;c+=1){const h=t*2**c,l=s*2**c;if(h>o/2||l>o/2)break;const u=Float32Array.from({length:h*l},n);for(let d=0;d<o;d+=1){const m=d/o*l,f=Math.floor(m),p=m-f,w=p*p*(3-2*p),g=f*h,v=(f+1)%l*h;for(let b=0;b<o;b+=1){const C=b/o*h,P=Math.floor(C),N=C-P,W=N*N*(3-2*N),G=(P+1)%h,B=u[g+P]*(1-W)+u[g+G]*W,O=u[v+P]*(1-W)+u[v+G]*W;a[d*o+b]+=r*(B*(1-w)+O*w)}}i+=r,r*=.55}return a.map(c=>c/i)}function Gs(o,t,s,e){o[t*4]=s[0]*e,o[t*4+1]=s[1]*e,o[t*4+2]=s[2]*e,o[t*4+3]=255}function Vs(o,t,s){return[o[0]+(t[0]-o[0])*s,o[1]+(t[1]-o[1])*s,o[2]+(t[2]-o[2])*s]}function sa(o){const t=fe(4711),s=Mt(o,3,2,3,t),e=Mt(o,10,26,5,t),n=Mt(o,7,7,5,t),a=Mt(o,40,40,2,t),r=Mt(o,9,4,3,t),i=Mt(o,14,3,3,t),c=Mt(o,48,64,3,t),h=[];for(let p=0;p<1;p+=.022+t()**2*.085)h.push({from:p,hard:t(),tint:t()});const l=new Uint8Array(o*2);for(let p=0,w=0;p<l.length;p+=1){for(;w<h.length-1&&h[w+1].from<=p/l.length;)w+=1;l[p]=w}const u=new Float32Array(o*o),d=new Float32Array(o*o),m=new Uint8ClampedArray(o*o*4),f=[[186,168,142],[160,142,120],[204,190,164],[138,126,114],[174,156,132]];for(let p=0;p<o;p+=1)for(let w=0;w<o;w+=1){const g=p*o+w;let v=p/o+(s[g]-.5)*.11+(e[g]-.5)*.012;v-=Math.floor(v);const b=l[Math.floor(v*l.length)],C=h[b],P=b+1<h.length?h[b+1].from:1,N=Math.min(v-C.from,P-v)*o,W=(1-Ft(.2,5.5,N+5*n[g]))*Ft(.3,.62,i[g]+.25*C.hard),G=(1-Ft(.012,.05,Math.abs(r[g]-.42-.16*C.hard)))*Ft(.35,.7,C.hard),B=.44*C.hard+.3*n[g]+.26*e[g]-.34*W-.32*G-.2*Ft(.62,.8,a[g]);u[g]=B;const O=Vs(f[Math.floor(C.tint*f.length)],[128,118,108],Ft(.5,.78,i[g])*.75),j=(.5+.78*(B-.05)+.34*(c[g]-.5))*(1-.3*W)*(1-.34*G);Gs(m,g,O,j),d[g]=.78+.2*n[g]}return{size:o,relief:u,albedo:m,rough:d,depth:o/46}}function na(o){const t=fe(1577),s=Mt(o,12,12,4,t),e=Mt(o,60,60,2,t),n=Mt(o,18,2,3,t),a=16,r=7,i=new Float32Array(o*o),c=new Float32Array(o*o),h=new Uint8ClampedArray(o*o*4),l=[[206,192,166],[192,174,144],[216,204,180],[178,162,138],[198,178,144]],u=Array.from({length:a},()=>{const d=t(),m=Array.from({length:r},(f,p)=>(p+.28*(t()-.5)+d)%r/r).sort((f,p)=>f-p);return{cuts:m,looks:m.map(()=>({stone:Math.floor(t()*l.length),light:.88+t()*.18,out:t()}))}});for(let d=0;d<o;d+=1){const m=d/o*a,f=Math.floor(m),p=Math.min(m-f,1-(m-f))*(o/a),{cuts:w,looks:g}=u[f];for(let v=0;v<o;v+=1){const b=d*o+v,C=v/o;let P=w.findIndex(L=>L>C);P<0&&(P=0);const N=w[P]<C?w[P]+1:w[P],W=w[(P+w.length-1)%w.length],G=W>C?W-1:W,B=Math.min(p,(C-G)*o,(N-C)*o)+(s[b]-.5)*3,O=Ft(.4,3.4,B),j=g[P],st=O*(.55+.25*j.out)+.22*s[b]+.1*e[b];i[b]=st;const R=Ft(.5,.8,n[b])*.34,_=Vs([158,146,124],l[j.stone],O);Gs(h,b,_,(.72+.3*s[b])*j.light*(1-R)*(.8+.2*O)),c[b]=.86+.12*s[b]-.06*O}}return{size:o,relief:i,albedo:h,rough:c,depth:o/100}}const ts=new Map;function no(o,t,s){const e=document.createElement("canvas");e.width=o,e.height=o;const n=e.getContext("2d");if(!n)throw new Error("coastTextures: 2D canvas is unavailable");const a=n.createImageData(o,o);t(a.data),n.putImageData(a,0,0);const r=new Rs(e);return r.wrapS=Se,r.wrapT=Se,r.anisotropy=s,r}function aa({size:o,relief:t,albedo:s,rough:e,depth:n},a){const r=l=>(l+o)%o,i=no(o,l=>l.set(s),a);i.colorSpace=Ls;const c=no(o,l=>{for(let u=0;u<o;u+=1)for(let d=0;d<o;d+=1){const m=u*o+d,f=(t[u*o+r(d-1)]-t[u*o+r(d+1)])*n,p=(t[r(u+1)*o+d]-t[r(u-1)*o+d])*n,w=Math.hypot(f,p,1);l[m*4]=(.5+.5*f/w)*255,l[m*4+1]=(.5+.5*p/w)*255,l[m*4+2]=(.5+.5/w)*255,l[m*4+3]=255}},a),h=no(o,l=>{for(let u=0;u<e.length;u+=1)l[u*4]=255,l[u*4+1]=e[u]*255,l[u*4+2]=0,l[u*4+3]=255},a);return{map:i,normalMap:c,roughnessMap:h}}const ia={rock:sa,masonry:na};function es(o,t,s){const e=`${o}${t}`,n=ts.get(e)??ia[o](t);return ts.set(e,n),aa(n,s)}function ra(o){o.map.dispose(),o.normalMap.dispose(),o.roughnessMap.dispose()}const ca=new de,os=new S,ss=new Ue,la=new Es,ns=new S;function k(o,t,s={}){const e=o.index?o.toNonIndexed():o.clone();o.dispose(),os.set(...s.at??[0,0,0]),ss.setFromEuler(la.set(...s.turn??[0,0,0])),ns.set(...s.scale??[1,1,1]),e.applyMatrix4(ca.compose(os,ss,ns));for(const i of Object.keys(e.attributes))i!=="position"&&i!=="normal"&&e.deleteAttribute(i);const n=new ht(t),a=e.getAttribute("position").count,r=new Float32Array(a*3);for(let i=0;i<a;i+=1)n.toArray(r,i*3);return e.setAttribute("color",new ct(r,3)),e}function Ct(o){const t=As(o,!1);if(!t)throw new Error("meshKit: parts do not share the same attributes");for(const s of o)s.dispose();return t}function le(o){o.traverse(t=>{if(t instanceof ko&&t.dispose(),t instanceof V||t instanceof Ns){const{geometry:s,material:e}=t;s.dispose();for(const n of Array.isArray(e)?e:[e])n.dispose()}})}function yt(o,t,s){let e=Math.imul(o,374761393)^Math.imul(t,668265263)^Math.imul(s,2147483647);return e=Math.imul(e^e>>>13,1274126177),((e^e>>>16)>>>0)/4294967295}function ao(o){return o*o*o*(o*(o*6-15)+10)}function Wt(o,t,s){return o+(t-o)*s}function Be(o,t,s=0){const e=Math.floor(o),n=Math.floor(t),a=Math.floor(s),r=ao(o-e),i=ao(t-n),c=ao(s-a),h=Wt(Wt(yt(e,n,a),yt(e+1,n,a),r),Wt(yt(e,n+1,a),yt(e+1,n+1,a),r),i),l=Wt(Wt(yt(e,n,a+1),yt(e+1,n,a+1),r),Wt(yt(e,n+1,a+1),yt(e+1,n+1,a+1),r),i);return Wt(h,l,c)}function et(o,t,s,e){let n=0,a=.5,r=0,i=1;for(let c=0;c<e;c+=1)n+=a*(Be(o*i+c*17.3,t*i-c*9.1,s*i+c*5.7)*2-1),r+=a,a*=.5,i*=2.03;return n/r}function Oe(o,t,s){const e=o/t,n=Math.floor(e),a=e-n,r=Math.min(Math.max((a-.78)/.22,0),1);return Wt(yt(n,s,7),yt(n+1,s,7),r*r*(3-2*r))}const U=38,as=470,re=26,St=-7;function E(o,t,s){return it.smoothstep(s,o,t)}function To(o){return U+48*E(95,330,-o)}function he(o,t){return To(t)+2.6*E(78,130,-t)*et(o*.035,3.1,t*.035,3)}function je(o){return 23+24*E(60,170,o)+62*E(150,430,o)}class Po{constructor(t,s){this.columns=t,this.rows=s;const e=t*s;this.position=new Float32Array(e*3),this.shade=new Float32Array(e*3),this.uv=new Float32Array(e*2)}position;shade;uv;set(t,s,e,n,a,r,i,c,h){const l=s*this.columns+t;this.position.set([e,n,a],l*3),this.shade.set([1,c,h],l*3),this.uv.set([r,i],l*2)}occlude(t,s){for(let e=0;e<this.rows;e+=1)for(let n=0;n<this.columns;n+=1){const a=t(n,e);let r=0;for(let c=1;c<=5&&e+c<this.rows;c+=1)r+=Math.max(t(n,e+c)-a,0)/(c+1);let i=0;for(const c of[2,4]){const h=t(Math.max(n-c,0),e),l=t(Math.min(n+c,this.columns-1),e);i+=Math.max((h+l)/2-a,0)/c}this.shade[(e*this.columns+n)*3]=1/(1+s*(r*.55+i*.6))}}build(){const t=[];for(let e=0;e<this.rows-1;e+=1)for(let n=0;n<this.columns-1;n+=1){const a=e*this.columns+n,r=a+this.columns;t.push(a,a+1,r+1,a,r+1,r)}const s=new dt;return s.setAttribute("position",new ct(this.position,3)),s.setAttribute("shade",new ct(this.shade,3)),s.setAttribute("uv",new ct(this.uv,2)),s.setIndex(t),s.computeVertexNormals(),s}}function Ks(o,t,s,e){const n=t+3.2*et(o*.012,1.7,0,2),a=5.2*(Oe(n,5.4,11)-.45)+1.9*(Oe(n+1.1,1.9,23)-.5),r=.45+.95*Be(o*.05,n*.11,5),i=1-Math.abs(et(o*.021,8.3,t*.004,3)),c=-13*E(.78,1,i)*(1-.35*s),h=7*et(o*.034+4,t*.012,2.2,3),l=2.6*et(o*.13,t*.15,9.4,3)+1.1*et(o*.42,t*.5,1.3,2);return(a*r+c+h+l)*e}function ha(){const o=[];for(let t=0;t<=26;t+=1){const s=as*(1-t/26)**1.25;o.push(new ut(-je(s),-s-12))}for(let t=1;t<8;t+=1){const s=Math.PI*(1-t/8);o.push(new ut(Math.cos(s)*23,-12+Math.sin(s)*17))}for(let t=0;t<=18;t+=1){const s=as*(t/18)**1.25;o.push(new ut(je(s),-s-12))}return o}function ua(o){const t=new Kn(ha());t.arcLengthDivisions=600;const s=t.getLength(),e=.5,n=new ut,a=new ut,r=[],i=.72;for(let c=0;c<o;c+=1){const h=c/(o-1),l=h<i?e*(1-(1-h/i)**1.35):e+(1-e)*((h-i)/(1-i))**1.5;t.getPointAt(Math.min(l,1),n),t.getTangentAt(Math.min(l,1),a),r.push({x:n.x,z:n.y,nx:-a.y,nz:a.x,along:l*s})}return r}const Xs={high:{columns:420,rows:78,shoreColumns:460,shoreRows:62},medium:{columns:280,rows:56,shoreColumns:300,shoreRows:46},low:{columns:170,rows:34,shoreColumns:190,shoreRows:30}},io=9;function bo(o,t){const s=To(o.z),e=St+(s-St)*t,n=17*(1-t)**1.9,a=-4.5*Math.exp(-(((e-3.5)/2.6)**2)),r=-4*E(.9,1,t)**2,i=n+a+r+Ks(o.along,e,t,1),c=E(108,70,-o.z),h=Math.min(Math.max(i,1.5+n*.4),n+9-5*E(.6,.85,t));return i+(h-i)*c}function da(o){const t=ua(o.columns),s=o.rows+io,e=new Po(t.length,s),n=new Float32Array(t.length*s);return t.forEach((a,r)=>{const i=To(a.z);let c=0,h=0,l=St,u=0;for(let m=0;m<o.rows;m+=1){const f=m/(o.rows-1),p=bo(a,f),w=a.x+a.nx*p,g=a.z+a.nz*p,v=f<1?St+(i-St)*f+.8*et(a.along*.2,f*9,3,2):he(w,g);m>0&&(h+=Math.hypot(v-l,(p-u)*.35)),l=v,u=p,c=p,n[m*t.length+r]=p,e.set(r,m,w,v,g,a.along/re,h/re,E(.9,1,f),0)}const d=je(Math.max(-a.z-12,0));for(let m=1;m<=io;m+=1){const f=c-(d+c)*(m/io)**1.6,p=a.x+a.nx*f,w=a.z+a.nz*f,g=o.rows-1+m;n[g*t.length+r]=f,e.set(r,g,p,he(p,w),w,a.along/re,(h+(c-f)*.6)/re,1,0)}}),e.occlude((a,r)=>n[r*t.length+a],.42),{geometry:e.build(),feet:t}}const fa=[{x:-30,z:22,radius:8.5,height:17},{x:-47,z:9,radius:5.5,height:9},{x:8,z:32,radius:6.5,height:10},{x:29,z:25,radius:9,height:14},{x:-62,z:-22,radius:6.5,height:7.5},{x:-74,z:-70,radius:7.5,height:10}];function pa(o,t,s){return Array.from({length:t},(e,n)=>{const a=n/(t-1)*Math.PI*2,r=Math.cos(-a),i=Math.sin(-a),c=1+.35*et(r*1.1+s,i*1.1,s*3.3,2);return{x:o.x+r*o.radius*c,z:o.z+i*o.radius*c*.8,nx:r,nz:i,along:a*o.radius}})}function ma(o,t,s){const e=Math.round(s.columns*.12)+9,n=Math.round(s.rows*.42),a=pa(o,e,t),r=new Po(e,n),i=new Float32Array(e*n);return a.forEach((c,h)=>{const l=h===e-1?a[0]:c;for(let u=0;u<n;u+=1){const d=u/(n-1),m=St+(o.height*(1+.5*et(l.nx*1.4+t*7,l.nz*1.4,1,2)*d)-St)*d,f=Math.sqrt(1-d**7),p=2.2*d*d,w=t*40+(l.nx+1)*9+(l.nz+1)*14,g=3*(1-d)**2-o.radius*.34*d+Ks(w,m*1.3+t*11,d,.5),v=o.x+(l.x-o.x+l.nx*g)*f+p,b=o.z+(l.z-o.z+l.nz*g)*f;i[u*e+h]=g-(1-f)*o.radius,r.set(h,u,v,m,b,c.along/re+t*.31,(m-St)/re,0,0)}}),r.occlude((c,h)=>i[h*e+c],.3),{geometry:r.build(),feet:a}}function is(o,t,s,e){const n=[0,.1,.24,.45,.7,1],a=o.filter((l,u)=>u%s===0||u===o.length-1),r=[],i=[],c=[];a.forEach((l,u)=>{const d=e(l)-3;for(const m of n){const f=d+(t+3)*m;r.push(l.x+l.nx*f,1.5-.95*m,l.z+l.nz*f),i.push(m,l.along*1.55)}if(u!==a.length-1)for(let m=0;m<n.length-1;m+=1){const f=u*n.length+m,p=f+n.length;c.push(f,f+1,p,f+1,p+1,p)}});const h=new dt;return h.setAttribute("position",new mt(r,3)),h.setAttribute("edge",new mt(i,2)),h.setIndex(c),h}function rs(o){const t=As(o,!1);if(!t)throw new Error("terrain: parts do not share the same attributes");for(const s of o)s.dispose();return t}function wa(o){const t=Xs[o],s=da(t),e=(.8-St)/(U-St),n=[s.geometry],a=o==="low"?2:3,r=[is(s.feet,44,a,c=>bo(c,e))],i=s.feet.filter(c=>c.x<26&&c.z>-250).map(c=>{const h=bo(c,e)+2;return{...c,x:c.x+c.nx*h,z:c.z+c.nz*h}});return fa.forEach((c,h)=>{const l=ma(c,h+1,t);n.push(l.geometry),r.push(is(l.feet,15,2,()=>1.5)),i.push(...l.feet.filter(u=>u.nz>.2))}),{rock:rs(n),apron:rs(r),impacts:i}}function ga(o,t){const s=Xs[o],e=s.shoreColumns,n=Math.round(s.shoreRows*.62),a=Math.round(s.shoreRows*.24),r=[8,26,60,130,260,480,800,1300,2e3],i=a+n+r.length,c=new Po(e,i),h=new Float32Array(e*i),l=[[48,-5],[26,-2.2],[6,.1],[-14,1.8],[-44,4.4],[-128,8.2],[-172,13]],u=f=>{const p=f*(l.length-1),w=Math.min(Math.floor(p),l.length-2),g=l[w],v=l[w+1];return[g[0]+(v[0]-g[0])*(p-w),g[1]+(v[1]-g[1])*(p-w)]},d=46,m=260;for(let f=0;f<e;f+=1){const p=m+2900*Math.sinh(2.6*(f/(e-1)*2-1))/Math.sinh(2.6),w=26*Math.sin(p*.0042)+9*Math.sin(p*.019),g=E(-620,-60,p),v=E(260,900,p),b=E(420,1050,p)*(.75+.25*Math.sin(p*.0067)),C=34+16*Math.sin(p*.0031+1.2)+9*Math.sin(p*.013)+84*g+62*b+9*et(p*.011,2,0,3),P=t+w+60*v;let N=0,W=0,G=P+l[0][0],B=l[0][1];const O=(R,_,L,y,z)=>{W+=Math.hypot(R-G,_-B)*(z>.5?1:.9),G=R,B=_,h[N*e+f]=L,c.set(f,N,p,_,R,p/d,W/d,y,z),N+=1};for(let R=0;R<a;R+=1){const _=R/a,[L,y]=u(_),z=3.2*E(.62,.95,_)*et(p*.03,L*.03,4,3)+.35*et(p*.02,L*.05,8,2)*E(.3,.6,_);O(P+L,y+z,0,E(.88,1,_)*.5,1)}const j=P-176;for(let R=0;R<n;R+=1){const _=R/(n-1),L=12+(C+2)*_,y=58*(.55*E(0,.34,_)+.45*_),z=1-Math.abs(et(p*.0085,5.1,_*.35,4)),q=-34*E(.7,1,z)*E(0,.3,_),K=E(.16,.36,_),nt=9*(Oe(L+6*et(p*.006,1,0,2),11.5,31)-.5)+3.4*(Oe(L,4.1,47)-.5),tt=.4+Be(p*.018,L*.05,2),gt=9*et(p*.024,L*.02,6,4)+2.4*et(p*.1,L*.12,3,2),D=q+K*nt*tt+gt*(.35+.65*K)-6*E(.92,1,_)**2,X=1-E(.1,.34,_+.2*(Be(p*.02,4.4)-.5));O(j-y+D,L,D,Math.max(E(.93,1,_),.42*X),X)}const st={z:G,y:B};for(const R of r){const _=st.z-R,L=26*E(200,1300,R)*(.5+et(p*.0021,_*.0021,1,3))+2.4*et(p*.02,_*.02,1,2);O(_,st.y+(L+R*.012)*E(0,60,R),-R,1,0)}}return c.occlude((f,p)=>h[p*e+f],.11),c.build()}function va(o,t,s){const e=fe(907),n=new vo(1,1),a=new Vn;a.index=n.index,a.setAttribute("position",n.getAttribute("position")),a.setAttribute("uv",n.getAttribute("uv"));const r=t+s,i=new Float32Array(r*4),c=new Float32Array(r*4);for(let h=0;h<r;h+=1){const l=o[Math.floor(e()*o.length)];h<t?(i.set([l.x+l.nx*(4+e()*14),6+e()*9,l.z+l.nz*6,26+e()*26],h*4),c.set([.028+e()*.03,e(),7+e()*9,0],h*4)):(i.set([l.x+l.nx*e()*3,2+e()*2,l.z+l.nz*e()*3,9+e()*13],h*4),c.set([.13+e()*.12,e(),7+e()*15,1],h*4))}return a.setAttribute("puff",new Vo(i,4)),a.setAttribute("burst",new Vo(c,4)),a.instanceCount=r,a}const cs=11,ie=13,ls=-9;function xa(o,t){const s=o.getAttribute("position"),e=o.getAttribute("normal"),n=new Float32Array(s.count*2),a=new Float32Array(s.count*3);for(let r=0;r<s.count;r+=1){const i=s.getX(r),c=s.getY(r),h=s.getZ(r),l=r-r%3;let u=0,d=0,m=0;for(let w=0;w<3;w+=1)u+=e.getX(l+w),d+=e.getY(l+w),m+=e.getZ(l+w);const f=Math.hypot(u,m),p=Math.abs(d)>f*1.4;n[r*2]=(p?i:(i*-m+h*u)/Math.max(f,1e-6))/cs,n[r*2+1]=(p?h:c)/cs,a.set([t(i,c,h)*(d<-.5*Math.hypot(u,d,m)?.45:1),0,0],r*3)}return o.setAttribute("uv",new ct(n,2)),o.setAttribute("shade",new ct(a,3)),o}const T=(o,t,s,e,n)=>k(new He(o,t,s),e,n);function It(o,t,s){const e=[];for(let n=0;n<o.length-1;n+=1){const[a,r,i]=o[n],[c,h]=o[n+1],l=new Fs([new ut(Math.max(a,.001),r),new ut(Math.max(c,.001),h)],t);e.push(k(l,i,{at:s}))}return e}const Qt=[[-18,-80],[-21.5,-66],[-18,-58],[-18,-40],[-20.5,-30],[-13,-13],[-4.5,-3],[4.5,-3],[13,-13],[20.5,-30],[18,-40],[18,-58],[21.5,-66],[18,-80]],ba=[1,4,6,7,9,12],_e=[0,-42];function Vt([o,t],s){return[_e[0]+(o-_e[0])*s,_e[1]+(t-_e[1])*s]}function ya(){const o=[],t=(i,c,h,l,u,d,m,f)=>{o.push(i[0],c,i[1],h[0],l,h[1],u[0],d,u[1],i[0],c,i[1],u[0],d,u[1],m[0],f,m[1])},s=[],e=U+ie,n=[[ls,1.24],[3.2,1.085],[10.2,1.012],[10.5,1.032],[11.1,1.04],[11.7,1.03],[12,1],[ie,1]];for(let i=0;i<Qt.length;i+=1){const c=Qt[i],h=Qt[(i+1)%Qt.length];for(let p=0;p<n.length-1;p+=1){const[w,g]=n[p],[v,b]=n[p+1];t(Vt(c,g),U+w,Vt(h,g),U+w,Vt(h,b),U+v,Vt(c,b),U+v)}const l=Math.hypot(h[0]-c[0],h[1]-c[1]),u=Math.max(Math.round(l/3.3),1),d=Math.atan2(-(h[1]-c[1]),h[0]-c[0]);for(let p=0;p<u;p+=1){const w=(p+.5)/u,[g,v]=Vt([c[0]+(h[0]-c[0])*w,c[1]+(h[1]-c[1])*w],.966),b=l/u*.66;s.push(T(b,1.7,1.25,"#fbf3e4",{at:[g,e+.85,v],turn:[0,d,0]})),s.push(T(b+.16,.22,1.5,"#f4e8cf",{at:[g,e+1.78,v],turn:[0,d,0]}))}const[m,f]=Vt([(c[0]+h[0])/2,(c[1]+h[1])/2],.955);s.push(T(l*.97,.9,.9,"#efe4cd",{at:[m,e+.3,f],turn:[0,d,0]}))}const a=new dt;a.setAttribute("position",new mt(o,3)),a.computeVertexNormals(),s.push(k(a,"#fff8ec"));const r=new So(Qt.map(([i,c])=>new ut(i,-c)));s.push(k(new Ws(r),"#e6d9bd",{at:[0,e-.1,0],turn:[-Math.PI/2,0,0]}));for(const i of ba){const[c,h]=Vt(Qt[i],1.035),l="#fdf5e6";s.push(...It([[.2,-4.2,l],[.75,-2.9,l],[1.15,-1.7,l],[1.65,-.9,"#fbf0d8"],[1.72,-.55,l],[1.45,-.4,l],[1.42,2.5,"#fbf0d8"],[1.78,2.65,"#fbf0d8"],[1.78,2.95,"#e8d6b6"],[1.35,3.7,"#e8d6b6"],[.6,4.35,"#e8d6b6"],[.16,4.6,"#fbf0d8"],[.3,4.95,"#fbf0d8"],[0,5.2,l]],12,[c,e+.4,h]));for(let u=0;u<4;u+=1){const d=u/4*Math.PI*2+.5;s.push(T(.16,1.1,.36,"#1d1610",{at:[c+Math.cos(d)*1.43,e+1.7,h+Math.sin(d)*1.43],turn:[0,-d,0]}))}}for(const i of[-1,1]){const c=i*19.4,h=[0,0,i*.03];s.push(T(2.6,9.4,9.6,"#fff1d2",{at:[c,U+4.5,-49],turn:h})),s.push(T(3.2,.7,10.8,"#fff6df",{at:[c,U+9.4,-49],turn:h}));for(const u of[-3.9,3.9])s.push(T(3.1,8.8,1.2,"#fff6df",{at:[c,U+4.4,-49+u],turn:h}));const l=c+i*1.36;s.push(T(.16,4.6,4,"#120d09",{at:[l,U+2.1,-49]})),s.push(k(new zt(2,2,.16,20,1,!1,0,Math.PI),"#120d09",{at:[l,U+4.4,-49],turn:[Math.PI/2,0,Math.PI/2]}));for(let u=0;u<=8;u+=1){const d=u/8*Math.PI;s.push(T(.5,.92,.72,u===4?"#ffffff":"#f6ead0",{at:[l,U+4.4+Math.sin(d)*2.4,-49+Math.cos(d)*2.4],turn:[Math.PI/2-d,0,0]}))}s.push(T(.5,1.5,1.9,"#fffaf0",{at:[l,U+8.1,-49]}));for(let u=0;u<5;u+=1)s.push(T(1.3,.5,5.4+u*.5,"#ece0c6",{at:[l+i*(.6+u*1.1),U-.4-u*.5,-49]}));for(const u of[-34,-62,-72])s.push(T(1.1,1.3,1.7,"#fff1d2",{at:[i*19.5,U+6.6,u]})),s.push(T(1.3,.8,1.1,"#120d09",{at:[i*19.6,U+6.6,u]}))}s.push(T(17,6.5,26,"#fff6e6",{at:[0,e+3.1,-61]})),s.push(T(18.4,.7,27.4,"#fff3d6",{at:[0,e+6.6,-61]})),s.push(T(17.4,1,26.4,"#f0e4ca",{at:[0,e+7.3,-61]}));for(const i of[-1,1])for(let c=0;c<5;c+=1){const h=-51.5-c*4.7;s.push(T(.3,2.3,1.7,"#fff6df",{at:[i*8.55,e+3.6,h]})),s.push(T(.36,1.7,1.1,"#1a1512",{at:[i*8.57,e+3.6,h]}))}return s.push(T(6.5,4.2,9,"#f8ecd4",{at:[0,e+9.4,-64]})),xa(Ct(s),(i,c,h)=>{const l=c-U,u=.38*E(8,10.3,l)*(1-E(10.35,10.5,l)),d=.42*(1-E(ls,5,l)),m=Math.hypot(i/19,(h+42)/40)<.9&&l>ie-.5?.24*(1-E(ie,ie+3,l)):0;return 1-Math.max(u,d,m)})}const Nt="#c3261b",Et="#f7f2e6",Z="#8f1d15",Zs=[0,U+ie-.2,-24],Zt=18,Ma=3.2+Zt+3.4;function ka(){const o=Zs,[t,s,e]=o,n=3.2,a=n+Zt,r=[];r.push(...It([[6.6,-.4,"#d9ccb2"],[6.4,.5,Et],[5.6,.6,Et],[5.2,2.8,"#d9ccb2"],[5.7,2.95,"#d9ccb2"],[5.7,n,Et],[4,n+.05,Et]],8,o));const i=7,c=m=>3.02+1.05*(1-m)**1.7,h=[];for(let m=0;m<i;m+=1){const f=m%2?Et:Nt,p=m%2?0:.055;for(let w=0;w<4;w+=1){const g=(m+w/4)/i;w===0?h.push([c(g)+p,n+Zt*g,f]):h.push([c(g)+p,n+Zt*g,f])}h.push([c((m+1)/i)+p,n+Zt*(m+1)/i-.001,f])}r.push(...It(h,36,o)),r.push(T(1.7,3,.5,"#d9ccb2",{at:[t,s+1.7,e+5.25]})),r.push(T(1.1,2.4,.6,"#23201d",{at:[t,s+1.5,e+5.28]}));for(const m of[-1,1])for(let f=0;f<3;f+=1){const p=.2+f*.28,w=m>0?.35:Math.PI-.35,g=c(p);r.push(T(.4,1.5,.95,"#e5dcc8",{at:[t+Math.cos(w)*g,s+n+Zt*p,e+Math.sin(w)*g],turn:[0,-w,0]})),r.push(T(.5,1.1,.55,"#1c2126",{at:[t+Math.cos(w)*g,s+n+Zt*p,e+Math.sin(w)*g],turn:[0,-w,0]}))}r.push(...It([[3.05,a-.9,Et],[3.4,a-.5,Et],[4.25,a-.05,Nt],[4.6,a,Nt],[4.6,a+.35,"#7d776c"],[2.4,a+.36,"#7d776c"]],36,o));const l=s+a+.35,u=20;for(let m=0;m<u;m+=1){const f=m/u*Math.PI*2,p=Math.cos(f),w=Math.sin(f);r.push(k(new zt(.055,.07,1.5,6),Z,{at:[t+p*4.4,l+.75,e+w*4.4]})),r.push(k(new rt(.11,6,5),Z,{at:[t+p*4.4,l+1.55,e+w*4.4]})),m%2&&r.push(T(.8,.5,.18,Et,{at:[t+p*3.75,s+a-.42,e+w*3.75],turn:[0,-f,0]}))}for(const m of[.45,.95,1.45])r.push(k(new ce(4.4,m>1.2?.075:.04,5,40),Z,{at:[t,l+m,e],turn:[Math.PI/2,0,0]}));r.push(...It([[2.35,a+.35,Nt],[2.35,a+1.5,Z],[2.5,a+1.55,Z],[2.5,a+1.72,Z],[2,a+1.73,Z]],28,o));const d=10;for(let m=0;m<d;m+=1){const f=m/d*Math.PI*2;for(const p of[-1,1])r.push(k(new zt(.05,.05,3.45,5),Z,{at:[t+Math.cos(f)*2.24,s+a+3.4,e+Math.sin(f)*2.24],turn:[p*.21*Math.sin(f+Math.PI/2),0,-p*.21*Math.cos(f+Math.PI/2)]}))}return r.push(k(new ce(2.24,.05,5,32),Z,{at:[t,s+a+3.4,e],turn:[Math.PI/2,0,0]})),r.push(...It([[2.2,a+5.05,Z],[2.75,a+5.1,Nt],[2.75,a+5.35,Nt],[2.35,a+5.95,Nt],[1.65,a+6.55,Nt],[.75,a+6.95,Z],[.5,a+7,Z],[.5,a+7.4,Z],[.72,a+7.6,Z],[.6,a+7.95,Z],[.1,a+8.2,Z],[.05,a+11.4,Z]],24,o)),r.push(T(1.7,.1,.1,Z,{at:[t,s+a+9.8,e]})),r.push(T(.5,.5,.05,Z,{at:[t+.8,s+a+9.8,e]})),$s(Ct(r),(m,f)=>1-.3*E(a-2.4,a-.4,f-s)*(1-E(a-.1,a,f-s)))}function Sa(){const o=[];for(let e=0;e<9;e+=1){const n=e/8,a=.62+.72*Math.sin(Math.PI*(.12+.76*n)),r=-1.45+2.9*n;o.push(new ut(a*.86,r-.13),new ut(a,r),new ut(a*.9,r+.13))}const s=new Fs(o,24);return s.normalizeNormals(),s}function $s(o,t){const s=o.getAttribute("position"),e=new Float32Array(s.count*3);for(let n=0;n<s.count;n+=1)e[n*3]=t(s.getX(n),s.getY(n),s.getZ(n));return o.setAttribute("shade",new ct(e,3)),o}const za=["#b0532f","#bd6138","#a24a2a","#c4703f"],Ca=["#f7f3ea","#fbf8f1","#f2ecdf","#f7f3ea","#efe0bd"],Aa=["#2f66a8","#e0b23c","#7d8a8f","#2f66a8","#a5402b"];function yo(o,t,s){const e=o/2,n=s/2,a=[[-e,0,n],[e,0,n],[0,t,n],[e,0,-n],[-e,0,-n],[0,t,-n],[-e,0,-n],[-e,0,n],[0,t,n],[-e,0,-n],[0,t,n],[0,t,-n],[e,0,n],[e,0,-n],[0,t,-n],[e,0,n],[0,t,-n],[0,t,n]].flat(),r=new dt;return r.setAttribute("position",new mt(a,3)),r.computeVertexNormals(),r}function Ta(o,t,s){const e=p=>p[Math.floor(s()*p.length)],n=6+s()*4.5,a=7+s()*6,r=s()<.45?1:s()<.75?2:3,i=1+r*2.7,c=he(o,t)-.6,h=Math.round(s()*2)*(Math.PI/2)+(s()-.5)*.35,l=Math.cos(h),u=Math.sin(h),d=(p,w,g)=>({at:[o+p*l+g*u,c+w,t-p*u+g*l],turn:[0,h,0]}),m=e(Aa),f=[T(n,i,a,e(Ca),d(0,i/2,0)),T(n+.08,.9,a+.08,m,d(0,.7,0)),k(yo(n+1,1.5+s()*.9,a+1),e(za),d(0,i,0)),T(.8,1.8,.8,"#f7f3ea",d(n*.24,i+1.2,a*.2))];for(let p=0;p<r;p+=1){const w=1.9+p*2.7;for(const g of[-n*.25,n*.25])for(const v of[-1,1])f.push(T(1.05,1.5,.12,p===0&&g<0?m:"#2a3038",d(g,w,v*(a/2+.03))));for(const g of[-a*.27,a*.27])for(const v of[-1,1])f.push(T(.12,1.5,1.05,"#2a3038",d(v*(n/2+.03),w,g)))}return f}function Pa(o,t){const s=he(o,t)-.5,e=(i,c,h)=>({at:[o+i,s+c,t+h]}),n="#fbf8f1",a="#d8c7a4",r=[T(17,14,34,n,e(0,7,-17)),k(yo(18.4,5,35),"#b0532f",e(0,14,-17)),T(17.4,.7,1.2,a,e(0,14,.2)),k(yo(13,5.5,1.2),n,e(0,14.3,.2)),T(3.4,5.6,.5,a,e(0,2.8,.4)),T(2.4,4.8,.6,"#3a2a20",e(0,2.4,.45)),T(2.6,3,.5,a,e(0,9.8,.3)),T(1.8,2.3,.6,"#2a3038",e(0,9.8,.35)),T(26,1,8,a,e(0,0,4)),T(30,1,11,a,e(0,-.8,5)),...It([[5,14,n],[5,18,a],[5.3,18.3,"#b9c0c0"],[4.4,20.6,"#b9c0c0"],[2.6,22.4,"#b9c0c0"],[.8,23.2,a],[.7,24.6,a],[0,25.4,a]],12,[o,s,t-26])];for(const i of[-1,1]){const c=i*11;r.push(T(6,20,6,n,e(c,10,-2))),r.push(T(6.7,.7,6.7,a,e(c,14,-2))),r.push(T(6.8,.8,6.8,a,e(c,20,-2)));for(const h of[-1,1])r.push(T(.5,20,.5,a,e(c+h*2.95,10,1))),r.push(T(.2,3.2,1.7,"#2a3038",e(c+h*3,17,-2)));r.push(T(1.7,3.2,.2,"#2a3038",e(c,17,1.02))),r.push(...It([[3.1,20.4,n],[2.7,21.4,"#c8cfcf"],[3,22.6,"#c8cfcf"],[2.5,24.4,"#c8cfcf"],[1.3,26,"#c8cfcf"],[.6,27.6,"#c8cfcf"],[.2,30,a],[.05,32,a]],8,[o+c,s,t-2])),r.push(T(1.2,.16,.16,a,e(c,31.4,-2)))}return r}const De=[-34,-262];function Ra(o,t){const s=Pa(...De),e=[];for(let a=0;e.length<t&&a<t*14;a+=1){const r=205+235*o()**1.15,i=je(r-12)-13,c=-i+i*1.7*o()**1.6,h=-r;Math.abs(c-De[0])<22&&h>De[1]-46&&h<De[1]+26||e.some(([u,d])=>Math.hypot(u-c,d-h)<11.5)||(e.push([c,h]),s.push(...Ta(c,h,o)))}const n=new Map;return $s(Ct(s),(a,r,i)=>{const c=`${Math.round(a/6)},${Math.round(i/6)}`,h=n.get(c)??he(a,i);return n.set(c,h),.68+.32*E(0,5,r-h)})}const La=-172,Jt=1.55,_a=420,Da={high:{maps:512,anisotropy:8,veils:16,blasts:46,houses:92},medium:{maps:512,anisotropy:4,veils:11,blasts:28,houses:70},low:{maps:256,anisotropy:2,veils:6,blasts:12,houses:44}};function Na(){const o=[],t=[];for(const n of[-1,1])for(let a=0;a<=14;a+=1){const r=o.length/3;o.push((a/14)**1.6,-1,n,(a/14)**1.6,1,n),a<14&&t.push(r,r+1,r+2,r+1,r+3,r+2)}const e=new dt;return e.setAttribute("position",new mt(o,3)),e.setIndex(t),e}class Ea{group=new Bt;headland=new Bt;beams;glare;crowd;fans=[];flag;matrix=new de;maps;constructor(t,s){const e=fe(1577),n=Da[t.tier],a=es("rock",n.maps,n.anisotropy),r=es("masonry",n.maps,n.anisotropy);this.maps=[a,r];const i=wa(t.tier),c=new V(i.rock,Jo(a,s,Jt,!1)),h=new V(ya(),q0(r,s,Jt)),l=U0(s,Jt,.72),u=new V(ka(),l),d=new V(Ra(e,n.houses),l),m=new V(i.apron,Z0(s));m.renderOrder=1;const f=new V(va(i.impacts,n.veils,n.blasts),$0(s));f.frustumCulled=!1,f.renderOrder=1;const[p,w,g]=Zs,v=w+Ma,b=new V(Sa(),new jt({color:"#fff3d0",emissive:"#ffb648",emissiveIntensity:1.7,roughness:.18,flatShading:!0,fog:!1}));b.position.set(p,v,g);const C=new V(new zt(2.2,2.2,3.4,20,1,!0),new jt({color:"#bcd6dc",transparent:!0,opacity:.24,roughness:.08,metalness:.4,depthWrite:!1,fog:!1}));C.position.copy(b.position),this.beams=new V(Na(),J0(s,_a)),this.beams.position.copy(b.position),this.beams.frustumCulled=!1,this.beams.renderOrder=1,this.glare=new V(new vo(2,2),oa(s)),this.glare.position.copy(b.position),this.glare.frustumCulled=!1,this.glare.renderOrder=1;const P=Ct([k(new lt(.3,.6,3,8),"#ffffff",{at:[0,1.15,0],scale:[1.1,1,.8]}),k(new lt(.13,.6,2,6),"#2c3140",{at:[-.15,.4,0]}),k(new lt(.13,.6,2,6),"#2c3140",{at:[.15,.4,0]}),k(new rt(.2,8,7),"#d9a47c",{at:[0,1.95,0]}),k(new lt(.09,.6,2,5),"#ffffff",{at:[-.45,1.75,0],turn:[0,0,.45]}),k(new lt(.09,.6,2,5),"#ffffff",{at:[.45,1.75,0],turn:[0,0,-.45]})]),N=Math.round(130*t.particleScale);this.crowd=new ko(P,new Ko({vertexColors:!0}),N),this.crowd.frustumCulled=!1;const W=["#e4572e","#f5bd60","#1e64b7","#22a48c","#f7f4ec","#c4223f","#2b2d42","#5b6478"],G=new ht;for(let L=0;L<N;L+=1){const y=L<N*.72,z=y?-11-e()*64:-86-e()*80,q=z>-30?5+15*((-z-3)/27)**.85:z>-58?17.5:18.5,K=y?-(q-2.4-e()*2.2):-14-e()*13,nt=y?U+13.1:he(K,z)-.1;this.fans.push({x:K,y:nt,z,phase:e()*6.28,pace:3+e()*4}),this.crowd.setColorAt(L,G.set(W[Math.floor(e()*W.length)]??"#ffffff"))}const B=new Ko({vertexColors:!0,side:Ut}),O=new V(Ct([k(new zt(.1,.16,13,8),"#e4e2dc"),k(new rt(.26,8,6),"#d9b44a",{at:[0,6.6,0]})]),B);O.position.set(0,U+27,-50);const j=new vo(7.5,5,18,6);j.translate(3.75,0,0);const st=[],R=j.getAttribute("position");for(let L=0;L<R.count;L+=1){const y=Math.hypot(R.getX(L)-3,R.getY(L));G.set(y<1?"#f2d64b":R.getX(L)<3?"#0a6b32":"#c9101d").toArray(st,L*3)}j.setAttribute("color",new mt(st,3)),this.flag=new V(j,B),this.flag.position.set(0,U+30.7,-50),this.flag.rotation.y=-2.3,this.headland.add(c,h,u,d,m,f,b,C,this.beams,this.glare,this.crowd,O,this.flag),this.headland.scale.set(-Jt,Jt,Jt),this.headland.position.set(0,0,La);const _=new V(ga(t.tier,qs),Jo(a,s,1,!0));this.group.add(this.headland,_)}update(t,s,e){this.group.position.x=t,this.beams.rotation.y=s*.42;const n=.1+.55*e;this.beams.material.uniforms.uStrength.value=n,this.glare.material.uniforms.uStrength.value=n,this.glare.material.uniforms.uSweep.value=s*.42,this.fans.forEach((r,i)=>{const c=Math.max(Math.sin(s*r.pace+r.phase),0)*.35;this.crowd.setMatrixAt(i,this.matrix.makeRotationY(r.phase).setPosition(r.x,r.y+c,r.z))}),this.crowd.instanceMatrix.needsUpdate=!0;const a=this.flag.geometry.getAttribute("position");for(let r=0;r<a.count;r+=1){const i=a.getX(r);a.setZ(r,Math.sin(i*1.1-s*7+a.getY(r)*.4)*.12*i)}a.needsUpdate=!0}dispose(){le(this.group);for(const t of this.maps)ra(t);this.group.removeFromParent()}}const Q={classic15:{id:"classic15",label:"15m",faceHeight:15,faceWidth:23,power:2,peelSpeed:12.5,waveSpeed:11,hollow:21,rideLength:470,push:.0375,grip:.2,restLine:.48,scoreScale:1},nazare22:{id:"nazare22",label:"22m",faceHeight:22,faceWidth:30,power:2.2,peelSpeed:15.5,waveSpeed:13.5,hollow:24,rideLength:610,push:.0355,grip:.17,restLine:.56,scoreScale:1.5},giant30:{id:"giant30",label:"30m",faceHeight:30,faceWidth:37,power:2.35,peelSpeed:18.5,waveSpeed:16,hollow:30,rideLength:730,push:.0345,grip:.15,restLine:.6,scoreScale:2.2}},ro=["classic15","nazare22","giant30"],Ys=.64,ke=24,Qs=6.8,Js={right:{rate:.42,phase:0},left:{rate:.37,phase:.8}},tn=.3;function F(o,t,s){return Math.min(Math.max(o,t),s)}function A(o,t,s){return o+(t-o)*s}function M(o,t,s){const e=F((s-o)/(t-o),0,1);return e*e*(3-2*e)}function Ht(o){return Math.exp(-o*o)}function wt(o,t){const s=2*t-o.breakRightX-o.breakLeftX;return .5*(o.breakLeftX-o.breakRightX+Math.sqrt(s*s+ke*ke))}function Kt(o,t,s){const e=Math.max(2*s+o.breakRightX-o.breakLeftX,ke);return .5*(o.breakRightX+o.breakLeftX+t*Math.sqrt(e*e-ke*ke))}function Ot(o){return .5*(o.breakRightX+o.breakLeftX)}function qe(o){const t=A(.5,1,M(-36,5,o)),s=1+.16*Ht((o-26)/62),e=A(1,.34,M(55,280,o));return t*s*e}function Ve(o,t){const s=M(o.channelRightX-40,o.channelRightX+190,t),e=M(-o.channelLeftX-40,-o.channelLeftX+190,-t);return 1-.8*(s+e)}function Pe(o,t){return o.width*(1+.4*M(45,240,t)+.15*(1-M(-40,0,t)))}function J(o){const t=o/80;return 10*(Math.sqrt(1+t*t)-1)}function en(o,t,s){const e=.07*t,n=.5*(o+Math.sqrt(o*o+e*e))/t,a=Math.pow(Math.max(1-n,1e-4),s),r=Ht(Math.min(o,0)/(1.7*t));return a*r-.07*Ht((n-1.15)/.45)}function Wa(o,t,s){const e=wt(o,t),n=J(t)-s,a=Pe(o,e),r=1-M(-12,1,e+5*Math.abs(n/a-.55)),i=M(-14,-3,n),c=a+9+F(-.35*e,0,70),h=1-M(c-12,c+8,n),l=M(.22,.5,Ve(o,t));return r*i*h*l}function ot(o,t,s){const e=wt(o,t),n=J(t)-s,a=Pe(o,e),r=Ve(o,t),i=o.amp*qe(e)*r;let c=i*en(n,a,o.power);const h=(1-M(-30,2,e))*M(.22,.5,r);c+=i*.32*h*Ht((n/a-.72)/.34);const l=n+.46*(e-30);c+=i*.24*Ht(l/(.62*o.width))*(1-M(-46,-9,n))*Ht((e-30)/190),c+=o.amp*.4*Ht((n+235)/40),c+=o.amp*.045*Math.sin(.043*n)*(1-M(-320,-90,n));const u=s-o.flow,d=Ht((e-30)/190);c+=d*(.1*Math.sin(.52*t+.33*u)+.08*Math.sin(.87*u-.24*t+1.7)+.05*Math.sin(1.13*t-.71*u+.6));const m=h*M(-8,4,n)*(1-M(a,a+22,n));return c+=m*(1.7*Math.sin(.19*t+.9*o.time)*Math.sin(.23*u+.7)+1.3*Math.sin(.37*t-.7*o.time)*Math.sin(.33*u)+.7*Math.sin(.83*t-.6*u)),c}function on(o,t){const s=wt(o,t);return(1-M(.62*o.hollow,1.3*o.hollow,s))*M(.6,.85,Ve(o,t))}function sn(o,t,s){return s*on(o,t)*Ys*Pe(o,wt(o,t))}function nn(o,t,s){const e=J(t),n=Pe(o,wt(o,t)),a=ot(o,t,e+.03*n),r=ot(o,t,e-Ys*n),i=s*on(o,t),c=1-i*i,h=A(c,Math.sqrt(Math.max(c,0)),.55);return r+(a-r)*(h+.1*i*(1-i))}function co(o){let t=1/0,s=-1/0;for(let n=-o.faceWidth;n<o.faceWidth*2.5;n+=.1){const a=en(n,o.faceWidth,o.power);t=Math.min(t,a),s=Math.max(s,a)}let e=0;for(let n=-40;n<200;n+=.5)e=Math.max(e,qe(n));return{amp:o.faceHeight/((s-t)*e),peakSize:e}}const Fa={classic15:co(Q.classic15),nazare22:co(Q.nazare22),giant30:co(Q.giant30)};function an(o,t,s){const{rate:e,phase:n}=Js[s];return t.peelSpeed*(o-Qs+tn*(Math.sin(e*o+n)-Math.sin(n)))}function Ia(o,t){return an(o,t,"right")}function Ha(o,t){return-an(o,t,"left")}function Ba(o,t,s){const{rate:e,phase:n}=Js[s];return t.peelSpeed*(1+tn*e*Math.cos(e*o+n))}function Pt(o,t){const{amp:s,peakSize:e}=Fa[t.id],n=A(.62,1,M(0,Qs,o));return{amp:s*n,width:t.faceWidth,power:t.power,breakRightX:Ia(o,t),breakLeftX:Ha(o,t),hollow:t.hollow*(1-.2*Math.cos(.42*o)),channelRightX:t.rideLength,channelLeftX:-t.rideLength,flow:t.waveSpeed*o,time:o,faceScale:t.faceHeight*n/e}}const te=.2;function pe(o,t,s){const e=ot(o,t,s),n=(ot(o,t+te,s)-ot(o,t-te,s))/(2*te),a=(ot(o,t,s+te)-ot(o,t,s-te))/(2*te),r=Math.hypot(n,1,a),i=wt(o,t),c=Pe(o,i),h=Ve(o,t),l=J(t)-s,u=l/c,d=o.faceScale*qe(i)*h,m=o.amp*qe(i)*h*.97,f=M(-10,-3,i)*(1-M(.5*o.hollow,.9*o.hollow,i)),p=M(.08,.22,u)*(1-M(.62,.8,u)),w=f*p*M(.6,.85,h);return{height:e,nx:-n/r,ny:1/r,nz:-a/r,gradX:n,gradZ:a,slope:a,faceProgress:F((e-(m-d))/Math.max(d,.01),0,1),faceU:u,crestDistance:l,side:t<Ot(o)?"left":"right",pocket:i,foamIntensity:Wa(o,t,s),inBarrelZone:w>.3,barrelDepth:w,lipHeight:nn(o,t,1),lipOverhang:sn(o,t,1),localFaceHeight:d}}function ee(o,t,s){return{y:nn(o,t,s),z:J(t)-sn(o,t,s)}}const Oa=`
attribute float size;
attribute vec4 look;
uniform float uPixels;
uniform float uMaxSize;
varying vec4 vLook;
varying vec3 vWorld;
void main() {
  if (size <= 0.0) {
    vLook = vec4(0.0);
    vWorld = position;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 1.0;
    return;
  }
  vLook = look;
  vWorld = position;
  vec4 mv = viewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float s = size * uPixels / max(-mv.z, 0.4);
  // Clouds that would swallow the lens thin out instead of covering the screen.
  vLook.x *= clamp(uMaxSize * 1.6 / max(s, 1.0), 0.0, 1.0) * smoothstep(0.6, 3.5, -mv.z);
  gl_PointSize = clamp(s, 1.0, uMaxSize);
}
`,ja=`
${xt}
varying vec4 vLook;
varying vec3 vWorld;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r = length(c);
  if (r > 1.0) discard;
  float n = texture2D(uNoise, gl_PointCoord * 0.31 + vLook.yz).r;
  float cloud = (1.0 - smoothstep(0.1, 1.0, r + (n - 0.5) * 1.1)) * (1.0 - smoothstep(0.62, 1.0, r));
  // look.w: 0 = billowing cloud, 1 = a handful of separate drops.
  vec2 g = gl_PointCoord * 9.0 + vLook.yz * 37.0;
  vec4 seed = texture2D(uNoise, (floor(g) + 0.5) * 0.137);
  float drop = length(fract(g) - 0.5 - (seed.gb - 0.5) * 0.5) / (0.1 + 0.26 * fract(seed.r * 7.0));
  float drops = (1.0 - smoothstep(0.35, 1.0, drop)) * step(0.45, fract(seed.r * 13.0)) * (1.0 - smoothstep(0.3, 1.0, r));
  float a = vLook.x * mix(cloud, drops, vLook.w);
  if (a < 0.01) discard;
  float top = clamp(0.5 - c.y * 0.45 + (n - 0.5) * 0.7, 0.0, 1.0);
  vec3 toPoint = vWorld - cameraPosition;
  float back = pow(max(dot(normalize(toPoint), uSunDir), 0.0), 6.0);
  vec3 color = (mix(uZenith, uHorizon, 0.6) * 0.62 + 0.18) * mix(0.72, 1.05, top) + uSunColor * (0.17 * top + 0.32 * back);
  gl_FragColor = vec4(applyHaze(color, toPoint), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;class qa{points;count;position;size;look;velocity;spec;live;cursor=0;constructor(t,s){this.count=t,this.position=new Float32Array(t*3),this.size=new Float32Array(t),this.look=new Float32Array(t*4),this.velocity=new Float32Array(t*3),this.spec=new Float32Array(t*7);const e=new dt,n=(h,l)=>new ct(h,l).setUsage(ze),a=n(this.position,3),r=n(this.size,1),i=n(this.look,4);this.live=[a,r,i],e.setAttribute("position",a),e.setAttribute("size",r),e.setAttribute("look",i);const c=new ue({vertexShader:Oa,fragmentShader:ja,uniforms:{...s,uPixels:{value:1},uMaxSize:{value:256}},transparent:!0,depthWrite:!1});this.points=new Ns(e,c),this.points.frustumCulled=!1,this.points.renderOrder=5}setLens(t,s){const{uPixels:e,uMaxSize:n}=this.points.material.uniforms;e&&(e.value=t),n&&(n.value=s)}emit(t){const s=this.cursor;this.cursor=(s+1)%this.count;const e=s*3;this.position[e]=t.x,this.position[e+1]=t.y,this.position[e+2]=t.z,this.velocity[e]=t.vx,this.velocity[e+1]=t.vy,this.velocity[e+2]=t.vz;const n=s*7;this.spec[n]=0,this.spec[n+1]=t.life,this.spec[n+2]=t.size,this.spec[n+3]=t.grow,this.spec[n+4]=t.alpha,this.spec[n+5]=t.gravity,this.spec[n+6]=t.drag;const a=s*4;this.look[a]=0,this.look[a+1]=Math.random(),this.look[a+2]=Math.random(),this.look[a+3]=t.wet}update(t){const{position:s,velocity:e,spec:n,size:a,look:r}=this;for(let i=0;i<this.count;i+=1){const c=i*7,h=n[c+1]??0;if(h<=0)continue;const l=(n[c]??0)+t;if(n[c]=l,l>=h){n[c+1]=0,a[i]=0,r[i*4]=0;continue}const u=i*3,d=Math.exp(-(n[c+6]??0)*t),m=(e[u]??0)*d,f=(e[u+1]??0)*d-(n[c+5]??0)*t,p=(e[u+2]??0)*d;e[u]=m,e[u+1]=f,e[u+2]=p,s[u]=(s[u]??0)+m*t,s[u+1]=(s[u+1]??0)+f*t,s[u+2]=(s[u+2]??0)+p*t;const w=l/h;a[i]=(n[c+2]??0)*(1+(n[c+3]??0)*w),r[i*4]=(n[c+4]??0)*Math.min(w*9,1)*(1-w)**1.3}for(const i of this.live)i.needsUpdate=!0}clear(){this.spec.fill(0),this.size.fill(0),this.look.fill(0)}dispose(){this.points.geometry.dispose(),this.points.material.dispose(),this.points.removeFromParent()}}const ge=84,lo=2.6,Ua=`
attribute vec3 trail;
varying vec3 vTrail;
varying vec3 vWorld;
void main() {
  vTrail = trail;
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  gl_Position.z -= 0.0006 * gl_Position.w;
}
`,Ga=`
${xt}
uniform float uBeam;
varying vec3 vTrail;
varying vec3 vWorld;
void main() {
  float side = abs(vTrail.x);
  // Measured in metres across as well as along, so the froth keeps its grain as the line spreads.
  float across = vTrail.x * uBeam;
  float lace = texture2D(uNoise, vec2(across * 0.16, vTrail.z * 0.07)).a;
  lace = mix(lace, texture2D(uNoise, vec2(across * 0.43 + 0.2, vTrail.z * 0.19 + across * 0.05)).a, 0.5);
  float soft = texture2D(uNoise, vec2(vTrail.x * 0.09 + 0.4, vTrail.z * 0.035)).r;
  float core = 1.0 - smoothstep(0.1, 1.0, side + (soft - 0.5) * 0.9);
  float a = vTrail.y * core * smoothstep(0.2, 0.75, lace * 0.55 + soft * 0.55 + vTrail.y * 0.3);
  a *= smoothstep(2.0, 7.0, length(vWorld - cameraPosition));
  if (a < 0.01) discard;
  vec3 color = mix(uZenith, uHorizon, 0.6) * 0.66 + uSunColor * 0.2 + 0.16;
  gl_FragColor = vec4(applyHaze(color, vWorld - cameraPosition), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;class hs{constructor(t,s=1,e=4){this.beam=s,this.reach=e;const n=new dt;n.setAttribute("position",new ct(this.position,3).setUsage(ze)),n.setAttribute("trail",new ct(this.trail,3).setUsage(ze));const a=[];for(let r=0;r<ge-1;r+=1){const i=r*2;a.push(i,i+1,i+2,i+1,i+3,i+2)}n.setIndex(a),n.setDrawRange(0,0),this.mesh=new V(n,new ue({vertexShader:Ua,fragmentShader:Ga,uniforms:{...t,uBeam:{value:s}},transparent:!0,depthWrite:!1,side:Ut})),this.mesh.frustumCulled=!1,this.mesh.renderOrder=1}mesh;points=[];position=new Float32Array(ge*6);trail=new Float32Array(ge*6);sinceLast=0;mark=0;update(t,s,e,n,a,r){let i=0;for(let u=0;u<this.points.length;u+=1){const d=this.points[u];d.z+=a*r,d.age+=r,d.age<lo&&d.z<J(d.x)+this.reach&&(this.points[i]=d,i+=1)}this.points.length=i,this.sinceLast+=r;const c=this.points[0];n>0&&(!c||this.sinceLast>lo/ge)?(this.sinceLast=0,this.mark+=c?Math.hypot(s-c.x,e-c.z):0,this.points.unshift({x:s,z:e,age:0,power:n,mark:this.mark}),this.points.length>ge&&this.points.pop()):n>0&&c&&(c.x=s,c.z=e);const h=this.points.length;for(let u=0;u<h;u+=1){const d=this.points[u],m=this.points[Math.max(u-3,0)],f=this.points[Math.min(u+3,h-1)],p=f.x-m.x,w=f.z-m.z,g=Math.hypot(p,w)||1,v=this.beam*(.32+d.age*(.5+1.1*d.power)*(this.beam>1?.6:1)),b=Math.min(.3+d.power,1)*(1-d.age/lo)**1.4*Math.min(u/2,(h-1-u)/5,1);for(const C of[-1,1]){const P=u*6+(C>0?3:0),N=d.x-w/g*v*C,W=d.z+p/g*v*C;this.position[P]=N,this.position[P+1]=ot(t,N,W)+.07,this.position[P+2]=W,this.trail[P]=C,this.trail[P+1]=b,this.trail[P+2]=d.mark}}const{geometry:l}=this.mesh;l.setDrawRange(0,Math.max(h-1,0)*6),l.getAttribute("position").needsUpdate=!0,l.getAttribute("trail").needsUpdate=!0}clear(){this.points=[],this.mesh.geometry.setDrawRange(0,0)}dispose(){this.mesh.geometry.dispose(),this.mesh.material.dispose(),this.mesh.removeFromParent()}}const Va=1/120,Ka={steer:0,trim:0,pump:!1,release:!1},Xa=.022,Ce=Math.PI/2,Za=25,$a=34,Ya=13,Qa=21,Ja=12,us=14,ti=7,ei=13,oi=6,si=60,ni=70,ho=1.1,ai=3.1,ii=6;function H(o,t,s,e){return o+(t-o)*(1-Math.exp(-s*e))}function ds(o){return Number.isFinite(o)?F(o,-1,1):0}function ri(o,t,s){return 3.6*Math.hypot(.75*t,.92*o.waveSpeed-.35*s)}function rn(o){const t=(o-$a)/Ya;return Math.exp(-t*t)}function ci(o,t){return(t===0?Math.abs(o):t*o)-Ce}function fs(o){const t=Q[o],s=Pt(0,t),e=0,n=J(e)+ln,a=pe(s,e,n);return{swell:o,phase:"tow",t:0,phaseTime:0,x:e,y:a.height,z:n,speed:3,heading:0,headingRate:0,direction:0,rideSide:"right",towAim:0,lean:0,crouch:.2,speedKmh:3.6*t.waveSpeed,carveIntensity:0,lipProximity:0,wave:a,towSweetSpot:rn(a.pocket),releaseQuality:0,inBarrel:!1,barrelRun:0,barrelTime:0,bestSingleBarrel:0,foamExposure:0,turnCooldown:0,dropDepth:0,climbedFrom:0,cutbackSwing:0,flow:0,multiplier:1,score:0,rideTime:0,distance:0,topSpeedKmh:0,peakWaveM:0,underwater:!1,wipeoutCause:null,exit:null,events:[]}}function ps(o,t,s){if(!Number.isFinite(s)||s<=0)return o;const e={steer:ds(t.steer),trim:ds(t.trim),pump:t.pump,release:t.release};switch(o.phase){case"tow":return hi(o,e,s);case"drop":case"riding":return wi(o,e,s);case"wipeout":return vi(o,s);case"complete":return xi(o,s)}}function cn(o){return(1-M(4,62,Math.abs(o.pocket)))*(1-.5*M(.8,1.6,o.faceU))}const ln=15,li=4.5;function hi(o,t,s){const e=Q[o.swell],n=o.t+s,a=Pt(n,e),r=Math.abs(t.steer)>.15?H(o.towAim,Math.sign(t.steer),16,s):o.towAim,i=H(o.lean,t.steer*.7,5,s),c=ti*i,h=F(o.x+c*s,-us,us),l=J(h)+A(ln,li,M(0,4.2,n)),u=H(o.z,l,4,s),d=pe(a,h,u),m=rn(d.pocket),f=H(o.speedKmh,3.6*Math.hypot(c,e.waveSpeed),4,s),p={...o,t:n,phaseTime:o.phaseTime+s,x:h,y:d.height,z:u,speed:Math.hypot(c,3),heading:H(o.heading,.55*i,5,s),headingRate:0,rideSide:d.side,towAim:r,lean:i,crouch:H(o.crouch,.25,5,s),speedKmh:f,carveIntensity:H(o.carveIntensity,.12+.3*Math.abs(i),6,s),lipProximity:.6*cn(d),wave:d,towSweetSpot:m,events:[]},w=wt(a,Ot(a))<Qa||p.phaseTime>Ja;if(!t.release&&!w)return p;const g=t.release?m:.25*m,v=ui(t.steer,r);return{...p,phase:"drop",phaseTime:0,direction:v,speed:.72*e.peelSpeed+2.5*g,heading:.35*v,releaseQuality:g,flow:.3*g,score:Math.round(400*g*e.scoreScale),events:[{type:"release",sweetSpot:g,auto:!t.release}]}}function ui(o,t){return Math.abs(o)>.2?o>0?1:-1:Math.abs(t)>.3?t>0?1:-1:0}function di(o,t,s){if(o.phase!=="drop")return o.direction===0?o.rideSide==="left"?-1:1:o.direction;const e=o.x-Ot(s),n=wt(s,Ot(s))-ei;if(Math.abs(t.steer)>.2){const a=t.steer>0?1:-1;if(a*e>-(11+.6*n)&&(n>0||o.direction===0))return a}return o.direction!==0?o.direction:n>0&&o.phaseTime<.7?0:e<-3?-1:1}function hn(o,t,s){if(o.phase!=="riding")return 0;const e=M(5,16,o.wave.pocket)*(1-M(.85,1.15,o.wave.faceU));return Math.max(-t.steer*s,0)*e}function fi(o,t,s,e){const{faceU:n,barrelDepth:a,pocket:r}=o.wave,i=Math.max(t.steer*s,0),c=hn(o,t,s),h=A(A(e.restLine,.4,a),.33,i),l=F((n-h)*A(1.5,2.4,i),-.45,A(.6,1,i)),u=Math.atan2(J(o.x+s)-J(o.x-s),2),d=1-M(.75,1.3,n),m=t.trim>0?-.75*t.trim*(1-M(.45,.95,n)):-.85*t.trim*(1-.85*a);let f=l*(1-.85*Math.abs(t.trim))+u+m;const p=A(.9,2.15,M(12,32,r))*A(.35,1,d);if(f=A(f,-p,c),o.phase==="drop"){const w=1-M(.35,.8,n),g=1-M(-.05,.12,n);f=A(f,A(-.95+.4*i,-1.3+.35*i,g),.9*w)}return F(f,-2.2,1.1)*(1-.6*a)}function pi(o,t){return M(.85,1.15,o.hollow/t.hollow)}function mi(o,t,s,e,n){const a=Math.max(o.trim,0),r=Math.max(-o.trim,0),i=A(1.3,.52,n),c=(.85+.1*t)*i*(1-.6*Math.max(r,.6*s));return e.hollow*(c+1.15*a+(o.pump?.6:0))}function wi(o,t,s){const e=Q[o.swell],n=[],a=o.wave,r=Pt(o.t,e),i=di(o,t,r),c=i===0?o.x<Ot(r)?-1:1:i,h=Math.max(t.steer*c,0),l=hn(o,t,c),u=Math.max(-t.trim,0),d=M(.02,.2,a.barrelDepth),m=Math.max(t.pump?.8:0,t.trim>.55?.7:0,.18+.3*Math.abs(o.lean)),f=H(o.crouch,A(m,1,o.inBarrel?1:d),9,s),p=i===0?0:c*(Ce+fi(o,t,i,e)),w=3.2*(1-.25*M(1.1,1.6,o.speed/e.peelSpeed));let g=H(o.heading,p,w,s);const v=(g-o.heading)/s,b=v*c;let C=ci(g,c);const P=a.gradX*Math.sin(g)-a.gradZ*Math.cos(g),N=Math.max(a.slope,0),W=-9.81*P/(1+N*N),G=e.push*e.peelSpeed*e.peelSpeed*(N/(N+.45)),B=t.pump&&a.barrelDepth<.2?.12:0,O=Xa*(1-.16*f-B+.7*u+.5*l);let j=W+G-O*o.speed*o.speed;const st=1-M(.9,1.5,a.faceU),R=pi(r,e),_=mi(t,h,l,e,R)-a.pocket,L=_>0?1:o.phase==="drop"?.1:A(.1,1,M(0,1.8,o.phaseTime));j+=e.grip*(1+.9*R)*F(_,-20,20)*L*st*Math.max(Math.cos(C),0);const y=.9*M(.35,.8,f)*M(.05,.4,a.barrelDepth);if(y>0){const Dt=t.pump?ii:ai,we=u,Cn=Math.max(o.barrelRun-Dt,0)*(1-we),An=(t.pump?.2:.29)*r.hollow+9*Cn-2.4*we*o.barrelRun,qo=Math.max(t.trim,.9*h*M(1.2,2.4,o.barrelRun)),Tn=Ba(o.t,e,a.side)+F(.9*(An-a.pocket),-5.5,6)*(1-qo)+4.6*qo;j=A(j,3*(Tn/Math.max(Math.cos(C),.5)-o.speed),y)}let z=F(o.speed+j*s,3,Math.min(1.62*e.peelSpeed,Za));const q=H(o.lean,F(v*.5+t.steer*.4,-1,1),9,s),K=M(.4,.75,a.faceU)*(1-M(1.5,2,a.faceU));b>.35&&(z+=3*K*F(b/2,0,1)*s);const nt=o.t+s,tt=Pt(nt,e);let gt=z*Math.sin(g),D=-z*Math.cos(g);const X=o.x+gt*s,Yt=J(X);let Rt=o.z+D*s,ft=Math.max(o.turnCooldown-s,0),Xe=0,Lt=o.flow,At=null,Ze=Math.max(o.climbedFrom,a.faceU);const Re=Dt=>{const we=Math.round(Dt*e.scoreScale);return Xe+=we,we},_o=o.rideTime+s,xn=c>0?X>tt.channelRightX:X<tt.channelLeftX,Do=Yt-.04*e.faceWidth;Rt>Do&&C>0&&o.phase==="riding"&&((xn||wt(tt,X)>si)&&_o>oi?Rt>Yt+6&&(At="kickout"):(ft===0&&Ze>.32&&z>.55*e.peelSpeed&&(n.push({type:"snap",bonus:Re(260+240*F(z/e.peelSpeed-.55,0,1))}),ft=ho,Ze=0,Lt+=.12),Rt=Do,C=-.55,g=c*(Ce+C),z*=.92,gt=z*Math.sin(g),D=0)),Rt=Math.max(Rt,Yt-2.6*e.faceWidth);const at=pe(tt,X,Rt),No=H(o.speedKmh,ri(e,gt,D),8,s),Eo=o.phase==="riding";let $e=C<-.25?Math.max(o.dropDepth,at.faceU):o.dropDepth;ft===0&&$e>.5&&C>.2&&b>.2&&(n.push({type:"bottomTurn",bonus:Re(150+180*F(z/e.peelSpeed-.8,0,1))}),ft=ho,Lt+=.1,$e=0);let me=Eo&&l>.3?Math.max(o.cutbackSwing,-C):o.cutbackSwing;C>-.45&&me>0&&(me>1.15&&ft===0&&at.pocket<45&&(n.push({type:"cutback",bonus:Re(320+160*F(me-1.15,0,1))}),ft=ho,Lt+=.14),me=0);const bn=F(Math.abs(v)/1.9+.35*Math.abs(t.steer),0,1),yn=n.some(Dt=>Dt.type==="snap")?1:H(o.carveIntensity,bn*F(z/e.peelSpeed,0,1),7,s);let{inBarrel:pt,barrelRun:Tt,barrelTime:Wo,bestSingleBarrel:Ye}=o;const Fo=Dt=>Re(300+420*Math.min(Dt,8));Eo&&(pt?at.barrelDepth>.12:at.inBarrelZone)?(pt||(pt=!0,Tt=0,n.push({type:"barrelEnter"})),Tt+=s,Wo+=s,Ye=Math.max(Ye,Tt)):pt&&at.foamIntensity<.35&&(pt=!1,Tt>=.5&&(n.push({type:"barrelExit",seconds:Tt,bonus:Fo(Tt)}),Lt+=.2));const Io=Math.exp(-(((at.pocket-20)/42)**2)),Mn=pt&&t.pump;Lt=F(Lt+(Io>.45?.05:-.05)*s+(pt?.12*s:0),0,1);const Ho=1+2*Lt+(pt?1+at.barrelDepth:0)+(Mn?1:0),kn=F(z/e.peelSpeed,0,1.6),Sn=(12+55*Io*kn)*Ho+(pt?260*at.barrelDepth:0);let Bo=o.score+Sn*e.scoreScale*s;const Oo=at.foamIntensity>.55?o.foamExposure+s*(1+2*(at.foamIntensity-.55)):Math.max(o.foamExposure-2*s,0),_t=Oo>.45?pt?"closeout":"whitewater":null,zn=c>0?X-tt.channelRightX:tt.channelLeftX-X;At===null&&zn>ni&&(At="shoulder");const jo=o.phase==="drop"&&at.faceU<.6&&o.phaseTime<4&&C<.15,Qe=_t!==null||At!==null;return At&&!_t&&pt&&n.push({type:"barrelExit",seconds:Tt,bonus:Fo(Tt)}),_t?n.push({type:"wipeout",cause:_t}):At&&(n.push({type:"complete",exit:At}),Xe+=Math.round(600*e.scoreScale)),Bo+=Xe,{...o,phase:_t?"wipeout":At?"complete":jo?"drop":"riding",phaseTime:Qe||o.phase==="drop"&&!jo?0:o.phaseTime+s,t:nt,x:X,y:at.height,z:Rt,speed:z,heading:g,headingRate:v,direction:i,rideSide:at.side,lean:q,crouch:f,speedKmh:No,carveIntensity:yn,lipProximity:cn(at),wave:at,towSweetSpot:0,inBarrel:pt&&!Qe,barrelRun:Tt,barrelTime:Wo,bestSingleBarrel:Ye,foamExposure:Oo,turnCooldown:ft,dropDepth:$e,climbedFrom:Ze,cutbackSwing:me,flow:Lt,multiplier:Qe?1:Ho,score:Bo,rideTime:_o,distance:o.distance+Math.hypot(gt,.45*e.waveSpeed-.75*D)*s,topSpeedKmh:Math.max(o.topSpeedKmh,No),peakWaveM:Math.max(o.peakWaveM,at.localFaceHeight),underwater:_t!==null,wipeoutCause:_t,exit:_t?null:At,events:n}}const gi=1.7;function vi(o,t){const s=Q[o.swell],e=o.t+t,n=Pt(e,s),a=o.phaseTime+t,r=H(o.speed,1.5,1.6,t),i=o.x+r*Math.sin(o.heading)*t,c=s.waveSpeed*.75*M(.3,2.2,a),h=Math.min(o.z+c*t,J(i)+78),l=pe(n,i,h);return{...o,t:e,phaseTime:a,x:i,y:l.height,z:h,speed:r,heading:H(o.heading,(o.direction||1)*Ce,2,t),headingRate:0,lean:H(o.lean,0,3,t),speedKmh:H(o.speedKmh,0,3,t),carveIntensity:H(o.carveIntensity,0,6,t),lipProximity:H(o.lipProximity,.15,.9,t),wave:l,underwater:a<gi,events:[]}}function xi(o,t){const s=Q[o.swell],e=o.t+t,n=Pt(e,s),a=o.phaseTime+t,r=H(o.speed,3,.7,t),i=H(o.heading,(o.direction||1)*(Ce+.25),1.5,t),c=o.x+r*Math.sin(i)*t,h=s.waveSpeed*.6*M(0,2.5,a),l=Math.min(o.z+(h-r*Math.cos(i))*t,J(c)+70),u=pe(n,c,l);return{...o,t:e,phaseTime:a,x:c,y:u.height,z:l,speed:r,heading:i,headingRate:0,lean:H(o.lean,0,3,t),crouch:H(o.crouch,0,3,t),speedKmh:H(o.speedKmh,r*3.6,2,t),carveIntensity:H(o.carveIntensity,0,4,t),lipProximity:H(o.lipProximity,.05,1.5,t),wave:u,events:[]}}function bi(o){return o.phase!=="wipeout"&&o.phase!=="complete"?null:{outcome:o.phase,cause:o.wipeoutCause,exit:o.exit,side:o.direction<0?"left":"right",peakWaveM:o.peakWaveM,topSpeedKmh:o.topSpeedKmh,distanceM:o.distance,barrelSec:o.barrelTime,bestBarrelSec:o.bestSingleBarrel,rideSec:o.rideTime,score:Math.round(o.score)}}const oe=14,yi=new S(0,1,0);function Mi(o,t,s){let e=0;for(;e<o.length-2&&o[e+1][0]<t;)e+=1;const n=o[e],a=o[e+1],r=it.smoothstep(t,n[0],a[0]);for(let i=0;i<3;i+=1)s[i]=n[i+1]+(a[i+1]-n[i+1])*r}class ye{constructor(t,s,e,n,a=.16){this.bend=a,this.rows=s,this.shape=new Float32Array((s+1)*3);const r=oe+1,i=(s+1)*r,c=new Float32Array(i*2),h=[],l=[0,0,0];for(let d=0;d<=s;d+=1){Mi(t,d/s,l),this.shape.set(l,d*3);for(let m=0;m<=oe;m+=1){if(c[(d*r+m)*2]=e[0]+(e[2]-e[0])*m/oe,c[(d*r+m)*2+1]=e[1]+(e[3]-e[1])*d/s,d===s||m===oe)continue;const f=d*r+m;h.push(f,f+1,f+r,f+1,f+r+1,f+r)}}const u=new dt;this.position=new ct(new Float32Array(i*3),3).setUsage(ze),this.normal=new ct(new Float32Array(i*3),3).setUsage(ze),u.setAttribute("position",this.position),u.setAttribute("normal",this.normal),u.setAttribute("uv",new ct(c,2)),u.setIndex(h),this.mesh=new V(u,n),this.mesh.castShadow=!0,this.mesh.receiveShadow=!0,this.mesh.frustumCulled=!1}mesh;position;normal;rows;shape;point=new S;ahead=new S;tangent=new S;side=new S;face=new S;spine(t,s,e,n,a,r){const i=n-this.bend,c=n+this.bend;if(a<=i)r.lerpVectors(t,s,a/n);else if(a>=c)r.lerpVectors(s,e,(a-n)/(1-n));else{const h=(a-i)/(c-i),l=i/n,u=(c-n)/(1-n),d=(1-h)*(1-h),m=2*h*(1-h),f=h*h;r.set(d*(t.x+(s.x-t.x)*l)+m*s.x+f*(s.x+(e.x-s.x)*u),d*(t.y+(s.y-t.y)*l)+m*s.y+f*(s.y+(e.y-s.y)*u),d*(t.z+(s.z-t.z)*l)+m*s.z+f*(s.z+(e.z-s.z)*u))}}set(t,s,e,n,a){const{point:r,ahead:i,tangent:c,side:h,face:l,shape:u,rows:d}=this,m=t.distanceTo(s),f=it.clamp(m/Math.max(m+s.distanceTo(e),1e-5),.2,.8),p=this.position.array,w=this.normal.array;let g=0;for(let v=0;v<=d;v+=1){const b=v/d;this.spine(t,s,e,f,b,r),this.spine(t,s,e,f,Math.min(b+.02,1),i),this.spine(t,s,e,f,Math.max(b-.02,0),c),c.subVectors(i,c).normalize(),l.lerpVectors(n,a,it.smoothstep(b,.1,.9)),l.addScaledVector(c,-l.dot(c)),l.lengthSq()<1e-8&&l.set(0,0,1).addScaledVector(c,-c.z),l.normalize(),h.crossVectors(c,l);const C=u[v*3],P=u[v*3+1],N=u[v*3+2],W=Math.max(v-1,0),G=Math.min(v+1,d),B=(u[G*3]-u[W*3])*d/Math.max((G-W)*(m+s.distanceTo(e)),1e-5);for(let O=0;O<=oe;O+=1){const j=O/oe*Math.PI*2+Math.PI,st=Math.sin(j),R=Math.cos(j),_=R>0?P:N;p[g]=r.x+h.x*st*C+l.x*R*_,p[g+1]=r.y+h.y*st*C+l.y*R*_,p[g+2]=r.z+h.z*st*C+l.z*R*_;const L=st/Math.max(C,.001),y=R/Math.max(_,.001),z=1/Math.max(Math.hypot(L,y),1e-5),q=h.x*L*z+l.x*y*z-c.x*B,K=h.y*L*z+l.y*y*z-c.y*B,nt=h.z*L*z+l.z*y*z-c.z*B,tt=1/Math.max(Math.hypot(q,K,nt),1e-5);w[g]=q*tt,w[g+1]=K*tt,w[g+2]=nt*tt,g+=3}}this.position.needsUpdate=!0,this.normal.needsUpdate=!0}}const un=[[0,.02,.02,.02],[.035,.085,.08,.095],[.09,.1,.098,.118],[.17,.098,.105,.106],[.28,.087,.098,.082],[.42,.069,.076,.062],[.49,.062,.072,.055],[.56,.058,.056,.062],[.68,.06,.052,.08],[.8,.048,.045,.058],[.92,.036,.037,.04],[1,.038,.042,.045]],dn=[[0,.02,.02,.02],[.04,.054,.056,.056],[.12,.068,.066,.066],[.26,.053,.06,.058],[.42,.043,.046,.05],[.5,.043,.041,.047],[.6,.049,.046,.045],[.76,.039,.038,.037],[.93,.029,.024,.024],[1,.031,.024,.024]],fn=[[0,.02,.02,.02],[.04,.11,.085,.1],[.11,.156,.108,.132],[.22,.16,.106,.122],[.4,.138,.1,.1],[.58,.158,.118,.11],[.74,.185,.13,.122],[.86,.178,.108,.112],[.94,.108,.076,.082],[1,.062,.062,.062]],pn=[[0,.15,.114,.12],[.05,.173,.138,.142],[.3,.171,.142,.14],[.6,.2,.158,.152],[.82,.203,.15,.15],[.93,.178,.12,.132],[1,.12,.088,.1]];function Me(o,t){const s=[],e=[],n=[],a=new ht;for(const{at:l,wide:u,tall:d,color:m,square:f=1}of o){a.set(m);for(let p=0;p<t;p+=1){const w=p/t*Math.PI*2,g=Math.cos(w),v=Math.sin(w);s.push(l[0],l[1]+Math.sign(v)*Math.abs(v)**f*d,l[2]+Math.sign(g)*Math.abs(g)**f*u),e.push(a.r,a.g,a.b)}}const r=o.length-1;for(let l=0;l<r;l+=1)for(let u=0;u<t;u+=1){const d=l*t+u,m=l*t+(u+1)%t;n.push(d,d+t,m,m,d+t,m+t)}for(const[l,u]of[[0,!1],[r,!0]]){const{at:d,color:m}=o[l],f=s.length/3;s.push(...d),a.set(m),e.push(a.r,a.g,a.b);for(let p=0;p<t;p+=1){const w=l*t+p,g=l*t+(p+1)%t;u?n.push(f,g,w):n.push(f,w,g)}}const i=new dt;i.setAttribute("position",new mt(s,3)),i.setAttribute("color",new mt(e,3)),i.setIndex(n),i.computeVertexNormals();const c=i.toNonIndexed();i.dispose();const h=c.getAttribute("color");for(let l=0;l<r*t*6;l+=1)a.set(o[Math.floor(l/(t*6))].color),h.setXYZ(l,a.r,a.g,a.b);return c}function Ie(o,t){const s=new de().compose(new S(...t.at??[0,0,0]),new Ue().setFromEuler(new Es(...t.turn??[0,0,0])),new S(...t.scale??[1,1,1]));return o.applyMatrix4(s)}const ms="#c48a63",ws="#2b1d13";function mn(o,t){const s=new rt(1,28,22),e=s.getAttribute("position");for(let a=0;a<e.count;a+=1){const r=e.getX(a),i=e.getY(a),c=e.getZ(a),h=1-.3*Math.max(-i,0)**1.4,l=c>0?.9+.1*Math.max(-i,0):1.06-.2*Math.max(-i,0),u=c>0?.13*Math.exp(-(((i+.82)/.2)**2)):0,d=c>.4?.05*Math.exp(-(((i-.18)/.12)**2)):0,m=c>.4?-.1*Math.exp(-(((Math.abs(r)-.34)/.16)**2)-((i-.02)/.12)**2):0;e.setXYZ(a,r*.094*h,i*.128,(c*l+u+d+m)*.108)}s.computeVertexNormals();const n=new rt(.128,28,16,0,Math.PI*2,0,Math.PI*.56);return Ct([k(s,ms,{at:[0,.11,.012]}),k(new Xn(.017,.05,8),ms,{at:[0,.103,.118],turn:[-.35,0,0],scale:[.85,1,1]}),k(new rt(.02,10,8),"#a8604e",{at:[0,.056,.106],scale:[1.25,.42,.5]}),...[-1,1].flatMap(a=>[k(new rt(.0125,10,8),"#f4efe8",{at:[a*.033,.114,.1]}),k(new rt(.0072,8,6),"#22170f",{at:[a*.033,.114,.109]}),k(new lt(.005,.03,3,6),ws,{at:[a*.034,.135,.108],turn:[0,0,Math.PI/2-a*.12]})]),k(new rt(.1,16,12),ws,{at:[0,.07,-.035],scale:[.94,1.05,.86]}),k(n,o,{at:[0,.128,0],turn:[-.2,0,0],scale:[.93,1.02,1.08]}),k(new ce(.1235,.0085,8,36),t,{at:[0,.107,-.002],turn:[Math.PI/2-.2,0,0],scale:[.945,1.085,1]}),...[-1,1].flatMap(a=>[k(new rt(.05,14,10),o,{at:[a*.1,.075,-.012],scale:[.42,1.12,.95]}),k(new lt(.0055,.1,3,6),"#15181d",{at:[a*.058,.012,.05],turn:[.62,0,a*.62]}),k(new lt(.007,.055,3,6),"#101216",{at:[a*.036,.246,.012],turn:[Math.PI/2-.15,0,0]})]),k(new rt(.128,24,4,Math.PI*1.5-.17,.34,.12,1.3),t,{at:[0,.1295,0],turn:[-.2,0,0],scale:[.94,1.03,1.09]}),k(new zt(.05,.062,.12,14),"#14171d",{at:[0,-.02,-.008]})])}function wn(o,t){const s=[k(new rt(.04,14,10),o,{at:[0,.046,0],scale:[.98,1.3,.46]}),k(new lt(.0115,.036,4,8),o,{at:[.041,.05,.012],turn:[.2,0,-.62]})],e=[[.027,.034,.05],[.0095,.04,.02],[-.0085,.037,-.02],[-.0255,.028,-.07]];for(const[n,a,r]of e){const i=t*.55,c=n+Math.sin(-r)*-a*.4;s.push(k(new lt(.0098,a*.8,4,8),o,{at:[c,.092+a/2*Math.cos(i),a/2*Math.sin(i)],turn:[i,0,-r]}));const h=.094+a*Math.cos(i),l=a*Math.sin(i);s.push(k(new lt(.0088,a*.7,4,8),o,{at:[c+r*a*.6,h+a/2*Math.cos(t*1.5),l+a/2*Math.sin(t*1.5)],turn:[t*1.5,0,-r]}))}return Ct(s)}function gn(o,t){const s=Me([{at:[-.074,.036,0],wide:.02,tall:.024,color:o},{at:[-.062,.042,0],wide:.034,tall:.041,color:o},{at:[-.03,.052,0],wide:.039,tall:.052,color:o},{at:[.01,.052,0],wide:.04,tall:.051,color:o},{at:[.055,.038,0],wide:.043,tall:.036,color:o},{at:[.11,.028,.003],wide:.05,tall:.026,color:o},{at:[.152,.023,.005],wide:.047,tall:.021,color:o},{at:[.178,.02,.006],wide:.034,tall:.016,color:o},{at:[.187,.018,.006],wide:.014,tall:.009,color:o}],16);return Ie(Ct([s,k(new zt(.043,.041,.075,16),o,{at:[-.018,.098,0]}),k(new lt(.043,.15,3,14),t,{at:[.055,.008,.002],turn:[0,0,Math.PI/2],scale:[1,1,1.04]}).scale(1,.24,1)]),{turn:[0,-Math.PI/2,0]})}function Ne(o,t,s,e,n,a){const r=new Zn,i=new ye(o,18,[0,0,1,1],r);return i.set(t,s,e,n,n),r.dispose(),k(i.mesh.geometry,a)}function gs(o,t,s){bt.copy(t).normalize(),se.copy(s).addScaledVector(bt,-s.dot(bt)),se.lengthSq()<1e-8&&se.copy(Math.abs(bt.y)<.9?yi:ki).addScaledVector(bt,-(Math.abs(bt.y)<.9?bt.y:bt.x)),se.normalize(),vs.crossVectors(bt,se),o.quaternion.setFromRotationMatrix(Si.makeBasis(vs,bt,se))}const ki=new S(1,0,0),vs=new S,bt=new S,se=new S,Si=new de,qt=-1.42,Ke=1.78,Xt=[[0,.006],[.03,.05],[.1,.112],[.22,.182],[.38,.238],[.54,.256],[.68,.24],[.8,.192],[.9,.122],[.96,.066],[.99,.028],[1,.004]];function vn(o){let t=0;for(;t<Xt.length-2&&Xt[t+1][0]<o;)t+=1;const s=Xt[Math.max(t-1,0)],e=Xt[t],n=Xt[t+1],a=Xt[Math.min(t+2,Xt.length-1)],r=n[0]-e[0],i=(o-e[0])/r,c=(n[1]-s[1])/Math.max(n[0]-s[0],1e-6)*r,h=(a[1]-e[1])/Math.max(a[0]-e[0],1e-6)*r,l=i*i,u=l*i;return Math.max((2*u-3*l+1)*e[1]+(u-2*l+i)*c+(3*l-2*u)*n[1]+(u-l)*h,.003)}function Ro(o){return .33*Math.max((o-.46)/.54,0)**2.5+.075*Math.max((.36-o)/.36,0)**2}function Lo(o){return .046*Math.min(1,(Math.max(o,0)/.2)**.6*.72+.28)*Math.min(1,((1-o)/.34)**.7*.8+.2)}function ve(o,t,s){const e=Math.cos(t),n=Math.sin(t),a=vn(o),r=Lo(o),i=Math.sign(e)*Math.abs(e)**.62,c=n>=0?n**.85*r:-((-n)**.55)*r*.72+.006*(1-i*i)*Math.sin(Math.PI*o);return s.set(qt+(Ke-qt)*o,.05+Ro(o)+c,i*a)}function zi(){const s=[],e=[],n=[],a=[],r=new S,i=new S,c=new S,h=new S,l=new S;for(const d of[!0,!1]){const m=d?0:Math.PI,f=s.length/3;for(let p=0;p<=64;p+=1){const w=.5-.5*Math.cos(Math.PI*p/64);for(let g=0;g<=28;g+=1){const v=m+Math.PI*g/28;if(ve(w,v,r),h.subVectors(ve(Math.min(w+.004,1),v,i),ve(Math.max(w-.004,0),v,c)),l.subVectors(ve(w,v+.03,i),ve(w,v-.03,c)),h.cross(l),h.lengthSq()<1e-16&&h.set(p===0?-1:1,0,0),h.normalize().multiplyScalar(1),h.y*Math.sin(v)+h.z*Math.cos(v)<0&&h.negate(),s.push(r.x,r.y,r.z),e.push(h.x,h.y,h.z),n.push(w,(d?.75:.25)+r.z/.27*.25),p===64||g===28)continue;const C=f+p*29+g;a.push(C,C+28+1,C+1,C+1,C+28+1,C+28+2)}}}const u=new dt;return u.setAttribute("position",new mt(s,3)),u.setAttribute("normal",new mt(e,3)),u.setAttribute("uv",new mt(n,2)),u.setIndex(a),u}function $t(o){const t=(o-qt)/(Ke-qt);return .05+Ro(t)+Lo(t)}function uo(o,t,s,e){const n=new So;n.moveTo(.075,0),n.bezierCurveTo(.05,-.05,.005,-.12,-.075,-.155),n.bezierCurveTo(-.05,-.1,-.05,-.04,-.055,0),n.closePath();const a=new $n(n,{depth:.002,bevelEnabled:!0,bevelThickness:.004,bevelSize:.004,bevelSegments:2,curveSegments:10});a.translate(0,0,-.001);const r=(o-qt)/(Ke-qt);return k(a,"#1c2a38",{at:[o,.05+Ro(r)-Lo(r)*.55,t],turn:[t*-.9,e,0],scale:[s,s,1.2]})}function Ci(o,t){const s=n=>{const a=$t(n),r=[],i=9;for(let c=0;c<i;c+=1){const h=Math.PI*(c+.5)/i,l=Math.sin(h);r.push(k(new lt(.012+.007*l,.038,3,8),c%4===0?"#e8551c":"#14171c",{at:[n+.1*Math.cos(h),a+.108*Math.sin(h)-.004,.03*Math.cos(h)],turn:[0,.29,h],scale:[.75,1,2.3]}))}return r},e=(n,a,r,i)=>Array.from({length:7},(c,h)=>{const l=n+(h/6-.5)*a;return k(new He(a/7.7,.012,r*2*Math.min(1,vn((l-qt)/(Ke-qt))/.21)),i,{at:[l,$t(l)-.003,0],turn:[0,0,Math.atan(($t(l+.02)-$t(l-.02))/.04)]})});return Ct([...e(t-.02,.5,.15,"#20242b"),...e(o,.42,.15,"#20242b"),k(new He(.05,.035,.24),"#171a20",{at:[t-.3,$t(t-.3)+.014,0],turn:[0,0,-.35]}),...s(o),...s(t),uo(-.86,.125,.92,-.06),uo(-.86,-.125,.92,.06),uo(-1.14,0,.98,0),k(new zt(.018,.018,.01,12),"#101216",{at:[-1.24,$t(-1.24),0]})])}const Ee=[[-1.62,.9,.12,.44],[-1.5,.97,.08,.46],[-1,1.02,.05,.47],[-.4,1.03,.04,.49],[.2,1,.05,.53],[.7,.9,.09,.6],[1.1,.73,.17,.67],[1.42,.5,.29,.74],[1.66,.25,.43,.79],[1.78,.05,.58,.8]],xe=[[0,0,"#f3f4f2"],[.17,.16,"#f3f4f2"],[.4,.34,"#f3f4f2"],[.43,.42,"#14171c"],[.545,.56,"#14171c"],[.555,.66,"#d3202a"],[.52,.86,"#d3202a"],[.44,1,"#f3f4f2"],[.33,1.02,"#2a2e35"],[.31,.72,"#2a2e35"],[0,.72,"#2a2e35"]];function Ai(){const o=(i,[c,h],l)=>[i[0],i[2]+(i[3]-i[2])*h,l*c*i[1]],t=[],s=Ee.map(i=>new _s(...i)),e=[];for(let i=0;i<s.length-1;i+=1)for(let c=0;c<4;c+=1){const h=c/4,[l,u,d,m]=[s[Math.max(i-1,0)],s[i],s[i+1],s[Math.min(i+2,s.length-1)]],f=["x","y","z","w"].map(p=>{const[w,g,v,b]=[l[p],u[p],d[p],m[p]];return g+.5*h*(v-w+h*(2*w-5*g+4*v-b+h*(3*(g-v)+b-w)))});e.push(f)}e.push([...Ee[Ee.length-1]]);for(const i of[-1,1])for(let c=0;c<xe.length-1;c+=1){const h=xe[c],l=xe[c+1],u=[],d=[];e.forEach((f,p)=>{if(u.push(...o(f,[h[0],h[1]],i),...o(f,[l[0],l[1]],i)),p===e.length-1)return;const w=p*2;i>0?d.push(w,w+2,w+1,w+1,w+2,w+3):d.push(w,w+1,w+2,w+1,w+3,w+2)});const m=new dt;m.setAttribute("position",new mt(u,3)),m.setIndex(d),m.computeVertexNormals(),t.push(k(m,l[2]))}const n=Ee[0],a=[...xe.slice(0,9).map(([i,c])=>o(n,[i,c],1)),...xe.slice(1,9).reverse().map(([i,c])=>o(n,[i,c],-1))],r=new Ws(new So(a.map(([,i,c])=>new ut(c,i))));return t.push(k(r,"#d3202a",{at:[n[0],0,0],turn:[0,-Math.PI/2,0]})),t}function Ti(){const o=(i,c,h)=>new S(i,c,h),t=o(1,.1,0),s="#171b23",e=o(-.5,1,0),n=o(-.45,1.27,0),a=o(-.24,1.54,0),r=[Ne(fn,e,n,a,t,s),Ne(pn,o(-.485,1.13,0),o(-.43,1.31,0),o(-.262,1.51,0),t,"#c9f01e"),k(new ce(.178,.014,6,28),"#eef2f4",{at:[-.42,1.31,0],turn:[Math.PI/2,.42,0],scale:[.84,1.06,1]}),Ie(mn("#d3202a","#f3f4f2"),{at:[-.19,1.6,0],turn:[0,Math.PI/2,0]})];for(const i of[-1,1]){const c=o(-.12,.98,i*.3),h=o(-.26,.56,i*.37);r.push(Ne(un,o(-.5,.98,i*.1),c,h,o(1,.5,i*.3),s)),r.push(Ie(gn("#101318","#2d333c"),{at:[-.25,.46,i*.37],turn:[0,Math.PI/2,0]}));const l=o(.16,1.27,i*.35);r.push(Ne(dn,o(-.3,1.47,i*.19),o(-.12,1.25,i*.36),l,o(.3,1,0),s)),r.push(Ie(wn("#22262e",1.1),{at:[.17,1.275,i*.35],turn:[0,0,-Math.PI/2-.1]}))}return r}function Pi(){const o="#d3202a",t="#f3f4f2",s="#14171c",e="#2a2e35",n=(i,c,h,l,u)=>k(new He(i,c,h),l,u),a=(i,c,h,l)=>k(new lt(i,c,4,10),h,l),r=[...Ai(),Me([{at:[1.74,.79,0],wide:.03,tall:.02,color:o,square:.8},{at:[1.55,.79,0],wide:.13,tall:.06,color:o,square:.8},{at:[1.25,.79,0],wide:.25,tall:.13,color:o,square:.8},{at:[.9,.79,0],wide:.32,tall:.23,color:o,square:.8},{at:[.62,.8,0],wide:.31,tall:.31,color:o,square:.8},{at:[.42,.8,0],wide:.26,tall:.36,color:t,square:.85},{at:[.26,.76,0],wide:.2,tall:.33,color:t,square:.9},{at:[.16,.7,0],wide:.17,tall:.24,color:s,square:.9}],22),Me([{at:[.74,1.08,0],wide:.13,tall:.02,color:"#20262e"},{at:[.6,1.17,0],wide:.19,tall:.05,color:"#20262e"},{at:[.48,1.21,0],wide:.17,tall:.05,color:"#20262e"},{at:[.42,1.19,0],wide:.1,tall:.02,color:"#20262e"}],18),n(.02,.07,.16,"#86d6e8",{at:[.41,1.2,0],turn:[0,0,.5]}),Me([{at:[-1.4,.68,0],wide:.13,tall:.1,color:s,square:.75},{at:[-1.3,.73,0],wide:.19,tall:.19,color:s,square:.75},{at:[-.96,.75,0],wide:.21,tall:.21,color:s,square:.75},{at:[-.8,.74,0],wide:.2,tall:.18,color:o,square:.75},{at:[-.74,.72,0],wide:.2,tall:.15,color:e,square:.75},{at:[-.4,.71,0],wide:.18,tall:.16,color:e,square:.75},{at:[-.05,.73,0],wide:.15,tall:.19,color:e,square:.75},{at:[.22,.76,0],wide:.13,tall:.24,color:s,square:.8}],20),a(.045,.24,s,{at:[.32,1.14,0],turn:[0,0,.55]}),...[-1,1].flatMap(i=>[a(.02,.22,e,{at:[.26,1.27,i*.14],turn:[i*1.35,0,.15]}),a(.029,.12,s,{at:[.22,1.28,i*.35],turn:[i*1.52,i*.18,0]}),a(.014,.12,s,{at:[.72,1.04,i*.33],turn:[i*.9,0,0]}),k(new rt(.075,14,10),o,{at:[.72,1.1,i*.42],scale:[.55,.7,1.15]}),k(new rt(.06,12,8),"#eaf6ff",{at:[1.34,.83,i*.17],turn:[0,i*-.5,.3],scale:[1.5,.42,.6]}),n(.34,.05,.02,s,{at:[.72,.9,i*.325],turn:[0,i*-.06,.25]}),n(.95,.06,.012,t,{at:[-.7,.36,i*.565],turn:[i*.1,0,.02]}),n(1.5,.03,.17,"#4a515c",{at:[-.6,.38,i*.24]})]),k(new zt(.1,.075,.22,16,1,!0),"#8a939c",{at:[-1.7,.18,0],turn:[0,0,Math.PI/2]}),n(.3,.05,.75,s,{at:[-1.62,.42,0]}),k(new ce(.17,.022,8,18,Math.PI),"#c9d0d6",{at:[-1.42,.8,0],turn:[0,Math.PI/2,0]}),a(.03,.2,"#c9d0d6",{at:[-1.55,.6,0]}),Me([{at:[-1.68,.26,0],wide:.26,tall:.04,color:"#1d5fc0",square:.5},{at:[-1.78,.27,0],wide:.4,tall:.062,color:"#ffc21a",square:.5},{at:[-2,.27,0],wide:.46,tall:.066,color:"#ffc21a",square:.5},{at:[-2.9,.28,0],wide:.46,tall:.066,color:"#ffc21a",square:.5},{at:[-3.06,.29,0],wide:.42,tall:.06,color:"#ffc21a",square:.5},{at:[-3.12,.3,0],wide:.34,tall:.03,color:"#1d5fc0",square:.5}],24),...[-1,1].flatMap(i=>[a(.085,1.18,"#1d5fc0",{at:[-2.4,.33,i*.46],turn:[0,0,Math.PI/2]}),...[-2.8,-2.45,-2.1].map(c=>k(new ce(.075,.014,6,12,Math.PI),s,{at:[c,.4,i*.46]}))]),...[-2.75,-2.45,-2.15].map(i=>n(.04,.012,.76,"#e09a08",{at:[i,.34,0]})),...Ti()];return Ct(r)}const Ri={stand:{hip:[-.08,.68,-.13],chest:[.05,1.11,.03],frontHand:[.58,.98,.26],backHand:[-.6,1,-.06],shoulders:.72,hips:.4},tow:{hip:[-.22,.62,-.12],chest:[-.32,1.08,-.05],frontHand:[.2,.98,.05],backHand:[.18,.95,-.05],shoulders:1.2,hips:.75},tuck:{hip:[-.22,.38,-.2],chest:[.12,.66,.05],frontHand:[.62,.66,.3],backHand:[-.12,.13,-.27],shoulders:1,hips:.5},carveUp:{hip:[-.14,.44,.04],chest:[.1,.76,.36],frontHand:[.6,.92,.6],backHand:[-.42,.2,.88],shoulders:1.15,hips:.35},carveDown:{hip:[-.12,.46,-.34],chest:[.12,.88,-.32],frontHand:[.6,1.02,-.52],backHand:[-.44,.44,-.86],shoulders:1.62,hips:.8},cheer:{hip:[-.03,.78,-.05],chest:[.02,1.26,0],frontHand:[.36,1.84,.26],backHand:[-.34,1.86,-.24],shoulders:.7,hips:.4}},xs=.4,bs=-.42,Li=.45,_i=.43,Di=.3,Ni=.27,ys=.56,Ei=.1,vt=new S,be=new S;function Ms(o,t,s,e,n,a){vt.subVectors(t,o);const r=it.clamp(vt.length(),Math.abs(s-e)+.02,(s+e)*.992);vt.lengthSq()<1e-10&&vt.set(0,-1,0),vt.normalize(),t.copy(o).addScaledVector(vt,r);const i=(s*s-e*e+r*r)/(2*r),c=Math.sqrt(Math.max(s*s-i*i,0));be.copy(n).addScaledVector(vt,-n.dot(vt)),be.lengthSq()<1e-10&&be.set(vt.y,-vt.x,0),be.normalize(),a.copy(o).addScaledVector(vt,i).addScaledVector(be,c)}const Wi=[.35,.3,.88],Fi=[.5,.2,.84],Ii=[-.1,-.85,.15],Hi=[-.3,-.8,-.1];class Bi{group=new Bt;hands=new S;roll=new Bt;body=new Bt;board=new Bt;glass;suit;paint;art;trunk;vest;head;arms;legs;hip=new S;chest=new S;frontHand=new S;backHand=new S;neck=new S;waist=new S;mid=new S;end=new S;root=new S;spine=new S;shoulderFront=new S;hipFront=new S;shoulderSide=new S;hipSide=new S;target=new S;pole=new S;bone=new S;facing=1;constructor(t,s=4){const e=w0(s),n=g0(s);this.art=[e,n],this.glass=new Is({map:n,roughness:.38,clearcoat:1,clearcoatRoughness:.06,envMapIntensity:.55}),this.suit=new jt({map:e,roughness:.42,envMapIntensity:.5}),this.paint=new jt({vertexColors:!0,roughness:.45,envMapIntensity:.5});const a=(c,h=this.paint)=>{const l=new V(c,h);return l.castShadow=!0,l.receiveShadow=!0,l};this.board.add(a(zi(),this.glass),a(Ci(xs,bs))),this.trunk=new ye(fn,26,Le.trunk,this.suit,.3),this.vest=new ye(pn,22,Le.vest,this.suit,.3),this.head=a(mn("#f4f1e6","#ff4e0a"));const r=()=>({sleeve:new ye(dn,24,Le.arm,this.suit,.13),hand:a(wn("#c48a63",.35))}),i=()=>({sleeve:new ye(un,30,Le.leg,this.suit,.12),foot:a(gn("#14181f","#39414d"))});this.arms={front:r(),back:r()},this.legs={front:i(),back:i()},this.body.add(this.trunk.mesh,this.vest.mesh,this.head);for(const{sleeve:c,hand:h}of Object.values(this.arms))this.body.add(c.mesh,h);for(const{sleeve:c,foot:h}of Object.values(this.legs))this.body.add(c.mesh,h);this.roll.add(this.board,this.body),this.group.add(this.roll),this.group.scale.setScalar(t)}setSky(t){for(const s of[this.glass,this.suit,this.paint])s.envMap=t}showBody(t){this.body.visible=t}update(t){const{stand:s,tow:e,tuck:n,carveUp:a,carveDown:r,cheer:i}=Ri,c=it.smoothstep(Math.abs(t.lean),.04,.85)*(1-.45*t.crouch*t.crouch);this.facing=t.facing;const h=t.lean*t.facing>0?a:r,l=1-t.towing,u=(v,b)=>{b.set(...s[v]),b.lerp(this.target.set(...n[v]),t.crouch*l),b.lerp(this.target.set(...h[v]),c*l),b.lerp(this.target.set(...e[v]),t.towing),b.lerp(this.target.set(...i[v]),t.cheering),b.z*=t.facing},d=v=>{let b=it.lerp(s[v],n[v],t.crouch*l);return b=it.lerp(b,h[v],c*l),b=it.lerp(b,e[v],t.towing),it.lerp(b,i[v],t.cheering)};u("hip",this.hip),u("chest",this.chest),u("frontHand",this.frontHand),u("backHand",this.backHand);const m=Math.sin(t.clock*13)*.01+Math.sin(t.clock*7.3)*.016;this.hip.y+=m,this.chest.y+=m*.5;const f=(1-.75*t.crouch)*l,p=Math.sin(t.clock*2.1)*.6+Math.sin(t.clock*3.7+1)*.4;if(this.frontHand.y+=(.06*p+Math.sin(t.clock*5.1)*.02)*f,this.backHand.y+=(-.07*p+Math.sin(t.clock*4.3+1)*.02)*f,this.backHand.x+=.05*p*f,t.cheering>0&&(this.frontHand.x+=Math.sin(t.clock*8)*.1*t.cheering,this.backHand.x-=Math.sin(t.clock*8+.6)*.1*t.cheering,this.hip.y+=Math.abs(Math.sin(t.clock*4))*.03*t.cheering),t.tumble>0){const v=(b,C)=>Math.sin(t.clock*9+b)*C*t.tumble;this.frontHand.add(this.target.set(v(0,.4),v(1.4,.6),v(2.2,.5))),this.backHand.add(this.target.set(v(3,.4),v(4.1,.6),v(5,.5)))}const w=(v,b)=>b.set(Math.sin(v),0,Math.cos(v)*t.facing);this.spine.subVectors(this.chest,this.hip).normalize(),w(d("hips"),this.hipFront),w(d("shoulders"),this.shoulderFront);for(const v of[this.hipFront,this.shoulderFront])v.addScaledVector(this.spine,-v.dot(this.spine)),v.lengthSq()<1e-6&&v.set(0,0,1),v.normalize();this.shoulderSide.crossVectors(this.spine,this.shoulderFront).multiplyScalar(t.facing<0?-1:1),this.hipSide.crossVectors(this.spine,this.hipFront).multiplyScalar(t.facing<0?-1:1),this.neck.copy(this.hip).addScaledVector(this.spine,ys),this.waist.lerpVectors(this.hip,this.neck,.5).addScaledVector(this.shoulderFront,.012-.075*t.crouch-.03*c),this.end.copy(this.hip).addScaledVector(this.spine,-.095),this.trunk.set(this.end,this.waist,this.neck,this.hipFront,this.shoulderFront),this.root.lerpVectors(this.hip,this.waist,.42),this.end.lerpVectors(this.waist,this.neck,.9),this.vest.set(this.root,this.waist,this.end,this.hipFront,this.shoulderFront),this.poseArm(this.arms.front,1,this.frontHand,Ii,t),this.poseArm(this.arms.back,-1,this.backHand,Hi,t),this.head.position.copy(this.neck).addScaledVector(this.spine,.045),this.head.position.y+=.02,this.pole.set(.95,-.04+.14*t.crouch+.25*t.cheering,.2*t.facing+.34*t.lean).normalize(),this.bone.set(0,1,0).lerp(this.spine,.35),gs(this.head,this.bone,this.pole),this.poseLeg(this.legs.front,xs,.082,Wi,.42),this.poseLeg(this.legs.back,bs,-.082,Fi,.05);const g=t.tumble;if(this.roll.rotation.set(t.lean*.62*(1-g),0,.05*t.crouch),this.body.position.set(0,0,0),this.body.rotation.set(0,0,0),this.board.position.set(0,0,0),this.board.rotation.set(0,0,0),g>0){const v=t.clock;this.body.position.set(Math.sin(v*1.9)*.5*g,(.35+Math.sin(v*3.1)*.5)*g,Math.cos(v*2.3)*.5*g),this.body.rotation.set(v*3.4*g,v*1.3*g,v*2.6*g),this.board.position.set((-1.8+Math.sin(v*1.4))*g,(1.1+Math.sin(v*2.2)*.8)*g,(1.5+Math.cos(v*1.7))*g),this.board.rotation.set(v*2.2*g,v*1.6*g,v*3.7*g)}this.group.updateMatrixWorld(!0),this.hands.addVectors(this.frontHand,this.backHand).multiplyScalar(.5),this.body.localToWorld(this.hands)}dispose(){le(this.group);for(const t of this.art)t.dispose();this.group.removeFromParent()}mirrored([t,s,e]){return this.pole.set(t,s,e*this.facing).normalize()}poseArm({sleeve:t,hand:s},e,n,a,r){this.root.copy(this.hip).addScaledVector(this.spine,ys*.845).addScaledVector(this.shoulderSide,.172*e),this.end.copy(n),Ms(this.root,this.end,Di,Ni,this.mirrored(a),this.mid),n.copy(this.end),this.target.set(0,1,0).addScaledVector(this.shoulderFront,.4),t.set(this.root,this.mid,this.end,this.shoulderFront,this.target),this.bone.subVectors(this.end,this.mid).normalize(),s.position.copy(this.end),this.target.set(0,-1,0).addScaledVector(this.shoulderFront,.9*r.cheering+.2),gs(s,this.bone,this.target),s.scale.x=e*this.facing>0?-1:1}poseLeg({sleeve:t,foot:s},e,n,a,r){const i=$t(e)+.004;this.root.copy(this.hip).addScaledVector(this.hipSide,n).addScaledVector(this.spine,.035),s.position.set(e,i,-.055*this.facing),s.rotation.set(0,this.facing<0?Math.PI-r:r,0),this.end.set(e,i+Ei,-.05*this.facing),Ms(this.root,this.end,Li,_i,this.mirrored(a),this.mid),this.target.set(Math.sin(r),.1,Math.cos(r)*this.facing),t.set(this.root,this.mid,this.end,this.mirrored(a),this.target)}}const fo=18;class Oi{group=new Bt;rope;paint;hitch=new S;from=new S;to=new S;middle=new S;span=new S;stretch=new S(1,1,1);turn=new Ue;matrix=new de;constructor(t){this.paint=new Is({vertexColors:!0,roughness:.42,clearcoat:.7,clearcoatRoughness:.12,envMapIntensity:.7});const s=new V(Pi(),this.paint);s.castShadow=!0,s.receiveShadow=!0,this.group.add(s),this.group.scale.setScalar(t),this.rope=new ko(new zt(.02,.02,1,7),new jt({color:"#ffd84a",roughness:.7}),fo),this.rope.frustumCulled=!1}setSky(t){this.paint.envMap=t}drawRope(t,s,e,n){this.group.updateMatrixWorld(!0),this.group.localToWorld(this.hitch.set(-1.56,.72,0));const a=(r,i)=>{i.lerpVectors(this.hitch,t,r),i.y-=Math.sin(Math.PI*r)*s;const c=e*r*Math.sin(r*9-n*15);return i.y+=c*.8,i.z+=c,i};a(0,this.from);for(let r=0;r<fo;r+=1)a((r+1)/fo,this.to),this.span.subVectors(this.to,this.from),this.stretch.y=this.span.length()*1.03,this.turn.setFromUnitVectors(Hs.DEFAULT_UP,this.span.normalize()),this.middle.addVectors(this.from,this.to).multiplyScalar(.5),this.rope.setMatrixAt(r,this.matrix.compose(this.middle,this.turn,this.stretch)),this.from.copy(this.to);this.rope.instanceMatrix.needsUpdate=!0}dispose(){le(this.group),le(this.rope),this.group.removeFromParent(),this.rope.removeFromParent()}}const po=["chase","barrel","heli"],ks=1.45,mo=12,ji=.08,qi=.05,Ui=Math.PI/2,Gi=85;function Vi(o){return o>0?.62*o-270:o-270-130*M(0,260,-o)+190*M(330,760,-o)}const Ki=["yaw","back","side","up","ahead","lookSide","lookUp"];function Ss(){return{yaw:0,back:12,side:0,up:5,ahead:10,lookSide:0,lookUp:0,fov:64}}function ne(o,t,s,e,n){o.yaw=t,o.back=s,o.side=e,o.up=n}function ae(o,t,s,e,n){o.ahead=t,o.lookSide=s,o.lookUp=e,o.fov=n}const Xi={plume:"plumeL",fringe:"fringeL",impact:"impactL",rubble:"rubbleL"},Zi={plume:"plumeR",fringe:"fringeR",impact:"impactR",rubble:"rubbleR"};function $(o,t,s,e){return o+(t-o)*(1-Math.exp(-s*e))}function Y(o){return(Math.random()-.5)*2*o}class $i{controls={...Ka};container;quality;events;renderer;scene=new Yn;camera=new Qn(64,1,.2,7e3);noise;panorama;atmosphere;waveUniforms;ocean;leftLipMesh;rightLipMesh;coast;surfer;ski;spray;trail;wake;resizeObserver;swell;weather;cameraMode;ride;wave;paused=!1;disposed=!1;lastFrame=0;clock=0;hudTimer=0;under=0;shake=0;tumble=0;cheer=0;towing=1;spitTimer=0;spitting=0;slowFrames=0;resolutionScale=1;cutCamera=!0;lineUp=0;meshLead=0;frameTime=0;facing=1;facingGoal=1;pick=0;rig=Ss();aim=Ss();rider=new S;skiAt={x:0,z:0,vx:0,vz:0,heading:0,relX:0,relZ:0,aim:1};ropeEnd=new S;budget={rail:0,ski:0,peak:0,plumeL:0,fringeL:0,impactL:0,rubbleL:0,plumeR:0,fringeR:0,impactR:0,rubbleR:0,wake:0,breath:0,spit:0};drop={x:0,y:0,z:0,vx:0,vy:0,vz:0,life:1,size:1,grow:1,alpha:1,wet:0,gravity:0,drag:0};forward=new S;up=new S;right=new S;basis=new de;turn=new Ue;lookAt=new S;constructor(t){const{container:s,quality:e,session:n}=t;this.container=s,this.quality=e,this.events=t.events,this.swell=n?.swell??"nazare22",this.weather=n?.weather??"golden",this.cameraMode=n?.camera??"chase",this.ride=n?.ride??fs(this.swell),this.wave=Pt(this.ride.t,Q[this.swell]),this.renderer=new Jn({antialias:e.antialias,powerPreference:"high-performance"}),this.renderer.toneMapping=t0,this.renderer.shadowMap.enabled=e.shadows,this.renderer.shadowMap.type=e0,this.renderer.domElement.className="game-canvas",this.renderer.domElement.setAttribute("aria-hidden","true"),s.append(this.renderer.domElement);const a=Math.min(this.renderer.capabilities.getMaxAnisotropy(),e.tier==="low"?2:8);this.noise=p0(a,e.tier==="low"?256:512),this.atmosphere=new k0(this.scene,this.noise,this.weather,e.shadows?e.shadowMapSize:0);const r=this.atmosphere.uniforms;this.waveUniforms=S0(),this.ocean=new L0(e,this.waveUniforms,r),this.leftLipMesh=Qo(-1,e,this.waveUniforms,r),this.rightLipMesh=Qo(1,e,this.waveUniforms,r),this.coast=new Ea(e,r),this.surfer=new Bi(ks,a),this.ski=new Oi(ks),this.panorama=Yo(this.weather),this.surfer.setSky(this.panorama),this.ski.setSky(this.panorama),this.spray=new qa(Math.round(3400*e.particleScale),r),this.trail=new hs(r),this.wake=new hs(r,2,60),this.scene.add(this.ocean.mesh,this.leftLipMesh,this.rightLipMesh,this.coast.group,this.surfer.group,this.ski.group,this.ski.rope,this.trail.mesh,this.wake.mesh,this.spray.points),this.towing=this.ride.phase==="tow"?1:0,this.lineUp=this.ride.phase==="riding"?1:0,this.facingGoal=this.ride.direction||1,this.resizeObserver=new ResizeObserver(()=>this.resize()),this.resizeObserver.observe(s),this.resize()}start(){kt.startNazareAmbience(),this.emitHud(),this.renderer.setAnimationLoop(t=>{const s=t/1e3,e=this.lastFrame===0?1/60:s-this.lastFrame;this.lastFrame=s,this.watchFrameRate(e),this.frame(F(e,0,qi))})}dispose(){this.disposed||(this.disposed=!0,this.renderer.setAnimationLoop(null),this.resizeObserver.disconnect(),this.ocean.dispose(),le(this.leftLipMesh),le(this.rightLipMesh),this.coast.dispose(),this.surfer.dispose(),this.ski.dispose(),this.spray.dispose(),this.trail.dispose(),this.wake.dispose(),this.atmosphere.dispose(),this.noise.dispose(),this.panorama.dispose(),this.scene.clear(),this.renderer.dispose(),this.renderer.forceContextLoss(),this.renderer.domElement.remove())}nextWave(){this.ride=fs(this.swell),this.wave=Pt(0,Q[this.swell]),this.controls.release=!1,this.towing=1,this.tumble=0,this.cheer=0,this.under=0,this.shake=0,this.lineUp=0,this.facingGoal=1,this.pick=0,this.cutCamera=!0,this.skiAt.vx=0,this.skiAt.vz=0,this.skiAt.aim=1,this.trail.clear(),this.wake.clear(),this.spitting=0,this.spray.clear(),this.emitHud()}dropIn(t=0){if(this.ride.phase!=="tow")return;this.controls.release=!0;const s=this.controls.steer;this.pick=t||(Math.abs(s)>.2?s<0?-1:1:0)}get phase(){return this.ride.phase}get settings(){return{swell:this.swell,weather:this.weather,camera:this.cameraMode}}setSwell(t){t!==this.swell&&(this.swell=t,this.nextWave())}setWeather(t){if(t!==this.weather){const s=this.panorama;this.panorama=Yo(t),this.surfer.setSky(this.panorama),this.ski.setSky(this.panorama),s.dispose()}this.weather=t,this.emitHud()}setCamera(t){this.cameraMode=t,this.cutCamera=!0,this.emitHud()}cycleCamera(){const t=po[(po.indexOf(this.cameraMode)+1)%po.length];this.setCamera(t??"chase")}setPaused(t){this.paused=t}exportSession(){return{swell:this.swell,weather:this.weather,camera:this.cameraMode,ride:this.ride}}frame(t){const s=this.paused?0:t;this.clock+=s,s>0&&this.simulate(s);const{ride:e,wave:n}=this;this.rider.set(e.x,e.y,e.z),z0(this.waveUniforms,n),this.under=$(this.under,e.underwater?1:0,e.underwater?9:2.6,s),this.placeSurfer(s),this.placeSki(s),this.emitSpray(s),s>0&&this.spray.update(s);const a=e.phase==="drop"||e.phase==="riding"||e.phase==="tow",r=Q[this.swell].waveSpeed;s>0&&this.trail.update(n,e.x,e.z,a?.35+.65*e.carveIntensity:0,r,s),s>0&&this.wake.update(n,this.ski.group.position.x,this.ski.group.position.z,this.ski.group.visible?.9:0,r,s),this.placeCamera(t),this.meshLead=$(this.meshLead,e.phase==="tow"?0:12*e.direction,2,s),this.ocean.follow(e.x+this.meshLead,this.rider,e.phase==="wipeout"?0:1),s>0&&this.coast.update(Vi(e.x),this.clock,this.weather==="glassy"?.1:this.weather==="storm"?1:.5),this.coast.group.visible=this.under<.5,this.atmosphere.update(this.weather,this.rider,this.under,this.clock,t),this.renderer.toneMappingExposure=this.atmosphere.exposure,this.renderer.render(this.scene,this.camera),kt.updateNazareAudio({speedKmh:this.paused?0:e.speedKmh,carveIntensity:this.paused?0:e.carveIntensity,lipProximity:this.paused?.1:e.lipProximity,barrelDepth:e.inBarrel?e.wave.barrelDepth:0,towActive:e.phase==="tow"&&!this.paused,underwater:e.underwater}),this.hudTimer-=t,this.hudTimer<=0&&this.emitHud()}simulate(t){const{ride:s}=this;let e=1;s.inBarrel&&(e=A(1,.8,s.wave.barrelDepth)),s.phase==="wipeout"&&(e=A(.45,1,M(0,.6,s.phaseTime)));const n=t*e,a=Math.max(Math.ceil(n/Va),1);for(let r=0;r<a;r+=1)this.pick!==0&&this.ride.phase==="tow"?this.ride=ps(this.ride,{...this.controls,steer:this.pick},n/a):this.ride=ps(this.ride,this.controls,n/a),this.ride.events.length>0&&this.react(this.ride.events);this.controls.release=!1,this.pick=0,this.wave=Pt(this.ride.t,Q[this.swell])}react(t){for(const s of t){switch(s.type){case"release":kt.playRopeRelease(),this.skiAt.vz=3,this.ropeEnd.copy(this.surfer.hands);break;case"barrelExit":kt.playBarrelBonus(),this.spitting=.7;break;case"snap":this.railBurst(38),this.shake=Math.max(this.shake,.35);break;case"bottomTurn":this.railBurst(14);break;case"cutback":this.railBurst(44);break;case"wipeout":kt.playWipeoutSplash(),this.wipeoutBurst(),this.shake=1;break}if(this.events.onMoment(s),s.type==="wipeout"||s.type==="complete"){const e=bi(this.ride);e&&this.events.onRideEnd(e),this.emitHud()}}}orient(t,s,e,n,a,r,i){const c=pe(this.wave,s,e),h=.2*Q[this.swell].waveSpeed,l=Math.max(this.ride.speed,6),u=Math.sin(n)*l,d=-Math.cos(n)*l-(this.ride.phase==="wipeout"?0:h);this.forward.set(u,c.gradX*u+c.gradZ*d,d).normalize(),this.up.set(c.nx,c.ny,c.nz).lerp(Hs.DEFAULT_UP,a),this.up.addScaledVector(this.forward,-this.up.dot(this.forward)).normalize(),this.right.crossVectors(this.forward,this.up),this.turn.setFromRotationMatrix(this.basis.makeBasis(this.forward,this.up,this.right)),t.quaternion.slerp(this.turn,r>=1e3?1:1-Math.exp(-r*i))}placeSurfer(t){const{ride:s}=this;this.towing=$(this.towing,s.phase==="tow"?1:0,5,t),this.tumble=$(this.tumble,s.phase==="wipeout"?s.phaseTime<2.4?1:.12:0,5,t),this.cheer=$(this.cheer,s.phase==="complete"?1:0,3,t);const e=s.phase==="tow"?s.towAim<-.3?-1:1:s.direction||this.facingGoal;this.facingGoal=e,this.facing=this.cutCamera?e:$(this.facing,e,6,t),this.surfer.group.position.copy(this.rider),s.phase==="wipeout"&&(this.surfer.group.position.y-=A(1.6,.4,M(1,2.4,s.phaseTime))),this.orient(this.surfer.group,s.x,s.z,s.heading,.3,this.cutCamera?1e3:13,t),this.surfer.showBody(!(this.cameraMode==="barrel"&&s.phase!=="wipeout"&&s.phase!=="complete")),this.surfer.update({lean:s.lean,facing:this.facing,crouch:s.crouch,towing:this.towing,cheering:this.cheer,tumble:this.tumble,clock:this.clock})}placeSki(t){const{ride:s,skiAt:e,ski:n,wave:a}=this,r=s.phase==="wipeout"&&s.phaseTime>1.3||s.phase==="complete"&&s.phaseTime>1;let i=!0,c=0,h=!1;if(s.phase==="tow"){const l=s.z-J(s.x),u=Math.acos(F((l-1.5)/mo,0,1)),d=$(e.aim,s.towAim<-.3?-1:1,3,t);e.aim=d;const m=u*d,f=s.x+mo*Math.sin(m),p=Math.max(s.z-mo*Math.cos(m),J(f)+1)+.5*Math.sin(this.clock*.9);e.vx=9*d,e.x=this.cutCamera?f:$(e.x,f,6,t),e.z=this.cutCamera?p:$(e.z,p,6,t),e.heading=m*.85+.06*Math.cos(this.clock*.9),h=!0}else if(r){const l=this.facingGoal;n.group.visible||(e.relX=70*l,e.relZ=34,e.heading=-l*1.1),e.relX=$(e.relX,5*l,1.1,t),e.relZ=$(e.relZ,1.5,1.1,t),e.x=s.x+e.relX,e.z=s.z+e.relZ,e.heading=$(e.heading,-l*1.2,.8,t)}else if(s.phase==="wipeout"||s.phase==="complete")i=!1;else{const l=s.rideTime;e.vz=$(e.vz,15,1.4,t),e.x+=e.vx*t,e.z+=e.vz*t,e.heading=$(e.heading,e.aim*2.5,1.5,t),i=l<5,c=M(0,.35,l)*(1-M(.7,1.5,l)),h=l<1.5}n.group.visible=i,n.rope.visible=i&&h,i&&(n.group.position.set(e.x,ot(a,e.x,e.z)+.05,e.z),this.orient(n.group,e.x,e.z,e.heading,.35,this.cutCamera?1e3:8,t),h&&(s.phase==="tow"?(this.ropeEnd.copy(this.surfer.hands),n.drawRope(this.ropeEnd,.35+.18*Math.sin(this.clock*2.3),0,this.clock)):(this.ropeEnd.x+=e.vx*.8*t,this.ropeEnd.z+=(e.z-this.ropeEnd.z)*1.6*t,this.ropeEnd.y=$(this.ropeEnd.y,ot(a,this.ropeEnd.x,this.ropeEnd.z)+.3,5,t),n.drawRope(this.ropeEnd,.6,c,this.clock))))}quota(t,s,e){this.budget[t]+=s*this.quality.particleScale*e;const n=Math.floor(this.budget[t]);return this.budget[t]-=n,n}puff(t,s,e,n,a,r,i,c,h,l,u,d,m){const f=this.drop;f.x=t,f.y=s,f.z=e,f.vx=n,f.vy=a,f.vz=r,f.life=i,f.size=c,f.grow=h,f.alpha=l,f.wet=u,f.gravity=d,f.drag=m,this.spray.emit(f)}emitSpray(t){if(t===0)return;const{ride:s}=this,e=Q[this.swell],n=e.faceHeight/22;if(s.phase==="drop"||s.phase==="riding"||s.phase==="tow"){const a=s.carveIntensity*F(s.speed/e.peelSpeed,0,1.4);for(let r=this.quota("rail",14+300*a,t);r>0;r-=1)this.railDrop(a)}if(this.wallSpray(-1,t,n),this.wallSpray(1,t,n),this.peakPlume(t,n),this.ski.group.visible){const a=this.ski.group.position;this.forward.set(1,0,0).applyQuaternion(this.ski.group.quaternion);for(let r=this.quota("ski",95,t);r>0;r-=1){const i=3+Math.random()*4;this.puff(a.x-this.forward.x*4.4+Y(.4),a.y+.15,a.z-this.forward.z*4.4+Y(.4),-this.forward.x*i+Y(.8),2.2+Math.random()*3.6,3-this.forward.z*i+Y(.8),.35+Math.random()*.4,.3+Math.random()*.7,1.8,.5,Math.random()<.65?.9:.2,9,.6)}for(let r=this.quota("wake",60,t);r>0;r-=1){const i=Math.random()<.5?-1:1,c=1.4-Math.random()*2.6,h=2+Math.random()*2.4;this.puff(a.x+this.forward.x*c-this.forward.z*i*.85,a.y+.1,a.z+this.forward.z*c+this.forward.x*i*.85,-this.forward.z*i*h,.8+Math.random()*1.4,this.forward.x*i*h+2,.35+Math.random()*.35,.3+Math.random()*.5,1.8,.42,Math.random()<.6?.9:.2,9.8,.5)}}if(this.spitting>0){this.spitting-=t;for(let a=this.quota("spit",420,t);a>0;a-=1)this.spitDrop(1)}if(s.inBarrel){this.spitTimer-=t,this.spitTimer<=0&&(this.spitTimer=1.5+Math.random()*1.2,this.spitting=.45);for(let a=this.quota("breath",26*s.wave.barrelDepth,t);a>0;a-=1)this.spitDrop(.45)}else this.spitTimer=.8}wallSpray(t,s,e){const{wave:n}=this,a=Q[this.swell],r=Kt(n,t,0),i=1-M(150,420,Math.abs(r-this.ride.x));if(i<=0)return;const c=t<0?Xi:Zi,h=wt(n,Ot(n)),l=this.weather==="storm"?1.35:this.weather==="glassy"?.7:1;for(let u=this.quota(c.plume,130*i*l,s);u>0;u-=1){const d=A(-60,a.hollow*2.3,Math.random()**.8);if(d<h)continue;const m=Kt(n,t,d),f=ee(n,m,0);this.puff(m,f.y+Math.random(),f.z+Y(1.5),Y(2),3+Math.random()*5*e,(9+Math.random()*11)*l,1.2+Math.random()*1.6,1.4+Math.random()*3*e,2.8,.26,Math.random()<.3?.8:.1,3,.45)}if(!(h>0)){for(let u=this.quota(c.fringe,150*i,s);u>0;u-=1){const d=Kt(n,t,A(.1,1.25,Math.random())*n.hollow),m=ee(n,d,.8+.2*Math.random());this.puff(d+Y(.8),m.y+Y(.9),m.z+Y(.8),Y(1.4)+t,Y(1.6)-1,-(1+Math.random()*5),.5+Math.random()*.7,.7+Math.random()*1.5,1.6,.5,Math.random()<.6?.95:.2,9.8,.4)}for(let u=this.quota(c.impact,170*i,s);u>0;u-=1){const d=A(-34,.42*n.hollow,Math.sqrt(Math.random()));if(d<h)continue;const m=Kt(n,t,d),f=ee(n,m,1),p=.6+Math.random()*.8;this.puff(m,f.y+.4,f.z-Math.random()*3,Y(2.5)-2*t,(4+7*Math.random())*p*e,-(2+6*Math.random()),.8+Math.random()*.9,(2+Math.random()*3.4)*e,1.5,.62,Math.random()<.3?.9:.12,9,.7)}for(let u=this.quota(c.rubble,200*i,s);u>0;u-=1){const d=-4-Math.random()**1.6*110;if(d<h)continue;const m=Kt(n,t,d),f=J(m)-a.faceWidth*A(.12,1.35,Math.random());this.puff(m,ot(n,m,f)+.2,f,Y(3),2.5+Math.random()*6*e,-1-Math.random()*6,.8+Math.random()*1.1,(2.4+Math.random()*4)*e,1.1,.62,Math.random()<.25?.8:.1,8,.6)}}}peakPlume(t,s){const{wave:e}=this,n=Ot(e),a=wt(e,n),r=M(16,2,a)*M(-150,-20,a);if(r<=0)return;const i=F(8-a,8,60);for(let c=this.quota("peak",150*r,t);c>0;c-=1){const h=n+Y(i),l=J(h)-Q[this.swell].faceWidth*Math.random()*.9,u=.5+Math.random();this.puff(h,ot(e,h,l)+1,l,Y(4),9*u*s,2+Math.random()*7,1.6+Math.random()*1.8,(3.5+Math.random()*5)*s,1.9,.42,Math.random()<.2?.7:.05,5,.6)}}railDrop(t){const{ride:s,rider:e}=this,n=s.lean>0?-1:1,a=Math.sin(s.heading)*s.speed,r=-Math.cos(s.heading)*s.speed,i=-.9-Math.random()*1.5;this.right.set(0,0,1).applyQuaternion(this.surfer.group.quaternion),this.forward.set(1,0,0).applyQuaternion(this.surfer.group.quaternion),this.up.set(0,1,0).applyQuaternion(this.surfer.group.quaternion);const c=(2+9*t)*(.4+Math.random()*.8);this.puff(e.x+this.forward.x*i+this.right.x*n*.4,e.y+this.forward.y*i+this.right.y*n*.4+.1,e.z+this.forward.z*i+this.right.z*n*.4,a*.42+this.right.x*n*c+this.up.x*c*.5+Y(1),this.right.y*n*c*.5+this.up.y*c*.75+Y(.7),r*.42+this.right.z*n*c+this.up.z*c*.4+3,.45+Math.random()*.6,.22+Math.random()*(.4+1.2*t),1.8,.35+.4*t,Math.random()<.55?.95:.25,9.8,.7)}railBurst(t){for(let s=0;s<t*this.quality.particleScale;s+=1)this.railDrop(1.15)}spitDrop(t){const{wave:s,ride:e}=this,n=e.direction<0?-1:1,a=Q[this.swell].faceWidth,r=Kt(s,n,Math.random()*7-1),i=J(r)-a*.38,c=ot(s,r,i),h=Math.max(ee(s,r,.6).y-c,2)*.5,l=Math.random()*Math.PI*2,u=h*(.35+.5*Math.random()),d=(3+5*Math.random())*t;this.puff(r,c+h+Math.sin(l)*u*.9,i+Math.cos(l)*u,n*(e.speed+16+(10+16*Math.random())*t),Math.cos(l)*d,-Math.sin(l)*d,.9+Math.random()*.8,.8+Math.random()*1.4,2.6,.14+.36*t,Math.random()<.35?.9:.12,.8,.55)}wipeoutBurst(){const{rider:t}=this;for(let s=0;s<130*this.quality.particleScale;s+=1){const e=Math.random()*Math.PI*2,n=2+Math.random()*8;this.puff(t.x+Y(1.5),t.y+.3,t.z+Y(1.5),Math.cos(e)*n,4+Math.random()*11,Math.sin(e)*n,.9+Math.random()*1.2,.8+Math.random()*2.8,1.6,.7,Math.random()<.4?1:.15,9.8,.5)}}aimCamera(){const{ride:t,aim:s}=this,e=Q[this.swell],n=F(t.speed/e.peelSpeed,0,1.6),{faceU:a,barrelDepth:r}=t.wave,i=t.direction||this.facingGoal,c=F(1.25-this.camera.aspect,0,.8);if(t.phase==="wipeout"){const p=M(1.3,3,t.phaseTime);ne(s,i*1.35,A(6.5,11,p),i*A(-2,5,p),A(1.2,5.2,p)),ae(s,2,0,A(.2,1.4,p),66);return}if(t.phase==="complete"){const p=Math.min(t.phaseTime*.1,.5);ne(s,i*A(1.2,.75,p*2),12,i*4,3.4+p*3),ae(s,10,0,3.4,64);return}const h=this.cameraMode==="heli";if(t.phase==="tow"){const p=M(1.5,5,t.t),w=.2*t.lean-.24*(1-c);if(h){ne(s,w,30,0,A(20,30,p)*(e.faceHeight/22)**.5),ae(s,48,0,0,60);return}ne(s,w,A(12.5,10,p),0,A(4.8,7.4,p)),ae(s,13,0,A(2.4,1.2,p),66);return}const l=t.direction===0?0:A(.45,.9,M(0,.6,a));this.lineUp=t.phase==="riding"?$(this.lineUp,1,2.5,this.frameTime):Math.max(l,this.lineUp);const u=this.lineUp;if(h){const p=.5+.5*Math.sin(this.clock*.16-.9),w=20+e.faceHeight*1.05,g=A(A(.35,A(-2.1,-2.45,p),u),-1.98,M(.35,.8,r));ne(s,i*g,w*A(1,.62,r),0,e.faceHeight*A(A(.85,.62,p),.2,r)),ae(s,e.faceHeight*.55*(1-r),0,e.faceHeight*.1,52);return}const d=M(.15,.85,a),m=A(9.8,12,d)-3.6*r,f=A(3.2,6.2,d)*(1-.86*r);ne(s,i*A(.3,Ui,u),m,-i*f*u,A(A(A(8.5,4.6,M(0,.3,a)),2.6,d),1.8,r)),ae(s,9,i*u*(A(-.4,3,d)-1.9*r-3.4*c*(1-r)),A(-3.4*(1-u)-.4,3.4,d)*(1-.4*r)+.8*r,58+13*M(.7,1.45,n)+9*r)}rideOnBoard(){const{ride:t,camera:s}=this;this.forward.set(1,0,0).applyQuaternion(this.surfer.group.quaternion),this.up.set(0,1,0).applyQuaternion(this.surfer.group.quaternion),s.position.copy(this.rider).addScaledVector(this.forward,.1).addScaledVector(this.up,1.75-.35*t.crouch),s.position.y=Math.max(s.position.y,ot(this.wave,s.position.x,s.position.z)+.75),this.lookAt.copy(this.rider).addScaledVector(this.forward,7).addScaledVector(this.up,1.1),t.phase!=="tow"&&(this.lookAt.x+=6*Math.sin(t.heading)),this.lookAt.y+=1.2+1.4*t.wave.barrelDepth}placeCamera(t){const{rig:s,aim:e,ride:n,wave:a,camera:r}=this;this.frameTime=t,this.aimCamera();const i=this.cameraMode==="barrel"&&(n.phase==="drop"||n.phase==="riding"||n.phase==="tow"),c=this.cutCamera;for(const f of Ki)s[f]=c?e[f]:$(s[f],e[f],f==="yaw"?3.2:3.8,t);const h=F(1.25-r.aspect,0,.8),l=Math.min((i?84:e.fov)+h*24,94);if(s.fov=c?l:$(s.fov,l,3,t),this.cutCamera=!1,i)this.rideOnBoard();else{const f=1+h*.35,p=Math.sin(s.yaw),w=Math.cos(s.yaw);r.position.set(this.rider.x+(-p*s.back+w*s.side)*f,this.rider.y+s.up*f,this.rider.z+(w*s.back+p*s.side)*f),this.lookAt.set(this.rider.x+p*s.ahead+w*s.lookSide,this.rider.y+s.lookUp,this.rider.z-w*s.ahead+p*s.lookSide),this.cameraMode==="heli"?r.position.y=Math.max(r.position.y,ot(a,r.position.x,r.position.z)+6):this.keepInTheOpen(Math.abs(p))}if(this.under>.05&&n.underwater){const f=ot(a,r.position.x,r.position.z);r.position.y=A(r.position.y,f-1.6,this.under),this.lookAt.y=A(this.lookAt.y,f-1.2,this.under)}this.shake=$(this.shake,0,2.2,t);const d=((n.phase==="riding"||n.phase==="drop"?n.lipProximity**3*.14:0)+this.shake*.55)*(this.cameraMode==="heli"?.4:i?.35:1)*(this.paused?0:1),m=this.clock;r.position.x+=Math.sin(m*31)*d*.5,r.position.y+=(Math.sin(m*37+1)+Math.sin(m*53))*d*.4,this.lookAt.y+=Math.sin(m*29+2)*d*1.3,this.lookAt.z+=Math.sin(m*23)*d*1.3,r.up.set(0,1,0),r.lookAt(this.lookAt),r.rotateZ(i?-n.lean*.16:-n.lean*.045),Math.abs(r.fov-s.fov)>.01&&(r.fov=s.fov,r.updateProjectionMatrix(),this.updateLens())}keepInTheOpen(t){const{camera:s,wave:e,ride:n}=this,a=s.position;if((n.phase==="drop"||n.phase==="riding")&&n.direction!==0){const l=n.direction,u=Kt(e,l,Math.min(n.wave.pocket-5,1.5)),d=Math.max((u-a.x)*l,0);a.x+=l*d*M(.35,.85,t)}const r=ot(e,a.x,a.z)+1.15;a.y=Math.max(a.y,r);const i=ee(e,a.x,1),c=J(a.x),h=(c-a.z)/Math.max(c-i.z,.1);if(c-i.z>3&&h>0&&h<1.15){const l=ee(e,a.x,Math.min(h,1)).y-1.1;a.y>l&&(a.y=Math.max(l,r-.6))}}barView(){const{ride:t,wave:s}=this,e=Ot(s),n=Math.max(-wt(s,e),0),a=.31*(1-Math.exp(-n/110)),r=(.5-a)/Gi,i=(u,d)=>F(.5+u*(a+d*r),0,1),c=Math.abs(t.x-e),h=n>0?t.wave.pocket>0?i(t.x<e?-1:1,t.wave.pocket):.5+(t.x-e)/Math.max(n,c,1)*a:i(t.x<e?-1:1,c),l=.85*s.hollow*r;return{foamFrom:.5-a,foamTo:.5+a,leftBarrel:.5-a-l,rightBarrel:.5+a,barrelWidth:l,surfer:h}}emitHud(){this.hudTimer=ji;const{ride:t}=this,s=t.phase==="riding"||t.phase==="drop";this.events.onHud({phase:t.phase,swell:this.swell,weather:this.weather,camera:this.cameraMode,waveHeightM:t.wave.localFaceHeight,speedKmh:t.speedKmh,score:Math.round(t.score),multiplier:t.multiplier,direction:t.phase==="tow"?Math.abs(t.towAim)<.3?"peak":t.towAim<0?"left":"right":t.direction===0?"peak":t.direction<0?"left":"right",towSweetSpot:t.towSweetSpot,bar:this.barView(),inBarrel:t.inBarrel,barrelDepth:t.inBarrel?t.wave.barrelDepth:0,barrelRun:t.barrelRun,danger:s&&(t.foamExposure>.05||t.wave.pocket<1.5)})}resize(){const t=Math.max(this.container.clientWidth,1),s=Math.max(this.container.clientHeight,1);this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,this.quality.maxDpr)*this.resolutionScale),this.renderer.setSize(t,s,!1),this.camera.aspect=t/s,this.camera.updateProjectionMatrix(),this.updateLens()}updateLens(){const t=this.renderer.domElement.height;this.spray.setLens(t/(2*Math.tan(this.camera.fov*Math.PI/360)),t*(this.quality.tier==="low"?.24:.38))}watchFrameRate(t){this.paused||t>.25||this.resolutionScale<=.6||(this.slowFrames=Math.max(this.slowFrames+(t>1/26?1:-1.5),0),!(this.slowFrames<75)&&(this.slowFrames=0,this.resolutionScale*=.84,this.resize()))}}const Yi={desktop:[{keys:["A","D","←","→"],action:"Turn left / right. On the rope: pick your wall"},{keys:["Space","W"],action:"Drop in"},{keys:["W","↑"],action:"Lean forward: down the face, faster"},{keys:["S","↓"],action:"Lean back: climb to the lip, stall for the barrel"},{keys:["Shift"],action:"Pump, or grab the rail in the barrel for more points"},{keys:["C"],action:"Camera: chase, barrel, heli"},{keys:["R"],action:"Next wave"}],mobile:[{keys:["Left stick"],action:"Left and right turn, up drops, down climbs"},{keys:["Drop In"],action:"Let go of the rope"},{keys:["Pump"],action:"Hold for speed, or to grab the rail in the barrel"},{keys:["Cam"],action:"Change camera"},{keys:["New"],action:"Skip to the next wave"}],tip:"The peak breaks both ways: left runs at the lighthouse, right down the open wall. When the lip throws over you, you tuck by yourself."},zs={golden:{label:"Golden",next:"storm"},storm:{label:"Storm",next:"glassy"},glassy:{label:"Glassy",next:"golden"}},Qi={chase:"Chase",barrel:"Barrel",heli:"Heli"},Ji={whitewater:"Caught by the whitewater",closeout:"The tube closed on you"},tr={wipeout:1500,complete:1100},er=1500,or=.7,sr={phase:"tow",swell:"nazare22",weather:"golden",camera:"chase",waveHeightM:0,speedKmh:0,score:0,multiplier:1,direction:"peak",towSweetSpot:0,bar:{foamFrom:.5,foamTo:.5,leftBarrel:.4,rightBarrel:.5,barrelWidth:.1,surfer:.5},inBarrel:!1,barrelDepth:0,barrelRun:0,danger:!1};function nr(o){switch(o.type){case"release":return!o.auto&&o.sweetSpot>.85?{text:"Perfect drop",bonus:0,tone:"gold"}:null;case"bottomTurn":return{text:"Bottom turn",bonus:o.bonus,tone:"azure"};case"snap":return{text:"Off the lip",bonus:o.bonus,tone:"azure"};case"cutback":return{text:"Cutback",bonus:o.bonus,tone:"azure"};case"barrelExit":return{text:`${o.seconds.toFixed(1)}s barrel`,bonus:o.bonus,tone:"gold"};case"barrelEnter":case"wipeout":case"complete":return null}}const Mo=new Intl.NumberFormat("en-US");function mr(o){const{quality:t,progress:s,onUpdateProgress:e}=o,n=I.useMemo(()=>Pn(),[]),a=I.useRef(null),r=I.useRef(null),i=I.useRef(null),c=I.useRef(!1),h=I.useRef(()=>{}),l=I.useRef(null),u=I.useRef(0),[d,m]=I.useState(sr),[f,p]=I.useState(null),[w,g]=I.useState(null),v=I.useRef({progress:s,onUpdateProgress:e});I.useEffect(()=>{v.current={progress:s,onUpdateProgress:e}});const b=I.useCallback(()=>{l.current!==null&&window.clearTimeout(l.current),l.current=null,g(null)},[]),C=I.useCallback(y=>{const z=v.current.progress.nazare,q=Math.round(y.peakWaveM*10)/10,nt=(y.outcome==="complete"||y.cause!=="closeout")&&y.bestBarrelSec>=.5?Math.round(y.bestBarrelSec*10)/10:0,tt=y.outcome==="complete"||y.distanceM>=35,gt={summary:y,bestScore:y.score>z.bestScore,bestWave:tt&&q>z.biggestWaveM,bestBarrel:nt>=.5&&nt>z.longestBarrelSec};v.current.onUpdateProgress(D=>({...D,nazare:{biggestWaveM:tt?Math.max(D.nazare.biggestWaveM,q):D.nazare.biggestWaveM,bestScore:Math.max(D.nazare.bestScore,y.score),longestBarrelSec:Math.max(D.nazare.longestBarrelSec,nt),wavesRidden:D.nazare.wavesRidden+1}})),l.current!==null&&window.clearTimeout(l.current),l.current=window.setTimeout(()=>g(gt),tr[y.outcome])},[]);I.useEffect(()=>{const y=a.current;if(!y)return;const z=new $i({container:y,quality:t,session:i.current,events:{onHud:m,onMoment:q=>{const K=nr(q);K&&(u.current+=1,p({...K,id:u.current}))},onRideEnd:C}});return r.current=z,z.setPaused(c.current),z.start(),()=>{i.current=z.exportSession(),r.current=null,z.dispose()}},[t,C]),I.useEffect(()=>()=>{l.current!==null&&window.clearTimeout(l.current)},[]),I.useEffect(()=>{if(!f)return;const y=window.setTimeout(()=>p(null),er);return()=>window.clearTimeout(y)},[f]);const P=I.useCallback(()=>{kt.unlock(),b(),p(null),r.current?.nextWave()},[b]),N=I.useCallback((y=0)=>{kt.unlock(),r.current?.dropIn(y)},[]),W=I.useCallback(()=>{const y=r.current;if(!y)return;kt.playUiTap();const z=ro[(ro.indexOf(y.settings.swell)+1)%ro.length];b(),y.setSwell(z??"nazare22")},[b]),G=I.useCallback(()=>{const y=r.current;y&&(kt.playUiTap(),y.setWeather(zs[y.settings.weather].next))},[]),B=I.useCallback(()=>{kt.playUiTap(),r.current?.cycleCamera()},[]);I.useEffect(()=>{const y=new Set,z=(...D)=>D.some(X=>y.has(X))?1:0,q=()=>{const D=r.current?.controls;D&&(D.steer=z("KeyD","ArrowRight")-z("KeyA","ArrowLeft"),D.trim=z("KeyW","ArrowUp")-z("KeyS","ArrowDown"),D.pump=z("ShiftLeft","ShiftRight")===1)},K=()=>{y.size!==0&&(y.clear(),q())};h.current=K;const nt=D=>{const X=r.current;if(!X||c.current||D.ctrlKey||D.metaKey||D.altKey)return;const{target:Yt}=D;if(Yt instanceof HTMLElement&&Yt.closest("button, a, input, dialog")!==null&&(D.code==="Space"||D.code==="Enter"))return;const ft=!D.repeat;switch(D.code){case"KeyW":case"ArrowUp":y.add(D.code),q(),ft&&X.phase==="tow"&&N();break;case"KeyA":case"ArrowLeft":case"KeyD":case"ArrowRight":case"KeyS":case"ArrowDown":case"ShiftLeft":case"ShiftRight":y.add(D.code),q();break;case"Space":if(!ft)break;X.phase==="tow"?N():(X.phase==="wipeout"||X.phase==="complete")&&P();break;case"KeyR":ft&&P();break;case"KeyC":ft&&B();break;default:return}D.preventDefault()},tt=D=>{y.delete(D.code)&&q()},gt=()=>{document.hidden&&K()};return window.addEventListener("keydown",nt),window.addEventListener("keyup",tt),window.addEventListener("blur",K),document.addEventListener("visibilitychange",gt),()=>{window.removeEventListener("keydown",nt),window.removeEventListener("keyup",tt),window.removeEventListener("blur",K),document.removeEventListener("visibilitychange",gt)}},[B,N,P]);const O=I.useCallback(y=>{c.current=y,y&&h.current();const z=r.current;z&&(z.setPaused(y),y&&Object.assign(z.controls,{steer:0,trim:0,pump:!1}))},[]),j=d.phase==="tow",st=d.phase==="drop"||d.phase==="riding",R=d.phase==="wipeout"||d.phase==="complete",_=d.towSweetSpot>or,L=d.weather==="golden"?x.jsx(Dn,{size:14}):d.weather==="storm"?x.jsx(i0,{size:14}):x.jsx(Nn,{size:14});return x.jsxs(Rn,{game:"nazare",className:`nz${t.tier==="low"?" is-lowfx":""}`,children:[x.jsx("div",{ref:a,className:"nz-view"}),x.jsx("div",{className:"hud-vignette","aria-hidden":"true"}),x.jsx(cr,{depth:d.barrelDepth,soaked:d.phase==="wipeout"}),x.jsxs(Ln,{game:"nazare",qualityTier:o.qualityTier,onChangeQuality:o.onChangeQuality,muted:o.muted,onToggleMute:o.onToggleMute,onGoHome:o.onGoHome,onSwitchGame:o.onSwitchGame,controls:Yi,onHelpOpenChange:O,children:[x.jsx(Je,{icon:x.jsx(_n,{size:14}),label:"Swell",value:Q[d.swell].label,tone:"seafoam",onClick:W,title:"Change the swell (starts a new wave)"}),x.jsx(Je,{icon:L,label:"Sky",value:zs[d.weather].label,tone:"gold",onClick:G,title:"Change the weather"}),x.jsx(Je,{icon:x.jsx(Uo,{size:14}),label:"Cam",value:Qi[d.camera],onClick:B,title:"Change camera (C)"})]}),x.jsxs("div",{className:"hud-top-center nz-strip","data-barrel":d.inBarrel?"":void 0,children:[x.jsx(wo,{label:"Wave",value:d.waveHeightM.toFixed(1),unit:"m"}),x.jsx(wo,{label:"Speed",value:String(Math.round(d.speedKmh)),unit:"km/h"}),x.jsx(ar,{direction:d.direction}),x.jsx(wo,{label:d.multiplier>1.05?`Score ×${d.multiplier.toFixed(1)}`:"Score",value:Mo.format(d.score)})]}),d.inBarrel&&x.jsxs("div",{className:"nz-tube",role:"timer","aria-label":"Time in the barrel",children:[x.jsx("span",{className:"nz-tube__time mono",children:d.barrelRun.toFixed(1)}),x.jsx("span",{className:"nz-tube__label",children:"Barrel"})]}),f&&!d.inBarrel&&!w&&x.jsxs("p",{className:"nz-moment","data-tone":f.tone,children:[f.text,f.bonus>0&&x.jsxs("span",{className:"nz-moment__bonus mono",children:["+",Mo.format(f.bonus)]})]},f.id),!R&&x.jsxs("div",{className:"hud-bottom-center nz-deck",children:[j&&x.jsx(ir,{aim:d.direction,hot:_,touch:n,onDrop:N}),x.jsx(rr,{hud:d})]}),w&&R&&x.jsx(lr,{card:w,touch:n,onNext:P}),x.jsx(En,{visible:n,left:R?null:x.jsx(Fn,{size:128,label:"Carve",onChange:(y,z)=>{const q=r.current?.controls;q&&(q.steer=y,q.trim=z)}}),right:x.jsxs("div",{className:"nz-pad",children:[x.jsxs("div",{className:"nz-pad__row",children:[x.jsx(Go,{label:"Cam",icon:x.jsx(Uo,{size:17}),onPress:B}),x.jsx(Go,{label:"New",icon:x.jsx(c0,{size:17}),onPress:P})]}),j?x.jsx(to,{label:d.towSweetSpot>.7?"Drop Now":"Drop In",size:"lg",variant:"accent",icon:x.jsx(s0,{size:20,strokeWidth:2.6}),onChange:y=>y&&N()},"drop"):st?x.jsx(to,{label:d.inBarrel?"Grab Rail":"Pump",size:"lg",icon:x.jsx(Wn,{size:18,strokeWidth:2.4}),onChange:y=>{r.current&&(r.current.controls.pump=y)}},"pump"):x.jsx(to,{label:"Next Wave",size:"lg",variant:"accent",onChange:y=>y&&P()},"next")]})})]})}function wo({label:o,value:t,unit:s}){return x.jsxs("div",{className:"hud-stat nz-stat",children:[x.jsx("span",{className:"hud-stat__label",children:o}),x.jsxs("span",{className:"hud-stat__value",children:[t,s&&x.jsx("span",{className:"hud-stat__unit",children:s})]})]})}function ar({direction:o}){return x.jsxs("div",{className:"nz-dir","data-direction":o,children:[o==="left"&&x.jsx(Bs,{size:15,strokeWidth:3,"aria-hidden":"true"}),x.jsx("span",{children:o}),o==="right"&&x.jsx(Cs,{size:15,strokeWidth:3,"aria-hidden":"true"})]})}function ir({aim:o,hot:t,touch:s,onDrop:e}){return x.jsxs("div",{className:"nz-drop","data-hot":t?"":void 0,children:[x.jsxs("button",{type:"button",className:"nz-drop__side","data-on":o==="left"?"":void 0,"aria-label":"Drop in to the left",onClick:()=>e(-1),children:[x.jsx(Bs,{size:18,strokeWidth:2.8,"aria-hidden":"true"})," Left"]}),s?x.jsx("span",{className:"nz-drop__or","aria-hidden":"true",children:"or"}):x.jsxs("button",{type:"button",className:"nz-drop__go",onClick:()=>e(),children:["Drop In ",x.jsx("kbd",{className:"kbd",children:"Space"})]}),x.jsxs("button",{type:"button",className:"nz-drop__side","data-on":o==="right"?"":void 0,"aria-label":"Drop in to the right",onClick:()=>e(1),children:["Right ",x.jsx(Cs,{size:18,strokeWidth:2.8,"aria-hidden":"true"})]})]})}const We=o=>`${(o*100).toFixed(1)}%`;function rr({hud:o}){const{bar:t}=o,s=e=>({left:We(e),width:We(t.barrelWidth)});return x.jsxs("div",{className:"nz-peak","data-in":o.inBarrel?"":void 0,"data-danger":o.danger?"":void 0,role:"img","aria-label":"Your place on the wave: whitewater in the middle, a barrel on each side",children:[x.jsx("span",{className:"nz-peak__pocket","data-side":"left",style:s(t.leftBarrel)}),x.jsx("span",{className:"nz-peak__pocket","data-side":"right",style:s(t.rightBarrel)}),x.jsx("span",{className:"nz-peak__foam",style:{left:We(t.foamFrom),width:We(t.foamTo-t.foamFrom)}}),x.jsx("span",{className:"nz-peak__rail",style:{"--at":t.surfer.toFixed(3)},children:x.jsx("span",{className:"nz-peak__marker"})})]})}function cr({depth:o,soaked:t}){return x.jsx("div",{className:"nz-lens","data-soaked":t?"":void 0,style:{opacity:t?1:Math.min(o*1.1,1)},"aria-hidden":"true"})}function lr({card:o,touch:t,onNext:s}){const{summary:e}=o,n=e.outcome==="wipeout",a=n&&e.cause?Ji[e.cause]:e.exit==="kickout"?"Clean kick-out":"You made the wave",r=o.bestScore||o.bestWave||o.bestBarrel;return x.jsxs("section",{className:"nz-card glass","aria-label":"Wave summary","aria-live":"polite","data-outcome":e.outcome,onClick:t?s:void 0,children:[x.jsxs("header",{className:"nz-card__head",children:[x.jsxs("div",{children:[x.jsx("p",{className:"eyebrow",children:n?"Wipeout":"Praia do Norte"}),x.jsx("h2",{className:"nz-card__title",children:a})]}),r&&x.jsxs("span",{className:"nz-card__record",children:[x.jsx(h0,{size:13,strokeWidth:2.6,"aria-hidden":"true"})," New record"]})]}),x.jsxs("p",{className:"nz-card__score","data-best":o.bestScore?"":void 0,children:[Mo.format(e.score),x.jsx("span",{children:"points"})]}),x.jsxs("dl",{className:"nz-card__grid",children:[x.jsx(Fe,{label:"Peak wave",value:e.peakWaveM.toFixed(1),unit:"m",best:o.bestWave}),x.jsx(Fe,{label:"Direction",value:e.side==="left"?"← Left":"Right →"}),x.jsx(Fe,{label:"Top speed",value:String(Math.round(e.topSpeedKmh)),unit:"km/h"}),x.jsx(Fe,{label:"Best barrel",value:e.bestBarrelSec.toFixed(1),unit:"s",best:o.bestBarrel})]}),!t&&x.jsxs("button",{type:"button",className:"btn btn--cta nz-card__next",onClick:s,children:["Next Wave ",x.jsx("kbd",{className:"kbd",children:"Space"})]})]})}function Fe({label:o,value:t,unit:s,best:e}){return x.jsxs("div",{className:"nz-figure","data-best":e?"":void 0,children:[x.jsx("dt",{children:o}),x.jsxs("dd",{className:"mono",children:[t,s&&x.jsx("small",{children:s})]})]})}export{mr as NazareGame,mr as default};
