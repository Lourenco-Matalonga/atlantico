import{c as qe,s as ae,r as P,i as Xo,j as w,a as Vo,b as Zo,H as ut,W as Yo,A as fo}from"./index-C5G4zlY0.js";import{m as $o,S as Qo,a as Jo,C as Xt,T as es,b as Vt,c as dt,Z as ts,V as os}from"./BufferGeometryUtils-ByesgXxG.js";import{M as H,g as de,S as Se,J as ss,K as as,w as is,H as ns,C as A,V as S,z as We,Q as Lt,E as rs,c as Ke,f as Ne,I as Rt,L as mo,B as Fe,F as ze,N as cs,R as hs,U as Zt,X as ls,Y as us,a as Ee,x as ds,D as xe,P as At,G as ke,i as pt,l as Yt,e as I,A as ps,h as se,d as E,Z as fs,_ as ms,n as Pt,s as ot,$ as ws,a0 as gs,a1 as kt,m as De,p as _t,u as vs,v as xs,W as bs,y as ys,a2 as Ms}from"./three-BAvJmPMb.js";import"./react-BpaniaUk.js";/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const ks=[["path",{d:"M12 5v14",key:"s699le"}],["path",{d:"m19 12-7 7-7-7",key:"1idqje"}]],Ss=qe("arrow-down",ks);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const zs=[["path",{d:"m12 19-7-7 7-7",key:"1l729n"}],["path",{d:"M19 12H5",key:"x3x0zl"}]],wo=qe("arrow-left",zs);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Cs=[["path",{d:"M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973",key:"1cez44"}],["path",{d:"m13 12-3 5h4l-3 5",key:"1t22er"}]],Ts=qe("cloud-lightning",Cs);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Ls=[["path",{d:"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8",key:"1357e3"}],["path",{d:"M3 3v5h5",key:"1xhq8a"}]],Rs=qe("rotate-ccw",Ls);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const As=[["path",{d:"M6 9H4.5a2.5 2.5 0 0 1 0-5H6",key:"17hqa7"}],["path",{d:"M18 9h1.5a2.5 2.5 0 0 0 0-5H18",key:"lmptdp"}],["path",{d:"M4 22h16",key:"57wxv0"}],["path",{d:"M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22",key:"1nw9bq"}],["path",{d:"M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22",key:"1np0yb"}],["path",{d:"M18 2H6v7a6 6 0 0 0 12 0V2Z",key:"u46fv3"}]],Ps=qe("trophy",As),_s={golden:{sun:[.36,.27,.86],sunColor:"#ffc27a",sunPower:3.1,zenith:"#1d64a6",horizon:"#ffc987",haze:"#e8b48a",hazeDensity:62e-5,cloud:.4,cloudLight:"#ffe2b8",cloudDark:"#8d97a8",deep:"#041a2c",mid:"#0a4c56",glow:"#1cb487",glowPower:.95,ripple:.85,whitecaps:.25,hemiSky:"#ffdcb0",hemiGround:"#1c4a5c",hemi:1.25,exposure:1.02},storm:{sun:[.3,.42,.85],sunColor:"#c9d6dc",sunPower:1.1,zenith:"#3b4a58",horizon:"#a3b2b8",haze:"#8c9ca4",hazeDensity:.00115,cloud:.98,cloudLight:"#b4c0c6",cloudDark:"#36424e",deep:"#071a24",mid:"#18454c",glow:"#2f9c84",glowPower:.8,ripple:1.35,whitecaps:1,hemiSky:"#c3d0d8",hemiGround:"#2b3f48",hemi:1.7,exposure:1.05},glassy:{sun:[.24,.62,.7],sunColor:"#fff3dc",sunPower:3.2,zenith:"#1a62bb",horizon:"#a3d4ef",haze:"#9ccae4",hazeDensity:4e-4,cloud:.24,cloudLight:"#ffffff",cloudDark:"#9fb8cc",deep:"#032746",mid:"#07697f",glow:"#12c9b0",glowPower:.9,ripple:.5,whitecaps:.05,hemiSky:"#d8efff",hemiGround:"#1f5d74",hemi:1.5,exposure:.98}},Ce=`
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
`,Ws=`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`,Ds=`
${Ce}
varying vec3 vDir;
void main() {
  vec3 dir = normalize(vDir);
  vec3 color = skyGradient(dir);
  float sun = max(dot(dir, uSunDir), 0.0);
  float up = max(dir.y, 0.0);

  // Two sheets of cloud on a flat ceiling, lit from the sun side.
  vec2 uv = dir.xz / (up + 0.13);
  vec2 drift = vec2(0.004, 0.0016) * uClock;
  float a = texture2D(uNoise, uv * 0.085 + drift).r;
  float b = texture2D(uNoise, uv * 0.23 + drift * 1.7 + 0.37).r;
  float body = a * 0.68 + b * 0.32;
  vec2 toSun = normalize(uSunDir.xz) * 0.028;
  float lit = texture2D(uNoise, uv * 0.085 + drift + toSun).r * 0.68 + b * 0.32;
  float edge = mix(0.74, 0.22, uCloud);
  float cover = smoothstep(edge, edge + 0.3, body) * smoothstep(0.015, 0.13, up);
  float shade = clamp((body - lit) * 3.2 + 0.5, 0.0, 1.0);
  vec3 cloud = mix(uCloudDark, uCloudLight, shade * mix(1.0, 0.72, uCloud * uCloud));
  cloud += uSunColor * 0.4 * pow(sun, 12.0) * (1.0 - cover * 0.6) * (1.0 - 0.8 * uCloud * uCloud);
  color = mix(color, cloud, cover * 0.92);

  float disc = smoothstep(0.9993, 0.99975, sun) * (1.0 - cover * 0.85) * (1.0 - 0.95 * smoothstep(0.7, 0.95, uCloud));
  color += uSunColor * disc * 7.0;
  if (uUnder > 0.001) color = applyHaze(color, dir * 40.0);
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function Es(t){const e=()=>({value:new A});return{uNoise:{value:t},uSunDir:{value:new S(0,1,0)},uSunColor:e(),uZenith:e(),uHorizon:e(),uHaze:e(),uHazeDensity:{value:0},uCloud:{value:0},uCloudLight:e(),uCloudDark:e(),uDeep:e(),uMid:e(),uGlow:e(),uGlowPower:{value:1},uRipple:{value:1},uWhitecaps:{value:0},uClock:{value:0},uUnder:{value:0}}}const Ns=new A("#0d6470");class Fs{constructor(e,o,s,a){if(this.scene=e,this.uniforms=Es(o),this.dome=new H(new de(10,32,20),new Se({vertexShader:Ws,fragmentShader:Ds,uniforms:{...this.uniforms},side:ss,depthWrite:!1})),this.dome.frustumCulled=!1,this.dome.renderOrder=-10,a>0){this.sun.castShadow=!0,this.sun.shadow.mapSize.set(a,a);const i=this.sun.shadow.camera;i.left=-5,i.right=5,i.top=5,i.bottom=-5,i.near=1,i.far=60,this.sun.shadow.bias=-.002,this.sun.shadow.normalBias=.03}e.fog=this.fog,e.add(this.dome,this.sun,this.sun.target,this.hemi),this.blend(s,1)}uniforms;fog=new as(16777215,.001);sun=new is(16777215,1);hemi=new ns(16777215,2245717,1);exposure=1;dome;scratch=new A;sunTarget=new S;hazeBase=new A;update(e,o,s,a,i){this.blend(e,1-Math.exp(-2.4*i)),this.uniforms.uClock.value=a,this.uniforms.uUnder.value=s,this.fog.color.copy(this.hazeBase).lerp(Ns,s),this.fog.density=We.lerp(this.uniforms.uHazeDensity.value*1.25,.09,s*s),this.sun.target.position.copy(o),this.sun.position.copy(o).addScaledVector(this.uniforms.uSunDir.value,30)}dispose(){this.scene.remove(this.dome,this.sun,this.sun.target,this.hemi),this.scene.fog=null,this.dome.geometry.dispose(),this.dome.material.dispose(),this.sun.dispose(),this.hemi.dispose()}blend(e,o){const s=_s[e],a=this.uniforms,i=(r,c,p=1)=>{r.lerp(this.scratch.set(c).multiplyScalar(p),o)},n=(r,c)=>{r.value=We.lerp(r.value,c,o)};this.sunTarget.set(...s.sun).normalize(),a.uSunDir.value.lerp(this.sunTarget,o).normalize(),i(a.uSunColor.value,s.sunColor,s.sunPower),i(a.uZenith.value,s.zenith),i(a.uHorizon.value,s.horizon),i(a.uHaze.value,s.haze),i(this.hazeBase,s.haze),i(a.uCloudLight.value,s.cloudLight),i(a.uCloudDark.value,s.cloudDark),i(a.uDeep.value,s.deep),i(a.uMid.value,s.mid),i(a.uGlow.value,s.glow),n(a.uGlowPower,s.glowPower),n(a.uHazeDensity,s.hazeDensity),n(a.uCloud,s.cloud),n(a.uRipple,s.ripple),n(a.uWhitecaps,s.whitecaps),i(this.sun.color,s.sunColor),i(this.hemi.color,s.hemiSky),i(this.hemi.groundColor,s.hemiGround),this.sun.intensity=We.lerp(this.sun.intensity,s.sunPower,o),this.hemi.intensity=We.lerp(this.hemi.intensity,s.hemi,o),this.exposure=We.lerp(this.exposure,s.exposure,o)}}const Hs=new Ke,$t=new S,Qt=new Lt,Bs=new rs,Jt=new S;function x(t,e,o={}){const s=t.index?t.toNonIndexed():t.clone();t.dispose(),$t.set(...o.at??[0,0,0]),Qt.setFromEuler(Bs.set(...o.turn??[0,0,0])),Jt.set(...o.scale??[1,1,1]),s.applyMatrix4(Hs.compose($t,Qt,Jt));for(const r of Object.keys(s.attributes))r!=="position"&&r!=="normal"&&s.deleteAttribute(r);const a=new A(e),i=s.getAttribute("position").count,n=new Float32Array(i*3);for(let r=0;r<i;r+=1)a.toArray(n,r*3);return s.setAttribute("color",new Ne(n,3)),s}class Wt{positions=[];colors=[];tri(e,o,s,a){for(const i of[e,o,s])this.positions.push(i.x,i.y,i.z),this.colors.push(a.r,a.g,a.b)}quad(e,o,s,a,i){this.tri(e,o,s,i),this.tri(e,s,a,i)}build(){const e=new Fe;return e.setAttribute("position",new ze(this.positions,3)),e.setAttribute("color",new ze(this.colors,3)),e.computeVertexNormals(),e}}function ie(t){const e=$o(t,!1);if(!e)throw new Error("meshKit: parts do not share the same attributes");for(const o of t)o.dispose();return e}function Je(t){t.traverse(e=>{if(e instanceof Rt&&e.dispose(),e instanceof H||e instanceof mo){const{geometry:o,material:s}=e;o.dispose();for(const a of Array.isArray(s)?s:[s])a.dispose()}})}function go(t){let e=t>>>0;return()=>{e=e+1831565813>>>0;let o=e;return o=Math.imul(o^o>>>15,o|1),o^=o+Math.imul(o^o>>>7,o|61),((o^o>>>14)>>>0)/4294967296}}function St(t,e){return Float32Array.from({length:t*t},e)}function Is(t,e,o,s){const a=Math.floor(o),i=Math.floor(s),n=o-a,r=s-i,c=n*n*n*(n*(n*6-15)+10),p=r*r*r*(r*(r*6-15)+10),h=(f,d)=>t[d%e*e+f%e]??0,u=h(a,i)*(1-c)+h(a+1,i)*c,l=h(a,i+1)*(1-c)+h(a+1,i+1)*c;return u*(1-p)+l*p}function eo(t,e,o,s){const a=new Float32Array(t*t);let i=1;for(let n=0;n<o;n+=1){const r=e*2**n,c=St(r,s);for(let p=0;p<t;p+=1)for(let h=0;h<t;h+=1){const u=p*t+h;a[u]=(a[u]??0)+i*Is(c,r,h/t*r,p/t*r)}i*=.52}return js(a)}function to(t,e,o){const s=St(e,o),a=St(e,o),i=new Float32Array(t*t);for(let n=0;n<t;n+=1)for(let r=0;r<t;r+=1){const c=r/t*e,p=n/t*e;let h=81,u=81;for(let l=-1;l<=1;l+=1)for(let f=-1;f<=1;f+=1){const d=Math.floor(c)+f,m=Math.floor(p)+l,g=(m+e)%e*e+(d+e)%e,b=d+(s[g]??0)-c,k=m+(a[g]??0)-p,z=b*b+k*k;z<h?(u=h,h=z):z<u&&(u=z)}i[n*t+r]=1-Math.min((Math.sqrt(u)-Math.sqrt(h))*2.4,1)}return i}function js(t){let e=1/0,o=-1/0;for(const s of t)e=Math.min(e,s),o=Math.max(o,s);return t.map(s=>(s-e)/(o-e))}const oo=new Map;function Os(t){const e=oo.get(t);if(e)return e;const o=go(1911),s=eo(t,4,6,o),a=eo(t,10,5,o),i=to(t,12,o),n=to(t,27,o),r=new Uint8Array(t*t*4),c=t/64,p=h=>(h+t)%t;for(let h=0;h<t;h+=1)for(let u=0;u<t;u+=1){const l=h*t+u,f=(a[h*t+p(u+1)]??0)-(a[h*t+p(u-1)]??0),d=(a[p(h+1)*t+u]??0)-(a[p(h-1)*t+u]??0),m=(i[l]??0)*.62+(n[l]??0)*.38;r[l*4]=Math.round((s[l]??0)*255),r[l*4+1]=Math.round(Math.min(Math.max(.5+f*c,0),1)*255),r[l*4+2]=Math.round(Math.min(Math.max(.5+d*c,0),1)*255),r[l*4+3]=Math.round(m*255)}return oo.set(t,r),r}function Us(t,e){const o=Os(e),s=new cs(o,e,e,hs);return s.wrapS=Zt,s.wrapT=Zt,s.magFilter=ls,s.minFilter=us,s.generateMipmaps=!0,s.anisotropy=t,s.needsUpdate=!0,s}const st=`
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
`,Dt=`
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
`;function Gs(){const t=()=>({value:0});return{uAmp:t(),uWidth:{value:30},uPower:{value:2},uBreakRight:t(),uBreakLeft:t(),uHollow:{value:24},uChannelRight:{value:600},uChannelLeft:{value:-600},uFlow:t(),uTime:t()}}function qs(t,e){t.uAmp.value=e.amp,t.uWidth.value=e.width,t.uPower.value=e.power,t.uBreakRight.value=e.breakRightX,t.uBreakLeft.value=e.breakLeftX,t.uHollow.value=e.hollow,t.uChannelRight.value=e.channelRightX,t.uChannelLeft.value=e.channelLeftX,t.uFlow.value=e.flow,t.uTime.value=e.time}const vo=`
vec3 foamLight(vec3 n, float grain) {
  float sun = clamp(dot(n, uSunDir) * 0.75 + 0.25, 0.0, 1.0);
  // Whitewater stays white: it only borrows half the warmth of a low sun.
  vec3 sunTint = mix(vec3(dot(uSunColor, vec3(0.3, 0.55, 0.15))), uSunColor, 0.5);
  vec3 ambient = mix(uZenith, uHorizon, 0.3 + 0.3 * n.y) * 0.5 + 0.2;
  vec3 hollow = uMid * 0.75 + uZenith * 0.24 + 0.05;
  return mix(hollow, ambient + sunTint * 0.27 * sun, smoothstep(0.12, 0.72, grain));
}

float glint(vec3 n, vec3 v, float sharp) {
  vec3 halfVec = v + uSunDir;
  float hLen = length(halfVec);
  vec3 h = hLen > 0.001 ? halfVec / hLen : vec3(0.0, 1.0, 0.0);
  return pow(max(dot(n, h), 0.0), sharp);
}
`,Ks=`
${st}
uniform vec2 uCenter;
varying vec3 vWorld;
varying vec3 vNormalW;
${Dt}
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
`,Xs=`
${st}
${Ce}
uniform vec4 uRider;
uniform float uShoreZ;
varying vec3 vWorld;
varying vec3 vNormalW;
${Dt}
${vo}
void main() {
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  vec3 v = -toPoint / dist;
  vec3 ng = normalize(vNormalW);

  // Coordinates that ride with the water, not with the wave.
  vec2 g = vec2(vWorld.x, vWorld.z - uFlow);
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
  bump += ((s4.gb - 0.5) * 0.62 + (s5.gb - 0.5) * 0.5) * close;
#else
  vec4 s4 = s3;
#endif
  bump *= uRipple * mix(1.0, 0.62, onFace);
  // Gravity ribs: the wind sea wraps up the wall as long ridges lying along the wave.
  float ribAt = g.y * 1.05 + (s1.r - 0.5) * 16.0 + (s2.r - 0.5) * 5.0;
  float ribFade = onFace * smoothstep(0.08, 0.35, steep) * smoothstep(230.0, 30.0, dist) * (0.35 + 0.65 * uRipple);
  bump.y += (cos(ribAt) * 0.6 + cos(ribAt * 2.3 + s1.r * 9.0) * 0.4) * 0.17 * ribFade * smoothstep(0.2, 0.75, s2.a + s1.r * 0.6);
  vec3 tz = normalize(vec3(0.0, -ng.z, ng.y));
  vec3 n = normalize(ng + vec3(1.0, 0.0, 0.0) * bump.x + tz * bump.y);
  // Never let a ripple face away from the eye: it would sparkle black.
  n = normalize(n + v * max(0.0, 0.06 - dot(n, v)));

  // ---- the body of water
  float facing = clamp(dot(n, v), 0.0, 1.0);
  float fresnel = 0.02 + 0.98 * pow(1.0 - facing, 5.0);
  // A wind-roughened sea never becomes a mirror, however low you look across it.
  fresnel = min(fresnel, 0.42) * mix(1.0, 0.5, onFace * smoothstep(0.1, 0.5, steep));
  vec3 r = reflect(-v, n);
  r.y = abs(r.y) + 0.24 + 0.1 * uRipple;
  vec3 sky = skyGradient(normalize(r)) * 0.86;
  // What a ruffled sea mirrors is mostly the high sky, not the glow on the horizon.
  sky = mix(sky, uZenith * 1.1, 0.5);
  // Light that has bounced off the sea comes back a little greener than the sky that sent it.
  sky *= vec3(0.74, 0.94, 0.98);
  sky = mix(sky, mix(uCloudDark, uCloudLight, 0.45), 0.6 * uCloud * uCloud * smoothstep(0.05, 0.4, r.y));

  vec3 body = mix(uDeep, uMid, smoothstep(0.02, 0.62, h01) * 0.85 + 0.18 * s1.r);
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
  float scatter = lens * (0.3 + 0.75 * through * through) * (0.2 + 0.95 * streak + 0.35 * s4.r) * (0.45 + 1.1 * ripple);
  vec3 glow = uGlow * uGlowPower * scatter;
  // The last metre under the crest goes warm, almost yellow-green.
  glow += (uGlow * 0.5 + uSunColor * vec3(0.05, 0.075, 0.02)) * smoothstep(0.84, 1.0, h01) * lens * through;
  glow += uGlow * 0.1 * onFace * h01 * (0.4 + facing);

  vec3 color = body * (0.55 + 0.5 * max(dot(n, uSunDir), 0.0)) + glow * (1.0 - 0.6 * fresnel);
  color = mix(color, sky, fresnel);

  float open = 1.0 - 0.85 * uCloud * uCloud;
  float sparkle = glint(n, v, 420.0) * 2.6 + glint(n, v, 60.0) * 0.16;
  // Glitter: stray facets of the chop catch the sun for an instant.
  float facet = texture2D(uNoise, g * 0.37 + vec2(0.05, -0.04) * uTime).r * s3.r;
  sparkle += smoothstep(0.36, 0.5, facet) * glint(n, v, 14.0) * 0.9 * fine;
  color += uSunColor * sparkle * open;

  // ---- foam
  float cover = waveFoam(vWorld.x, vWorld.z);
  float churn = texture2D(uNoise, g * 0.041 + vec2(0.05, 0.03) * uTime).r;
  float lace = texture2D(uNoise, g * 0.052 + bump * 0.02).a;
  float laceFine = texture2D(uNoise, g * 0.165 - bump * 0.02).a;
  float web = lace * 0.55 + laceFine * 0.45;
#ifdef RICH_WATER
  // Bubbles inside the lace, so foam still has a grain a metre from the lens.
  float froth = texture2D(uNoise, g * 0.61 + bump * 0.03).a;
  web = mix(web, web * (0.6 + 0.75 * froth), close);
#endif

  // Everything the breaker has already run over stays marbled behind it.
  float wake = smoothstep(-6.0, 30.0, -q - max(-d, 0.0) * 0.8) * smoothstep(8.0, -20.0, d) * exp(min(d, 0.0) / 150.0) * smoothstep(0.3, 0.6, channel);
  // Old foam sucked up the wall, combed into streaks.
  float combed = texture2D(uNoise, vec2(g.x * 0.078 + 0.21, g.y * 0.0065)).r * 0.65 + 0.35 * texture2D(uNoise, vec2(g.x * 0.26, g.y * 0.034)).r;
  float dregs = onFace * (0.26 + 0.4 * exp(-max(q, 0.0) / 45.0)) * smoothstep(0.3, 0.7, size);
  // The feathering edge about to throw.
  float feather = smoothstep(-7.0, -1.0, d) * (1.0 - smoothstep(0.02, 0.16, u)) * (1.0 - smoothstep(15.0, 110.0, q)) * smoothstep(0.55, 0.8, size);
  float caps = uWhitecaps * smoothstep(0.66, 0.82, s1.r) * (1.0 - onFace) * 0.75;
  float surf = smoothstep(uShoreZ + 150.0, uShoreZ + 20.0, vWorld.z) * smoothstep(0.35, 0.8, sin(vWorld.z * 0.13 + uTime * 0.5 + s1.r * 5.0));

  float solid = smoothstep(1.02 - cover * 1.22, 1.3 - cover * 1.1, 0.62 * churn + 0.5 * web + cover * 0.22);
  solid = max(solid, smoothstep(0.82, 1.0, cover) * 0.96);
  float thinFoam = max(wake * 0.62, max(feather * 0.85, max(caps, surf)));
  float marbled = smoothstep(0.92 - thinFoam * 0.62, 1.12 - thinFoam * 0.42, web + 0.18 * churn);
  float combing = smoothstep(0.52, 0.78, combed) * dregs * (0.35 + 0.65 * smoothstep(0.3, 0.75, web));
  float foam = clamp(max(solid, max(marbled * min(thinFoam * 1.5, 1.0), combing)), 0.0, 1.0);

  if (foam > 0.003) {
    vec2 rough = (texture2D(uNoise, g * 0.09).gb - 0.5) * 1.5 + (s3.gb - 0.5) * 1.1 * fine;
    vec3 fn = normalize(ng + vec3(rough.x, 0.0, 0.0) + tz * rough.y);
    vec2 toLight = normalize(uSunDir.xz) * 0.013;
    float relief = (texture2D(uNoise, g * 0.052).a - texture2D(uNoise, g * 0.052 + toLight).a) * 0.55 + (churn - texture2D(uNoise, g * 0.041 + vec2(0.05, 0.03) * uTime + toLight).r) * 1.3;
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
`;function Vs(t){const e=Math.round(t*.58),o=-13,s=46,a=(s-o)/e,i=[];for(let u=0;u<=e;u+=1)i.push(o+a*u);const n=(u,l)=>{let f=1.0001,d=3;for(let k=0;k<60;k+=1){const z=(f+d)/2;a*(z**u-1)/(z-1)<l?f=z:d=z}const m=[];let g=0,b=a;for(let k=0;k<u;k+=1)g+=b,b*=f,m.push(g);return m},r=t-e,c=Math.round(r*.52),p=n(c,3200).map(u=>o-u),h=n(r-c,1500).map(u=>s+u);return[...p.reverse(),...i,...h]}function Zs(t){const e=[];for(let s=0;s<=t;s+=1)e.push(Math.sinh(6.2*(s/t*2-1))/Math.sinh(6.2)*3200);return e}function Ys(t){const e=Zs(t),o=Vs(t),s=new Float32Array(e.length*o.length*3);let a=0;for(const c of o)for(const p of e)s[a]=p,s[a+2]=c,a+=3;const i=[],n=e.length;for(let c=0;c<o.length-1;c+=1)for(let p=0;p<n-1;p+=1){const h=c*n+p;i.push(h,h+1,h+n,h+1,h+n+1,h+n)}const r=new Fe;return r.setAttribute("position",new Ne(s,3)),r.setIndex(i),r}const xo=-560;function bo(t){return t.tier==="low"?{}:{RICH_WATER:1}}class $s{mesh;center=new Ee;rider=new ds;constructor(e,o,s){const a=new Se({vertexShader:Ks,fragmentShader:Xs,uniforms:{...o,...s,uCenter:{value:this.center},uRider:{value:this.rider},uShoreZ:{value:xo}},side:xe,defines:bo(e)});this.mesh=new H(Ys(e.oceanSegments),a),this.mesh.frustumCulled=!1}follow(e,o,s){this.center.set(e,0),this.rider.set(o.x,o.y,o.z,s)}dispose(){this.mesh.geometry.dispose(),this.mesh.material.dispose()}}const Qs=`
${st}
uniform sampler2D uNoise;
uniform float uDir;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vLip;
${Dt}
vec3 lipPoint(float x, float s) {
  return vec3(x, lipHeightAt(x, s), waveCrestZ(x) - lipOut(x, s));
}
void main() {
  // While the peak is still whole both lips fold into its middle and stay hidden.
  float x = waveLineX(uDir, mix(-30.0, 1.3 * uHollow, position.x));
  float q = wavePocket(x);
  // Ragged leading edge: fingers of water reach further than the rest.
  float ragged = texture2D(uNoise, vec2(x * 0.021, uTime * 0.02)).r;
  float s = position.y * mix(0.84, 1.06, ragged);
  vec3 p = lipPoint(x, s);
  float e = 0.04;
  vec3 along = lipPoint(x + 0.5, s) - lipPoint(x - 0.5, s);
  vec3 across = lipPoint(x, s + e) - lipPoint(x, s - e);
  vNormalW = normalize(cross(along, across) + vec3(0.0, 0.0001, 0.0));
  // The sheet leaves the crest from inside the water, so there is never a seam.
  p.y -= 0.35 * (1.0 - smoothstep(0.0, 0.12, position.y));
  vWorld = p;
  vLip = vec3(q, position.y, lipThrow(x));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`,Js=`
${st}
${Ce}
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vLip;
${vo}
void main() {
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  vec3 v = -toPoint / dist;
  vec3 n = normalize(vNormalW);
  if (dot(n, v) < 0.0) n = -n;
  float q = vLip.x;
  float s = vLip.y;
  float thrown = vLip.z;

  // Filaments running from the crest to the tip.
  // Measured along the jet, so a lip that has only just started to throw is not smeared.
  float slide = s * (0.12 + 0.43 * thrown) - uTime * 0.4;
  vec4 wide = texture2D(uNoise, vec2(vWorld.x * 0.043, slide * 0.55));
  vec4 tight = texture2D(uNoise, vec2(vWorld.x * 0.13 + wide.r * 0.06, slide * 1.5));
#ifdef RICH_WATER
  vec4 bead = texture2D(uNoise, vec2(vWorld.x * 0.42 + wide.g * 0.1, slide * 4.6));
#else
  vec4 bead = wide;
#endif
  float streak = 0.5 * wide.r + 0.32 * tight.r + 0.18 * bead.r;
  vec2 bump = (wide.gb - 0.5) * 0.7 + (tight.gb - 0.5) * 0.6 + (bead.gb - 0.5) * 0.55;
  n = normalize(n + vec3(bump.x, 0.0, bump.y) * 0.7);

  float facing = clamp(dot(n, v), 0.0, 1.0);
  float fresnel = 0.03 + 0.8 * pow(1.0 - facing, 4.0);
  float through = pow(max(dot(-v, uSunDir) * 0.5 + 0.5, 0.0), 3.0);
  // Thick and dark where it leaves the crest, thinning to lit glass as it falls.
  float thin = smoothstep(0.03, 0.6, s) * (0.45 + 0.55 * through);
  vec3 color = mix(uDeep * 0.6 + uMid * 0.55, uGlow * uGlowPower * 0.95, clamp(thin * (0.15 + 1.25 * streak), 0.0, 1.0));
  color *= 0.5 + 0.55 * tight.r + 0.35 * bead.r;
  color += uSunColor * uGlow * 0.16 * through * thin;
  color = mix(color, skyGradient(normalize(reflect(-v, n) * vec3(1.0, sign(reflect(-v, n).y), 1.0))), fresnel * 0.55);
  color += uSunColor * glint(n, v, 160.0) * 0.8 * (1.0 - 0.85 * uCloud * uCloud);

  // White where it tears apart: the tip, the trailing whitewater, and flecks between.
  float tip = smoothstep(0.74, 1.04, s + 0.5 * (streak - 0.5));
  float broken = 1.0 - smoothstep(-17.0, -3.0, q + 9.0 * (wide.r - 0.5));
  float flecks = smoothstep(0.54, 0.82, streak + 0.1 * s) * (0.08 + 0.5 * s);
  float crest = 1.0 - smoothstep(0.02, 0.16, s);
  float foam = clamp(max(max(tip * (0.72 + 0.4 * bead.a), broken), max(flecks * (0.5 + bead.a), crest * 0.7 * smoothstep(0.35, 0.65, wide.r))), 0.0, 1.0);
  color = mix(color, foamLight(n, 0.4 + 0.6 * tight.r), foam);

  // The fringe dissolves into drops instead of ending on a polygon.
  float alpha = mix(0.955, 1.0, foam);
#ifdef RICH_WATER
  alpha *= 1.0 - smoothstep(0.93, 1.03, s + 0.12 * (tight.r - 0.42) + 0.12 * (bead.a - 0.4));
#else
  alpha *= 1.0 - smoothstep(0.9, 1.0, s + 0.06 * (tight.r - 0.42));
#endif
  alpha *= smoothstep(0.1, 0.5, thrown) * smoothstep(-30.0, -14.0, q);
  alpha *= smoothstep(0.7, 2.6, dist);
  if (alpha < 0.02) discard;

  gl_FragColor = vec4(applyHaze(color, toPoint), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function so(t,e,o,s){const a=e.tier==="low"?48:e.tier==="medium"?64:90,i=new At(1,1,a,Math.round(a*.4));i.translate(.5,.5,0);const n=new Se({vertexShader:Qs,fragmentShader:Js,uniforms:{...o,...s,uDir:{value:t}},transparent:!0,depthWrite:!1,side:xe,defines:bo(e)}),r=new H(i,n);return r.frustumCulled=!1,r.renderOrder=2,r}const ea=-172,ft=1.55,X=38,zt=470;function ne(t,e,o){return We.smoothstep(o,t,e)}function et(t){return X+48*ne(95,330,-t)}function ta(t){const e=[],o=a=>21+26*ne(40,170,a)+62*ne(150,430,a);for(let a=0;a<=34;a+=1){const i=zt*(1-a/34)**1.25;e.push(new Ee(-o(i)-t()*7,-i-12))}for(let a=1;a<8;a+=1){const i=Math.PI*(1-a/8);e.push(new Ee(Math.cos(i)*21,-12+Math.sin(i)*15+t()*3))}for(let a=0;a<=18;a+=1){const i=zt*(a/18)**1.25;e.push(new Ee(o(i)+t()*7,-i-12))}return e}function yo(t,e){const o=t[Math.max(e-1,0)],s=t[Math.min(e+1,t.length-1)];return new Ee(o.y-s.y,s.x-o.x).normalize()}function oa(t,e){const o=new Wt,s=15,a=Array.from({length:s+1},()=>e()*4.5),i=Array.from({length:s+1},(h,u)=>{const l=u/s,f=new A("#17191e").lerp(new A("#5a4c40"),ne(.15,.95,l));return u%4===2&&f.lerp(new A("#a58a62"),.42),u%5===3&&f.lerp(new A("#2a2624"),.6),f}),n=[];for(let h=0;h<=s;h+=1){const u=h/s,l=t.map((f,d)=>{const m=yo(t,d),g=20*(1-u)**1.7,b=5.5*Math.sin(d*1.7)*Math.sin(d*.63+1)*(1-u*.7),k=u===1?0:g+(a[h]??0)+b+(e()-.5)*5.5,L=-7+(et(f.y+12)+7)*u+(u>0&&u<1?(e()-.5)*2.6:0);return new S(f.x+m.x*k,L,f.y+m.y*k)});n.push(l)}const r=new A;for(let h=0;h<s;h+=1){const u=n[h],l=n[h+1];for(let f=0;f<t.length-1;f+=1)r.copy(i[h]).multiplyScalar(.72+e()*.56),o.quad(u[f],u[f+1],l[f+1],l[f],r)}const c=n[s],p=[new A("#6f6b3f"),new A("#8b7a4e"),new A("#56603c")];for(let h=0;h<Math.floor(c.length/2)-1;h+=1){const u=c[h],l=c[h+1],f=c[c.length-2-h],d=c[c.length-1-h];o.quad(u,l,f,d,p[h%3])}return o.build()}function sa(t){const e=[],o=["#c79a5c","#b98c50","#d3a86c","#a97f49"],s=()=>o[Math.floor(t()*o.length)]??"#c79a5c",a=[[-17,-74],[-19,-40],[-14,-14],[-6,-4],[6,-4],[14,-14],[19,-40],[17,-74]],i=new Wt,n=13,r=5,c=new A,p=([u,l],f)=>{const d=f/r,m=1+.17*(1-d);return new S(u*m,X-3+(n+3)*d,-40+(l+40)*m)};for(let u=0;u<a.length;u+=1){const l=a[u],f=a[(u+1)%a.length],d=Math.max(Math.round(Math.hypot(f[0]-l[0],f[1]-l[1])/4),1),m=g=>[l[0]+(f[0]-l[0])*g/d,l[1]+(f[1]-l[1])*g/d];for(let g=0;g<d;g+=1){for(let z=0;z<r;z+=1)c.set(s()).multiplyScalar(.72+.28*(z/r)+t()*.12),i.quad(p(m(g),z),p(m(g+1),z),p(m(g+1),z+1),p(m(g),z+1),c);const[b,k]=m(g+.5);e.push(x(new E(2,1.9,2),s(),{at:[b*.985,X+n+.9,-40+(k+40)*.985]}))}}e.push(i.build());const h=new fs(a.map(([u,l])=>new Ee(u,-l)));e.push(x(new ms(h),"#a98a5e",{at:[0,X+n-.4,0],turn:[-Math.PI/2,0,0]}));for(const u of[-1,1]){const l=u*20.2;e.push(x(new E(2.4,11,11),"#dcb680",{at:[l,X+4,-58]})),e.push(x(new E(2.8,5.5,5.4),"#20170f",{at:[l+u*.1,X+2,-58]})),e.push(x(new I(2.7,2.7,2.8,16),"#20170f",{at:[l+u*.1,X+4.7,-58],turn:[0,0,Math.PI/2]}));for(const f of[-32,-44])e.push(x(new E(1,2.4,1.4),"#2a2017",{at:[u*19.6,X+6,f]}))}return e.push(x(new E(18,8,24),"#cfa468",{at:[0,X+n+3,-56]})),e.push(x(new E(19.4,1,25.4),"#e0be8c",{at:[0,X+n+7.4,-56]})),e.push(x(new I(3,3,3.4,4,1),"#b4552f",{at:[0,X+n+9.4,-62],turn:[0,Math.PI/4,0],scale:[1.4,.8,1.8]})),ie(e)}const Qe=new S(0,X+13,-24),Ct=17;function aa(){const t=[],{x:e,y:o,z:s}=Qe;t.push(x(new I(5.6,6.2,3,8),"#e9dfcd",{at:[e,o+1.5,s]}));const a=6;for(let n=0;n<a;n+=1){const r=p=>3.9-.95*(p/a),c=Ct/a;t.push(x(new I(r(n+1),r(n),c,20),n%2?"#f6f1e6":"#c8281e",{at:[e,o+3+c*(n+.5),s]}))}const i=o+3+Ct;t.push(x(new I(4.4,3.4,.9,20),"#c8281e",{at:[e,i+.4,s]}));for(let n=0;n<12;n+=1){const r=n/12*Math.PI*2;t.push(x(new I(.09,.09,1.3,5),"#c8281e",{at:[e+Math.cos(r)*4.1,i+1.5,s+Math.sin(r)*4.1]})),n%2&&t.push(x(new E(.22,3.8,.22),"#a81f17",{at:[e+Math.cos(r)*2.25,i+2.7,s+Math.sin(r)*2.25]}))}return t.push(x(new Pt(4.1,.1,5,24),"#c8281e",{at:[e,i+2.1,s],turn:[Math.PI/2,0,0]})),t.push(x(new ot(3.1,2.6,20),"#c8281e",{at:[e,i+5.9,s]})),t.push(x(new de(.55,10,8),"#a81f17",{at:[e,i+7.5,s]})),t.push(x(new I(.08,.08,3,5),"#3a3a3a",{at:[e,i+9,s]})),ie(t)}function ia(t){const e=[];for(let s=0;s<74;s+=1){const a=225+t()*235,i=34+48*ne(220,430,a),n=-i+t()*i*1.5,r=7+t()*7,c=7+t()*7,p=5+t()*7,h=et(-a)-1,u=(t()-.5)*.5,l=t()<.8?"#f4eee2":"#e8cf9d";e.push(x(new E(r,p,c),l,{at:[n,h+p/2,-a],turn:[0,u,0]})),e.push(x(new I(.5,1,1,4,1),"#b8532f",{at:[n,h+p+1.1,-a],turn:[0,u+Math.PI/4,0],scale:[r*.78,2.6,c*.78]}))}const o=et(-300)-1;e.push(x(new E(18,15,30),"#f7f2e8",{at:[-30,o+7.5,-300]})),e.push(x(new I(.5,1,1,4,1),"#b8532f",{at:[-30,o+17,-300],turn:[0,Math.PI/4,0],scale:[14,5,22]}));for(const s of[-1,1])e.push(x(new E(5.5,25,5.5),"#f7f2e8",{at:[-30+s*8,o+12.5,-284]})),e.push(x(new ot(3.8,9,8),"#7e8b93",{at:[-30+s*8,o+29,-284]}));return ie(e)}const na=[[.12,0,"#a88a5e"],[.3,9,"#8f6f4b"],[.46,14,"#b9935f"],[.63,22,"#80634a"],[.82,30,"#a7845a"],[1,52,"#6e7446"]];function ra(t){const e=new Wt,o=-2600,s=2600,a=260,i=r=>{const c=26*Math.sin(r*.0042)+9*Math.sin(r*.019),p=ne(-620,-60,r),h=ne(260,900,r),u=ne(420,1050,r)*(.75+.25*Math.sin(r*.0067)),l=34+16*Math.sin(r*.0031+1.2)+9*Math.sin(r*.013)+84*p+62*u,f=xo+c+60*h;return[[f+26,-2.5,new A("#94795a")],[f-6,1.2,new A("#a98a63")],[f-40,4.2,new A("#e2c597")],[f-130,9,new A("#e8d2a6")],[f-172,15+5*Math.sin(r*.05),new A("#c2ae7e")],...na.map(([d,m,g],b)=>{const k=14*Math.sin(r*.029+b*.22)*Math.sin(r*.0117+1.3)+5*Math.sin(r*.071+b*.4),z=.05*l*Math.sin(r*.047+b*2.3);return[f-188-m-k,14+l*d+(d<1?z:0),new A(g)]}),[f-620,22+l*1.16,new A("#4f6442")]]},n=new A;for(let r=0;r<a;r+=1){const c=o+(s-o)*r/a,p=o+(s-o)*(r+1)/a,h=i(c),u=i(p);for(let l=0;l<h.length-1;l+=1){const[f,d,m]=h[l],[g,b]=u[l],[k,z,L]=h[l+1],[W,D]=u[l+1];n.copy(m).lerp(L,.5).multiplyScalar(l<3?.98+t()*.04:.92+t()*.14),e.quad(new S(c,d,f),new S(p,b,g),new S(p,D,W),new S(c,z,k),n)}}return e.build()}const ca=`
attribute float edge;
varying float vEdge;
varying vec3 vWorld;
void main() {
  vEdge = edge;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,ha=`
${Ce}
varying float vEdge;
varying vec3 vWorld;
void main() {
  float slow = texture2D(uNoise, vWorld.xz * 0.006 + uClock * 0.006).r;
  float lace = texture2D(uNoise, vWorld.xz * 0.021 - uClock * 0.011).a;
  float surge = 0.5 + 0.5 * sin(uClock * 0.55 + slow * 7.0);
  float reach = mix(0.7, 1.05, surge);
  float a = smoothstep(reach, reach - 0.5, vEdge) * smoothstep(0.35, 0.8, lace * 0.5 + slow * 0.6 + (1.0 - vEdge) * 0.35);
  vec3 color = mix(uZenith, uHorizon, 0.6) * 0.6 + uSunColor * 0.16 + 0.12;
  gl_FragColor = vec4(applyHaze(color, vWorld - cameraPosition), a * 0.95);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function la(t){const e=[],o=[],s=[];t.forEach((i,n)=>{const r=yo(t,n);for(const[c,p,h]of[[14,0,2.4],[66,1,.9]])e.push(i.x+r.x*c,h,i.y+r.y*c),o.push(p);n<t.length-1&&s.push(n*2,n*2+1,n*2+2,n*2+1,n*2+3,n*2+2)});const a=new Fe;return a.setAttribute("position",new ze(e,3)),a.setAttribute("edge",new ze(o,1)),a.setIndex(s),a}const ua=`
attribute vec4 puff;
varying vec2 vUv;
varying float vSeed;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vSeed = puff.w * 0.137;
  vec4 center = modelMatrix * vec4(puff.xyz, 1.0);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 w = center.xyz + right * position.x * puff.w * 2.1 + vec3(0.0, position.y * puff.w, 0.0);
  vWorld = w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`,da=`
${Ce}
varying vec2 vUv;
varying float vSeed;
varying vec3 vWorld;
void main() {
  vec2 c = vUv * 2.0 - 1.0;
  float mask = smoothstep(1.0, 0.15, length(c * vec2(1.0, 1.05)));
  float n = texture2D(uNoise, vUv * vec2(0.42, 0.24) + vec2(uClock * 0.008 + vSeed, vSeed * 1.7 - uClock * 0.003)).r;
  float a = mask * smoothstep(0.25, 0.85, n) * (0.34 + 0.3 * uCloud);
  vec3 color = mix(uHorizon, vec3(1.0), 0.35) * 0.9;
  gl_FragColor = vec4(applyHaze(color, vWorld - cameraPosition), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function pa(t,e){const o=new At(1,1),s=new ws;s.index=o.index,s.setAttribute("position",o.getAttribute("position")),s.setAttribute("uv",o.getAttribute("uv"));const a=new Float32Array(e*4);for(let i=0;i<e;i+=1){const n=(i/e)**1.3*zt;a.set([-34-t()*30-60*ne(150,430,n),7+t()*9,6-n,34+t()*34],i*4)}return s.setAttribute("puff",new gs(a,4)),s.instanceCount=e,s}function fa(){const e=new ot(11,300,20,12,!0);e.translate(0,-300/2,0),e.rotateZ(Math.PI/2);const o=e.getAttribute("position"),s=new Float32Array(o.count*3);for(let a=0;a<o.count;a+=1){const i=Math.max(1-Math.abs(o.getX(a))/300,0)**3;s.set([i,i*.82,i*.5],a*3)}return e.setAttribute("color",new Ne(s,3)),e}class ma{group=new ke;headland=new ke;beams=new ke;beamMaterial;lamp;crowd;fans=[];flag;matrix=new Ke;constructor(e,o){const s=go(1577),a=ta(s),i=new pt({vertexColors:!0,flatShading:!0}),n=new pt({vertexColors:!0,side:xe}),r=new H(oa(a,s),i);i.side=xe;const c=new H(ie([sa(s),aa(),ia(s)]),n),p=new H(la(a),new Se({vertexShader:ca,fragmentShader:ha,uniforms:{...o},transparent:!0,depthWrite:!1,side:xe}));p.renderOrder=1;const h=new H(pa(s,e.tier==="low"?7:14),new Se({vertexShader:ua,fragmentShader:da,uniforms:{...o},transparent:!0,depthWrite:!1,side:xe}));h.frustumCulled=!1,h.renderOrder=1;const u=Qe.y+3+Ct+2.7;this.lamp=new Yt({color:"#ffe2a0"});const l=new H(new I(1.9,1.9,3.4,14),this.lamp);l.position.set(Qe.x,u,Qe.z),this.beamMaterial=new Yt({vertexColors:!0,transparent:!0,opacity:.2,blending:ps,depthWrite:!1,side:xe,fog:!1});const f=new H(fa(),this.beamMaterial);f.renderOrder=1;const d=f.clone();d.rotation.y=Math.PI,this.beams.add(f,d),this.beams.position.copy(l.position);const m=ie([x(new se(.42,.95,3,7),"#ffffff",{at:[0,.95,0]}),x(new de(.27,7,6),"#d9a47c",{at:[0,1.98,0]}),x(new E(.16,.95,.16),"#ffffff",{at:[-.5,1.9,0],turn:[0,0,.4]}),x(new E(.16,.95,.16),"#ffffff",{at:[.5,1.9,0],turn:[0,0,-.4]})]),g=Math.round(120*e.particleScale);this.crowd=new Rt(m,new pt({vertexColors:!0}),g),this.crowd.frustumCulled=!1;const b=["#e4572e","#f5bd60","#1e64b7","#22c4a8","#f7f4ec","#d62246","#2b2d42","#ffd23f"],k=new A;for(let j=0;j<g;j+=1){const V=j<g*.72,pe=s(),Y=V?-10-pe*62:-84-pe*90,Be=Y>-40?8+11*ne(4,36,-Y):18.5,fe=V?-(Be-2.6-s()*1.6):-15-s()*12,Te=V?X+14.4:et(Y)+.2;this.fans.push({x:fe,y:Te,z:Y,phase:s()*6.28,pace:3+s()*4}),this.crowd.setColorAt(j,k.set(b[Math.floor(s()*b.length)]??"#ffffff"))}const z=new H(ie([x(new I(.14,.14,12,6),"#d8d8d8")]),n);z.position.set(0,X+27,-48);const L=new At(7.5,5,10,1);L.translate(3.75,0,0);const W=[],D=L.getAttribute("position");for(let j=0;j<D.count;j+=1)k.set(D.getX(j)<3.1?"#0a6b32":"#d0121f").toArray(W,j*3);L.setAttribute("color",new ze(W,3)),this.flag=new H(L,n),this.flag.position.set(0,X+30.4,-48),this.flag.rotation.y=-2.3,this.headland.add(r,c,p,h,l,this.beams,this.crowd,z,this.flag),this.headland.scale.set(-ft,ft,ft),this.headland.position.set(0,0,ea);const Z=new H(ra(s),i);this.group.add(this.headland,Z)}update(e,o,s){this.group.position.x=e,this.beams.rotation.y=o*.42,this.beamMaterial.opacity=.05+.2*s,this.fans.forEach((i,n)=>{const r=Math.max(Math.sin(o*i.pace+i.phase),0)*.55;this.crowd.setMatrixAt(n,this.matrix.makeRotationY(i.phase).setPosition(i.x,i.y+r,i.z))}),this.crowd.instanceMatrix.needsUpdate=!0;const a=this.flag.geometry.getAttribute("position");for(let i=0;i<a.count;i+=1){const n=a.getX(i);a.setZ(i,Math.sin(n*1.1-o*7)*.11*n)}a.needsUpdate=!0}dispose(){Je(this.group),this.group.removeFromParent()}}const F={classic15:{id:"classic15",label:"15m",faceHeight:15,faceWidth:23,power:2,peelSpeed:12.5,waveSpeed:11,hollow:21,rideLength:470,push:.0375,grip:.2,restLine:.48,scoreScale:1},nazare22:{id:"nazare22",label:"22m",faceHeight:22,faceWidth:30,power:2.2,peelSpeed:15.5,waveSpeed:13.5,hollow:24,rideLength:610,push:.0355,grip:.17,restLine:.56,scoreScale:1.5},giant30:{id:"giant30",label:"30m",faceHeight:30,faceWidth:37,power:2.35,peelSpeed:18.5,waveSpeed:16,hollow:30,rideLength:730,push:.0345,grip:.15,restLine:.6,scoreScale:2.2}},mt=["classic15","nazare22","giant30"],Mo=.64,Ue=24,ko=6.8,So={right:{rate:.42,phase:0},left:{rate:.37,phase:.8}},zo=.3;function R(t,e,o){return Math.min(Math.max(t,e),o)}function y(t,e,o){return t+(e-t)*o}function v(t,e,o){const s=R((o-t)/(e-t),0,1);return s*s*(3-2*s)}function be(t){return Math.exp(-t*t)}function ee(t,e){const o=2*e-t.breakRightX-t.breakLeftX;return .5*(t.breakLeftX-t.breakRightX+Math.sqrt(o*o+Ue*Ue))}function Re(t,e,o){const s=Math.max(2*o+t.breakRightX-t.breakLeftX,Ue);return .5*(t.breakRightX+t.breakLeftX+e*Math.sqrt(s*s-Ue*Ue))}function ye(t){return .5*(t.breakRightX+t.breakLeftX)}function tt(t){const e=y(.5,1,v(-36,5,t)),o=1+.16*be((t-26)/62),s=y(1,.34,v(55,280,t));return e*o*s}function at(t,e){const o=v(t.channelRightX-40,t.channelRightX+190,e),s=v(-t.channelLeftX-40,-t.channelLeftX+190,-e);return 1-.8*(o+s)}function Xe(t,e){return t.width*(1+.4*v(45,240,e)+.15*(1-v(-40,0,e)))}function B(t){const e=t/80;return 10*(Math.sqrt(1+e*e)-1)}function Co(t,e,o){const s=.07*e,a=.5*(t+Math.sqrt(t*t+s*s))/e,i=Math.pow(Math.max(1-a,1e-4),o),n=be(Math.min(t,0)/(1.7*e));return i*n-.07*be((a-1.15)/.45)}function wa(t,e,o){const s=ee(t,e),a=B(e)-o,i=Xe(t,s),n=1-v(-12,1,s+5*Math.abs(a/i-.55)),r=v(-14,-3,a),c=i+9+R(-.35*s,0,70),p=1-v(c-12,c+8,a),h=v(.22,.5,at(t,e));return n*r*p*h}function O(t,e,o){const s=ee(t,e),a=B(e)-o,i=Xe(t,s),n=at(t,e),r=t.amp*tt(s)*n;let c=r*Co(a,i,t.power);const p=(1-v(-30,2,s))*v(.22,.5,n);c+=r*.32*p*be((a/i-.72)/.34);const h=a+.46*(s-30);c+=r*.24*be(h/(.62*t.width))*(1-v(-46,-9,a))*be((s-30)/190),c+=t.amp*.4*be((a+235)/40),c+=t.amp*.045*Math.sin(.043*a)*(1-v(-320,-90,a));const u=o-t.flow,l=be((s-30)/190);c+=l*(.1*Math.sin(.52*e+.33*u)+.08*Math.sin(.87*u-.24*e+1.7)+.05*Math.sin(1.13*e-.71*u+.6));const f=p*v(-8,4,a)*(1-v(i,i+22,a));return c+=f*(1.7*Math.sin(.19*e+.9*t.time)*Math.sin(.23*u+.7)+1.3*Math.sin(.37*e-.7*t.time)*Math.sin(.33*u)+.7*Math.sin(.83*e-.6*u)),c}function To(t,e){const o=ee(t,e);return(1-v(.62*t.hollow,1.3*t.hollow,o))*v(.6,.85,at(t,e))}function Lo(t,e,o){return o*To(t,e)*Mo*Xe(t,ee(t,e))}function Ro(t,e,o){const s=B(e),a=Xe(t,ee(t,e)),i=O(t,e,s+.03*a),n=O(t,e,s-Mo*a),r=o*To(t,e),c=1-r*r,p=y(c,Math.sqrt(Math.max(c,0)),.55);return n+(i-n)*(p+.1*r*(1-r))}function wt(t){let e=1/0,o=-1/0;for(let a=-t.faceWidth;a<t.faceWidth*2.5;a+=.1){const i=Co(a,t.faceWidth,t.power);e=Math.min(e,i),o=Math.max(o,i)}let s=0;for(let a=-40;a<200;a+=.5)s=Math.max(s,tt(a));return{amp:t.faceHeight/((o-e)*s),peakSize:s}}const ga={classic15:wt(F.classic15),nazare22:wt(F.nazare22),giant30:wt(F.giant30)};function Ao(t,e,o){const{rate:s,phase:a}=So[o];return e.peelSpeed*(t-ko+zo*(Math.sin(s*t+a)-Math.sin(a)))}function va(t,e){return Ao(t,e,"right")}function xa(t,e){return-Ao(t,e,"left")}function ba(t,e,o){const{rate:s,phase:a}=So[o];return e.peelSpeed*(1+zo*s*Math.cos(s*t+a))}function ue(t,e){const{amp:o,peakSize:s}=ga[e.id],a=y(.62,1,v(0,ko,t));return{amp:o*a,width:e.faceWidth,power:e.power,breakRightX:va(t,e),breakLeftX:xa(t,e),hollow:e.hollow*(1-.2*Math.cos(.42*t)),channelRightX:e.rideLength,channelLeftX:-e.rideLength,flow:e.waveSpeed*t,time:t,faceScale:e.faceHeight*a/s}}const Ae=.2;function He(t,e,o){const s=O(t,e,o),a=(O(t,e+Ae,o)-O(t,e-Ae,o))/(2*Ae),i=(O(t,e,o+Ae)-O(t,e,o-Ae))/(2*Ae),n=Math.hypot(a,1,i),r=ee(t,e),c=Xe(t,r),p=at(t,e),h=B(e)-o,u=h/c,l=t.faceScale*tt(r)*p,f=t.amp*tt(r)*p*.97,d=v(-10,-3,r)*(1-v(.5*t.hollow,.9*t.hollow,r)),m=v(.08,.22,u)*(1-v(.62,.8,u)),g=d*m*v(.6,.85,p);return{height:s,nx:-a/n,ny:1/n,nz:-i/n,gradX:a,gradZ:i,slope:i,faceProgress:R((s-(f-l))/Math.max(l,.01),0,1),faceU:u,crestDistance:h,side:e<ye(t)?"left":"right",pocket:r,foamIntensity:wa(t,e,o),inBarrelZone:g>.3,barrelDepth:g,lipHeight:Ro(t,e,1),lipOverhang:Lo(t,e,1),localFaceHeight:l}}function Ze(t,e,o){return{y:Ro(t,e,o),z:B(e)-Lo(t,e,o)}}const ya=`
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
`,Ma=`
${Ce}
varying vec4 vLook;
varying vec3 vWorld;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r = length(c);
  if (r > 1.0) discard;
  float n = texture2D(uNoise, gl_PointCoord * 0.31 + vLook.yz).r;
  float cloud = smoothstep(1.0, 0.1, r + (n - 0.5) * 1.1);
  // look.w: 0 = billowing cloud, 1 = a handful of separate drops.
  vec2 g = gl_PointCoord * 9.0 + vLook.yz * 37.0;
  vec4 seed = texture2D(uNoise, (floor(g) + 0.5) * 0.137);
  float drop = length(fract(g) - 0.5 - (seed.gb - 0.5) * 0.5) / (0.1 + 0.26 * fract(seed.r * 7.0));
  float drops = smoothstep(1.0, 0.35, drop) * step(0.45, fract(seed.r * 13.0)) * smoothstep(1.0, 0.3, r);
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
`;class ka{points;count;position;size;look;velocity;spec;cursor=0;constructor(e,o){this.count=e,this.position=new Float32Array(e*3),this.size=new Float32Array(e),this.look=new Float32Array(e*4),this.velocity=new Float32Array(e*3),this.spec=new Float32Array(e*7);const s=new Fe,a=(n,r)=>new Ne(n,r).setUsage(kt);s.setAttribute("position",a(this.position,3)),s.setAttribute("size",a(this.size,1)),s.setAttribute("look",a(this.look,4));const i=new Se({vertexShader:ya,fragmentShader:Ma,uniforms:{...o,uPixels:{value:1},uMaxSize:{value:256}},transparent:!0,depthWrite:!1});this.points=new mo(s,i),this.points.frustumCulled=!1,this.points.renderOrder=5}setLens(e,o){const{uPixels:s,uMaxSize:a}=this.points.material.uniforms;s&&(s.value=e),a&&(a.value=o)}emit(e){const o=this.cursor;this.cursor=(o+1)%this.count;const s=o*3;this.position[s]=e.x,this.position[s+1]=e.y,this.position[s+2]=e.z,this.velocity[s]=e.vx,this.velocity[s+1]=e.vy,this.velocity[s+2]=e.vz;const a=o*7;this.spec[a]=0,this.spec[a+1]=e.life,this.spec[a+2]=e.size,this.spec[a+3]=e.grow,this.spec[a+4]=e.alpha,this.spec[a+5]=e.gravity,this.spec[a+6]=e.drag;const i=o*4;this.look[i]=0,this.look[i+1]=Math.random(),this.look[i+2]=Math.random(),this.look[i+3]=e.wet}update(e){const{position:o,velocity:s,spec:a,size:i,look:n}=this;for(let r=0;r<this.count;r+=1){const c=r*7,p=a[c+1]??0;if(p<=0)continue;const h=(a[c]??0)+e;if(a[c]=h,h>=p){a[c+1]=0,i[r]=0,n[r*4]=0;continue}const u=r*3,l=Math.exp(-(a[c+6]??0)*e),f=(s[u]??0)*l,d=(s[u+1]??0)*l-(a[c+5]??0)*e,m=(s[u+2]??0)*l;s[u]=f,s[u+1]=d,s[u+2]=m,o[u]=(o[u]??0)+f*e,o[u+1]=(o[u+1]??0)+d*e,o[u+2]=(o[u+2]??0)+m*e;const g=h/p;i[r]=(a[c+2]??0)*(1+(a[c+3]??0)*g),n[r*4]=(a[c+4]??0)*Math.min(g*9,1)*(1-g)**1.3}for(const r of["position","size","look"])this.points.geometry.getAttribute(r).needsUpdate=!0}clear(){this.spec.fill(0),this.size.fill(0),this.look.fill(0)}dispose(){this.points.geometry.dispose(),this.points.material.dispose(),this.points.removeFromParent()}}const Oe=84,gt=2.6,Sa=`
attribute vec3 trail;
varying vec3 vTrail;
varying vec3 vWorld;
void main() {
  vTrail = trail;
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  gl_Position.z -= 0.0006 * gl_Position.w;
}
`,za=`
${Ce}
varying vec3 vTrail;
varying vec3 vWorld;
void main() {
  float side = abs(vTrail.x);
  float lace = texture2D(uNoise, vec2(vTrail.x * 0.16, vTrail.z * 0.07)).a;
  float soft = texture2D(uNoise, vec2(vTrail.x * 0.09 + 0.4, vTrail.z * 0.035)).r;
  float core = smoothstep(1.0, 0.1, side + (soft - 0.5) * 0.9);
  float a = vTrail.y * core * smoothstep(0.2, 0.75, lace * 0.55 + soft * 0.55 + vTrail.y * 0.3);
  a *= smoothstep(2.0, 7.0, length(vWorld - cameraPosition));
  if (a < 0.01) discard;
  vec3 color = mix(uZenith, uHorizon, 0.6) * 0.66 + uSunColor * 0.2 + 0.16;
  gl_FragColor = vec4(applyHaze(color, vWorld - cameraPosition), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;class Ca{mesh;points=[];position=new Float32Array(Oe*6);trail=new Float32Array(Oe*6);sinceLast=0;mark=0;constructor(e){const o=new Fe;o.setAttribute("position",new Ne(this.position,3).setUsage(kt)),o.setAttribute("trail",new Ne(this.trail,3).setUsage(kt));const s=[];for(let a=0;a<Oe-1;a+=1){const i=a*2;s.push(i,i+1,i+2,i+1,i+3,i+2)}o.setIndex(s),o.setDrawRange(0,0),this.mesh=new H(o,new Se({vertexShader:Sa,fragmentShader:za,uniforms:{...e},transparent:!0,depthWrite:!1,side:xe})),this.mesh.frustumCulled=!1,this.mesh.renderOrder=1}update(e,o,s,a,i,n){let r=0;for(let u=0;u<this.points.length;u+=1){const l=this.points[u];l.z+=i*n,l.age+=n,l.age<gt&&l.z<B(l.x)+4&&(this.points[r]=l,r+=1)}this.points.length=r,this.sinceLast+=n;const c=this.points[0];a>0&&(!c||this.sinceLast>gt/Oe)?(this.sinceLast=0,this.mark+=c?Math.hypot(o-c.x,s-c.z):0,this.points.unshift({x:o,z:s,age:0,power:a,mark:this.mark}),this.points.length>Oe&&this.points.pop()):a>0&&c&&(c.x=o,c.z=s);const p=this.points.length;for(let u=0;u<p;u+=1){const l=this.points[u],f=this.points[Math.max(u-1,0)],d=this.points[Math.min(u+1,p-1)],m=d.x-f.x,g=d.z-f.z,b=Math.hypot(m,g)||1,k=.32+l.age*(.5+1.1*l.power),z=Math.min(.3+l.power,1)*(1-l.age/gt)**1.4*Math.min(u/2,1);for(const L of[-1,1]){const W=u*6+(L>0?3:0),D=l.x-g/b*k*L,Z=l.z+m/b*k*L;this.position[W]=D,this.position[W+1]=O(e,D,Z)+.07,this.position[W+2]=Z,this.trail[W]=L,this.trail[W+1]=z,this.trail[W+2]=l.mark}}const{geometry:h}=this.mesh;h.setDrawRange(0,Math.max(p-1,0)*6),h.getAttribute("position").needsUpdate=!0,h.getAttribute("trail").needsUpdate=!0}clear(){this.points=[],this.mesh.geometry.setDrawRange(0,0)}dispose(){this.mesh.geometry.dispose(),this.mesh.material.dispose(),this.mesh.removeFromParent()}}const Ta=1/120,La={steer:0,trim:0,pump:!1,release:!1},Ra=.022,Ge=Math.PI/2,Aa=25,Pa=34,_a=13,Wa=21,Da=12,ao=14,Ea=7,Na=13,Fa=6,Ha=60,Ba=70,vt=1.1,Ia=3.1,ja=6;function _(t,e,o,s){return t+(e-t)*(1-Math.exp(-o*s))}function io(t){return Number.isFinite(t)?R(t,-1,1):0}function Oa(t,e,o){return 3.6*Math.hypot(.75*e,.92*t.waveSpeed-.35*o)}function Po(t){const e=(t-Pa)/_a;return Math.exp(-e*e)}function Ua(t,e){return(e===0?Math.abs(t):e*t)-Ge}function no(t){const e=F[t],o=ue(0,e),s=0,a=B(s)+Wo,i=He(o,s,a);return{swell:t,phase:"tow",t:0,phaseTime:0,x:s,y:i.height,z:a,speed:3,heading:0,headingRate:0,direction:0,rideSide:"right",towAim:0,lean:0,crouch:.2,speedKmh:3.6*e.waveSpeed,carveIntensity:0,lipProximity:0,wave:i,towSweetSpot:Po(i.pocket),releaseQuality:0,inBarrel:!1,barrelRun:0,barrelTime:0,bestSingleBarrel:0,foamExposure:0,turnCooldown:0,dropDepth:0,climbedFrom:0,cutbackSwing:0,flow:0,multiplier:1,score:0,rideTime:0,distance:0,topSpeedKmh:0,peakWaveM:0,underwater:!1,wipeoutCause:null,exit:null,events:[]}}function ro(t,e,o){if(!Number.isFinite(o)||o<=0)return t;const s={steer:io(e.steer),trim:io(e.trim),pump:e.pump,release:e.release};switch(t.phase){case"tow":return qa(t,s,o);case"drop":case"riding":return $a(t,s,o);case"wipeout":return Ja(t,o);case"complete":return ei(t,o)}}function _o(t){return(1-v(4,62,Math.abs(t.pocket)))*(1-.5*v(.8,1.6,t.faceU))}const Wo=15,Ga=4.5;function qa(t,e,o){const s=F[t.swell],a=t.t+o,i=ue(a,s),n=Math.abs(e.steer)>.15?_(t.towAim,Math.sign(e.steer),16,o):t.towAim,r=_(t.lean,e.steer*.7,5,o),c=Ea*r,p=R(t.x+c*o,-ao,ao),h=B(p)+y(Wo,Ga,v(0,4.2,a)),u=_(t.z,h,4,o),l=He(i,p,u),f=Po(l.pocket),d=_(t.speedKmh,3.6*Math.hypot(c,s.waveSpeed),4,o),m={...t,t:a,phaseTime:t.phaseTime+o,x:p,y:l.height,z:u,speed:Math.hypot(c,3),heading:_(t.heading,.55*r,5,o),headingRate:0,rideSide:l.side,towAim:n,lean:r,crouch:_(t.crouch,.25,5,o),speedKmh:d,carveIntensity:_(t.carveIntensity,.12+.3*Math.abs(r),6,o),lipProximity:.6*_o(l),wave:l,towSweetSpot:f,events:[]},g=ee(i,ye(i))<Wa||m.phaseTime>Da;if(!e.release&&!g)return m;const b=e.release?f:.25*f,k=Ka(e.steer,n);return{...m,phase:"drop",phaseTime:0,direction:k,speed:.72*s.peelSpeed+2.5*b,heading:.35*k,releaseQuality:b,flow:.3*b,score:Math.round(400*b*s.scoreScale),events:[{type:"release",sweetSpot:b,auto:!e.release}]}}function Ka(t,e){return Math.abs(t)>.2?t>0?1:-1:Math.abs(e)>.3?e>0?1:-1:0}function Xa(t,e,o){if(t.phase!=="drop")return t.direction===0?t.rideSide==="left"?-1:1:t.direction;const s=t.x-ye(o),a=ee(o,ye(o))-Na;if(Math.abs(e.steer)>.2){const i=e.steer>0?1:-1;if(i*s>-(11+.6*a)&&(a>0||t.direction===0))return i}return t.direction!==0?t.direction:a>0&&t.phaseTime<.7?0:s<-3?-1:1}function Do(t,e,o){if(t.phase!=="riding")return 0;const s=v(5,16,t.wave.pocket)*(1-v(.85,1.15,t.wave.faceU));return Math.max(-e.steer*o,0)*s}function Va(t,e,o,s){const{faceU:a,barrelDepth:i,pocket:n}=t.wave,r=Math.max(e.steer*o,0),c=Do(t,e,o),p=y(y(s.restLine,.4,i),.33,r),h=R((a-p)*y(1.5,2.4,r),-.45,y(.6,1,r)),u=Math.atan2(B(t.x+o)-B(t.x-o),2),l=1-v(.75,1.3,a),f=e.trim>0?-.75*e.trim*(1-v(.45,.95,a)):-.85*e.trim*(1-.85*i);let d=h*(1-.85*Math.abs(e.trim))+u+f;const m=y(.9,2.15,v(12,32,n))*y(.35,1,l);if(d=y(d,-m,c),t.phase==="drop"){const g=1-v(.35,.8,a),b=1-v(-.05,.12,a);d=y(d,y(-.95+.4*r,-1.3+.35*r,b),.9*g)}return R(d,-2.2,1.1)*(1-.6*i)}function Za(t,e){return v(.85,1.15,t.hollow/e.hollow)}function Ya(t,e,o,s,a){const i=Math.max(t.trim,0),n=Math.max(-t.trim,0),r=y(1.3,.52,a),c=(.85+.1*e)*r*(1-.6*Math.max(n,.6*o));return s.hollow*(c+1.15*i+(t.pump?.6:0))}function $a(t,e,o){const s=F[t.swell],a=[],i=t.wave,n=ue(t.t,s),r=Xa(t,e,n),c=r===0?t.x<ye(n)?-1:1:r,p=Math.max(e.steer*c,0),h=Do(t,e,c),u=Math.max(-e.trim,0),l=v(.02,.2,i.barrelDepth),f=Math.max(e.pump?.8:0,e.trim>.55?.7:0,.18+.3*Math.abs(t.lean)),d=_(t.crouch,y(f,1,t.inBarrel?1:l),9,o),m=r===0?0:c*(Ge+Va(t,e,r,s)),g=3.2*(1-.25*v(1.1,1.6,t.speed/s.peelSpeed));let b=_(t.heading,m,g,o);const k=(b-t.heading)/o,z=k*c;let L=Ua(b,c);const W=i.gradX*Math.sin(b)-i.gradZ*Math.cos(b),D=Math.max(i.slope,0),Z=-9.81*W/(1+D*D),j=s.push*s.peelSpeed*s.peelSpeed*(D/(D+.45)),V=e.pump&&i.barrelDepth<.2?.12:0,pe=Ra*(1-.16*d-V+.7*u+.5*h);let Y=Z+j-pe*t.speed*t.speed;const Be=1-v(.9,1.5,i.faceU),fe=Za(n,s),Te=Ya(e,p,h,s,fe)-i.pocket,it=Te>0?1:t.phase==="drop"?.1:y(.1,1,v(0,1.8,t.phaseTime));Y+=s.grip*(1+.9*fe)*R(Te,-20,20)*it*Be*Math.max(Math.cos(L),0);const M=.9*v(.35,.8,d)*v(.05,.4,i.barrelDepth);if(M>0){const ve=e.pump?ja:Ia,je=u,Go=Math.max(t.barrelRun-ve,0)*(1-je),qo=(e.pump?.2:.29)*n.hollow+9*Go-2.4*je*t.barrelRun,Kt=Math.max(e.trim,.9*p*v(1.2,2.4,t.barrelRun)),Ko=ba(t.t,s,i.side)+R(.9*(qo-i.pocket),-5.5,6)*(1-Kt)+4.6*Kt;Y=y(Y,3*(Ko/Math.max(Math.cos(L),.5)-t.speed),M)}let C=R(t.speed+Y*o,3,Math.min(1.62*s.peelSpeed,Aa));const K=_(t.lean,R(k*.5+e.steer*.4,-1,1),9,o),te=v(.4,.75,i.faceU)*(1-v(1.5,2,i.faceU));z>.35&&(C+=3*te*R(z/2,0,1)*o);const re=t.t+o,$=ue(re,s);let ce=C*Math.sin(b),T=-C*Math.cos(b);const U=t.x+ce*o,Le=B(U);let me=t.z+T*o,Q=Math.max(t.turnCooldown-o,0),nt=0,we=t.flow,he=null,rt=Math.max(t.climbedFrom,i.faceU);const Ve=ve=>{const je=Math.round(ve*s.scoreScale);return nt+=je,je},Et=t.rideTime+o,Fo=c>0?U>$.channelRightX:U<$.channelLeftX,Nt=Le-.04*s.faceWidth;me>Nt&&L>0&&t.phase==="riding"&&((Fo||ee($,U)>Ha)&&Et>Fa?me>Le+6&&(he="kickout"):(Q===0&&rt>.32&&C>.55*s.peelSpeed&&(a.push({type:"snap",bonus:Ve(260+240*R(C/s.peelSpeed-.55,0,1))}),Q=vt,rt=0,we+=.12),me=Nt,L=-.55,b=c*(Ge+L),C*=.92,ce=C*Math.sin(b),T=0)),me=Math.max(me,Le-2.6*s.faceWidth);const G=He($,U,me),Ft=_(t.speedKmh,Oa(s,ce,T),8,o),Ht=t.phase==="riding";let ct=L<-.25?Math.max(t.dropDepth,G.faceU):t.dropDepth;Q===0&&ct>.5&&L>.2&&z>.2&&(a.push({type:"bottomTurn",bonus:Ve(150+180*R(C/s.peelSpeed-.8,0,1))}),Q=vt,we+=.1,ct=0);let Ie=Ht&&h>.3?Math.max(t.cutbackSwing,-L):t.cutbackSwing;L>-.45&&Ie>0&&(Ie>1.15&&Q===0&&G.pocket<45&&(a.push({type:"cutback",bonus:Ve(320+160*R(Ie-1.15,0,1))}),Q=vt,we+=.14),Ie=0);const Ho=R(Math.abs(k)/1.9+.35*Math.abs(e.steer),0,1),Bo=a.some(ve=>ve.type==="snap")?1:_(t.carveIntensity,Ho*R(C/s.peelSpeed,0,1),7,o);let{inBarrel:J,barrelRun:le,barrelTime:Bt,bestSingleBarrel:ht}=t;const It=ve=>Ve(300+420*Math.min(ve,8));Ht&&(J?G.barrelDepth>.12:G.inBarrelZone)?(J||(J=!0,le=0,a.push({type:"barrelEnter"})),le+=o,Bt+=o,ht=Math.max(ht,le)):J&&G.foamIntensity<.35&&(J=!1,le>=.5&&(a.push({type:"barrelExit",seconds:le,bonus:It(le)}),we+=.2));const jt=Math.exp(-(((G.pocket-20)/42)**2)),Io=J&&e.pump;we=R(we+(jt>.45?.05:-.05)*o+(J?.12*o:0),0,1);const Ot=1+2*we+(J?1+G.barrelDepth:0)+(Io?1:0),jo=R(C/s.peelSpeed,0,1.6),Oo=(12+55*jt*jo)*Ot+(J?260*G.barrelDepth:0);let Ut=t.score+Oo*s.scoreScale*o;const Gt=G.foamIntensity>.55?t.foamExposure+o*(1+2*(G.foamIntensity-.55)):Math.max(t.foamExposure-2*o,0),ge=Gt>.45?J?"closeout":"whitewater":null,Uo=c>0?U-$.channelRightX:$.channelLeftX-U;he===null&&Uo>Ba&&(he="shoulder");const qt=t.phase==="drop"&&G.faceU<.6&&t.phaseTime<4&&L<.15,lt=ge!==null||he!==null;return he&&!ge&&J&&a.push({type:"barrelExit",seconds:le,bonus:It(le)}),ge?a.push({type:"wipeout",cause:ge}):he&&(a.push({type:"complete",exit:he}),nt+=Math.round(600*s.scoreScale)),Ut+=nt,{...t,phase:ge?"wipeout":he?"complete":qt?"drop":"riding",phaseTime:lt||t.phase==="drop"&&!qt?0:t.phaseTime+o,t:re,x:U,y:G.height,z:me,speed:C,heading:b,headingRate:k,direction:r,rideSide:G.side,lean:K,crouch:d,speedKmh:Ft,carveIntensity:Bo,lipProximity:_o(G),wave:G,towSweetSpot:0,inBarrel:J&&!lt,barrelRun:le,barrelTime:Bt,bestSingleBarrel:ht,foamExposure:Gt,turnCooldown:Q,dropDepth:ct,climbedFrom:rt,cutbackSwing:Ie,flow:we,multiplier:lt?1:Ot,score:Ut,rideTime:Et,distance:t.distance+Math.hypot(ce,.45*s.waveSpeed-.75*T)*o,topSpeedKmh:Math.max(t.topSpeedKmh,Ft),peakWaveM:Math.max(t.peakWaveM,G.localFaceHeight),underwater:ge!==null,wipeoutCause:ge,exit:ge?null:he,events:a}}const Qa=1.7;function Ja(t,e){const o=F[t.swell],s=t.t+e,a=ue(s,o),i=t.phaseTime+e,n=_(t.speed,1.5,1.6,e),r=t.x+n*Math.sin(t.heading)*e,c=o.waveSpeed*.75*v(.3,2.2,i),p=Math.min(t.z+c*e,B(r)+78),h=He(a,r,p);return{...t,t:s,phaseTime:i,x:r,y:h.height,z:p,speed:n,heading:_(t.heading,(t.direction||1)*Ge,2,e),headingRate:0,lean:_(t.lean,0,3,e),speedKmh:_(t.speedKmh,0,3,e),carveIntensity:_(t.carveIntensity,0,6,e),lipProximity:_(t.lipProximity,.15,.9,e),wave:h,underwater:i<Qa,events:[]}}function ei(t,e){const o=F[t.swell],s=t.t+e,a=ue(s,o),i=t.phaseTime+e,n=_(t.speed,3,.7,e),r=_(t.heading,(t.direction||1)*(Ge+.25),1.5,e),c=t.x+n*Math.sin(r)*e,p=o.waveSpeed*.6*v(0,2.5,i),h=Math.min(t.z+(p-n*Math.cos(r))*e,B(c)+70),u=He(a,c,h);return{...t,t:s,phaseTime:i,x:c,y:u.height,z:h,speed:n,heading:r,headingRate:0,lean:_(t.lean,0,3,e),crouch:_(t.crouch,0,3,e),speedKmh:_(t.speedKmh,n*3.6,2,e),carveIntensity:_(t.carveIntensity,0,4,e),lipProximity:_(t.lipProximity,.05,1.5,e),wave:u,events:[]}}function ti(t){return t.phase!=="wipeout"&&t.phase!=="complete"?null:{outcome:t.phase,cause:t.wipeoutCause,exit:t.exit,side:t.direction<0?"left":"right",peakWaveM:t.peakWaveM,topSpeedKmh:t.topSpeedKmh,distanceM:t.distance,barrelSec:t.barrelTime,bestBarrelSec:t.bestSingleBarrel,rideSec:t.rideTime,score:Math.round(t.score)}}const oi={stand:{hip:[-.04,.8,-.08],chest:[.07,1.3,0],frontHand:[.8,1.12,.12],backHand:[-.72,1.14,.02]},tow:{hip:[-.24,.74,-.1],chest:[-.22,1.24,-.02],frontHand:[.36,1.12,.12],backHand:[.34,1.1,-.06]},tuck:{hip:[-.14,.42,-.18],chest:[.16,.76,.05],frontHand:[.82,.62,.22],backHand:[-.5,.52,.4]},carveUp:{hip:[-.06,.58,.02],chest:[.14,.97,.32],frontHand:[.66,.6,.78],backHand:[-.62,1.42,.1]},carveDown:{hip:[-.08,.56,-.32],chest:[.1,1,-.36],frontHand:[.74,1.3,-.16],backHand:[-.46,.62,-.84]},cheer:{hip:[-.02,.84,-.04],chest:[.02,1.36,0],frontHand:[.3,1.84,.42],backHand:[-.3,1.86,-.5]}},Eo=new S(.4,.13,.02),No=new S(-.42,.13,-.02),si=.45,ai=.47,ii=.31,ni=.33;class oe{mesh;span=new S;constructor(e,o,s){this.mesh=new H(new se(e,o,4,10),s),this.mesh.castShadow=!0,this.mesh.receiveShadow=!0}set(e,o){this.span.subVectors(o,e),this.mesh.position.addVectors(e,o).multiplyScalar(.5),this.mesh.quaternion.setFromUnitVectors(_t.DEFAULT_UP,this.span.normalize())}}function ri(){const a=[],i=[],n=[],r=new A("#ffc814"),c=new A("#ff5a12"),p=new A("#fff7e4"),h=new A;for(let g=0;g<=30;g+=1){const b=g/30,k=-1.4+(1.72- -1.4)*b,z=.262*Math.min(1,Math.pow(Math.sin(Math.PI*Math.min(Math.max(b*.93+.035,0),1)),.72))*(1-.28*Math.max(b-.62,0)/.38),L=.34*Math.max(b-.55,0)**2+.24*Math.max(.16-b,0)**1.4,W=.052*(.35+.65*Math.sin(Math.PI*Math.min(Math.max(b,.03),.97)));for(let D=0;D<=10;D+=1){const Z=D/10*Math.PI*2,j=Math.cos(Z);a.push(k,.045+L+Math.sin(Z)*W,Math.sign(j)*Math.abs(j)**.7*z);const V=Math.sin(Z)>-.1,pe=Math.abs(j)>.86;h.copy(V?r:p),b>.8||b<.07?h.copy(c):(pe||V&&Math.abs(j)<.2)&&h.copy(b>.1?c:p),i.push(h.r,h.g,h.b)}}const u=11;for(let g=0;g<30;g+=1)for(let b=0;b<10;b+=1){const k=g*u+b;n.push(k,k+u,k+1,k+1,k+u,k+u+1)}const l=new Fe;l.setAttribute("position",new ze(a,3)),l.setAttribute("color",new ze(i,3)),l.setIndex(n),l.computeVertexNormals();const f=l.toNonIndexed();l.dispose();const d=g=>x(new ot(.09,.26,4),"#22303c",{at:[-1.02,-.11,g],turn:[Math.PI,0,.35],scale:[1.1,1,.16]}),m=g=>x(new Pt(.135,.022,5,12,Math.PI),"#1b1f26",{at:[g,.1,0],turn:[0,.35,0],scale:[1,.82,1.6]});return ie([f,d(.13),d(-.13),m(Eo.x),m(No.x),x(new E(.52,.018,.3),"#2a2f38",{at:[-.5,.1,0]}),x(new E(.5,.012,.3),"#f4ead2",{at:[.42,.1,0]})])}function ci(){return ie([x(new se(.155,.2,5,14),"#15181f",{at:[0,.08,0],scale:[1.05,1,.8]}),x(new se(.2,.22,6,16),"#ff5f1f",{at:[0,.38,0],scale:[1.05,1,.82]}),x(new I(.217,.213,.05,18),"#f2f6d8",{at:[0,.3,0],scale:[1,1,.83]}),x(new I(.213,.217,.05,18),"#f2f6d8",{at:[0,.44,0],scale:[1,1,.83]}),x(new E(.035,.36,.02),"#1b1f26",{at:[0,.38,.167]}),x(new Pt(.1,.045,7,14),"#e14a10",{at:[0,.59,-.01],turn:[Math.PI/2,0,0]}),x(new de(.105,10,8),"#1f4fb0",{at:[.215,.5,0]}),x(new de(.105,10,8),"#1f4fb0",{at:[-.215,.5,0]})])}function hi(){return ie([x(new de(.118,16,12),"#c98f68",{scale:[.92,1.12,1]}),x(new de(.133,16,12,0,Math.PI*2,0,Math.PI*.62),"#14171d",{at:[0,.012,-.014],turn:[-.42,0,0],scale:[.95,1.1,1.02]}),x(new E(.03,.05,.04),"#b97f59",{at:[0,-.01,.12]}),x(new I(.06,.07,.14,10),"#14171d",{at:[0,-.14,-.01]})])}const Me=new S,co=new S;function ho(t,e,o,s,a,i){Me.subVectors(e,t);const n=Math.min(Me.length(),(o+s)*.998);Me.normalize(),e.copy(t).addScaledVector(Me,n);const r=(o*o-s*s+n*n)/(2*n),c=Math.sqrt(Math.max(o*o-r*r,0));co.copy(a).addScaledVector(Me,-a.dot(Me)).normalize(),i.copy(t).addScaledVector(Me,r).addScaledVector(co,c)}const li=[.45,.25,.85],ui=[.1,.25,.95],di=[.1,-.9,.35],pi=[-.35,-.85,.2];class fi{group=new ke;hands=new S;roll=new ke;body=new ke;board;torso;head;limbs;hip=new S;chest=new S;frontHand=new S;backHand=new S;mid=new S;end=new S;root=new S;axisX=new S;axisY=new S;axisZ=new S;basis=new Ke;target=new S;pole=new S;facing=1;constructor(e){const o=new De({vertexColors:!0,roughness:.42,metalness:.02}),s=new De({color:"#14171e",roughness:.38}),a=new De({color:"#1f4fb0",roughness:.4}),i=new De({color:"#c98f68",roughness:.6});this.board=new H(ri(),o),this.torso=new H(ci(),o),this.head=new H(hi(),o);for(const n of[this.board,this.torso,this.head])n.castShadow=!0,n.receiveShadow=!0;this.limbs={thighF:new oe(.088,.3,s),shinF:new oe(.064,.36,a),thighB:new oe(.088,.3,s),shinB:new oe(.064,.36,a),armF:new oe(.056,.22,a),foreF:new oe(.045,.26,s),armB:new oe(.056,.22,a),foreB:new oe(.045,.26,s),footF:new oe(.047,.15,i),footB:new oe(.047,.15,i)},this.body.add(this.torso,this.head,...Object.values(this.limbs).map(n=>n.mesh)),this.roll.add(this.board,this.body),this.group.add(this.roll),this.group.scale.setScalar(e)}showBody(e){this.body.visible=e}update(e){const{stand:o,tow:s,tuck:a,carveUp:i,carveDown:n,cheer:r}=oi,c=Math.min(Math.abs(e.lean),1)*(1-.55*e.crouch);this.facing=e.facing;const p=e.lean*e.facing>0?i:n,h=(d,m)=>{m.set(...o[d]),m.lerp(this.target.set(...a[d]),e.crouch*(1-e.towing)),m.lerp(this.target.set(...p[d]),c*(1-e.towing)),m.lerp(this.target.set(...s[d]),e.towing),m.lerp(this.target.set(...r[d]),e.cheering),m.z*=e.facing};h("hip",this.hip),h("chest",this.chest),h("frontHand",this.frontHand),h("backHand",this.backHand);const u=Math.sin(e.clock*13)*.012+Math.sin(e.clock*7.3)*.018;if(this.hip.y+=u,this.chest.y+=u*.6,this.frontHand.y+=Math.sin(e.clock*5.1)*.035,this.backHand.y+=Math.sin(e.clock*4.3+1)*.045,e.cheering>0&&(this.frontHand.x+=Math.sin(e.clock*9)*.12*e.cheering),e.tumble>0){const d=(m,g)=>Math.sin(e.clock*9+m)*g*e.tumble;this.frontHand.add(this.target.set(d(0,.4),d(1.4,.6),d(2.2,.5))),this.backHand.add(this.target.set(d(3,.4),d(4.1,.6),d(5,.5)))}this.axisY.subVectors(this.chest,this.hip).normalize(),this.axisZ.set(.55-.3*e.towing,0,.85*e.facing).normalize(),this.axisZ.addScaledVector(this.axisY,-this.axisZ.dot(this.axisY)).normalize(),this.axisX.crossVectors(this.axisY,this.axisZ),this.torso.position.copy(this.hip),this.torso.quaternion.setFromRotationMatrix(this.basis.makeBasis(this.axisX,this.axisY,this.axisZ));const l=(d,m)=>m.copy(this.hip).addScaledVector(this.axisY,.5).addScaledVector(this.axisX,.225*d*e.facing);this.arm("armF","foreF",l(1,this.root),this.frontHand,di),this.arm("armB","foreB",l(-1,this.root),this.backHand,pi),this.head.position.copy(this.hip).addScaledVector(this.axisY,.76),this.head.position.x+=.03,this.axisZ.set(.95,-.05+.1*e.crouch,.22*e.facing+.3*e.lean).normalize(),this.axisY.set(0,1,0).addScaledVector(this.axisZ,-this.axisZ.y).normalize(),this.axisX.crossVectors(this.axisY,this.axisZ),this.head.quaternion.setFromRotationMatrix(this.basis.makeBasis(this.axisX,this.axisY,this.axisZ)),this.leg("thighF","shinF","footF",Eo,.09,li),this.leg("thighB","shinB","footB",No,-.09,ui);const f=e.tumble;if(this.roll.rotation.set(e.lean*.62*(1-f),0,.05*e.crouch),this.body.position.set(0,0,0),this.body.rotation.set(0,0,0),this.board.position.set(0,0,0),this.board.rotation.set(0,0,0),f>0){const d=e.clock;this.body.position.set(Math.sin(d*1.9)*.5*f,(.35+Math.sin(d*3.1)*.5)*f,Math.cos(d*2.3)*.5*f),this.body.rotation.set(d*3.4*f,d*1.3*f,d*2.6*f),this.board.position.set((-1.8+Math.sin(d*1.4))*f,(1.1+Math.sin(d*2.2)*.8)*f,(1.5+Math.cos(d*1.7))*f),this.board.rotation.set(d*2.2*f,d*1.6*f,d*3.7*f)}this.group.updateMatrixWorld(!0),this.hands.addVectors(this.frontHand,this.backHand).multiplyScalar(.5),this.body.localToWorld(this.hands)}dispose(){Je(this.group),this.group.removeFromParent()}mirrored([e,o,s]){return this.pole.set(e,o,s*this.facing).normalize()}arm(e,o,s,a,i){this.end.copy(a),ho(s,this.end,ii,ni,this.mirrored(i),this.mid),a.copy(this.end),this.limbs[e].set(s,this.mid),this.limbs[o].set(this.mid,this.end)}leg(e,o,s,a,i,n){this.root.copy(this.hip),this.root.x+=i,this.end.copy(a),this.end.y+=.06,ho(this.root,this.end,si,ai,this.mirrored(n),this.mid),this.limbs[e].set(this.root,this.mid),this.limbs[o].set(this.mid,this.end),this.mid.copy(a).add(this.target.set(-.03,0,-.08*this.facing)),this.end.copy(a).add(this.target.set(.05,0,.14*this.facing)),this.limbs[s].set(this.mid,this.end)}}function mi(){const t="#d8262c",e="#f5f3ee",o="#1a1d23",s=new de(1,20,12),a=s.getAttribute("position");for(let i=0;i<a.count;i+=1){const n=a.getX(i),r=Math.max(n,0);a.setXYZ(i,n*1.7,a.getY(i)*(a.getY(i)<0?.3:.42)+.34+r*r*.22,a.getZ(i)*.58*(1-.5*r*r))}return s.computeVertexNormals(),ie([x(s,e),x(new E(2.3,.12,1.2),t,{at:[-.35,.44,0]}),x(new se(.2,1.05,4,10),o,{at:[-.55,.82,0],turn:[0,0,Math.PI/2],scale:[1,1,1.1]}),x(new E(.75,.42,.56),t,{at:[.5,.86,0],turn:[0,0,-.5]}),x(new I(.05,.05,.5,6),o,{at:[.3,1.14,0],turn:[0,0,.5]}),x(new I(.035,.035,.86,6),o,{at:[.18,1.32,0],turn:[Math.PI/2,0,0]}),x(new E(1.35,.13,1.05),"#ffc814",{at:[-2.15,.26,0]}),x(new I(.035,.035,1.2,6),o,{at:[-2.15,.42,.42],turn:[0,0,Math.PI/2]}),x(new I(.035,.035,1.2,6),o,{at:[-2.15,.42,-.42],turn:[0,0,Math.PI/2]}),x(new se(.17,.32,5,12),o,{at:[-.42,1.22,0],turn:[0,0,-.18]}),x(new se(.21,.24,5,12),"#c6f135",{at:[-.34,1.5,0],turn:[0,0,-.22],scale:[.85,1,1.05]}),x(new de(.16,14,10),t,{at:[-.22,1.96,0]}),x(new E(.1,.07,.2),o,{at:[-.08,1.96,0]}),...[-1,1].flatMap(i=>[x(new se(.055,.5,3,8),o,{at:[0,1.5,i*.3],turn:[i*.12,0,1.12]}),x(new se(.09,.5,3,8),o,{at:[-.2,.92,i*.33],turn:[i*.3,0,1.25]}),x(new se(.07,.42,3,8),o,{at:[.02,.66,i*.4],turn:[0,0,-.2]})])])}const xt=18;class wi{group=new ke;rope;hitch=new S;from=new S;to=new S;middle=new S;span=new S;stretch=new S(1,1,1);turn=new Lt;matrix=new Ke;constructor(e){const o=new H(mi(),new De({vertexColors:!0,roughness:.35}));o.castShadow=!0,this.group.add(o),this.group.scale.setScalar(e),this.rope=new Rt(new I(.045,.045,1,6),new De({color:"#ffd84a",roughness:.7}),xt),this.rope.frustumCulled=!1}drawRope(e,o,s,a){this.group.updateMatrixWorld(!0),this.group.localToWorld(this.hitch.set(-2.7,.55,0));const i=(n,r)=>{r.lerpVectors(this.hitch,e,n),r.y-=Math.sin(Math.PI*n)*o;const c=s*n*Math.sin(n*9-a*15);return r.y+=c*.8,r.z+=c,r};i(0,this.from);for(let n=0;n<xt;n+=1)i((n+1)/xt,this.to),this.span.subVectors(this.to,this.from),this.stretch.y=this.span.length()*1.03,this.turn.setFromUnitVectors(_t.DEFAULT_UP,this.span.normalize()),this.middle.addVectors(this.from,this.to).multiplyScalar(.5),this.rope.setMatrixAt(n,this.matrix.compose(this.middle,this.turn,this.stretch)),this.from.copy(this.to);this.rope.instanceMatrix.needsUpdate=!0}dispose(){Je(this.group),Je(this.rope),this.group.removeFromParent(),this.rope.removeFromParent()}}const bt=["chase","barrel","heli"],lo=1.45,yt=12,gi=.08,vi=.05,xi=Math.PI/2,bi=85;function yi(t){return t>0?.62*t-270:t-270-130*v(0,260,-t)+190*v(330,760,-t)}const Mi=["yaw","back","side","up","ahead","lookSide","lookUp"];function uo(){return{yaw:0,back:12,side:0,up:5,ahead:10,lookSide:0,lookUp:0,fov:64}}function Pe(t,e,o,s,a){t.yaw=e,t.back=o,t.side=s,t.up=a}function _e(t,e,o,s,a){t.ahead=e,t.lookSide=o,t.lookUp=s,t.fov=a}const ki={plume:"plumeL",impact:"impactL",rubble:"rubbleL"},Si={plume:"plumeR",impact:"impactR",rubble:"rubbleR"};function N(t,e,o,s){return t+(e-t)*(1-Math.exp(-o*s))}function q(t){return(Math.random()-.5)*2*t}class zi{controls={...La};container;quality;events;renderer;scene=new vs;camera=new xs(64,1,.2,7e3);noise;atmosphere;waveUniforms;ocean;leftLipMesh;rightLipMesh;coast;surfer;ski;spray;trail;resizeObserver;swell;weather;cameraMode;ride;wave;paused=!1;disposed=!1;lastFrame=0;clock=0;hudTimer=0;under=0;shake=0;tumble=0;cheer=0;towing=1;spitTimer=0;slowFrames=0;resolutionScale=1;cutCamera=!0;lineUp=0;meshLead=0;frameTime=0;facing=1;facingGoal=1;pick=0;rig=uo();aim=uo();rider=new S;skiAt={x:0,z:0,vx:0,vz:0,heading:0,relX:0,relZ:0,aim:1};ropeEnd=new S;budget={rail:0,ski:0,peak:0,plumeL:0,impactL:0,rubbleL:0,plumeR:0,impactR:0,rubbleR:0};drop={x:0,y:0,z:0,vx:0,vy:0,vz:0,life:1,size:1,grow:1,alpha:1,wet:0,gravity:0,drag:0};forward=new S;up=new S;right=new S;basis=new Ke;turn=new Lt;lookAt=new S;constructor(e){const{container:o,quality:s,session:a}=e;this.container=o,this.quality=s,this.events=e.events,this.swell=a?.swell??"nazare22",this.weather=a?.weather??"golden",this.cameraMode=a?.camera??"chase",this.ride=a?.ride??no(this.swell),this.wave=ue(this.ride.t,F[this.swell]),this.renderer=new bs({antialias:s.antialias,powerPreference:"high-performance"}),this.renderer.toneMapping=ys,this.renderer.shadowMap.enabled=s.shadows,this.renderer.shadowMap.type=Ms,this.renderer.domElement.className="game-canvas",this.renderer.domElement.setAttribute("aria-hidden","true"),o.append(this.renderer.domElement);const i=Math.min(this.renderer.capabilities.getMaxAnisotropy(),s.tier==="low"?2:8);this.noise=Us(i,s.tier==="low"?256:512),this.atmosphere=new Fs(this.scene,this.noise,this.weather,s.shadows?s.shadowMapSize:0);const n=this.atmosphere.uniforms;this.waveUniforms=Gs(),this.ocean=new $s(s,this.waveUniforms,n),this.leftLipMesh=so(-1,s,this.waveUniforms,n),this.rightLipMesh=so(1,s,this.waveUniforms,n),this.coast=new ma(s,n),this.surfer=new fi(lo),this.ski=new wi(lo),this.spray=new ka(Math.round(2200*s.particleScale),n),this.trail=new Ca(n),this.scene.add(this.ocean.mesh,this.leftLipMesh,this.rightLipMesh,this.coast.group,this.surfer.group,this.ski.group,this.ski.rope,this.trail.mesh,this.spray.points),this.towing=this.ride.phase==="tow"?1:0,this.lineUp=this.ride.phase==="riding"?1:0,this.facingGoal=this.ride.direction||1,this.resizeObserver=new ResizeObserver(()=>this.resize()),this.resizeObserver.observe(o),this.resize()}start(){ae.startNazareAmbience(),this.emitHud(),this.renderer.setAnimationLoop(e=>{const o=e/1e3,s=this.lastFrame===0?1/60:o-this.lastFrame;this.lastFrame=o,this.watchFrameRate(s),this.frame(R(s,0,vi))})}dispose(){if(!this.disposed){this.disposed=!0,this.renderer.setAnimationLoop(null),this.resizeObserver.disconnect(),this.ocean.dispose();for(const e of[this.leftLipMesh,this.rightLipMesh])e.geometry.dispose(),e.material.dispose();this.coast.dispose(),this.surfer.dispose(),this.ski.dispose(),this.spray.dispose(),this.trail.dispose(),this.atmosphere.dispose(),this.noise.dispose(),this.scene.clear(),this.renderer.dispose(),this.renderer.forceContextLoss(),this.renderer.domElement.remove()}}nextWave(){this.ride=no(this.swell),this.wave=ue(0,F[this.swell]),this.controls.release=!1,this.towing=1,this.tumble=0,this.cheer=0,this.under=0,this.shake=0,this.lineUp=0,this.facingGoal=1,this.pick=0,this.cutCamera=!0,this.skiAt.vx=0,this.skiAt.vz=0,this.skiAt.aim=1,this.trail.clear(),this.spray.clear(),this.emitHud()}dropIn(e=0){if(this.ride.phase!=="tow")return;this.controls.release=!0;const o=this.controls.steer;this.pick=e||(Math.abs(o)>.2?o<0?-1:1:0)}get phase(){return this.ride.phase}get settings(){return{swell:this.swell,weather:this.weather,camera:this.cameraMode}}setSwell(e){e!==this.swell&&(this.swell=e,this.nextWave())}setWeather(e){this.weather=e,this.emitHud()}setCamera(e){this.cameraMode=e,this.cutCamera=!0,this.emitHud()}cycleCamera(){const e=bt[(bt.indexOf(this.cameraMode)+1)%bt.length];this.setCamera(e??"chase")}setPaused(e){this.paused=e}exportSession(){return{swell:this.swell,weather:this.weather,camera:this.cameraMode,ride:this.ride}}frame(e){const o=this.paused?0:e;this.clock+=o,o>0&&this.simulate(o);const{ride:s,wave:a}=this;this.rider.set(s.x,s.y,s.z),qs(this.waveUniforms,a),this.under=N(this.under,s.underwater?1:0,s.underwater?9:2.6,o),this.placeSurfer(o),this.placeSki(o),this.emitSpray(o),o>0&&this.spray.update(o);const i=s.phase==="drop"||s.phase==="riding"||s.phase==="tow",n=F[this.swell].waveSpeed;o>0&&this.trail.update(a,s.x,s.z,i?.35+.65*s.carveIntensity:0,n,o),this.placeCamera(e),this.meshLead=N(this.meshLead,s.phase==="tow"?0:12*s.direction,2,o),this.ocean.follow(s.x+this.meshLead,this.rider,s.phase==="wipeout"?0:1),o>0&&this.coast.update(yi(s.x),this.clock,this.weather==="glassy"?.1:this.weather==="storm"?1:.5),this.coast.group.visible=this.under<.5,this.atmosphere.update(this.weather,this.rider,this.under,this.clock,e),this.renderer.toneMappingExposure=this.atmosphere.exposure,this.renderer.render(this.scene,this.camera),ae.updateNazareAudio({speedKmh:this.paused?0:s.speedKmh,carveIntensity:this.paused?0:s.carveIntensity,lipProximity:this.paused?.1:s.lipProximity,barrelDepth:s.inBarrel?s.wave.barrelDepth:0,towActive:s.phase==="tow"&&!this.paused,underwater:s.underwater}),this.hudTimer-=e,this.hudTimer<=0&&this.emitHud()}simulate(e){const{ride:o}=this;let s=1;o.inBarrel&&(s=y(1,.8,o.wave.barrelDepth)),o.phase==="wipeout"&&(s=y(.45,1,v(0,.6,o.phaseTime)));const a=e*s,i=Math.max(Math.ceil(a/Ta),1);for(let n=0;n<i;n+=1)this.pick!==0&&this.ride.phase==="tow"?this.ride=ro(this.ride,{...this.controls,steer:this.pick},a/i):this.ride=ro(this.ride,this.controls,a/i),this.ride.events.length>0&&this.react(this.ride.events);this.controls.release=!1,this.pick=0,this.wave=ue(this.ride.t,F[this.swell])}react(e){for(const o of e){switch(o.type){case"release":ae.playRopeRelease(),this.skiAt.vz=3,this.ropeEnd.copy(this.surfer.hands);break;case"barrelExit":ae.playBarrelBonus(),this.barrelSpit(46);break;case"snap":this.railBurst(38),this.shake=Math.max(this.shake,.35);break;case"bottomTurn":this.railBurst(14);break;case"cutback":this.railBurst(44);break;case"wipeout":ae.playWipeoutSplash(),this.wipeoutBurst(),this.shake=1;break}if(this.events.onMoment(o),o.type==="wipeout"||o.type==="complete"){const s=ti(this.ride);s&&this.events.onRideEnd(s),this.emitHud()}}}orient(e,o,s,a,i,n,r){const c=He(this.wave,o,s),p=.2*F[this.swell].waveSpeed,h=Math.max(this.ride.speed,6),u=Math.sin(a)*h,l=-Math.cos(a)*h-(this.ride.phase==="wipeout"?0:p);this.forward.set(u,c.gradX*u+c.gradZ*l,l).normalize(),this.up.set(c.nx,c.ny,c.nz).lerp(_t.DEFAULT_UP,i),this.up.addScaledVector(this.forward,-this.up.dot(this.forward)).normalize(),this.right.crossVectors(this.forward,this.up),this.turn.setFromRotationMatrix(this.basis.makeBasis(this.forward,this.up,this.right)),e.quaternion.slerp(this.turn,n>=1e3?1:1-Math.exp(-n*r))}placeSurfer(e){const{ride:o}=this;this.towing=N(this.towing,o.phase==="tow"?1:0,5,e),this.tumble=N(this.tumble,o.phase==="wipeout"?o.phaseTime<2.4?1:.12:0,5,e),this.cheer=N(this.cheer,o.phase==="complete"?1:0,3,e);const s=o.phase==="tow"?o.towAim<-.3?-1:1:o.direction||this.facingGoal;this.facingGoal=s,this.facing=this.cutCamera?s:N(this.facing,s,6,e),this.surfer.group.position.copy(this.rider),o.phase==="wipeout"&&(this.surfer.group.position.y-=y(1.6,.4,v(1,2.4,o.phaseTime))),this.orient(this.surfer.group,o.x,o.z,o.heading,.3,this.cutCamera?1e3:13,e),this.surfer.showBody(!(this.cameraMode==="barrel"&&o.phase!=="wipeout"&&o.phase!=="complete")),this.surfer.update({lean:o.lean,facing:this.facing,crouch:o.crouch,towing:this.towing,cheering:this.cheer,tumble:this.tumble,clock:this.clock})}placeSki(e){const{ride:o,skiAt:s,ski:a,wave:i}=this,n=o.phase==="wipeout"&&o.phaseTime>1.3||o.phase==="complete"&&o.phaseTime>1;let r=!0,c=0,p=!1;if(o.phase==="tow"){const h=o.z-B(o.x),u=Math.acos(R((h-1.5)/yt,0,1)),l=N(s.aim,o.towAim<-.3?-1:1,3,e);s.aim=l;const f=u*l,d=o.x+yt*Math.sin(f),m=Math.max(o.z-yt*Math.cos(f),B(d)+1)+.5*Math.sin(this.clock*.9);s.vx=9*l,s.x=this.cutCamera?d:N(s.x,d,6,e),s.z=this.cutCamera?m:N(s.z,m,6,e),s.heading=f*.85+.06*Math.cos(this.clock*.9),p=!0}else if(n){const h=this.facingGoal;a.group.visible||(s.relX=70*h,s.relZ=34,s.heading=-h*1.1),s.relX=N(s.relX,5*h,1.1,e),s.relZ=N(s.relZ,1.5,1.1,e),s.x=o.x+s.relX,s.z=o.z+s.relZ,s.heading=N(s.heading,-h*1.2,.8,e)}else if(o.phase==="wipeout"||o.phase==="complete")r=!1;else{const h=o.rideTime;s.vz=N(s.vz,15,1.4,e),s.x+=s.vx*e,s.z+=s.vz*e,s.heading=N(s.heading,s.aim*2.5,1.5,e),r=h<5,c=v(0,.35,h)*(1-v(.7,1.5,h)),p=h<1.5}a.group.visible=r,a.rope.visible=r&&p,r&&(a.group.position.set(s.x,O(i,s.x,s.z)+.05,s.z),this.orient(a.group,s.x,s.z,s.heading,.35,this.cutCamera?1e3:8,e),p&&(o.phase==="tow"?(this.ropeEnd.copy(this.surfer.hands),a.drawRope(this.ropeEnd,.35+.18*Math.sin(this.clock*2.3),0,this.clock)):(this.ropeEnd.x+=s.vx*.8*e,this.ropeEnd.z+=(s.z-this.ropeEnd.z)*1.6*e,this.ropeEnd.y=N(this.ropeEnd.y,O(i,this.ropeEnd.x,this.ropeEnd.z)+.3,5,e),a.drawRope(this.ropeEnd,.6,c,this.clock))))}quota(e,o,s){this.budget[e]+=o*this.quality.particleScale*s;const a=Math.floor(this.budget[e]);return this.budget[e]-=a,a}puff(e,o,s,a,i,n,r,c,p,h,u,l,f){const d=this.drop;d.x=e,d.y=o,d.z=s,d.vx=a,d.vy=i,d.vz=n,d.life=r,d.size=c,d.grow=p,d.alpha=h,d.wet=u,d.gravity=l,d.drag=f,this.spray.emit(d)}emitSpray(e){if(e===0)return;const{ride:o}=this,s=F[this.swell],a=s.faceHeight/22;if(o.phase==="drop"||o.phase==="riding"||o.phase==="tow"){const i=o.carveIntensity*R(o.speed/s.peelSpeed,0,1.4);for(let n=this.quota("rail",14+300*i,e);n>0;n-=1)this.railDrop(i)}if(this.wallSpray(-1,e,a),this.wallSpray(1,e,a),this.peakPlume(e,a),this.ski.group.visible){const i=this.ski.group.position;this.forward.set(1,0,0).applyQuaternion(this.ski.group.quaternion);for(let n=this.quota("ski",70,e);n>0;n-=1){const r=3+Math.random()*3;this.puff(i.x-this.forward.x*3.4+q(.4),i.y+.2,i.z-this.forward.z*3.4+q(.5),-this.forward.x*r+q(1),2.5+Math.random()*3,3-this.forward.z*r+q(1),.5+Math.random()*.5,.5+Math.random()*.8,2,.5,.45,9,.6)}}o.inBarrel?(this.spitTimer-=e,this.spitTimer<=0&&(this.spitTimer=1.5+Math.random()*1.2,this.barrelSpit(16))):this.spitTimer=.8}wallSpray(e,o,s){const{wave:a}=this,i=F[this.swell],n=Re(a,e,0),r=1-v(150,420,Math.abs(n-this.ride.x));if(r<=0)return;const c=e<0?ki:Si,p=ee(a,ye(a));for(let h=this.quota(c.plume,85*r,o);h>0;h-=1){const u=y(-75,i.hollow*1.9,Math.random());if(u<p)continue;const l=Re(a,e,u),f=Ze(a,l,0);this.puff(l,f.y+Math.random(),f.z+q(1.5),q(2),3+Math.random()*4*s,7+Math.random()*8,1.2+Math.random()*1.3,2.2+Math.random()*3*s,2.2,.3,.25,3,.5)}if(!(p>0)){for(let h=this.quota(c.impact,170*r,o);h>0;h-=1){const u=Re(a,e,y(-34,.42*a.hollow,Math.sqrt(Math.random()))),l=Ze(a,u,1),f=.6+Math.random()*.8;this.puff(u,l.y+.4,l.z-Math.random()*3,q(2.5)-2*e,(4+7*Math.random())*f*s,-(2+6*Math.random()),.8+Math.random()*.9,(2+Math.random()*3.4)*s,1.5,.62,Math.random()<.3?.9:.12,9,.7)}for(let h=this.quota(c.rubble,200*r,o);h>0;h-=1){const u=Re(a,e,-4-Math.random()**1.6*110),l=B(u)-i.faceWidth*y(.12,1.35,Math.random());this.puff(u,O(a,u,l)+.2,l,q(3),2.5+Math.random()*6*s,-1-Math.random()*6,.8+Math.random()*1.1,(2.4+Math.random()*4)*s,1.1,.62,Math.random()<.25?.8:.1,8,.6)}}}peakPlume(e,o){const{wave:s}=this,a=ye(s),i=ee(s,a),n=v(16,2,i)*v(-150,-20,i);if(n<=0)return;const r=R(8-i,8,60);for(let c=this.quota("peak",150*n,e);c>0;c-=1){const p=a+q(r),h=B(p)-F[this.swell].faceWidth*Math.random()*.9,u=.5+Math.random();this.puff(p,O(s,p,h)+1,h,q(4),9*u*o,2+Math.random()*7,1.6+Math.random()*1.8,(3.5+Math.random()*5)*o,1.9,.42,Math.random()<.2?.7:.05,5,.6)}}railDrop(e){const{ride:o,rider:s}=this,a=o.lean>0?-1:1,i=Math.sin(o.heading)*o.speed,n=-Math.cos(o.heading)*o.speed,r=-.2-Math.random()*1.7;this.right.set(0,0,1).applyQuaternion(this.surfer.group.quaternion),this.forward.set(1,0,0).applyQuaternion(this.surfer.group.quaternion),this.up.set(0,1,0).applyQuaternion(this.surfer.group.quaternion);const c=(2+9*e)*(.4+Math.random()*.8);this.puff(s.x+this.forward.x*r+this.right.x*a*.4,s.y+this.forward.y*r+this.right.y*a*.4+.1,s.z+this.forward.z*r+this.right.z*a*.4,i*.42+this.right.x*a*c+this.up.x*c*.5+q(1),this.right.y*a*c*.5+this.up.y*c*.75+q(.7),n*.42+this.right.z*a*c+this.up.z*c*.4+3,.45+Math.random()*.6,.3+Math.random()*(.5+1.3*e),1.8,.35+.4*e,Math.random()<.55?.95:.25,9.8,.7)}railBurst(e){for(let o=0;o<e*this.quality.particleScale;o+=1)this.railDrop(1.15)}barrelSpit(e){const{wave:o,ride:s}=this,a=s.direction<0?-1:1,i=F[this.swell].faceWidth;for(let n=0;n<e*this.quality.particleScale;n+=1){const r=Re(o,a,Math.random()*4),c=B(r)-i*(.3+Math.random()*.2);this.puff(r,O(o,r,c)+1+Math.random()*4,c,a*s.speed*(1.5+Math.random()),q(1.5),q(1.5),.7+Math.random()*.7,1.2+Math.random()*1.8,2.4,.24,.35,1,.8)}}wipeoutBurst(){const{rider:e}=this;for(let o=0;o<130*this.quality.particleScale;o+=1){const s=Math.random()*Math.PI*2,a=2+Math.random()*8;this.puff(e.x+q(1.5),e.y+.3,e.z+q(1.5),Math.cos(s)*a,4+Math.random()*11,Math.sin(s)*a,.9+Math.random()*1.2,.8+Math.random()*2.8,1.6,.7,Math.random()<.4?1:.15,9.8,.5)}}aimCamera(){const{ride:e,aim:o}=this,s=F[this.swell],a=R(e.speed/s.peelSpeed,0,1.6),{faceU:i,barrelDepth:n}=e.wave,r=e.direction||this.facingGoal,c=R(1.25-this.camera.aspect,0,.8);if(e.phase==="wipeout"){const m=v(1.3,3,e.phaseTime);Pe(o,r*1.35,y(6.5,11,m),r*y(-2,5,m),y(1.2,5.2,m)),_e(o,2,0,y(.2,1.4,m),66);return}if(e.phase==="complete"){const m=Math.min(e.phaseTime*.1,.5);Pe(o,r*y(1.2,.75,m*2),12,r*4,3.4+m*3),_e(o,10,0,3.4,64);return}const p=this.cameraMode==="heli";if(e.phase==="tow"){const m=v(1.5,5,e.t),g=.2*e.lean-.24*(1-c);if(p){Pe(o,g,30,0,y(20,30,m)*(s.faceHeight/22)**.5),_e(o,18,0,-6,58);return}Pe(o,g,y(12.5,10,m),0,y(4.8,7.4,m)),_e(o,13,0,y(2.4,1.2,m),66);return}const h=e.direction===0?0:y(.45,.9,v(0,.6,i));this.lineUp=e.phase==="riding"?N(this.lineUp,1,2.5,this.frameTime):Math.max(h,this.lineUp);const u=this.lineUp;if(p){const m=.5+.5*Math.sin(this.clock*.16-.9),g=20+s.faceHeight*1.05,b=y(y(.35,y(1.75,2.1,m),u),4.3,v(.35,.8,n));Pe(o,r*b,g*y(1,.62,n),0,s.faceHeight*y(y(.85,.62,m),.2,n)),_e(o,s.faceHeight*.55*(1-n),0,s.faceHeight*.1,52);return}const l=v(.15,.85,i),f=y(9.8,12,l)-3.6*n,d=y(3.2,6.2,l)*(1-.86*n);Pe(o,r*y(.3,xi,u),f,-r*d*u,y(y(y(8.5,4.6,v(0,.3,i)),2.6,l),1.8,n)),_e(o,9,r*u*(y(-.4,3,l)-1.9*n-3.4*c*(1-n)),y(-3.4*(1-u)-.4,3.4,l)*(1-.4*n)+.8*n,58+13*v(.7,1.45,a)+9*n)}rideOnBoard(){const{ride:e,camera:o}=this;this.forward.set(1,0,0).applyQuaternion(this.surfer.group.quaternion),this.up.set(0,1,0).applyQuaternion(this.surfer.group.quaternion),o.position.copy(this.rider).addScaledVector(this.forward,.1).addScaledVector(this.up,1.75-.35*e.crouch),o.position.y=Math.max(o.position.y,O(this.wave,o.position.x,o.position.z)+.75),this.lookAt.copy(this.rider).addScaledVector(this.forward,7).addScaledVector(this.up,1.1),e.phase!=="tow"&&(this.lookAt.x+=6*Math.sin(e.heading)),this.lookAt.y+=1.2+1.4*e.wave.barrelDepth}placeCamera(e){const{rig:o,aim:s,ride:a,wave:i,camera:n}=this;this.frameTime=e,this.aimCamera();const r=this.cameraMode==="barrel"&&(a.phase==="drop"||a.phase==="riding"||a.phase==="tow"),c=this.cutCamera;for(const d of Mi)o[d]=c?s[d]:N(o[d],s[d],d==="yaw"?3.2:3.8,e);const p=R(1.25-n.aspect,0,.8),h=Math.min((r?84:s.fov)+p*24,94);if(o.fov=c?h:N(o.fov,h,3,e),this.cutCamera=!1,r)this.rideOnBoard();else{const d=1+p*.35,m=Math.sin(o.yaw),g=Math.cos(o.yaw);n.position.set(this.rider.x+(-m*o.back+g*o.side)*d,this.rider.y+o.up*d,this.rider.z+(g*o.back+m*o.side)*d),this.lookAt.set(this.rider.x+m*o.ahead+g*o.lookSide,this.rider.y+o.lookUp,this.rider.z-g*o.ahead+m*o.lookSide),this.cameraMode==="heli"?n.position.y=Math.max(n.position.y,O(i,n.position.x,n.position.z)+6):this.keepInTheOpen(Math.abs(m))}if(this.under>.05&&a.underwater){const d=O(i,n.position.x,n.position.z);n.position.y=y(n.position.y,d-1.6,this.under),this.lookAt.y=y(this.lookAt.y,d-1.2,this.under)}this.shake=N(this.shake,0,2.2,e);const l=((a.phase==="riding"||a.phase==="drop"?a.lipProximity**3*.14:0)+this.shake*.55)*(this.cameraMode==="heli"?.4:r?.35:1)*(this.paused?0:1),f=this.clock;n.position.x+=Math.sin(f*31)*l*.5,n.position.y+=(Math.sin(f*37+1)+Math.sin(f*53))*l*.4,this.lookAt.y+=Math.sin(f*29+2)*l*1.3,this.lookAt.z+=Math.sin(f*23)*l*1.3,n.up.set(0,1,0),n.lookAt(this.lookAt),n.rotateZ(r?-a.lean*.16:-a.lean*.045),Math.abs(n.fov-o.fov)>.01&&(n.fov=o.fov,n.updateProjectionMatrix(),this.updateLens())}keepInTheOpen(e){const{camera:o,wave:s,ride:a}=this,i=o.position;if((a.phase==="drop"||a.phase==="riding")&&a.direction!==0){const h=a.direction,u=Re(s,h,Math.min(a.wave.pocket-5,1.5)),l=Math.max((u-i.x)*h,0);i.x+=h*l*v(.35,.85,e)}const n=O(s,i.x,i.z)+1.15;i.y=Math.max(i.y,n);const r=Ze(s,i.x,1),c=B(i.x),p=(c-i.z)/Math.max(c-r.z,.1);if(c-r.z>3&&p>0&&p<1.15){const h=Ze(s,i.x,Math.min(p,1)).y-1.1;i.y>h&&(i.y=Math.max(h,n-.6))}}barView(){const{ride:e,wave:o}=this,s=ye(o),a=Math.max(-ee(o,s),0),i=.31*(1-Math.exp(-a/110)),n=(.5-i)/bi,r=(u,l)=>R(.5+u*(i+l*n),0,1),c=Math.abs(e.x-s),p=a>0?e.wave.pocket>0?r(e.x<s?-1:1,e.wave.pocket):.5+(e.x-s)/Math.max(a,c,1)*i:r(e.x<s?-1:1,c),h=.85*o.hollow*n;return{foamFrom:.5-i,foamTo:.5+i,leftBarrel:.5-i-h,rightBarrel:.5+i,barrelWidth:h,surfer:p}}emitHud(){this.hudTimer=gi;const{ride:e}=this,o=e.phase==="riding"||e.phase==="drop";this.events.onHud({phase:e.phase,swell:this.swell,weather:this.weather,camera:this.cameraMode,waveHeightM:e.wave.localFaceHeight,speedKmh:e.speedKmh,score:Math.round(e.score),multiplier:e.multiplier,direction:e.phase==="tow"?Math.abs(e.towAim)<.3?"peak":e.towAim<0?"left":"right":e.direction===0?"peak":e.direction<0?"left":"right",towSweetSpot:e.towSweetSpot,bar:this.barView(),inBarrel:e.inBarrel,barrelDepth:e.inBarrel?e.wave.barrelDepth:0,barrelRun:e.barrelRun,danger:o&&(e.foamExposure>.05||e.wave.pocket<1.5)})}resize(){const e=Math.max(this.container.clientWidth,1),o=Math.max(this.container.clientHeight,1);this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,this.quality.maxDpr)*this.resolutionScale),this.renderer.setSize(e,o,!1),this.camera.aspect=e/o,this.camera.updateProjectionMatrix(),this.updateLens()}updateLens(){const e=this.renderer.domElement.height;this.spray.setLens(e/(2*Math.tan(this.camera.fov*Math.PI/360)),e*(this.quality.tier==="low"?.24:.38))}watchFrameRate(e){this.paused||e>.25||this.resolutionScale<=.6||(this.slowFrames=Math.max(this.slowFrames+(e>1/26?1:-1.5),0),!(this.slowFrames<75)&&(this.slowFrames=0,this.resolutionScale*=.84,this.resize()))}}const Ci={desktop:[{keys:["A","D","←","→"],action:"Turn left / right. On the rope: pick your wall"},{keys:["Space","W"],action:"Drop in"},{keys:["W","↑"],action:"Lean forward: down the face, faster"},{keys:["S","↓"],action:"Lean back: climb to the lip, stall for the barrel"},{keys:["Shift"],action:"Pump, or grab the rail in the barrel for more points"},{keys:["C"],action:"Camera: chase, barrel, heli"},{keys:["R"],action:"Next wave"}],mobile:[{keys:["Left stick"],action:"Left and right turn, up drops, down climbs"},{keys:["Drop In"],action:"Let go of the rope"},{keys:["Pump"],action:"Hold for speed, or to grab the rail in the barrel"},{keys:["Cam"],action:"Change camera"},{keys:["New"],action:"Skip to the next wave"}],tip:"The peak breaks both ways: left runs at the lighthouse, right down the open wall. When the lip throws over you, you tuck by yourself."},po={golden:{label:"Golden",next:"storm"},storm:{label:"Storm",next:"glassy"},glassy:{label:"Glassy",next:"golden"}},Ti={chase:"Chase",barrel:"Barrel",heli:"Heli"},Li={whitewater:"Caught by the whitewater",closeout:"The tube closed on you"},Ri={wipeout:1500,complete:1100},Ai=1500,Pi=.7,_i={phase:"tow",swell:"nazare22",weather:"golden",camera:"chase",waveHeightM:0,speedKmh:0,score:0,multiplier:1,direction:"peak",towSweetSpot:0,bar:{foamFrom:.5,foamTo:.5,leftBarrel:.4,rightBarrel:.5,barrelWidth:.1,surfer:.5},inBarrel:!1,barrelDepth:0,barrelRun:0,danger:!1};function Wi(t){switch(t.type){case"release":return!t.auto&&t.sweetSpot>.85?{text:"Perfect drop",bonus:0,tone:"gold"}:null;case"bottomTurn":return{text:"Bottom turn",bonus:t.bonus,tone:"azure"};case"snap":return{text:"Off the lip",bonus:t.bonus,tone:"azure"};case"cutback":return{text:"Cutback",bonus:t.bonus,tone:"azure"};case"barrelExit":return{text:`${t.seconds.toFixed(1)}s barrel`,bonus:t.bonus,tone:"gold"};case"barrelEnter":case"wipeout":case"complete":return null}}const Tt=new Intl.NumberFormat("en-US");function Gi(t){const{quality:e,progress:o,onUpdateProgress:s}=t,a=P.useMemo(()=>Xo(),[]),i=P.useRef(null),n=P.useRef(null),r=P.useRef(null),c=P.useRef(!1),p=P.useRef(()=>{}),h=P.useRef(null),u=P.useRef(0),[l,f]=P.useState(_i),[d,m]=P.useState(null),[g,b]=P.useState(null),k=P.useRef({progress:o,onUpdateProgress:s});P.useEffect(()=>{k.current={progress:o,onUpdateProgress:s}});const z=P.useCallback(()=>{h.current!==null&&window.clearTimeout(h.current),h.current=null,b(null)},[]),L=P.useCallback(M=>{const C=k.current.progress.nazare,K=Math.round(M.peakWaveM*10)/10,re=(M.outcome==="complete"||M.cause!=="closeout")&&M.bestBarrelSec>=.5?Math.round(M.bestBarrelSec*10)/10:0,$=M.outcome==="complete"||M.distanceM>=35,ce={summary:M,bestScore:M.score>C.bestScore,bestWave:$&&K>C.biggestWaveM,bestBarrel:re>=.5&&re>C.longestBarrelSec};k.current.onUpdateProgress(T=>({...T,nazare:{biggestWaveM:$?Math.max(T.nazare.biggestWaveM,K):T.nazare.biggestWaveM,bestScore:Math.max(T.nazare.bestScore,M.score),longestBarrelSec:Math.max(T.nazare.longestBarrelSec,re),wavesRidden:T.nazare.wavesRidden+1}})),h.current!==null&&window.clearTimeout(h.current),h.current=window.setTimeout(()=>b(ce),Ri[M.outcome])},[]);P.useEffect(()=>{const M=i.current;if(!M)return;const C=new zi({container:M,quality:e,session:r.current,events:{onHud:f,onMoment:K=>{const te=Wi(K);te&&(u.current+=1,m({...te,id:u.current}))},onRideEnd:L}});return n.current=C,C.setPaused(c.current),C.start(),()=>{r.current=C.exportSession(),n.current=null,C.dispose()}},[e,L]),P.useEffect(()=>()=>{h.current!==null&&window.clearTimeout(h.current)},[]),P.useEffect(()=>{if(!d)return;const M=window.setTimeout(()=>m(null),Ai);return()=>window.clearTimeout(M)},[d]);const W=P.useCallback(()=>{ae.unlock(),z(),m(null),n.current?.nextWave()},[z]),D=P.useCallback((M=0)=>{ae.unlock(),n.current?.dropIn(M)},[]),Z=P.useCallback(()=>{const M=n.current;if(!M)return;ae.playUiTap();const C=mt[(mt.indexOf(M.settings.swell)+1)%mt.length];z(),M.setSwell(C??"nazare22")},[z]),j=P.useCallback(()=>{const M=n.current;M&&(ae.playUiTap(),M.setWeather(po[M.settings.weather].next))},[]),V=P.useCallback(()=>{ae.playUiTap(),n.current?.cycleCamera()},[]);P.useEffect(()=>{const M=new Set,C=(...T)=>T.some(U=>M.has(U))?1:0,K=()=>{const T=n.current?.controls;T&&(T.steer=C("KeyD","ArrowRight")-C("KeyA","ArrowLeft"),T.trim=C("KeyW","ArrowUp")-C("KeyS","ArrowDown"),T.pump=C("ShiftLeft","ShiftRight")===1)},te=()=>{M.size!==0&&(M.clear(),K())};p.current=te;const re=T=>{const U=n.current;if(!U||c.current||T.ctrlKey||T.metaKey||T.altKey)return;const{target:Le}=T;if(Le instanceof HTMLElement&&Le.closest("button, a, input, dialog")!==null&&(T.code==="Space"||T.code==="Enter"))return;const Q=!T.repeat;switch(T.code){case"KeyW":case"ArrowUp":M.add(T.code),K(),Q&&U.phase==="tow"&&D();break;case"KeyA":case"ArrowLeft":case"KeyD":case"ArrowRight":case"KeyS":case"ArrowDown":case"ShiftLeft":case"ShiftRight":M.add(T.code),K();break;case"Space":if(!Q)break;U.phase==="tow"?D():(U.phase==="wipeout"||U.phase==="complete")&&W();break;case"KeyR":Q&&W();break;case"KeyC":Q&&V();break;default:return}T.preventDefault()},$=T=>{M.delete(T.code)&&K()},ce=()=>{document.hidden&&te()};return window.addEventListener("keydown",re),window.addEventListener("keyup",$),window.addEventListener("blur",te),document.addEventListener("visibilitychange",ce),()=>{window.removeEventListener("keydown",re),window.removeEventListener("keyup",$),window.removeEventListener("blur",te),document.removeEventListener("visibilitychange",ce)}},[V,D,W]);const pe=P.useCallback(M=>{c.current=M,M&&p.current();const C=n.current;C&&(C.setPaused(M),M&&Object.assign(C.controls,{steer:0,trim:0,pump:!1}))},[]),Y=l.phase==="tow",Be=l.phase==="drop"||l.phase==="riding",fe=l.phase==="wipeout"||l.phase==="complete",Te=l.towSweetSpot>Pi,it=l.weather==="golden"?w.jsx(Qo,{size:14}):l.weather==="storm"?w.jsx(Ts,{size:14}):w.jsx(Jo,{size:14});return w.jsxs(Vo,{game:"nazare",className:`nz${e.tier==="low"?" is-lowfx":""}`,children:[w.jsx("div",{ref:i,className:"nz-view"}),w.jsx("div",{className:"hud-vignette","aria-hidden":"true"}),w.jsx(Fi,{depth:l.barrelDepth,soaked:l.phase==="wipeout"}),w.jsxs(Zo,{game:"nazare",qualityTier:t.qualityTier,onChangeQuality:t.onChangeQuality,muted:t.muted,onToggleMute:t.onToggleMute,onGoHome:t.onGoHome,onSwitchGame:t.onSwitchGame,controls:Ci,onHelpOpenChange:pe,children:[w.jsx(ut,{icon:w.jsx(Yo,{size:14}),label:"Swell",value:F[l.swell].label,tone:"seafoam",onClick:Z,title:"Change the swell (starts a new wave)"}),w.jsx(ut,{icon:it,label:"Sky",value:po[l.weather].label,tone:"gold",onClick:j,title:"Change the weather"}),w.jsx(ut,{icon:w.jsx(Xt,{size:14}),label:"Cam",value:Ti[l.camera],onClick:V,title:"Change camera (C)"})]}),w.jsxs("div",{className:"hud-top-center nz-strip","data-barrel":l.inBarrel?"":void 0,children:[w.jsx(Mt,{label:"Wave",value:l.waveHeightM.toFixed(1),unit:"m"}),w.jsx(Mt,{label:"Speed",value:String(Math.round(l.speedKmh)),unit:"km/h"}),w.jsx(Di,{direction:l.direction}),w.jsx(Mt,{label:l.multiplier>1.05?`Score ×${l.multiplier.toFixed(1)}`:"Score",value:Tt.format(l.score)})]}),l.inBarrel&&w.jsxs("div",{className:"nz-tube",role:"timer","aria-label":"Time in the barrel",children:[w.jsx("span",{className:"nz-tube__time mono",children:l.barrelRun.toFixed(1)}),w.jsx("span",{className:"nz-tube__label",children:"Barrel"})]}),d&&!l.inBarrel&&!g&&w.jsxs("p",{className:"nz-moment","data-tone":d.tone,children:[d.text,d.bonus>0&&w.jsxs("span",{className:"nz-moment__bonus mono",children:["+",Tt.format(d.bonus)]})]},d.id),!fe&&w.jsxs("div",{className:"hud-bottom-center nz-deck",children:[Y&&w.jsx(Ei,{aim:l.direction,hot:Te,touch:a,onDrop:D}),w.jsx(Ni,{hud:l})]}),g&&fe&&w.jsx(Hi,{card:g,touch:a,onNext:W}),w.jsx(es,{visible:a,left:fe?null:w.jsx(os,{size:128,label:"Carve",onChange:(M,C)=>{const K=n.current?.controls;K&&(K.steer=M,K.trim=C)}}),right:w.jsxs("div",{className:"nz-pad",children:[w.jsxs("div",{className:"nz-pad__row",children:[w.jsx(Vt,{label:"Cam",icon:w.jsx(Xt,{size:17}),onPress:V}),w.jsx(Vt,{label:"New",icon:w.jsx(Rs,{size:17}),onPress:W})]}),Y?w.jsx(dt,{label:l.towSweetSpot>.7?"Drop Now":"Drop In",size:"lg",variant:"accent",icon:w.jsx(Ss,{size:20,strokeWidth:2.6}),onChange:M=>M&&D()},"drop"):Be?w.jsx(dt,{label:l.inBarrel?"Grab Rail":"Pump",size:"lg",icon:w.jsx(ts,{size:18,strokeWidth:2.4}),onChange:M=>{n.current&&(n.current.controls.pump=M)}},"pump"):w.jsx(dt,{label:"Next Wave",size:"lg",variant:"accent",onChange:M=>M&&W()},"next")]})})]})}function Mt({label:t,value:e,unit:o}){return w.jsxs("div",{className:"hud-stat nz-stat",children:[w.jsx("span",{className:"hud-stat__label",children:t}),w.jsxs("span",{className:"hud-stat__value",children:[e,o&&w.jsx("span",{className:"hud-stat__unit",children:o})]})]})}function Di({direction:t}){return w.jsxs("div",{className:"nz-dir","data-direction":t,children:[t==="left"&&w.jsx(wo,{size:15,strokeWidth:3,"aria-hidden":"true"}),w.jsx("span",{children:t}),t==="right"&&w.jsx(fo,{size:15,strokeWidth:3,"aria-hidden":"true"})]})}function Ei({aim:t,hot:e,touch:o,onDrop:s}){return w.jsxs("div",{className:"nz-drop","data-hot":e?"":void 0,children:[w.jsxs("button",{type:"button",className:"nz-drop__side","data-on":t==="left"?"":void 0,"aria-label":"Drop in to the left",onClick:()=>s(-1),children:[w.jsx(wo,{size:18,strokeWidth:2.8,"aria-hidden":"true"})," Left"]}),o?w.jsx("span",{className:"nz-drop__or","aria-hidden":"true",children:"or"}):w.jsxs("button",{type:"button",className:"nz-drop__go",onClick:()=>s(),children:["Drop In ",w.jsx("kbd",{className:"kbd",children:"Space"})]}),w.jsxs("button",{type:"button",className:"nz-drop__side","data-on":t==="right"?"":void 0,"aria-label":"Drop in to the right",onClick:()=>s(1),children:["Right ",w.jsx(fo,{size:18,strokeWidth:2.8,"aria-hidden":"true"})]})]})}const Ye=t=>`${(t*100).toFixed(1)}%`;function Ni({hud:t}){const{bar:e}=t,o=s=>({left:Ye(s),width:Ye(e.barrelWidth)});return w.jsxs("div",{className:"nz-peak","data-in":t.inBarrel?"":void 0,"data-danger":t.danger?"":void 0,role:"img","aria-label":"Your place on the wave: whitewater in the middle, a barrel on each side",children:[w.jsx("span",{className:"nz-peak__pocket","data-side":"left",style:o(e.leftBarrel)}),w.jsx("span",{className:"nz-peak__pocket","data-side":"right",style:o(e.rightBarrel)}),w.jsx("span",{className:"nz-peak__foam",style:{left:Ye(e.foamFrom),width:Ye(e.foamTo-e.foamFrom)}}),w.jsx("span",{className:"nz-peak__rail",style:{"--at":e.surfer.toFixed(3)},children:w.jsx("span",{className:"nz-peak__marker"})})]})}function Fi({depth:t,soaked:e}){return w.jsx("div",{className:"nz-lens","data-soaked":e?"":void 0,style:{opacity:e?1:Math.min(t*1.1,1)},"aria-hidden":"true"})}function Hi({card:t,touch:e,onNext:o}){const{summary:s}=t,a=s.outcome==="wipeout",i=a&&s.cause?Li[s.cause]:s.exit==="kickout"?"Clean kick-out":"You made the wave",n=t.bestScore||t.bestWave||t.bestBarrel;return w.jsxs("section",{className:"nz-card glass","aria-label":"Wave summary","aria-live":"polite","data-outcome":s.outcome,onClick:e?o:void 0,children:[w.jsxs("header",{className:"nz-card__head",children:[w.jsxs("div",{children:[w.jsx("p",{className:"eyebrow",children:a?"Wipeout":"Praia do Norte"}),w.jsx("h2",{className:"nz-card__title",children:i})]}),n&&w.jsxs("span",{className:"nz-card__record",children:[w.jsx(Ps,{size:13,strokeWidth:2.6,"aria-hidden":"true"})," New record"]})]}),w.jsxs("p",{className:"nz-card__score","data-best":t.bestScore?"":void 0,children:[Tt.format(s.score),w.jsx("span",{children:"points"})]}),w.jsxs("dl",{className:"nz-card__grid",children:[w.jsx($e,{label:"Peak wave",value:s.peakWaveM.toFixed(1),unit:"m",best:t.bestWave}),w.jsx($e,{label:"Direction",value:s.side==="left"?"← Left":"Right →"}),w.jsx($e,{label:"Top speed",value:String(Math.round(s.topSpeedKmh)),unit:"km/h"}),w.jsx($e,{label:"Best barrel",value:s.bestBarrelSec.toFixed(1),unit:"s",best:t.bestBarrel})]}),!e&&w.jsxs("button",{type:"button",className:"btn btn--cta nz-card__next",onClick:o,children:["Next Wave ",w.jsx("kbd",{className:"kbd",children:"Space"})]})]})}function $e({label:t,value:e,unit:o,best:s}){return w.jsxs("div",{className:"nz-figure","data-best":s?"":void 0,children:[w.jsx("dt",{children:t}),w.jsxs("dd",{className:"mono",children:[e,o&&w.jsx("small",{children:o})]})]})}export{Gi as NazareGame,Gi as default};
