import{c as Oo,s as at,j as v,T as Tr,r as O,i as Rr,a as _r,b as Cr,H as $o,W as Pr,X as Lr,A as gi}from"./index-CXMZqVqf.js";import{m as vi,S as Er,c as Nr,C as nn,T as Dr,a as Fr,b as $s,Z as Wr,V as Ir}from"./TouchControls-BOsScU9i.js";import{q as bi,z as xi,R as Fo,af as Wo,ae as Hr,ac as Na,c as Y,al as Or,V as S,Q as go,E as Da,M as Te,a as St,d as nt,f as gt,b4 as qt,aa as Z,ba as rn,e as me,k as ee,bb as ln,g as zt,b as Tt,B as Ls,P as Io,aj as Fa,F as Rt,i as Ur,bc as Uo,b5 as yi,a$ as Wa,n as yt,b0 as Br,N as jr,H as Gr,bd as qr,C as Mi,S as ki,be as Vr,m as se,a4 as $r,a7 as Kr,a5 as Xr,bf as Zr,bg as Ia,D as Ht,an as Ho,G as ue,j as Re,a3 as Si,bh as Yr,b6 as zi,bi as hn,a9 as Ai,O as Qr,bj as Jr,h as ps,aK as t0,b8 as e0,$ as o0,b9 as s0}from"./three-DlRBOBqt.js";import"./react-BpaniaUk.js";/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const a0=[["path",{d:"M12 5v14",key:"s699le"}],["path",{d:"m19 12-7 7-7-7",key:"1idqje"}]],n0=Oo("arrow-down",a0);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const i0=[["path",{d:"m12 19-7-7 7-7",key:"1l729n"}],["path",{d:"M19 12H5",key:"x3x0zl"}]],Ti=Oo("arrow-left",i0);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const r0=[["path",{d:"M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973",key:"1cez44"}],["path",{d:"m13 12-3 5h4l-3 5",key:"1t22er"}]],l0=Oo("cloud-lightning",r0);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const h0=[["path",{d:"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8",key:"1357e3"}],["path",{d:"M3 3v5h5",key:"1xhq8a"}]],c0=Oo("rotate-ccw",h0);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const u0=[["path",{d:"M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z",key:"1qme2f"}],["circle",{cx:"12",cy:"12",r:"3",key:"1v7zrd"}]],d0=Oo("settings",u0),f0={lean:"hold W",leanOff:"let go of W",leanBack:"hold S",tuck:"hold Shift",pop:"press Shift"},p0={lean:"push the stick up",leanOff:"ease the stick back",leanBack:"pull the stick down",tuck:"hold Tuck In",pop:"tap Pump"},Ha=e=>e?p0:f0,ho=e=>e==="left"?"right":"left",xs={left:"←",right:"→"};function m0(e,t,o){const s=Ha(o),a=(i,n,r={})=>({text:i,tone:n,turn:null,lean:0,tuck:!1,from:null,...r});switch(e){case"crest":return a("Turn back down","hint",{turn:ho(t)});case"low":return a("Getting low, turn up","hint",{turn:t});case"far":return a(`Too far ahead: ${s.leanBack}`,"hint",{lean:-1});case"foam":return a(`Foam: ${s.lean}, stay mid-wave`,"danger",{lean:1,from:ho(t)});case"foamLow":return a(`Foam: ${s.lean}, stay mid-wave`,"danger",{turn:t,lean:1,from:ho(t)});case"lip":return a("Lip coming down, turn up","danger",{turn:t,from:"top"});case"roof":return a(`Duck: ${s.tuck}`,"danger",{tuck:!0,from:"top"});case"nose":return a(`Nose going under: ${s.leanOff}`,"danger",{from:"bottom"});case"land":return a("Point it down to land","danger",{turn:ho(t),from:"bottom"})}}const w0=e=>`Steer: ${xs[e]} up the wave, ${xs[ho(e)]} down it`,g0={whitewater:"Caught by the whitewater",closeout:"Shut inside the tube",lip:"Hit by the falling lip",falls:"Went over with the lip",pearl:"The nose went under",landing:"Landed with the nose up"};function v0(e){return e.outcome==="wipeout"?g0[e.cause??"whitewater"]:e.exit==="faded"?"The wave left you behind":e.exit==="kickout"?"Kicked out over the back":"Made it to the channel"}function b0(e,t){const o=Ha(t),s=xs[e.side],a=xs[ho(e.side)];switch(e.lesson){case"steer":return`The board slowly sinks if nobody steers it. On this side ${s} climbs the wave and ${a} runs down it.`;case"low":return`You ran out onto the flat water and lost your speed. Turn back up (${s}) before you reach the bottom.`;case"slow":return`The foam was faster than you. Drop low, turn hard back up (${s}), and ${o.lean} when it gets close.`;case"late":return`You did lean away, but the foam was already on you. Turn back up (${s}) sooner, while it is still behind you: the turn is where the speed comes from.`;case"crest":return`You kept climbing into the lip. Turn back down (${a}) as you get near the top.`;case"lip":return`You stayed right where the lip lands. Climb in behind it (${s}), or drop well below it.`;case"deep":return`You stayed in too long. When the foam gets close, ${o.lean} and head for the daylight.`;case"nose":return`Too much weight forward on a steep drop: ${o.leanOff} as soon as the nose dips.`;case"landing":return`You came down with the nose still pointing up. Steer down the wave (${a}) before you touch down.`;case"far":return`The power is close to the foam. When you get too far ahead of it, ${o.leanBack} or turn back toward it (${a}).`;case null:return e.bestBarrelSec>0?"Now mix it up: a new kind of turn is worth more than the same one again.":`Next, the barrel: stay halfway up, close to the foam, and ${o.tuck} when the lip comes over.`}}function x0({move:e,reason:t}){const o=e==="air"?"an air":"a floater";switch(t){case"slow":return`Too slow for ${o}`;case"flat":return`Climb steeper for ${o}`;case"soft":return e==="air"?"No lip to launch from here":"No lip to float over here";case"deep":return`The lip is already over: too late for ${o}`}}function y0(e){const t=Ha(e),o=[{keys:["Bottom turn"],action:"Run down low, then turn hard back up. This is where your speed comes from"},{keys:["Off the lip"],action:"Climb to the top and turn back down just before you get there"},{keys:["Cutback"],action:"Far ahead of the foam? Turn away from the wave leaning back, then come round again"},{keys:["Barrel"],action:`Stay halfway up, close to the foam. When the lip comes over, ${t.tuck}, then ${t.lean} to get out. It only counts if you come out`},{keys:["Floater"],action:`Where the lip is throwing, ${e?"push the stick up":"press W"} just as you reach it`},{keys:["Air"],action:`Just ahead of where the lip throws, climb fast, ${t.pop} at the top, and steer back down before you land`}];return{desktop:[{keys:["A","D","←","→"],action:"Steer: toward the wave to climb, away from it to run down. On the rope, pick your side"},{keys:["Space"],action:"Let go of the rope. After a ride, next wave"},{keys:["W","↑"],action:"Lean forward to outrun the foam. Let go if the nose dips"},{keys:["S","↓"],action:"Lean back to turn tighter, or to slow down and let the tube catch you"},{keys:["Shift"],action:"Press once with each turn up the wave to pump for speed. In the tube, hold to tuck in"},{keys:["C"],action:"Change camera"},{keys:["B"],action:"Open the quiver: three boards, three ways to ride the same wave"},{keys:["R"],action:"Skip to the next wave"},...e?[]:o],mobile:[{keys:["Stick ← →"],action:"Steer: toward the wave to climb, away from it to run down. On the rope, pick your side"},{keys:["Stick ↑ ↓"],action:"Up leans forward to outrun the foam, down leans back to turn tighter or slow down"},{keys:["Drop In"],action:"Let go of the rope"},{keys:["Pump"],action:"Tap with each turn up the wave for speed. In the tube, hold to tuck in"},{keys:["⚙"],action:"Board, wave size, sky and camera"},...e?o:[]],tip:"First wave? Do what the prompts say, when they say it. In between, stay halfway up the wave, just ahead of the foam."}}function Le(e){let t=e>>>0;return()=>{t=t+1831565813>>>0;let o=t;return o=Math.imul(o^o>>>15,o|1),o^=o+Math.imul(o^o>>>7,o|61),((o^o>>>14)>>>0)/4294967296}}function Sa(e,t){return Float32Array.from({length:e*e},t)}function M0(e,t,o,s){const a=Math.floor(o),i=Math.floor(s),n=o-a,r=s-i,l=n*n*n*(n*(n*6-15)+10),h=r*r*r*(r*(r*6-15)+10),c=(p,f)=>e[f%t*t+p%t]??0,u=c(a,i)*(1-l)+c(a+1,i)*l,d=c(a,i+1)*(1-l)+c(a+1,i+1)*l;return u*(1-h)+d*h}function cn(e,t,o,s){const a=new Float32Array(e*e);let i=1;for(let n=0;n<o;n+=1){const r=t*2**n,l=Sa(r,s);for(let h=0;h<e;h+=1)for(let c=0;c<e;c+=1){const u=h*e+c;a[u]=(a[u]??0)+i*M0(l,r,c/e*r,h/e*r)}i*=.52}return k0(a)}function un(e,t,o){const s=Sa(t,o),a=Sa(t,o),i=new Float32Array(e*e);for(let n=0;n<e;n+=1)for(let r=0;r<e;r+=1){const l=r/e*t,h=n/e*t;let c=81,u=81;for(let d=-1;d<=1;d+=1)for(let p=-1;p<=1;p+=1){const f=Math.floor(l)+p,m=Math.floor(h)+d,w=(m+t)%t*t+(f+t)%t,g=f+(s[w]??0)-l,b=m+(a[w]??0)-h,x=g*g+b*b;x<c?(u=c,c=x):x<u&&(u=x)}i[n*e+r]=1-Math.min((Math.sqrt(u)-Math.sqrt(c))*2.4,1)}return i}function k0(e){let t=1/0,o=-1/0;for(const s of e)t=Math.min(t,s),o=Math.max(o,s);return e.map(s=>(s-t)/(o-t))}const dn=new Map;function S0(e){const t=dn.get(e);if(t)return t;const o=Le(1911),s=cn(e,4,6,o),a=cn(e,10,5,o),i=un(e,12,o),n=un(e,27,o),r=new Uint8Array(e*e*4),l=e/64,h=c=>(c+e)%e;for(let c=0;c<e;c+=1)for(let u=0;u<e;u+=1){const d=c*e+u,p=(a[c*e+h(u+1)]??0)-(a[c*e+h(u-1)]??0),f=(a[h(c+1)*e+u]??0)-(a[h(c-1)*e+u]??0),m=(i[d]??0)*.62+(n[d]??0)*.38;r[d*4]=Math.round((s[d]??0)*255),r[d*4+1]=Math.round(Math.min(Math.max(.5+p*l,0),1)*255),r[d*4+2]=Math.round(Math.min(Math.max(.5+f*l,0),1)*255),r[d*4+3]=Math.round(m*255)}return dn.set(e,r),r}function z0(e,t){const o=S0(t),s=new bi(o,t,t,xi);return s.wrapS=Fo,s.wrapT=Fo,s.magFilter=Wo,s.minFilter=Hr,s.generateMipmaps=!0,s.anisotropy=e,s.needsUpdate=!0,s}const xt={gun:{id:"gun",size:`6'2"`,name:"Carbon Tow Gun",short:"Gun",role:"Balanced",blurb:"Down-the-line drive and a rail that holds. Goes anywhere on the wave.",stats:{drive:5,tube:3,carve:3},hull:{turn:1,roll:1,track:1,chatter:1,drag:1,drive:1,pop:1,bite:1,tube:0},shape:{length:1.88,beam:.226,wideAt:.56,tail:.46,nose:.45,swallow:0,rocker:1,fins:"thruster",tint:"#e4501e",tintDeep:"#9c2a0c",deck:"#e6e4de",hull:"#e4501e",stringer:"hairline"}},pin:{id:"pin",size:`6'6"`,name:"Canyon Tube Pin",short:"Pin",role:"Barrel",blurb:"Long, drawn and dead steady. Sits deep in the tube where the others get shaken out.",stats:{drive:4,tube:5,carve:2},hull:{turn:.93,roll:.92,track:1.06,chatter:.6,drag:.99,drive:.95,pop:.84,bite:.9,tube:.6},shape:{length:1.98,beam:.216,wideAt:.6,tail:.33,nose:.4,swallow:0,rocker:1.12,fins:"quad",tint:"#0f6f78",tintDeep:"#06343f",deck:"#d9e4e1",hull:"#0f6f78",stringer:"band"}},twin:{id:"twin",size:`5'10"`,name:"Praia Slab Twin",short:"Twin",role:"Carve & air",blurb:"Short, wide and loose. Turns on itself, hits the lip hard and flies off it.",stats:{drive:3,tube:2,carve:5},hull:{turn:1.12,roll:1.16,track:.96,chatter:1.1,drag:1.02,drive:1,pop:1.3,bite:1.18,tube:0},shape:{length:1.78,beam:.24,wideAt:.53,tail:.62,nose:.5,swallow:.075,rocker:.88,fins:"twin",tint:"#e2a91f",tintDeep:"#8f5b08",deck:"#eee6d2",hull:"#20262f",stringer:"rails"}}},Ri=["gun","pin","twin"],A0=e=>e==="gun"||e==="pin"||e==="twin",T0=.105;function fn(e,t,o,s){const a=Math.log(1-(o-s)/(1-s))/Math.log(1-t);return s+(1-s)*(1-(1-e)**a)}function Ke(e,t){const o=T0/e.length;if(t<=e.wideAt)return e.beam*fn(Math.max(t,0)/e.wideAt,o/e.wideAt,e.tail,e.swallow>0?.42:.07);const s=1-e.wideAt;return e.beam*fn(Math.max(1-t,0)/s,o/s,e.nose,.02)}const R0=new Te,pn=new S,mn=new go,_0=new Da,wn=new S;function P(e,t,o={}){const s=e.index?e.toNonIndexed():e.clone();e.dispose(),pn.set(...o.at??[0,0,0]),mn.setFromEuler(_0.set(...o.turn??[0,0,0])),wn.set(...o.scale??[1,1,1]),s.applyMatrix4(R0.compose(pn,mn,wn));for(const r of Object.keys(s.attributes))r!=="position"&&r!=="normal"&&s.deleteAttribute(r);const a=new St(t),i=s.getAttribute("position").count,n=new Float32Array(i*3);for(let r=0;r<i;r+=1)a.toArray(n,r*3);return s.setAttribute("color",new nt(n,3)),s}function ae(e){const t=vi(e,!1);if(!t)throw new Error("meshKit: parts do not share the same attributes");for(const o of e)o.dispose();return t}function ys(e,t,o=1){e.onBeforeCompile=s=>{s.uniforms.uZenith=t.uZenith,s.uniforms.uHorizon=t.uHorizon,s.uniforms.uSunColor=t.uSunColor,s.fragmentShader=s.fragmentShader.replace("#include <common>",`#include <common>
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSunColor;`).replace("#include <opaque_fragment>",`{
  float skyLength = length(vViewPosition);
  vec3 skyView = skyLength > 0.0001 ? vViewPosition / skyLength : vec3(0.0, 0.0, 1.0);
  float skyUp = 0.5 + 0.5 * dot(normal, mat3(viewMatrix) * vec3(0.0, 1.0, 0.0));
  float skyRim = 1.0 - clamp(dot(normal, skyView), 0.0, 1.0);
  skyRim *= skyRim * skyRim;
  vec3 skyGlow = mix(uHorizon, uZenith, 0.35) * 0.55 + dot(uSunColor, vec3(0.012)) + 0.04;
  outgoingLight += (diffuseColor.rgb * skyGlow * (0.3 + 0.3 * skyUp) + skyGlow * skyRim * (0.14 + 0.3 * skyUp)) * float(${o.toFixed(2)});
}
#include <opaque_fragment>`)},e.customProgramCacheKey=()=>`skyLit${o.toFixed(2)}`}function po(e){e.traverse(t=>{if(t instanceof Na&&t.dispose(),t instanceof Y||t instanceof Or){const{geometry:o,material:s}=t;o.dispose();for(const a of Array.isArray(s)?s:[s])a.dispose()}})}const Ye=22,C0=new S(0,1,0);function P0(e,t,o){let s=0;for(;s<e.length-2&&e[s+1][0]<t;)s+=1;const a=e[s],i=e[s+1],n=Z.smoothstep(t,a[0],i[0]);for(let r=0;r<3;r+=1)o[r]=a[r+1]+(i[r+1]-a[r+1])*n}class Po{constructor(t,o,s,a,i=.16){this.bend=i,this.rows=o,this.shape=new Float32Array((o+1)*3),this.spinePts=new Float32Array((o+1)*3),this.tangents=new Float32Array((o+1)*3),this.transported=new Float32Array((o+1)*3);const n=Ye+1,r=(o+1)*n,l=new Float32Array(r*2),h=[],c=[0,0,0];for(let d=0;d<=o;d+=1){P0(t,d/o,c),this.shape.set(c,d*3);for(let p=0;p<=Ye;p+=1){if(l[(d*n+p)*2]=s[0]+(s[2]-s[0])*p/Ye,l[(d*n+p)*2+1]=s[1]+(s[3]-s[1])*d/o,d===o||p===Ye)continue;const f=d*n+p;h.push(f,f+1,f+n,f+1,f+n+1,f+n)}}const u=new gt;this.position=new nt(new Float32Array(r*3),3).setUsage(qt),this.normal=new nt(new Float32Array(r*3),3).setUsage(qt),u.setAttribute("position",this.position),u.setAttribute("normal",this.normal),u.setAttribute("uv",new nt(l,2)),u.setIndex(h),this.mesh=new Y(u,a),this.mesh.castShadow=!0,this.mesh.receiveShadow=!0,this.mesh.frustumCulled=!1}mesh;position;normal;rows;shape;spinePts;tangents;transported;point=new S;ahead=new S;tangent=new S;prevTan=new S;side=new S;face=new S;endTarget=new S;rot=new go;spine(t,o,s,a,i,n){const r=a-this.bend,l=a+this.bend;if(i<=r)n.lerpVectors(t,o,i/a);else if(i>=l)n.lerpVectors(o,s,(i-a)/(1-a));else{const h=(i-r)/(l-r),c=r/a,u=(l-a)/(1-a),d=(1-h)*(1-h),p=2*h*(1-h),f=h*h;n.set(d*(t.x+(o.x-t.x)*c)+p*o.x+f*(o.x+(s.x-o.x)*u),d*(t.y+(o.y-t.y)*c)+p*o.y+f*(o.y+(s.y-o.y)*u),d*(t.z+(o.z-t.z)*c)+p*o.z+f*(o.z+(s.z-o.z)*u))}}set(t,o,s,a,i){const{point:n,ahead:r,tangent:l,prevTan:h,side:c,face:u,endTarget:d,rot:p,shape:f,spinePts:m,tangents:w,transported:g,rows:b}=this,x=t.distanceTo(o),k=Math.max(x+o.distanceTo(s),1e-5),A=Z.clamp(x/k,.2,.8);for(let _=0;_<=b;_+=1){const C=_/b;this.spine(t,o,s,A,C,n),this.spine(t,o,s,A,Math.min(C+.02,1),r),this.spine(t,o,s,A,Math.max(C-.02,0),l),l.subVectors(r,l),l.lengthSq()<1e-10?l.set(0,1,0):l.normalize(),m[_*3]=n.x,m[_*3+1]=n.y,m[_*3+2]=n.z,w[_*3]=l.x,w[_*3+1]=l.y,w[_*3+2]=l.z,_===0?(u.copy(a).addScaledVector(l,-a.dot(l)),u.lengthSq()<1e-8&&(u.set(0,0,1).addScaledVector(l,-l.z),u.lengthSq()<1e-8&&u.set(1,0,0).addScaledVector(l,-l.x)),u.normalize()):(p.setFromUnitVectors(h,l),u.applyQuaternion(p),u.addScaledVector(l,-u.dot(l)),u.lengthSq()>1e-10&&u.normalize()),h.copy(l),g[_*3]=u.x,g[_*3+1]=u.y,g[_*3+2]=u.z}d.copy(i).addScaledVector(h,-i.dot(h));let T=0;if(d.lengthSq()>1e-8){d.normalize(),c.crossVectors(h,u);const _=Z.clamp(u.dot(d),-1,1),C=c.dot(d);T=Z.clamp(Math.atan2(C,_),-.62,.62)}const E=this.position.array,N=this.normal.array;let W=0;for(let _=0;_<=b;_+=1){const C=_/b;if(n.set(m[_*3],m[_*3+1],m[_*3+2]),l.set(w[_*3],w[_*3+1],w[_*3+2]),u.set(g[_*3],g[_*3+1],g[_*3+2]),c.crossVectors(l,u),Math.abs(T)>1e-4){const it=T*Z.smoothstep(C,.08,.92),rt=Math.cos(it),K=Math.sin(it),tt=u.x*rt+c.x*K,lt=u.y*rt+c.y*K,ht=u.z*rt+c.z*K;u.set(tt,lt,ht).normalize(),c.crossVectors(l,u)}const F=f[_*3],H=f[_*3+1],D=f[_*3+2],I=Math.max(_-1,0),st=Math.min(_+1,b),et=(f[st*3]-f[I*3])*b/Math.max((st-I)*k,1e-5);for(let it=0;it<=Ye;it+=1){const rt=it/Ye*Math.PI*2+Math.PI,K=Math.sin(rt),tt=Math.cos(rt),lt=tt>0?H:D;E[W]=n.x+c.x*K*F+u.x*tt*lt,E[W+1]=n.y+c.y*K*F+u.y*tt*lt,E[W+2]=n.z+c.z*K*F+u.z*tt*lt;const ht=K/Math.max(F,.001),Wt=tt/Math.max(lt,.001),Ct=1/Math.max(Math.hypot(ht,Wt),1e-5),Ot=c.x*ht*Ct+u.x*Wt*Ct-l.x*et,Vt=c.y*ht*Ct+u.y*Wt*Ct-l.y*et,ot=c.z*ht*Ct+u.z*Wt*Ct-l.z*et,Ut=1/Math.max(Math.hypot(Ot,Vt,ot),1e-5);N[W]=Ot*Ut,N[W+1]=Vt*Ut,N[W+2]=ot*Ut,W+=3}}this.position.needsUpdate=!0,this.normal.needsUpdate=!0}}const _i=[[0,.02,.02,.02],[.03,.08,.076,.104],[.09,.096,.094,.132],[.17,.098,.104,.112],[.28,.088,.1,.084],[.41,.068,.079,.062],[.47,.062,.079,.055],[.53,.06,.07,.056],[.6,.061,.055,.076],[.69,.064,.054,.086],[.79,.053,.049,.066],[.9,.041,.042,.046],[1,.042,.045,.049]],Ci=[[0,.02,.02,.02],[.04,.05,.052,.052],[.13,.064,.063,.062],[.27,.055,.061,.058],[.42,.044,.046,.05],[.5,.043,.041,.046],[.59,.05,.046,.045],[.76,.038,.036,.035],[.93,.028,.023,.023],[1,.03,.023,.023]],Pi=[[0,.02,.02,.02],[.04,.096,.082,.08],[.11,.146,.105,.11],[.22,.155,.105,.114],[.4,.136,.099,.099],[.58,.156,.116,.108],[.74,.184,.128,.12],[.86,.176,.106,.11],[.94,.106,.075,.08],[1,.062,.062,.062]],Li=[[0,.143,.107,.112],[.08,.157,.118,.12],[.32,.152,.117,.116],[.62,.177,.129,.127],[.84,.182,.123,.125],[.94,.152,.099,.109],[1,.114,.084,.094]];function co(e,t){const o=[],s=[],a=[],i=new St;for(const{at:c,wide:u,tall:d,color:p,square:f=1}of e){i.set(p);for(let m=0;m<t;m+=1){const w=m/t*Math.PI*2,g=Math.cos(w),b=Math.sin(w);o.push(c[0],c[1]+Math.sign(b)*Math.abs(b)**f*d,c[2]+Math.sign(g)*Math.abs(g)**f*u),s.push(i.r,i.g,i.b)}}const n=e.length-1;for(let c=0;c<n;c+=1)for(let u=0;u<t;u+=1){const d=c*t+u,p=c*t+(u+1)%t;a.push(d,d+t,p,p,d+t,p+t)}for(const[c,u]of[[0,!1],[n,!0]]){const{at:d,color:p}=e[c],f=o.length/3;o.push(...d),i.set(p),s.push(i.r,i.g,i.b);for(let m=0;m<t;m+=1){const w=c*t+m,g=c*t+(m+1)%t;u?a.push(f,g,w):a.push(f,w,g)}}const r=new gt;r.setAttribute("position",new Rt(o,3)),r.setAttribute("color",new Rt(s,3)),r.setIndex(a),r.computeVertexNormals();const l=r.toNonIndexed();r.dispose();const h=l.getAttribute("color");for(let c=0;c<n*t*6;c+=1)i.set(e[Math.floor(c/(t*6))].color),h.setXYZ(c,i.r,i.g,i.b);return l}function Be(e,t){const o=new Te().compose(new S(...t.at??[0,0,0]),new go().setFromEuler(new Da(...t.turn??[0,0,0])),new S(...t.scale??[1,1,1]));return e.applyMatrix4(o)}const za="#b18469",gn="#14181d",Me="#1b2027",Ko=[[-.012,.012,.05,0],[-.004,.033,.076,.012],[.01,.045,.087,.032],[.026,.053,.086,.05],[.04,.0585,.0885,.062],[.052,.0625,.0855,.07],[.072,.0675,.0865,.079],[.098,.0725,.0875,.089],[.12,.0735,.083,.095],[.142,.0745,.0895,.098],[.172,.0735,.087,.099],[.202,.065,.072,.089],[.224,.046,.05,.064],[.237,.016,.018,.024]];function Ks(e,t,o,s){let a=0;for(;a<Ko.length-2&&Ko[a+1][0]<t;)a+=1;const i=Ko[a],n=Ko[a+1],r=Z.smoothstep(t,i[0],n[0]),l=u=>i[u]+(n[u]-i[u])*r+o,h=Math.sin(e),c=Math.cos(e);return s.set(Math.sign(h)*Math.abs(h)**.86*l(1),t,Math.sign(c)*Math.abs(c)**.9*(c>0?l(2):l(3)))}function Oe(e,t,o){const s=new Io(1,1,e,t),a=s.getAttribute("position"),i=new S;for(let n=0;n<a.count;n+=1)o(a.getX(n)+.5,.5-a.getY(n),i),a.setXYZ(n,i.x,i.y,i.z);return s.computeVertexNormals(),s}function Xs(e){const t=Z.clamp((e-.004)/.156,0,1);return .2+.78*Math.sin(Math.PI*Math.min(.18+.72*t,1))**.7}const L0=.128,Xo={wide:.095,tall:.127,front:.113,back:.121},Zo=2.45,Zs=1.22;function Lo(e,t,o,s){const a=Math.sin(e),i=Math.cos(e)*Math.cos(t),n=Math.cos(e)*Math.sin(t),r=n>0?Xo.front:Xo.back,l=(Math.abs(a/Xo.wide)**Zo+Math.abs(i/Xo.tall)**Zo+Math.abs(n/r)**Zo)**(-1/Zo);return s.set(a*l,i*l,n*l).multiplyScalar(o)}const ms=e=>1.2+.5*Z.smoothstep(Math.abs(e),.5,1.15),Aa=e=>-1.98+.12*Z.smoothstep(Math.abs(e),.3,1.1);function Ys(e,t,o,s,a=1){return P(Oe(s,26,(i,n,r)=>{const l=e+(t-e)*i;return Lo(l,Aa(l)+(ms(l)-Aa(l))*n,a,r)}),o)}function Ei(){return Be(Oe(24,8,(e,t,o)=>{const s=(e-.5)*2*1.32,a=Math.abs(e-.5)*2,n=.052+(-.034-.016*Math.exp(-(((a-.42)/.26)**2))+.03*a**4-.052)*t,r=1+.02*Math.sin(Math.PI*t);return o.set(Math.sin(s)*.0975*r,n,.004+Math.cos(s)*.1185*r-.016*t*t)}),Ni)}const Ni={at:[0,L0,0],turn:[-.05,0,0]};function Di(e,t){const o=new S,s=Oe(18,26,(h,c,u)=>{const d=.165-.175*c;Ks((h-.5)*2.2*Xs(d),d,0,u);const p=Math.abs(u.x);return u.z+=.004*Math.exp(-(((p-.044)/.016)**2)-((d-.088)/.014)**2),u.z-=.005*Math.exp(-(((p-.05)/.016)**2)-((d-.052)/.018)**2),u.z+=.0045*Math.exp(-((u.x/.02)**2)-((d-.008)/.01)**2),u}),a=Oe(40,26,(h,c,u)=>{const d=.19-.196*c,p=Xs(d);return Ks(p+(Math.PI*2-2*p)*h,d,.0055,u)}),i=new rn([-1,1].flatMap(h=>Array.from({length:12},(c,u)=>{const d=h<0?.15-u/12*.15:u/12*.15;return Ks(h*Xs(d),d,.0035,new S)})),!0),n=new rn([1,-1].flatMap(h=>Array.from({length:15},(c,u)=>{const d=h*(Zs-2*Zs*u/14);return Lo(d,h>0?ms(d):Aa(d),1.004,new S)})),!0),r=(h,c)=>{Lo(h,c,.99,o);const u=new Fa;return u.position.copy(o),u.up.set(0,0,1),u.lookAt(o.clone().multiplyScalar(2)),u.scale.set(.62,1,.3),u.updateMatrix(),new zt(.0095,.026,4,10).applyMatrix4(u.matrix)},l=[Ys(-.21,.21,t,8),...[-1,1].flatMap(h=>{const c=(u,d,p,f,m)=>h>0?Ys(u,d,p,f,m):Ys(-d,-u,p,f,m);return[c(.21,.25,Me,1),c(.25,.86,e,12),c(.86,Zs,Me,8),P(r(h*.5,.62),Me),P(r(h*.5,-.1),Me),P(r(h*.5,-.82),Me),P(new me(.043,18,12),Me,{at:[h*.083,-.022,-.004],scale:[.36,1.18,.98]}),P(new ee(.017,.0035,6,18),"#39414c",{at:[h*.0985,-.02,-.004],turn:[0,Math.PI/2,0],scale:[1,1,1]})]}),P(new ln(n,72,.0052,7,!0),Me),P(Oe(20,3,(h,c,u)=>{const d=(.5-h)*1.5;return Lo(d,ms(d)-.03,1.003,u),u.z+=.027*(1-c)*Math.cos(d*1.35),u.y-=.004*(1-c),u}),Me),P(Oe(20,3,(h,c,u)=>{const d=(h-.5)*1.5;return Lo(d,ms(d)-.03,1.003,u),u.z+=.027*(1-c)*Math.cos(d*1.35),u.y-=.004*(1-c)+.005,u}),"#0d1014")].map(h=>Be(h,Ni));return ae([P(s,za),P(Oe(10,12,(h,c,u)=>{const d=(h-.5)*Math.PI,p=Z.smoothstep(c,.82,1),f=.0062+.0088*Z.smoothstep(c,.35,.85)-.004*p,m=(.0035+.0215*Math.min(c/.82,1)**1.25)*(1-.85*p);return u.set(Math.sin(d)*f,.122-.05*c,.0815+Math.cos(d)**.8*m)}),za),P(new zt(.0014,.032,3,8),"#6e4236",{at:[0,.0452,.0876],turn:[0,0,Math.PI/2],scale:[1,1,1.2]}),P(new me(.0125,14,8),"#a06c5b",{at:[0,.0405,.0835],scale:[1.15,.3,.46]}),P(new me(.0125,14,8),"#a87661",{at:[0,.0493,.0835],scale:[1.2,.26,.42]}),P(a,gn),P(new ln(i,60,.0036,6,!0),"#232a33"),P(new Tt(.056,.074,.12,24),gn,{at:[0,-.024,-.01],turn:[.1,0,0]}),...[-1,1].map(h=>P(new zt(.0052,.082,3,8),"#2b323c",{at:[h*.0585,.044,.044],turn:[.55,0,h*-.3],scale:[.6,1,1.5]})),P(new ee(.047,.005,6,18,Math.PI),"#2b323c",{at:[0,.006,.05],turn:[Math.PI/2+.25,0,0],scale:[1,.86,1.5]}),...l])}function Fi(e,t){const o=co([{at:[0,0,0],wide:.029,tall:.021,color:e,square:.85},{at:[.022,0,0],wide:.035,tall:.019,color:e,square:.82},{at:[.056,0,.002],wide:.04,tall:.016,color:e,square:.8},{at:[.088,0,.004],wide:.038,tall:.013,color:e,square:.82}],14),a=[Be(o,{turn:[0,0,Math.PI/2]}),P(new zt(.009,.032,4,8),e,{at:[.036,.048,.012],turn:[.24,0,-.46],scale:[.95,1,.88]}),P(new zt(.0072,.02,4,8),e,{at:[.051,.074,.02],turn:[.4,0,-.25],scale:[.9,1,.85]})],i=[[.024,.033,.018],[.0085,.039,.006],[-.0075,.036,-.008],[-.022,.027,-.022]];for(const[n,r,l]of i){const h=t*.52,c=n+Math.sin(-l)*-r*.25;a.push(P(new zt(.0072,r*.78,4,8),e,{at:[c,.088+r/2*Math.cos(h),.004+r/2*Math.sin(h)],turn:[h,0,-l],scale:[.95,1,.86]}));const u=.09+r*Math.cos(h),d=.004+r*Math.sin(h);a.push(P(new zt(.0058,r*.68,4,8),e,{at:[c+l*r*.35,u+r/2*Math.cos(t*1.35),d+r/2*Math.sin(t*1.35)],turn:[t*1.35,0,-l],scale:[.92,1,.84]}))}return ae(a)}function Wi(e,t,o){const s=co([{at:[-.074,.036,0],wide:.02,tall:.024,color:e},{at:[-.062,.042,0],wide:.034,tall:.041,color:e},{at:[-.03,.052,0],wide:.039,tall:.052,color:e},{at:[.01,.052,0],wide:.04,tall:.051,color:e},{at:[.055,.038,0],wide:.043,tall:.036,color:e},{at:[.11,.028,.003],wide:.05,tall:.026,color:e},{at:[.152,.023,.005],wide:.047,tall:.021,color:e},{at:[.178,.02,.006],wide:.034,tall:.016,color:e},{at:[.187,.018,.006],wide:.014,tall:.009,color:e}],16);return Be(ae([s,P(new Tt(.0445,.043,.07,18),e,{at:[-.018,.09,0]}),P(new ee(.049,.006,6,20,Math.PI),"#2d3642",{at:[.018,.05,0],turn:[Math.PI/2+1.05,0,-Math.PI/2],scale:[1,.92,2]}),...o?[P(new Tt(.0485,.0475,.04,20,1,!0),"#20262e",{at:[-.018,.108,0]}),P(new Tt(.0495,.049,.013,20,1,!0),o,{at:[-.018,.108,0]}),P(new Ls(.03,.022,.017),"#14181e",{at:[-.073,.106,0]}),P(new me(.0085,10,8),"#aeb8c2",{at:[-.09,.106,0]})]:[],P(new zt(.043,.15,3,14),t,{at:[.055,.008,.002],turn:[0,0,Math.PI/2],scale:[1,1,1.04]}).scale(1,.24,1)]),{turn:[0,-Math.PI/2,0]})}function Yo(e,t,o,s,a,i){const n=new Ur,r=new Po(e,18,[0,0,1,1],n);return r.set(t,o,s,a,a),n.dispose(),P(r.mesh.geometry,i)}function Qs(e,t,o){Yt.copy(t).normalize(),Qe.copy(o).addScaledVector(Yt,-o.dot(Yt)),Qe.lengthSq()<1e-8&&Qe.copy(Math.abs(Yt.y)<.9?C0:E0).addScaledVector(Yt,-(Math.abs(Yt.y)<.9?Yt.y:Yt.x)),Qe.normalize(),vn.crossVectors(Yt,Qe),e.quaternion.setFromRotationMatrix(N0.makeBasis(vn,Yt,Qe))}const E0=new S(1,0,0),vn=new S,Yt=new S,Qe=new S,N0=new Te,D0=.02,Es=xt.gun.shape,Bo=e=>D0-e.length/2,jo=(e,t)=>Z.clamp((t-Bo(e))/e.length,0,1);function Ns(e,t){return e.rocker*(.19*Math.max((t-.5)/.5,0)**2.4+.052*Math.max((.35-t)/.35,0)**2)}function Ds(e){return .036*Math.min(1,(Math.max(e,0)/.2)**.6*.72+.28)*Math.min(1,((1-e)/.34)**.7*.8+.2)}const F0=(e,t,o)=>e.swallow*(1-Math.abs(o))*Math.max(1-t/.1,0)**1.4;function Ro(e,t,o,s){const a=Math.cos(o),i=Math.sin(o),n=Math.max(Ke(e,t),.003),r=Ds(t),l=Math.sign(a)*Math.abs(a)**.62,h=i>=0?i**.85*r:-((-i)**.55)*r*.72+.005*(1-l*l)*Math.sin(Math.PI*t);return s.set(Bo(e)+e.length*t+F0(e,t,l),.04+Ns(e,t)+h,l*n)}const Ii=.25;function W0(e=Es){const s=[],a=[],i=[],n=[],r=new S,l=new S,h=new S,c=new S,u=new S;for(const p of[!0,!1]){const f=p?0:Math.PI,m=s.length/3;for(let w=0;w<=60;w+=1){const g=.5-.5*Math.cos(Math.PI*w/60);for(let b=0;b<=28;b+=1){const x=f+Math.PI*b/28;if(Ro(e,g,x,r),c.subVectors(Ro(e,Math.min(g+.004,1),x,l),Ro(e,Math.max(g-.004,0),x,h)),u.subVectors(Ro(e,g,x+.03,l),Ro(e,g,x-.03,h)),c.cross(u),c.lengthSq()<1e-16&&c.set(w===0?-1:1,0,0),c.normalize(),c.y*Math.sin(x)+c.z*Math.cos(x)<0&&c.negate(),s.push(r.x,r.y,r.z),a.push(c.x,c.y,c.z),i.push(g,(p?.75:.25)+r.z/Ii*.25),w===60||b===28)continue;const A=m+w*29+b;n.push(A,A+28+1,A+1,A+1,A+28+1,A+28+2)}}}const d=new gt;return d.setAttribute("position",new Rt(s,3)),d.setAttribute("normal",new Rt(a,3)),d.setAttribute("uv",new Rt(i,2)),d.setIndex(n),d}function No(e,t=Es){const o=jo(t,e);return .04+Ns(t,o)+Ds(o)}function ws(e,t,o){const s=jo(e,t),a=Math.min(Math.abs(o)/Math.max(Ke(e,s),.003),1)**(1/.62);return .04+Ns(e,s)+Math.sqrt(1-a*a)**.85*Ds(s)}function Hi(e=Es){const t=Bo(e)+.1+e.swallow;return[t,No(t,e),0]}function bn(e,t,o,s,a){const i=new Wa;i.moveTo(.068,0),i.bezierCurveTo(.044,-.046,.004,-.105,-.066,-.138),i.bezierCurveTo(-.044,-.09,-.044,-.036,-.048,0),i.closePath();const n=new Br(i,{depth:.002,bevelEnabled:!0,bevelThickness:.0035,bevelSize:.0035,bevelSegments:2,curveSegments:10});n.translate(0,0,-.001);const r=jo(e,t);return P(n,"#141920",{at:[t,.04+Ns(e,r)-Ds(r)*.55,o],turn:[o*-.9,a,0],scale:[s,s,1.15]})}function I0(e){const t=Bo(e),o=(a,i)=>Ke(e,a/e.length)*i,s=(a,i,n,r)=>[-1,1].map(l=>bn(e,t+a,l*o(a,i),n,l*-r));return e.fins==="twin"?s(.3,.7,1.12,.05):e.fins==="quad"?[...s(.36,.72,.86,.06),...s(.19,.56,.74,.03)]:[...s(.36,.72,.88,.06),bn(e,t+.18,0,.94,0)]}function xn(e,t){const i=[[-.031,0],[-.029,.007],[-.02,.0115],[0,.013],[.02,.0115],[.029,.007],[.031,0],[.02,-.002],[-.02,-.002]],n=c=>{const u=Math.PI*c,d=Math.cos(u),p=Math.sin(u);return{x:-.094*Math.sign(d)*Math.abs(d)**.8,y:.098*p**.72,nx:-d,ny:.35+p,z:0}},r=[[0,1,"#4d5866"],[1,5,"#1d232b"],[5,6,"#4d5866"],[6,9,"#12161b"]],l=(c,u)=>{const d=n(c),[p,f]=i[u%i.length],m=Math.hypot(d.nx,d.ny),w=.62+.38*Math.sin(Math.PI*c)**.5;return[t+d.x+d.nx/m*f,ws(e,t+d.x,p)+d.y-.006+d.ny/m*f,p*w]},h=r.map(([c,u,d])=>{const p=[],f=[],m=u-c+1;for(let g=0;g<=22;g+=1)for(let b=c;b<=u;b+=1){if(p.push(...l(g/22,b)),g===22||b===u)continue;const x=g*m+(b-c);f.push(x,x+1,x+m,x+1,x+m+1,x+m)}const w=new gt;return w.setAttribute("position",new Rt(p,3)),w.setIndex(f),w.computeVertexNormals(),P(w,d)});for(const c of[-1,1]){const u=t+c*.098;h.push(P(new Ls(.03,.008,.044),"#0d1014",{at:[u,ws(e,u,0)+.004,0]}));for(const d of[-.013,.013])h.push(P(new Tt(.0042,.0042,.004,8),"#8d97a3",{at:[u+c*.004,ws(e,u,d)+.0095,d]}))}return h}function yn(e,t,o,s){const a=Math.max(Math.round((o-t)/.021),2),i=14,n=l=>Math.min(s,Ke(e,jo(e,l))-.045)*(1-.16*Math.abs(2*(l-t)/(o-t)-1)**5),r=[];for(const[l,h]of[["#262d36",0],["#14181e",1]]){const c=[],u=[];for(let p=0;p<a;p+=1){const f=(o-t)/a,m=t+f*(p+(h?.74:0)),w=t+f*(p+(h?1:.74)),g=c.length/3;for(const b of[m,w])for(let x=0;x<=i;x+=1){const k=(2*x/i-1)*n(b),A=x===0||x===i?8e-4:h?.0042:.0075;c.push(b,ws(e,b,k)+A,k)}for(let b=0;b<i;b+=1){const x=g+b,k=x+i+1;u.push(x,x+1,k,x+1,k+1,k)}}const d=new gt;d.setAttribute("position",new Rt(c,3)),d.setIndex(u),d.computeVertexNormals(),r.push(P(d,l))}return r}function H0(e,t,o=Es){const s=Math.max(t-.24,Bo(o)+.17+o.swallow),a=Hi(o);return ae([...yn(o,s+.02,t+.16,.15),...yn(o,e-.17,e+.17,.15),P(new Tt(.026,.026,2*Math.min(Ke(o,jo(o,s))-.05,.13),3),"#14181e",{at:[s,No(s,o)+.007,0],turn:[Math.PI/2,0,.35],scale:[1.15,1,.8]}),...xn(o,e),...xn(o,t),...I0(o),P(new Tt(.017,.017,.006,16),"#0d1015",{at:[a[0],a[1]+.001,0]}),P(new ee(.0085,.0028,6,12,Math.PI),"#aeb8c2",{at:[a[0],a[1]+.003,0]})])}const Qo=[[-1.62,.9,.12,.44],[-1.5,.97,.08,.46],[-1,1.02,.05,.47],[-.4,1.03,.04,.49],[.2,1,.05,.53],[.7,.9,.09,.6],[1.1,.73,.17,.67],[1.42,.5,.29,.74],[1.66,.25,.43,.79],[1.78,.05,.58,.8]],_o=[[0,0,"#10141a"],[.17,.16,"#14181f"],[.4,.34,"#181d25"],[.43,.42,"#0f1218"],[.545,.56,"#1c212b"],[.555,.66,"#7e1e24"],[.52,.86,"#1c222c"],[.44,1,"#252c36"],[.33,1.02,"#161b22"],[.31,.72,"#161b22"],[0,.72,"#14181f"]];function O0(){const e=(r,[l,h],c)=>[r[0],r[2]+(r[3]-r[2])*h,c*l*r[1]],t=[],o=Qo.map(r=>new Uo(...r)),s=[];for(let r=0;r<o.length-1;r+=1)for(let l=0;l<4;l+=1){const h=l/4,[c,u,d,p]=[o[Math.max(r-1,0)],o[r],o[r+1],o[Math.min(r+2,o.length-1)]],f=["x","y","z","w"].map(m=>{const[w,g,b,x]=[c[m],u[m],d[m],p[m]];return g+.5*h*(b-w+h*(2*w-5*g+4*b-x+h*(3*(g-b)+x-w)))});s.push(f)}s.push([...Qo[Qo.length-1]]);for(const r of[-1,1])for(let l=0;l<_o.length-1;l+=1){const h=_o[l],c=_o[l+1],u=[],d=[];s.forEach((f,m)=>{if(u.push(...e(f,[h[0],h[1]],r),...e(f,[c[0],c[1]],r)),m===s.length-1)return;const w=m*2;r>0?d.push(w,w+2,w+1,w+1,w+2,w+3):d.push(w,w+1,w+2,w+1,w+3,w+2)});const p=new gt;p.setAttribute("position",new Rt(u,3)),p.setIndex(d),p.computeVertexNormals(),t.push(P(p,c[2]))}const a=Qo[0],i=[..._o.slice(0,9).map(([r,l])=>e(a,[r,l],1)),..._o.slice(1,9).reverse().map(([r,l])=>e(a,[r,l],-1))],n=new yi(new Wa(i.map(([,r,l])=>new yt(l,r))));return t.push(P(n,"#171c24",{at:[a[0],0,0],turn:[0,-Math.PI/2,0]})),t}function U0(){const e=(r,l,h)=>new S(r,l,h),t=e(1,.1,0),o="#171c24",s=e(-.5,1,0),a=e(-.45,1.27,0),i=e(-.24,1.54,0),n=[Yo(Pi,s,a,i,t,o),Yo(Li,e(-.485,1.13,0),e(-.43,1.31,0),e(-.262,1.51,0),t,"#d9c22c"),P(new ee(.172,.013,6,28),"#1c222b",{at:[-.42,1.31,0],turn:[Math.PI/2,.42,0],scale:[.84,1.05,1]}),...[Di("#e6c829","#1c2229"),P(Ei(),"#0b0f14")].map(r=>Be(r,{at:[-.19,1.57,0],turn:[0,Math.PI/2,0]}))];for(const r of[-1,1]){const l=e(-.12,.98,r*.3),h=e(-.26,.56,r*.37);n.push(Yo(_i,e(-.5,.98,r*.1),l,h,e(1,.5,r*.3),o)),n.push(Be(Wi("#101318","#252b34"),{at:[-.25,.46,r*.37],turn:[0,Math.PI/2,0]}));const c=e(.16,1.27,r*.35);n.push(Yo(Ci,e(-.3,1.47,r*.19),e(-.12,1.25,r*.36),c,e(.3,1,0),o)),n.push(Be(Fi("#14181f",1.05),{at:[.17,1.275,r*.35],turn:[0,0,-Math.PI/2-.1]}))}return n}function B0(){const e="#b3261f",t="#13171e",o="#1e242e",s="#2e3540",a="#6c7682",i="#2c323b",n=(h,c,u,d,p)=>P(new Ls(h,c,u),d,p),r=(h,c,u,d)=>P(new zt(h,c,4,10),u,d),l=[...O0(),co([{at:[1.74,.79,0],wide:.03,tall:.02,color:t,square:.8},{at:[1.55,.79,0],wide:.13,tall:.06,color:o,square:.8},{at:[1.25,.79,0],wide:.25,tall:.13,color:o,square:.8},{at:[.9,.79,0],wide:.32,tall:.23,color:o,square:.8},{at:[.62,.8,0],wide:.31,tall:.31,color:t,square:.8},{at:[.42,.8,0],wide:.26,tall:.36,color:s,square:.85},{at:[.26,.76,0],wide:.2,tall:.33,color:t,square:.9},{at:[.16,.7,0],wide:.17,tall:.24,color:t,square:.9}],22),co([{at:[.74,1.08,0],wide:.13,tall:.02,color:"#10141a"},{at:[.6,1.17,0],wide:.19,tall:.05,color:"#10141a"},{at:[.48,1.21,0],wide:.17,tall:.05,color:"#10141a"},{at:[.42,1.19,0],wide:.1,tall:.02,color:"#10141a"}],18),n(.02,.07,.16,"#283642",{at:[.41,1.2,0],turn:[0,0,.5]}),co([{at:[-1.4,.68,0],wide:.13,tall:.1,color:t,square:.75},{at:[-1.3,.73,0],wide:.19,tall:.19,color:t,square:.75},{at:[-.96,.75,0],wide:.21,tall:.21,color:t,square:.75},{at:[-.8,.74,0],wide:.2,tall:.18,color:e,square:.75},{at:[-.74,.72,0],wide:.2,tall:.15,color:o,square:.75},{at:[-.4,.71,0],wide:.18,tall:.16,color:o,square:.75},{at:[-.05,.73,0],wide:.15,tall:.19,color:o,square:.75},{at:[.22,.76,0],wide:.13,tall:.24,color:t,square:.8}],20),r(.045,.24,t,{at:[.32,1.14,0],turn:[0,0,.55]}),...[-1,1].flatMap(h=>[r(.02,.22,s,{at:[.26,1.27,h*.14],turn:[h*1.35,0,.15]}),r(.029,.12,t,{at:[.22,1.28,h*.35],turn:[h*1.52,h*.18,0]}),r(.014,.12,t,{at:[.72,1.04,h*.33],turn:[h*.9,0,0]}),P(new me(.072,14,10),o,{at:[.72,1.1,h*.42],scale:[.55,.7,1.15]}),P(new me(.052,12,8),"#4a5866",{at:[1.34,.83,h*.17],turn:[0,h*-.5,.3],scale:[1.4,.38,.55]}),n(.34,.05,.02,t,{at:[.72,.9,h*.325],turn:[0,h*-.06,.25]}),n(.95,.045,.012,e,{at:[-.68,.36,h*.565],turn:[h*.1,0,.02]}),n(1.5,.03,.17,"#1a1f27",{at:[-.6,.38,h*.24]})]),P(new Tt(.1,.075,.22,16,1,!0),a,{at:[-1.7,.18,0],turn:[0,0,Math.PI/2]}),n(.3,.05,.75,t,{at:[-1.62,.42,0]}),P(new ee(.17,.02,8,18,Math.PI),a,{at:[-1.42,.8,0],turn:[0,Math.PI/2,0]}),r(.028,.56,a,{at:[-1.54,.82,0]}),P(new ee(.055,.014,6,14),a,{at:[-1.54,1.12,0],turn:[0,Math.PI/2,0]}),co([{at:[-1.68,.26,0],wide:.26,tall:.04,color:t,square:.5},{at:[-1.78,.27,0],wide:.4,tall:.062,color:i,square:.5},{at:[-2,.27,0],wide:.46,tall:.066,color:i,square:.5},{at:[-2.9,.28,0],wide:.46,tall:.066,color:i,square:.5},{at:[-3.06,.29,0],wide:.42,tall:.06,color:e,square:.5},{at:[-3.12,.3,0],wide:.34,tall:.03,color:t,square:.5}],24),...[-1,1].flatMap(h=>[r(.085,1.18,t,{at:[-2.4,.33,h*.46],turn:[0,0,Math.PI/2]}),...[-2.8,-2.45,-2.1].map(c=>P(new ee(.072,.014,6,12,Math.PI),s,{at:[c,.4,h*.46]}))]),...[-2.75,-2.45,-2.15].map(h=>n(.035,.012,.76,"#1a1f27",{at:[h,.34,0]})),...U0()];return ae(l)}const Jo={leg:[.004,.504,.496,.996],arm:[.504,.504,.996,.996],trunk:[.004,.004,.496,.496],vest:[.504,.004,.996,.496]};function Oa(e,t,o,s){const a=document.createElement("canvas");a.width=e,a.height=t;const i=a.getContext("2d");if(!i)throw new Error("gear: 2D canvas is unavailable");o(i);const n=new Mi(a);return n.colorSpace=ki,n.anisotropy=s,n}const Js="#1a2028",ta="#2a333f",Mn="#3b4757",kn="rgba(104, 122, 143, 0.62)",j0="rgba(8, 10, 14, 0.6)",Sn="#e4501e",G0="#b5360f",ea="#ece7dc",gs=[-1,1].flatMap(e=>[[[.5+e*.2,1],[.5+e*.19,.74],[.5+e*.135,.63],[.5+e*.125,.39],[.5+e*.17,.27],[.5+e*.16,.07]],[[.5+e*.31,1],[.5+e*.325,.72],[.5+e*.3,.48],[.5+e*.33,.3],[.5+e*.31,.07]]]),Oi=[[[.24,.52],[.22,.3],[.25,.06]],[[.76,.52],[.78,.3],[.75,.06]],[[.24,.36],[.5,.31],[.76,.36]]],Ui=[...[.19,.31,.69,.81].map(e=>[[e,0],[e,1]]),[[0,.2],[1,.2]]],Ft={x:.5,y:.505,wide:.118,tall:.115},Ta=9;function fo(e,t,o,s,a){e.strokeStyle=s,e.lineWidth=a,e.lineJoin="round",e.beginPath(),t.forEach(([i,n],r)=>r?e.lineTo(i*o,n*o):e.moveTo(i*o,n*o)),e.stroke()}function Bi(e,t,o){const s={leg:[0,0],arm:[t,0],trunk:[0,t],vest:[t,t]};for(const a of["leg","arm","trunk","vest"]){const[i,n]=s[a];e.save(),e.beginPath(),e.rect(i,n,t,t),e.clip(),e.translate(i,n),o[a](),e.restore()}}function vs(e,t,o){e.beginPath(),e.roundRect((Ft.x-Ft.wide)*t-o,(Ft.y-Ft.tall)*t-o,2*Ft.wide*t+2*o,2*Ft.tall*t+2*o,.075*t)}function q0(e){return Oa(1024,1024,s=>{const a=r=>{s.fillStyle=r,s.fillRect(0,0,512,512)},i=r=>{for(const l of r)fo(s,l,512,j0,6.5),fo(s,l,512,kn,2.6)};Bi(s,512,{leg:()=>{a(Js),s.fillStyle=ta;for(const[r,l]of[[0,1],[2,3]]){const h=gs[r],c=[...gs[l]].reverse();s.beginPath(),[...h,...c].forEach(([u,d],p)=>p?s.lineTo(u*512,d*512):s.moveTo(u*512,d*512)),s.fill()}i(gs),s.fillStyle="#0b0e13",vs(s,512,5),s.fill(),s.fillStyle=Mn,vs(s,512,0),s.fill(),s.save(),vs(s,512,0),s.clip();for(let r=0;r<=Ta;r+=1){const l=(Ft.y-Ft.tall+2*Ft.tall*r/Ta)*512;s.fillStyle="rgba(8, 11, 16, 0.75)",s.fillRect(0,l-2,512,4),s.fillStyle="rgba(190, 208, 228, 0.16)",s.fillRect(0,l+2,512,2.5)}s.restore(),s.fillStyle="#0a0d12",s.fillRect(0,512*.035,512,14),s.fillStyle=kn,s.fillRect(0,512*.066,512,2)},arm:()=>{a(Js),s.fillStyle=ta,s.beginPath(),s.moveTo(512*.24,512*.36),s.lineTo(512*.5,512*.31),s.lineTo(512*.76,512*.36),s.lineTo(512*.75,0),s.lineTo(512*.25,0),s.fill(),i(Oi),s.fillStyle=Sn,s.beginPath(),s.moveTo(0,512),s.lineTo(0,512*.6),s.quadraticCurveTo(512/2,512*.48,512,512*.6),s.lineTo(512,512),s.fill(),fo(s,[[0,.6],[.25,.54],[.5,.525],[.75,.54],[1,.6]],512,ea,9),s.fillStyle="#0a0d12",s.fillRect(0,512*.03,512,14)},trunk:()=>{a(Js),s.fillStyle=ta;for(const r of[.19,.69])s.fillRect(r*512,0,.12*512,512);s.fillStyle=Mn,s.fillRect(0,0,512,512*.2),i(Ui)},vest:()=>{const r=s.createLinearGradient(0,0,0,512);r.addColorStop(0,Sn),r.addColorStop(1,G0),s.fillStyle=r,s.fillRect(0,0,512,512);for(let l=1;l<8;l+=1){const h=512*l/8;s.fillStyle="rgba(70, 14, 2, 0.4)",s.fillRect(0,h,512,4),s.fillStyle="rgba(255, 196, 150, 0.22)",s.fillRect(0,h+4,512,2)}for(const l of[512*.25,512*.75])s.fillStyle=ea,s.fillRect(l-24,0,48,512),s.fillStyle="rgba(30, 36, 46, 0.5)",s.fillRect(l-26,0,3,512),s.fillRect(l+23,0,3,512);s.fillStyle=ea,s.fillRect(0,512*.2,512,512*.085);for(const l of[.52,.76])s.fillStyle="#1a1f27",s.fillRect(0,512*l,512,15),s.fillStyle="rgba(200, 212, 226, 0.16)",s.fillRect(0,512*l+2,512,1.5),s.fillStyle="#3a434f",s.fillRect(512*.5-15,512*l-3,30,21),s.fillStyle="#0f1217",s.fillRect(512*.5-9,512*l+2,18,11);s.fillStyle="#f2c530",s.fillRect(512*.36,512*.64,26,13),s.fillStyle="#12161d",s.fillRect(0,512*.08,14,512*.84),s.fillRect(498,512*.08,14,512*.84),s.fillRect(0,0,512,12),s.fillRect(0,498,512,14)}});const n=Le(303);for(let r=0;r<11e3;r+=1)s.fillStyle=n()<.5?"rgba(255,255,255,0.028)":"rgba(0,0,0,0.08)",s.fillRect(n()*1024,n()*1024,1+n()*4.5,1.5)},e)}function V0(){const o=Oa(512,512,s=>{s.fillStyle="#707070",s.fillRect(0,0,512,512);const a=r=>{for(const l of r)fo(s,l,256,"#4c4c4c",4.5),fo(s,l,256,"#8c8c8c",2)},i=(r,l,h,c,u)=>{const d=(l-r)/h;for(let p=0;p<h;p+=1){const f=s.createLinearGradient(0,r+p*d,0,r+(p+1)*d);f.addColorStop(0,c),f.addColorStop(.22,u),f.addColorStop(.78,u),f.addColorStop(1,c),s.fillStyle=f,s.fillRect(0,r+p*d,256,d+.5)}};Bi(s,256,{leg:()=>{a(gs),s.save(),vs(s,256,1),s.clip(),i((Ft.y-Ft.tall)*256,(Ft.y+Ft.tall)*256,Ta,"#5e5e5e","#e2e2e2"),s.restore(),s.fillStyle="#929292",s.fillRect(0,8.96,256,7)},arm:()=>{a(Oi),fo(s,[[0,.6],[.25,.54],[.5,.525],[.75,.54],[1,.6]],256,"#b4b4b4",5)},trunk:()=>a(Ui),vest:()=>{i(0,256,8,"#484848","#b8b8b8");for(const r of[.52,.76])s.fillStyle="#d6d6d6",s.fillRect(0,256*r,256,7.5),s.fillStyle="#f4f4f4",s.fillRect(121,256*r-1,14,10)}});const n=Le(811);for(let r=0;r<3e3;r+=1)s.fillStyle=n()<.5?"rgba(255,255,255,0.05)":"rgba(0,0,0,0.05)",s.fillRect(n()*512,n()*512,1+n()*2,1)},4);return o.colorSpace=jr,o}const zn=e=>.034+.2*Z.smoothstep(e,.8,1)**1.4+.045*(1-Z.smoothstep(e,0,.3));function $0(e){const t=document.createElement("canvas");t.width=8,t.height=8;const o=t.getContext("2d");if(!o)return"#1a1e25";o.fillStyle="#161a20",o.fillRect(0,0,8,8);for(let s=0;s<8;s+=1)for(let a=0;a<8;a+=1){const i=(a+s)%8;i>3||(o.fillStyle=i===1||i===2?"#343c48":"#262c35",o.fillRect(a,s,1,1))}return e.createPattern(t,"repeat")??"#1a1e25"}function K0(e,t){return Oa(1024,512,a=>{const i=Le(709+Math.round(t.length*100)),n=$0(a),r=512/2,l=r/2/Ii,h=96,c=(m,w)=>{for(const g of[-1,1])for(let b=0;b<=h;b+=1){const x=g<0?b/h:1-b/h,k=m+g*Math.max(Ke(t,x)-w(x),0)*l;g<0&&b===0?a.moveTo(x*1024,k):a.lineTo(x*1024,k)}a.closePath()},u=m=>{a.fillStyle=t.tint,a.fillRect(0,m,1024,r);for(let w=0;w<34;w+=1){const g=30+i()*120,b=i()<.62;a.save(),a.translate(i()*1024,m+i()*r),a.scale(2.6,.7);const x=a.createRadialGradient(0,0,0,0,0,g);x.addColorStop(0,b?`${t.tintDeep}8c`:"rgba(255, 246, 226, 0.2)"),x.addColorStop(1,b?`${t.tintDeep}00`:"rgba(255, 246, 226, 0)"),a.fillStyle=x,a.fillRect(-g,-g,2*g,2*g),a.restore()}},d=m=>{if(t.stringer==="band"){const w=.021*l;a.fillStyle=n,a.fillRect(0,m-w,1024,2*w),a.fillStyle="rgba(232, 238, 240, 0.7)",a.fillRect(0,m-w-2,1024,1.5),a.fillRect(0,m+w+.5,1024,1.5)}else t.stringer==="rails"&&(a.beginPath(),c(m,()=>.074),c(m,()=>.1),a.fillStyle=n,a.fill("evenodd"));a.fillStyle="rgba(22, 26, 32, 0.9)",a.fillRect(0,m-1.6,1024,3.2)},p=r/2;a.fillStyle=t.deck,a.fillRect(0,0,1024,r);const f=a.createLinearGradient(0,0,1024,0);f.addColorStop(0,"rgba(120, 96, 58, 0.2)"),f.addColorStop(.5,"rgba(120, 96, 58, 0)"),a.fillStyle=f,a.fillRect(0,0,1024,r),d(p),a.beginPath(),a.moveTo(0,0),a.lineTo(1024*.15,0),a.lineTo(1024*.2,p),a.lineTo(1024*.15,r),a.lineTo(0,r),a.closePath(),a.fillStyle=n,a.fill();for(let m=0;m<2600;m+=1)a.fillStyle=i()<.55?"rgba(255, 255, 255, 0.14)":"rgba(120, 126, 134, 0.1)",a.fillRect(1024*(.2+i()*.56),i()*r,2+i()*6,2+i()*3);a.save(),a.beginPath(),a.rect(0,0,1024,r),c(p,zn),a.clip("evenodd"),u(0),a.restore(),a.beginPath(),c(p,zn),a.strokeStyle=t.tintDeep,a.lineWidth=5,a.stroke(),a.strokeStyle="rgba(20, 24, 30, 0.9)",a.lineWidth=2,a.stroke(),a.save(),a.beginPath(),a.rect(0,r,1024,r),a.clip(),u(r),d(r+p),a.restore(),a.beginPath(),c(r+p,()=>.05),a.strokeStyle="rgba(238, 236, 228, 0.75)",a.lineWidth=3,a.stroke()},e)}function X0(e){const s=new Uint16Array(32768),a=Vr.toHalfFloat,i=new S,n=new St;for(let l=0;l<64;l+=1){const h=Math.sin(((l+.5)/64-.5)*Math.PI),c=Math.sqrt(1-h*h);for(let u=0;u<128;u+=1){const d=((u+.5)/128-.5)*Math.PI*2;if(i.set(Math.cos(d)*c,h,Math.sin(d)*c),h<0)n.copy(e.sea).lerp(e.horizon,.35*(1+h)**6);else{n.copy(e.horizon).lerp(e.zenith,h**.52);const f=Z.smoothstep(Math.sin(d*3+h*5)*Math.sin(d*7+1.7)+.5*Math.sin(h*21+d*2),.1,.9);n.lerp(n.clone().setScalar(.85),f*(.35+.4*e.cloud));const m=Math.max(i.dot(e.sun),0),w=(.35*m**8+14*m**700)*(1-.9*e.cloud*e.cloud);n.r+=e.sunColor.r*w,n.g+=e.sunColor.g*w,n.b+=e.sunColor.b*w}const p=(l*128+u)*4;s[p]=a(Math.min(n.r,1e3)),s[p+1]=a(Math.min(n.g,1e3)),s[p+2]=a(Math.min(n.b,1e3)),s[p+3]=a(1)}}const r=new bi(s,128,64,xi,Gr);return r.mapping=qr,r.minFilter=Wo,r.magFilter=Wo,r.wrapS=Fo,r.needsUpdate=!0,r}const Ee=`
float safePow(float base, float e) { return pow(max(base, 0.00001), e); }
vec3 safeUnit(vec3 v) { float l = length(v); return l > 0.00001 ? v / l : vec3(0.0, 1.0, 0.0); }
vec2 safeUnit(vec2 v) { float l = length(v); return l > 0.00001 ? v / l : vec2(0.0, 1.0); }
/** 0 looking straight at a surface, 1 along it. */
float grazing(vec3 n, vec3 v, float e) { return safePow(1.0 - clamp(dot(n, v), 0.0, 1.0), e); }
`,ji={golden:{sun:[.36,.25,.87],sunColor:"#ffb866",sunPower:3.1,zenith:"#0f4270",horizon:"#f2ab63",belt:"#dba283",haze:"#d9a67f",hazeDensity:46e-5,cloud:.36,cloudLight:"#ffd3a0",cloudDark:"#546d88",rays:1,rain:0,deep:"#071c20",mid:"#174640",glow:"#4a9b76",glowPower:.95,ripple:.9,whitecaps:.3,hemiSky:"#f7cfa2",hemiGround:"#12333c",hemi:1.2,exposure:1},storm:{sun:[.3,.4,.86],sunColor:"#cfd8da",sunPower:1.3,zenith:"#1f2a35",horizon:"#8f9ea4",belt:"#7b8c94",haze:"#76868d",hazeDensity:9e-4,cloud:.98,cloudLight:"#a5b1b5",cloudDark:"#28323c",rays:.35,rain:1,deep:"#0a171b",mid:"#20403f",glow:"#5f8f7e",glowPower:.66,ripple:1.4,whitecaps:1,hemiSky:"#aebcc3",hemiGround:"#1b2b32",hemi:1.6,exposure:1.02},glassy:{sun:[.24,.58,.74],sunColor:"#fff0d8",sunPower:3.05,zenith:"#0d4a8c",horizon:"#a9cfe6",belt:"#c6d6de",haze:"#a4c4d6",hazeDensity:26e-5,cloud:.22,cloudLight:"#fbfcfd",cloudDark:"#7f9ab4",rays:0,rain:0,deep:"#06202e",mid:"#175052",glow:"#4faa92",glowPower:.92,ripple:.52,whitecaps:.08,hemiSky:"#cce3f2",hemiGround:"#153b4a",hemi:1.42,exposure:.98}},_t=`
${Ee}
uniform sampler2D uNoise;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uBelt;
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
  float rise = safePow(up, 0.5);
  // The gold is on the sun's side. Behind you the same light comes back off the haze as a rose band over the land.
  vec2 flatDir = dir.xz / max(length(dir.xz), 0.001);
  float across = 0.5 - 0.5 * dot(flatDir, uSunDir.xz / max(length(uSunDir.xz), 0.001));
  float clear = 1.0 - uCloud * uCloud;
  vec3 horizon = mix(uHorizon, uBelt, across);
  vec3 c = mix(horizon, uZenith, rise);
  // Above the band it is already evening there, and a warm horizon turns to blue by way of pale green, not mauve.
  c = mix(c, uZenith * 1.5 + 0.05, 0.42 * across * smoothstep(0.08, 0.34, up) * (1.0 - smoothstep(0.4, 0.9, up)) * clear);
  c += vec3(-0.15, 0.13, 0.06) * rise * (1.0 - rise) * clear;
  c = mix(mix(uHaze, uBelt * 0.96, across), c, smoothstep(0.0, 0.12, up));
  c += uSunColor * (0.13 * safePow(sun, 4.0) + 0.3 * safePow(sun, 36.0)) * (1.0 - 0.75 * uCloud * uCloud);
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
  // Under a closed sky a far headland dissolves into the dark storm deck behind it, not into a paler band of its own.
  hazeColor = mix(hazeColor, mix(uCloudDark, uCloudLight, 0.24), uCloud * uCloud * exp(-0.1 / (max(dir.y, 0.0) + 0.012)));
  color = mix(color, hazeColor, 1.0 - exp(-k * k * 1.6 - k * 0.12));
  if (uUnder < 0.001) return color;
  // Below the surface: a dark green room that brightens toward the silver ceiling, with ~6 m of sight.
  vec3 abyss = uDeep * 0.55 + vec3(0.004, 0.012, 0.014);
  vec3 lit = uMid * 0.85 + uGlow * uGlowPower * 0.3;
  vec3 murk = mix(abyss, lit, smoothstep(-0.6, 0.85, dir.y));
  // Shafts of daylight wander down through the broken ceiling.
  vec2 skyProj = dir.xz / (max(dir.y, 0.0) + 0.34);
  float shaft = texture2D(uNoise, skyProj * 0.28 + vec2(0.08, -0.11) * uClock).r * texture2D(uNoise, skyProj * 0.62 - vec2(0.14, 0.09) * uClock).r;
  murk += uGlow * uGlowPower * 0.3 * smoothstep(0.16, 0.5, shaft) * smoothstep(0.0, 0.72, dir.y);
  return mix(color, murk, uUnder * (1.0 - exp(-dist * 0.17)));
}
`,Z0=`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`,Y0=`
${_t}
uniform float uRays;
uniform float uRain;
varying vec3 vDir;

/** Compass bearing in quarter turns: 0 = the beach, +-1 = down the line, +-2 = out to sea. */
float bearing(vec2 f) {
  float p = f.x / (1.0 + abs(f.y));
  p *= 1.3476 - 0.3476 * abs(p);
  return f.y < 0.0 ? p : (f.x < 0.0 ? -2.0 : 2.0) - p;
}

// Everything on the compass repeats after four quarter turns, so whole numbers of tiles go round without a seam.
// The jump from +2 to -2 would pick the coarsest mip along one line of pixels: the level is given by hand.
vec4 round_(vec2 uv, float level) { return textureLod(uNoise, uv, level); }

float billow(float n) { return 1.0 - abs(2.0 * n - 1.0); }

/**
 * One bank of cumulus standing on the horizon: flat bases, heaped tops, taller where the column noise says so.
 * x = how much of it is in the way, y = 0 in its own shadow .. 1 where the light falls on it, z = how solid.
 */
vec3 bank(float a, float up, float tiles, float base, float tall, float want, float seed, vec2 light) {
  vec2 uv = vec2(0.25 * tiles * a, 0.24 * tiles * up) + vec2(seed, 1.7 * seed);
  float column = smoothstep(0.26, 0.74, 0.7 * round_(vec2(0.5 * a + seed * 2.3, seed), 2.0).r + 0.3 * round_(vec2(1.5 * a + seed, 0.4 + seed), 2.0).r);
  float big = round_(uv, 1.0).r;
  vec4 mid = round_(uv * 3.0 + 0.31, 1.0);
  float fine = round_(uv * 8.0 + 0.17 + (mid.gb - 0.5) * 0.05, 1.0).r;
  float h = (up - base) / tall;
  float grow = want + 0.42 * (0.5 - column);
  float body = 0.56 * big + 0.29 * billow(mid.r) + 0.15 * billow(fine);
  float edge = grow + 0.4 * h * abs(h);
  float cover = smoothstep(edge, edge + 0.075 + 0.05 * clamp(h, 0.0, 1.0), body) * smoothstep(-0.16, 0.05, h + 0.24 * (mid.r - 0.5));
  float toward = 0.56 * round_(uv + light * 0.021, 1.0).r + 0.29 * billow(round_((uv + light * 0.012) * 3.0 + 0.31, 1.0).r) + 0.15 * billow(fine);
  float lit = clamp(0.36 + 4.6 * (body - toward) + 0.34 * clamp(h, 0.0, 1.0), 0.0, 1.0);
  return vec3(cover, lit, smoothstep(edge + 0.03, edge + 0.24, body));
}

void main() {
  vec3 dir = safeUnit(vDir);
  vec3 color = skyGradient(dir);
  float sun = max(dot(dir, uSunDir), 0.0);
  float up = max(dir.y, 0.0);
  vec2 flatDir = safeUnit(dir.xz);
  vec2 sunward = safeUnit(uSunDir.xz);
  // 1 looking into the light, -1 with it behind you.
  float facing = dot(flatDir, sunward);
  float around = bearing(flatDir);
  float overcast = uCloud * uCloud;
  float grey = 1.0 - 0.8 * overcast;
  vec2 drift = vec2(0.004, 0.0016) * uClock;
  vec3 air = skyGradient(vec3(dir.x, 0.0, dir.z));
  float rim = 0.5 * safePow(sun, 9.0) + 0.13 * safePow(sun, 2.0);

  // ---- high cirrus: combed ice far above the weather, the first thing a low sun sets alight
  vec2 uv = dir.xz / (up + 0.09);
  vec2 comb = vec2(uv.x * 0.047 + uv.y * 0.034, uv.y * 0.2 - uv.x * 0.06) + drift * 0.5;
  vec4 wisp = texture2D(uNoise, uv * 0.036 + 0.21);
  float ice = 0.62 * texture2D(uNoise, comb + (wisp.gb - 0.5) * 0.1).r + 0.38 * texture2D(uNoise, comb * vec2(2.6, 4.2) + 0.4 + (wisp.gb - 0.5) * 0.2).r;
  float veil = smoothstep(0.44, 0.8, ice) * smoothstep(0.34, 0.66, wisp.r) * smoothstep(0.04, 0.22, up) * (1.0 - overcast);
  vec3 iceLight = mix(uCloudLight, uSunColor * 0.36, 0.4) * (0.9 + 0.5 * safePow(sun, 3.0));
  color = mix(color, iceLight, veil * 0.62);

  // ---- shafts of light between the clouds: out from the sun, and drawn together again over the land
  if (uRays > 0.01) {
    vec3 east = safeUnit(cross(uSunDir, vec3(0.0, 1.0, 0.0)));
    vec2 spoke = safeUnit(vec2(dot(dir, east), dot(dir, cross(east, uSunDir))));
    float shaft = round_(spoke * 0.23 + 0.5 + drift * 0.35, 1.0).r * 0.65 + round_(spoke * 0.71 + 0.2 - drift * 0.5, 1.0).r * 0.35;
    float reach = (1.0 - smoothstep(0.0, 0.6, up)) * (0.35 + 0.65 * smoothstep(0.1, 0.9, abs(facing)));
    color += mix(uBelt, uSunColor * 0.34, smoothstep(-0.2, 0.6, facing)) * uRays * reach * (smoothstep(0.47, 0.68, shaft) * 0.3 - 0.05);
  }

  // ---- the deck: cloud on a flat ceiling, relief-lit from the sun side
  uv = dir.xz / (up + 0.06);
  vec2 fold = (texture2D(uNoise, uv * 0.15 + drift).gb - 0.5) * mix(0.09, 0.018, overcast);
  float a = texture2D(uNoise, uv * 0.062 + drift + fold * 0.35).r;
  float b = texture2D(uNoise, uv * 0.19 + drift * 1.7 + 0.37 + fold).r;
  float c = texture2D(uNoise, uv * 0.56 + drift * 2.6 + 0.11 + fold * mix(2.0, 0.8, overcast)).r;
  float body = a * 0.6 + b * 0.28 + c * 0.12;
  float low = 1.0 - smoothstep(0.0, 0.3, up);
  vec2 lift = sunward * 0.026 * (1.0 - 0.7 * low) - uv * 0.0085 * low;
  float shadow = texture2D(uNoise, uv * 0.062 + drift + fold * 0.35 + lift).r * 0.6 + texture2D(uNoise, uv * 0.19 + drift * 1.7 + 0.37 + fold + lift * 2.4).r * 0.28 + c * 0.12;
  float edge = mix(0.7, 0.2, uCloud);
  float cover = smoothstep(edge - 0.5 * low * overcast, edge + mix(0.4, 0.34, uCloud), body);
  cover = mix(cover * (1.0 - 0.85 * low), 1.0, low * low * overcast);
  float thick = smoothstep(edge + 0.04, edge + 0.3, body);
  float shade = clamp((body - shadow) * mix(4.2, 3.4, overcast) + mix(0.72, 0.6, overcast) - mix(0.5, 0.34, overcast) * thick, 0.0, 1.0);
  // A closed deck hangs in great soft bellies, dark where it is deepest.
  shade = mix(shade, clamp(0.16 + 0.5 * (1.0 - smoothstep(0.3, 0.62, a)) + 0.5 * (shade - 0.4), 0.0, 1.0), overcast);
  vec3 cloud = mix(uCloudDark, uCloudLight, shade);
  // Where the deck wears thin the light behind it burns the edge white.
  float torn = (1.0 - thick * 0.85) * (1.0 - smoothstep(0.2, 0.7, thick) * 0.6 * overcast);
  cloud += uSunColor * rim * torn * mix(1.0, 0.75, overcast);
  float depth = exp(-(0.02 + 0.03 * overcast) / (up + 0.012));
  color = mix(color, mix(air, cloud, depth), cover * mix(0.72 * smoothstep(0.02, 0.14, up), 0.94, overcast));

  // ---- cumulus standing round the horizon, the far bank first
  vec2 light = vec2(around > 0.0 ? 1.0 : -1.0, 0.75);
  light = mix(light, vec2(0.0, 1.2), smoothstep(0.55, 1.0, abs(facing)));
  float into = smoothstep(-0.15, 0.75, facing);
#ifdef RICH_SKY
  const int BANKS = 2;
#else
  const int BANKS = 1;
#endif
  for (int i = 0; i < BANKS; i += 1) {
    bool far = i == 0 && BANKS == 2;
    float drifted = around + uClock * (far ? 0.0004 : 0.0009);
    vec3 heap = far
      ? bank(drifted, up, 7.0, 0.012, 0.13, 0.68 - 0.32 * uCloud + 0.08 * overcast, 0.13, light)
      : bank(drifted, up, 3.0, 0.045, 0.36, 0.82 - 0.48 * uCloud + 0.16 * overcast, 0.47, light);
    // With the sun behind you they are lit up; toward it they are dark, and burn along the rim.
    vec3 front = mix(uCloudDark * 1.05 + uBelt * 0.12, uCloudLight * 1.06, heap.y);
    vec3 back = mix(uCloudDark * 0.8, mix(uCloudDark, uCloudLight, 0.5), heap.y);
    // Under a closed deck nothing lights them: ragged scud, darker than what is behind.
    vec3 lump = mix(mix(front, back, into), mix(uCloudDark * 0.9, uCloudLight, 0.42 * heap.y), overcast);
    lump += uSunColor * (rim * 1.5 + 0.12 * into) * (1.0 - heap.z) * mix(1.0, 0.6, overcast);
    // Kilometres of air in between: the far ones are only a shade different from the haze they stand in.
    lump = mix(air, lump, (far ? 0.52 : 0.82) * (0.45 + 0.55 * smoothstep(0.0, 0.14, up)) * mix(1.0, 0.85, overcast));
    color = mix(color, lump, heap.x * (far ? 0.85 : 0.94));
  }

  // ---- rain: curtains let down from the deck, slanting with the wind
  if (uRain > 0.01) {
    float slant = around - 0.34 * up;
    float sheet = round_(vec2(0.5 * slant + 0.0011 * uClock, 0.3 + 0.1 * up), 1.0).r;
    float strand = round_(vec2(5.0 * slant + 0.004 * uClock, 0.55 * up - 0.02 * uClock), 1.0).r;
    float fall = smoothstep(0.42, 0.72, sheet + 0.12 * (strand - 0.5)) * (1.0 - smoothstep(0.04, 0.42, up));
    vec3 wet = mix(uCloudDark * 1.35, air, 0.45 + 0.25 * (strand - 0.5));
    color = mix(color, wet, uRain * fall * 0.8);
    // And between two of them, a bright slot under the edge of the cloud.
    float slot = (1.0 - smoothstep(0.26, 0.56, sheet)) * (1.0 - smoothstep(0.02, 0.17, up));
    color += (uSunColor * 0.2 + uCloudLight * 0.18) * uRain * slot * (0.45 + 0.55 * into);
  }

  float disc = smoothstep(0.9993, 0.99975, sun) * (1.0 - cover * 0.85) * (1.0 - smoothstep(0.6, 0.9, uCloud));
  color += uSunColor * disc * 7.0;
  if (uUnder > 0.001) color = applyHaze(color, dir * 40.0);
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function Q0(e){const t=()=>({value:new St});return{uNoise:{value:e},uSunDir:{value:new S(0,1,0)},uSunColor:t(),uZenith:t(),uHorizon:t(),uBelt:t(),uHaze:t(),uHazeDensity:{value:0},uCloud:{value:0},uCloudLight:t(),uCloudDark:t(),uDeep:t(),uMid:t(),uGlow:t(),uGlowPower:{value:1},uRipple:{value:1},uWhitecaps:{value:0},uClock:{value:0},uUnder:{value:0}}}function An(e){const t=ji[e];return X0({sun:new S(...t.sun).normalize(),sunColor:new St(t.sunColor),zenith:new St(t.zenith),horizon:new St(t.horizon),sea:new St(t.deep).lerp(new St(t.mid),.5),cloud:t.cloud})}const J0=new St("#062028");class tl{constructor(t,o,s,a,i=!0){this.scene=t,this.uniforms=Q0(o),this.dome=new Y(new me(10,32,20),new se({vertexShader:Z0,fragmentShader:Y0,uniforms:{...this.uniforms,uRays:this.rays,uRain:this.rain},defines:i?{RICH_SKY:1}:{},side:$r,depthWrite:!1})),this.dome.frustumCulled=!1,this.dome.renderOrder=-10;const n=a>=2048?1024:a>=1024?512:0;if(n>0){this.sun.castShadow=!0,this.sun.shadow.mapSize.set(n,n);const r=this.sun.shadow.camera;r.left=-5,r.right=5,r.top=5,r.bottom=-5,r.near=1,r.far=60,this.sun.shadow.bias=-.002,this.sun.shadow.normalBias=.03}t.fog=this.fog,t.add(this.dome,this.sun,this.sun.target,this.hemi),this.blend(s,1)}uniforms;fog=new Kr(16777215,.001);sun=new Xr(16777215,1);hemi=new Zr(16777215,2245717,1);exposure=1;dome;rays={value:0};rain={value:0};scratch=new St;sunTarget=new S;hazeBase=new St;update(t,o,s,a,i){this.blend(t,1-Math.exp(-5*i)),this.uniforms.uClock.value=a,this.uniforms.uUnder.value=s,this.fog.color.copy(this.hazeBase).lerp(J0,s),this.fog.density=Z.lerp(this.uniforms.uHazeDensity.value*1.25,.09,s*s),this.sun.target.position.copy(o),this.sun.position.copy(o).addScaledVector(this.uniforms.uSunDir.value,30)}dispose(){this.scene.remove(this.dome,this.sun,this.sun.target,this.hemi),this.scene.fog=null,this.dome.geometry.dispose(),this.dome.material.dispose(),this.sun.dispose(),this.hemi.dispose()}blend(t,o){const s=ji[t],a=this.uniforms,i=(r,l,h=1)=>{r.lerp(this.scratch.set(l).multiplyScalar(h),o)},n=(r,l)=>{r.value=Z.lerp(r.value,l,o)};this.sunTarget.set(...s.sun).normalize(),a.uSunDir.value.lerp(this.sunTarget,o).normalize(),i(a.uSunColor.value,s.sunColor,s.sunPower),i(a.uZenith.value,s.zenith),i(a.uHorizon.value,s.horizon),i(a.uBelt.value,s.belt),i(a.uHaze.value,s.haze),i(this.hazeBase,s.haze),i(a.uCloudLight.value,s.cloudLight),i(a.uCloudDark.value,s.cloudDark),i(a.uDeep.value,s.deep),i(a.uMid.value,s.mid),i(a.uGlow.value,s.glow),n(a.uGlowPower,s.glowPower),n(a.uHazeDensity,s.hazeDensity),n(a.uCloud,s.cloud),n(a.uRipple,s.ripple),n(a.uWhitecaps,s.whitecaps),n(this.rays,s.rays),n(this.rain,s.rain),i(this.sun.color,s.sunColor),i(this.hemi.color,s.hemiSky),i(this.hemi.groundColor,s.hemiGround),this.sun.intensity=Z.lerp(this.sun.intensity,s.sunPower,o),this.hemi.intensity=Z.lerp(this.hemi.intensity,s.hemi,o),this.exposure=Z.lerp(this.exposure,s.exposure,o)}}const we=`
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
`,vo=`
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
  float shoulder = mix(1.0, 0.34, smoothstep(40.0, 170.0, q));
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
  return uWidth * (1.0 + 0.5 * smoothstep(40.0, 170.0, q) + 0.15 * (1.0 - smoothstep(-40.0, 0.0, q)));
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
  h += uAmp * (0.022 * sin(0.031 * d + 0.014 * x) + 0.018 * sin(0.023 * d - 0.019 * x + 1.4)) * (1.0 - smoothstep(-360.0, -90.0, d)) * smoothstep(-1350.0, -350.0, d);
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

float splashSize(float x) {
  float q = wavePocket(x);
  float hollow = waveHollow(x);
  float landed = smoothstep(0.86, 1.0, lipThrow(x)) * (1.0 - smoothstep(0.38 * hollow, 0.7 * hollow, q));
  return landed * (0.16 + 0.84 * (1.0 - smoothstep(-26.0, -9.0, q))) * smoothstep(-46.0, -28.0, q);
}

float splashOut(float x, float v) {
  float width = waveWidth(wavePocket(x));
  return lipOut(x, 1.0) + width * (0.02 + v * mix(0.05, 0.05 + 0.3 * splashSize(x), smoothstep(-0.1, 0.4, v)));
}

float splashHeight(float x, float v) {
  return uAmp * 0.3 * splashSize(x) * max(1.0 - v * v, 0.0);
}
`,J={classic15:{id:"classic15",label:"15m",faceHeight:15,faceWidth:23,power:2,peelSpeed:12.5,waveSpeed:11,hollow:21,rideLength:470,push:.0365,scoreScale:1},nazare22:{id:"nazare22",label:"22m",faceHeight:22,faceWidth:30,power:2.2,peelSpeed:15.5,waveSpeed:13.5,hollow:24,rideLength:610,push:.0342,scoreScale:1.5},giant30:{id:"giant30",label:"30m",faceHeight:30,faceWidth:37,power:2.35,peelSpeed:18.5,waveSpeed:16,hollow:30,rideLength:730,push:.0325,scoreScale:2.2}},ts=["classic15","nazare22","giant30"],el=.64,Do=24,je=6.8,Ms=.42,Gi=.3,ks=.23,qi=.35;function L(e,t,o){return Math.min(Math.max(e,t),o)}function M(e,t,o){return e+(t-e)*o}function R(e,t,o,s){return e+(t-e)*(1-Math.exp(-o*s))}function y(e,t,o){const s=L((o-e)/(t-e),0,1);return s*s*(3-2*s)}function de(e){return Math.exp(-e*e)}const Vi={seed:0,height:1,hollow:1,slab:0,bowl:0,bowlAt:.5,bowlSpan:60,wind:1,phase:0,bank:0};function ce(e,t){let o=Math.imul((e|0)^2654435769,2246822507)^Math.imul(t+1,3266489909);return o=Math.imul(o^o>>>15,739982445),o=Math.imul(o^o>>>12,695872825),((o^o>>>15)>>>0)/4294967296}let es=Vi;function bo(e){return e===0?Vi:(e===es.seed||(es={seed:e,height:M(.88,1.06,ce(e,0)),hollow:M(.9,1.16,ce(e,1)),slab:M(-1,1,ce(e,2)),bowl:M(.35,1,ce(e,3)),bowlAt:M(.34,.66,ce(e,4)),bowlSpan:M(45,80,ce(e,5)),wind:M(.7,1.35,ce(e,6)),phase:M(-.6,.6,ce(e,7)),bank:M(-Math.PI,Math.PI,ce(e,8))}),es)}function At(e,t){const o=2*t-e.breakRightX-e.breakLeftX;return .5*(e.breakLeftX-e.breakRightX+Math.sqrt(o*o+Do*Do))}function Ie(e,t,o){const s=Math.max(2*o+e.breakRightX-e.breakLeftX,Do);return .5*(e.breakRightX+e.breakLeftX+t*Math.sqrt(s*s-Do*Do))}function Ge(e){return .5*(e.breakRightX+e.breakLeftX)}function Ua(e){const t=M(.5,1,y(-36,5,e)),o=1+.16*de((e-26)/62),s=M(1,.34,y(40,170,e));return t*o*s}function Fs(e,t){return e.bowl*de((Math.sqrt(t*t+4)-e.bowlAt)/e.bowlSpan)}function Ve(e,t){return e.hollow*(1+.3*Fs(e,t))}function ol(e,t){return e.power*(1+.1*e.slab+.16*Fs(e,t))}function $e(e){return el+.035*e.slab}function Ws(e,t){const o=y(e.channelRightX-40,e.channelRightX+190,t),s=y(-e.channelLeftX-40,-e.channelLeftX+190,-t);return 1-.8*(o+s)}function _e(e,t){return e.width*(1+.5*y(40,170,t)+.15*(1-y(-40,0,t)))}function Q(e){const t=e/80;return 10*(Math.sqrt(1+t*t)-1)}function $i(e,t,o){const s=.07*t,a=.5*(e+Math.sqrt(e*e+s*s))/t,i=Math.pow(Math.max(1-a,1e-4),o),n=de(Math.min(e,0)/(1.7*t));return i*n-.07*de((a-1.15)/.45)}function sl(e,t,o){const s=At(e,t),a=Q(t)-o,i=_e(e,s),n=1-y(-12,1,s+5*Math.abs(a/i-.55)),r=y(-14,-3,a),l=i+9+L(-.35*s,0,70),h=1-y(l-12,l+8,a),c=y(.22,.5,Ws(e,t));return n*r*h*c}function $(e,t,o){const s=At(e,t),a=Q(t)-o,i=_e(e,s),n=Ws(e,t),r=e.amp*Ua(s)*n*(1+.06*Fs(e,t));let l=r*$i(a,i,ol(e,t));const h=(1-y(-30,2,s))*y(.22,.5,n);l+=r*.32*h*de((a/i-.72)/.34);const c=a+.46*(s-30);l+=r*.24*de(c/(.62*e.width))*(1-y(-46,-9,a))*de((s-30)/190),l+=e.amp*.4*de((a+235)/40),l+=e.amp*(.022*Math.sin(.031*a+.014*t)+.018*Math.sin(.023*a-.019*t+1.4))*(1-y(-360,-90,a))*y(-1350,-350,a);const u=o-e.flow,d=de((s-30)/190);l+=d*e.wind*(.1*Math.sin(.52*t+.33*u)+.08*Math.sin(.87*u-.24*t+1.7)+.05*Math.sin(1.13*t-.71*u+.6));const p=h*y(-8,4,a)*(1-y(i,i+22,a));return l+=p*(1.7*Math.sin(.19*t+.9*e.time)*Math.sin(.23*u+.7)+1.3*Math.sin(.37*t-.7*e.time)*Math.sin(.33*u)+.7*Math.sin(.83*t-.6*u)),l}function mt(e,t){const o=At(e,t),s=Ve(e,t);return(1-y(.62*s,1.3*s,o))*y(.6,.85,Ws(e,t))}function Ba(e,t,o){return o*mt(e,t)*$e(e)*_e(e,At(e,t))}function Ki(e,t,o){const s=Q(t),a=_e(e,At(e,t)),i=$(e,t,s+.03*a),n=$(e,t,s-$e(e)*a),r=o*mt(e,t),l=1-r*r,h=M(l,Math.sqrt(Math.max(l,0)),.55);return n+(i-n)*(h+.1*r*(1-r))}function Xi(e,t){const o=At(e,t),s=Ve(e,t);return y(.86,1,mt(e,t))*(1-y(.38*s,.7*s,o))*(.16+.84*(1-y(-26,-9,o)))*y(-46,-28,o)}function oa(e,t,o){const s=_e(e,At(e,t));return Ba(e,t,1)+s*(.02+o*M(.05,.05+.3*Xi(e,t),y(-.1,.4,o)))}function al(e,t,o){return e.amp*.3*Xi(e,t)*Math.max(1-o*o,0)}function sa(e){let t=1/0,o=-1/0;for(let a=-e.faceWidth;a<e.faceWidth*2.5;a+=.1){const i=$i(a,e.faceWidth,e.power);t=Math.min(t,i),o=Math.max(o,i)}let s=0;for(let a=-40;a<200;a+=.5)s=Math.max(s,Ua(a));return{amp:e.faceHeight/((o-t)*s),peakSize:s}}const nl={classic15:sa(J.classic15),nazare22:sa(J.nazare22),giant30:sa(J.giant30)};function Zi(e,t,o){const{phase:s,bank:a}=bo(o);return t.peelSpeed*(e-je+Gi*(Math.sin(Ms*e+s)-Math.sin(s))+qi*(Math.sin(ks*e+a)-Math.sin(ks*je+a)))}function il(e,t,o=0){return Zi(e,t,o)}function rl(e,t,o=0){return-Zi(e,t,o)}function Ra(e,t,o=0){const{phase:s,bank:a}=bo(o);return t.peelSpeed*(1+Gi*Ms*Math.cos(Ms*e+s)+qi*ks*Math.cos(ks*e+a))}let Je=null;function Ce(e,t,o=0){if(Je&&Je.t===e&&Je.id===t.id&&Je.seed===o)return Je.params;const s=ll(e,t,o);return Je={t:e,id:t.id,seed:o,params:s},s}function ll(e,t,o){const{amp:s,peakSize:a}=nl[t.id],i=bo(o),n=M(.62,1,y(0,je,e))*i.height,r=1-.2*Math.cos(Ms*e+i.phase),l=M(.3,1,y(je-1.5,je+2.2,e));return{amp:s*n,width:t.faceWidth,power:t.power,breakRightX:il(e,t,o),breakLeftX:rl(e,t,o),hollow:t.hollow*i.hollow*r*l,slab:i.slab,bowl:i.bowl,bowlAt:i.bowlAt*t.rideLength,bowlSpan:i.bowlSpan,wind:i.wind,section:y(.85,1.15,r),channelRightX:t.rideLength,channelLeftX:-t.rideLength,flow:t.waveSpeed*e,time:e,faceScale:t.faceHeight*n/a}}const to=.2;function Pe(e,t,o){const s=$(e,t,o),a=($(e,t+to,o)-$(e,t-to,o))/(2*to),i=($(e,t,o+to)-$(e,t,o-to))/(2*to),n=Math.hypot(a,1,i),r=At(e,t),l=_e(e,r),h=Ws(e,t),c=Fs(e,t),u=Ve(e,t),d=Q(t)-o,p=d/l,f=Ua(r)*h*(1+.06*c),m=e.faceScale*f,w=e.amp*f*.97,g=mt(e,t)*$e(e),x=y(-10,-3,r)*(1-y(.5*u,.9*u,r))*y(.17,.27,p)*y(-.01,.06,g-p);return{height:s,nx:-a/n,ny:1/n,nz:-i/n,gradX:a,gradZ:i,slope:i,faceProgress:L((s-(w-m))/Math.max(m,.01),0,1),faceU:p,crestDistance:d,side:t<Ge(e)?"left":"right",pocket:r,bowl:c,foamIntensity:sl(e,t,o),inBarrelZone:x>.3,barrelDepth:x,lipHeight:Ki(e,t,1),lipOverhang:Ba(e,t,1),localFaceHeight:m}}function kt(e,t,o){return{y:Ki(e,t,o),z:Q(t)-Ba(e,t,o)}}const Is=`
uniform vec4 uFocus;
float inTheWay(vec3 mv, float depth, float radius) {
  vec4 focus = viewMatrix * vec4(uFocus.xyz, 1.0);
  float focusDepth = max(-focus.z, 0.4);
  float ahead = smoothstep(-0.3, 0.6, focusDepth - depth);
  float miss = length(mv.xy / depth - focus.xy / focusDepth) * focusDepth;
  return mix(1.0, smoothstep(0.45, 1.5, miss - 0.45 * radius), ahead * uFocus.w);
}
`,hl=`
${Ee}
${we}
attribute vec2 corner;
attribute vec3 centre;
attribute vec3 motion;
attribute float size;
attribute float spent;
attribute vec4 look;
uniform float uPixels;
uniform float uMaxSize;
uniform vec3 uSunDir;
varying vec4 vLook;
varying vec3 vWorld;
varying vec3 vQuad;
varying vec4 vShade;
${vo}
${Is}
void main() {
  vLook = look;
  vWorld = centre;
  vQuad = vec3(corner, 1.0);
  vec4 mv = viewMatrix * vec4(centre, 1.0);
  float depth = max(-mv.z, 0.4);
  float pixels = size * uPixels / depth;
  // Anything that would swallow the lens thins out instead: a cloud is a backdrop, never a curtain.
  float shown = clamp(uMaxSize * 1.3 / max(pixels, 1.0), 0.0, 1.0) * smoothstep(0.6, 3.5, depth) * smoothstep(0.5, 1.6, depth / max(size, 0.25));
  float radius = 0.5 * size * min(uMaxSize / max(pixels, 0.001), 1.0);
  // Never thinner than a pixel: distant drops fade instead of flickering.
  float least = 0.75 * depth / uPixels;
  shown *= clamp(radius / least, 0.0, 1.0);
  radius = max(radius, least);
  shown *= inTheWay(mv.xyz, depth, radius);

  vec2 flight = (viewMatrix * vec4(motion, 0.0)).xy;
  // Mist is drawn out along its flight too, if less than a drop: thrown water has a direction.
  float streak = min(length(flight) * mix(0.04, 0.036, look.w), radius * mix(1.35, 4.2, look.w));
  vec2 along = safeUnit(flight);
  vec2 across = vec2(along.y, -along.x);
  vec2 reach = across * corner.x * radius + along * corner.y * (radius + streak);
  mv.xy += reach;
  // A flat puff would be sliced where it meets the sea: it thins out over its own last stretch instead.
  vec3 tip = centre + transpose(mat3(viewMatrix)) * vec3(reach, 0.0);
  float soft = max(radius * 1.3, 0.01);
  float sea = waveHeight(tip.x, tip.z);
  // Measured straight out from the water: over a wall, a metre up may be a hand's breadth out.
  float steep = (waveHeight(tip.x, tip.z + 0.4) - sea) / 0.4;
  float clear = (tip.y - sea) / (sqrt(1.0 + steep * steep) * soft) - 0.12;
  // The thrown lip slices them just the same, from above and from below.
  float out_ = waveCrestZ(tip.x) - tip.z;
  float reach_ = lipOut(tip.x, 1.0);
  if (reach_ > 2.0 && out_ > 0.0 && out_ < reach_ + radius) {
    float s = min(out_ / reach_, 1.0);
    float sheet = lipHeightAt(tip.x, s);
    float slope = (sheet - lipHeightAt(tip.x, max(s - 0.05, 0.0))) / (0.05 * reach_);
    clear = min(clear, abs(tip.y - sheet) / (sqrt(1.0 + slope * slope) * soft) - 0.1);
  }
  float dry = mix(1.0, clear, smoothstep(0.05, 0.22, radius) * (1.0 - 0.7 * look.w));
  vQuad.z = 1.0 + streak / max(radius, 0.001);
  vLook.x = size > 0.0 ? look.x * shown : 0.0;
  // Drops carry their quad's size along, so a big handful is many small beads and not a few big ones.
  vLook.w = look.w > 0.5 ? 1.0 + 2.0 * radius : 0.0;
  // The sun in the quad's own frame, so each rag is lit from the side the sun is on.
  vec2 sun = (viewMatrix * vec4(uSunDir, 0.0)).xy;
  vShade = vec4(dot(sun, across), dot(sun, along), spent, dry);
  gl_Position = size > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
}
`,cl=`
${_t}
varying vec4 vLook;
varying vec3 vWorld;
varying vec3 vQuad;
varying vec4 vShade;

/** Soft across, soft at both ends, and never a hard edge anywhere: water seen for a sixtieth of a second. */
float soft(float d) { return safePow(max(1.0 - d * d, 0.0), 2.0); }

void main() {
  if (vLook.x < 0.004) discard;
  vec2 c = vQuad.xy;
  float r = length(c);
  if (r > 1.0) discard;
  vec3 toPoint = vWorld - cameraPosition;
  float back = safePow(max(dot(safeUnit(toPoint), uSunDir), 0.0), 5.0);
  vec3 sky = mix(uZenith, mix(uHorizon, uBelt, 0.5), 0.62) * 0.6 + 0.17;
  vec3 sunTint = mix(vec3(dot(uSunColor, vec3(0.3, 0.55, 0.15))), uSunColor, 0.5);
  float a;
  vec3 color;
  if (vLook.w > 0.5) {
    // A handful of droplets a centimetre across, each smeared along its flight for as long as a shutter is open, with
    // its head still sharp. The quad only says where they are: nothing of its own shape is ever drawn.
    float radius = 0.5 * (vLook.w - 1.0);
    // Thinner than a pixel they fade out instead of flickering.
    float hair = 0.011 / max(radius, 0.02);
    float least = 0.75 * max(fwidth(c.x), 0.0001);
    float width = clamp(hair, least, 0.3);
    float ink = clamp(hair / width, 0.16, 1.0);
    float travel = clamp((vQuad.z - 1.0) / 1.6, 0.0, 1.0);
    vec2 seed = fract(vLook.yz * vec2(91.7, 57.3) + vLook.zy * 13.1);
    float drops = 0.0;
    for (int i = 0; i < 7; i += 1) {
      seed = fract(seed.yx * vec2(7.31, 5.13) + vec2(0.37, 0.71));
      float span = (0.04 + 0.5 * seed.x * seed.y) * travel;
      vec2 head = vec2(1.5 * (seed.x - 0.5), 1.25 * (seed.y - 0.5) + 0.5 * span);
      float w = width * (0.6 + 1.1 * fract(seed.x * 17.3 + seed.y));
      float across = (c.x - head.x) / w;
      float along = (head.y - c.y) / max(span, 0.001);
      float smear = soft(clamp(across, -1.0, 1.0)) * smoothstep(-0.05, 0.02, along) * (1.0 - smoothstep(0.0, 1.0, along));
      // Slow ones are beads. The faster they go the more of the bead is drawn out into its own streak.
      float tip = soft(clamp(length(vec2(c.x - head.x, (c.y - head.y) * vQuad.z)) / (mix(1.5, 0.95, travel) * w), 0.0, 1.0));
      drops = max(drops, max(0.7 * smear * step(0.02, travel), mix(1.0, 0.75, travel) * tip) * (0.45 + 0.55 * fract(seed.y * 23.7)));
    }
    a = vLook.x * drops * ink * (1.0 - smoothstep(0.72, 1.0, r));
    // Each one is a little lens: brighter than the mist it flies in, and a spark against the sun.
    color = sky * 1.02 + sunTint * (0.3 + 0.75 * back);
  } else {
    // Salt mist: vapour combed out along its flight, in the frame it flies in, so every rag of it streams the same way.
    float turn = 0.7 * (vLook.y - 0.5);
    float ct = cos(turn);
    float st = sin(turn);
    vec2 at = mat2(ct, -st, st, ct) * c * vec2(1.0, 0.36 + 0.3 / vQuad.z) + 13.0 * vLook.yz;
    vec4 n = texture2D(uNoise, at * 0.23);
    vec2 curl = (n.gb - 0.5) * 0.16;
#if SPRAY_FINE
    vec4 m = texture2D(uNoise, at * vec2(0.74, 0.5) + curl + vLook.zy * 3.1);
    float mass = 0.6 * n.r + 0.4 * m.r;
#else
    float mass = 0.72 * n.r + 0.28 * n.a;
#endif
    mass = clamp((mass - 0.5) * 1.9 + 0.5, 0.0, 1.0);
    // It thins away from the outside in and then through the middle. No threshold anywhere, or the rim would be a decal.
    float body = exp(-2.6 * r * r) * (1.0 - smoothstep(0.55, 1.0, r));
    float wisp = smoothstep(0.1 + 0.32 * vShade.z, 0.92, mass + 0.26 * (1.0 - r));
    float cloud = body * wisp;
    a = vLook.x * cloud * 1.35;
    // Lit on the side the sun is on, by the slope of its own billows, and right through when it hangs before it.
    vec2 slope = (n.gb - 0.5) * 1.5 + c * 0.45;
    float lit = clamp(0.5 + 0.7 * dot(slope, vShade.xy), 0.0, 1.0);
    color = sky * mix(0.72, 1.02, lit) + sunTint * (0.2 * lit + 0.42 * back * (1.0 - 0.5 * cloud));
  }
  a *= clamp(vShade.w, 0.0, 1.0);
  if (a < 0.004) discard;
  gl_FragColor = vec4(applyHaze(color, toPoint), min(a, 0.96));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;class ul{mesh;count;position;size;spent;look;velocity;spec;live;focus=new Uo;cursor=0;constructor(t,o,s,a=!0){this.count=t,this.position=new Float32Array(t*3),this.size=new Float32Array(t),this.spent=new Float32Array(t),this.look=new Float32Array(t*4),this.velocity=new Float32Array(t*3),this.spec=new Float32Array(t*7);const i=new Ia;i.instanceCount=t;const n=new Float32Array([-1,-1,0,-1,1,-1,-1,0,0,0,1,0,-1,1,0,1,1,1]);i.setAttribute("position",new nt(new Float32Array(27),3)),i.setAttribute("corner",new nt(n,2)),i.setIndex([0,1,4,0,4,3,1,2,5,1,5,4,3,4,7,3,7,6,4,5,8,4,8,7]);const r=(h,c,u)=>{const d=new Ho(c,u);return d.setUsage(qt),i.setAttribute(h,d),d};this.live=[r("centre",this.position,3),r("motion",this.velocity,3),r("size",this.size,1),r("spent",this.spent,1),r("look",this.look,4)];const l=new se({vertexShader:hl,fragmentShader:cl,uniforms:{...o,...s,uPixels:{value:1},uMaxSize:{value:256},uFocus:{value:this.focus}},defines:{SPRAY_FINE:a?1:0},transparent:!0,depthWrite:!1});this.mesh=new Y(i,l),this.mesh.frustumCulled=!1,this.mesh.renderOrder=6}setLens(t,o){const{uPixels:s,uMaxSize:a}=this.mesh.material.uniforms;s&&(s.value=t),a&&(a.value=o)}setFocus(t,o,s,a){this.focus.set(t,o,s,a)}emit(t){const o=this.cursor;this.cursor=(o+1)%this.count;const s=o*3;this.position[s]=t.x,this.position[s+1]=t.y,this.position[s+2]=t.z,this.velocity[s]=t.vx,this.velocity[s+1]=t.vy,this.velocity[s+2]=t.vz;const a=o*7;this.spec[a]=0,this.spec[a+1]=t.life,this.spec[a+2]=t.size,this.spec[a+3]=t.grow,this.spec[a+4]=t.alpha,this.spec[a+5]=t.gravity,this.spec[a+6]=t.drag;const i=o*4;this.look[i]=0,this.look[i+1]=Math.random(),this.look[i+2]=Math.random(),this.look[i+3]=t.wet}update(t){const{position:o,velocity:s,spec:a,size:i,spent:n,look:r}=this;for(let l=0;l<this.count;l+=1){const h=l*7,c=a[h+1]??0;if(c<=0)continue;const u=(a[h]??0)+t;if(a[h]=u,u>=c){a[h+1]=0,i[l]=0,r[l*4]=0;continue}const d=l*3,p=Math.exp(-(a[h+6]??0)*t),f=(s[d]??0)*p,m=(s[d+1]??0)*p-(a[h+5]??0)*t,w=(s[d+2]??0)*p;s[d]=f,s[d+1]=m,s[d+2]=w,o[d]=(o[d]??0)+f*t,o[d+1]=(o[d+1]??0)+m*t,o[d+2]=(o[d+2]??0)+w*t;const g=u/c;i[l]=(a[h+2]??0)*(1+(a[h+3]??0)*g),n[l]=g,r[l*4]=(a[h+4]??0)*Math.min(g*((r[l*4+3]??0)>.5?40:9),1)*(1-g)**1.3}for(const l of this.live)l.needsUpdate=!0}clear(){this.spec.fill(0),this.size.fill(0),this.look.fill(0)}dispose(){this.mesh.geometry.dispose(),this.mesh.material.dispose(),this.mesh.removeFromParent()}}const eo=48,It=9,aa=1.2,Tn=.17,dl=9.8,Rn=.9,fl=`
attribute vec4 fan;
varying vec4 vFan;
varying vec3 vWorld;
${Is}
void main() {
  vFan = fan;
  vWorld = position;
  vec4 mv = viewMatrix * vec4(position, 1.0);
  vFan.z *= inTheWay(mv.xyz, max(-mv.z, 0.4), 0.3);
  gl_Position = projectionMatrix * mv;
}
`,pl=`
${_t}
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
  float torn = mix(0.3, 0.72, smoothstep(0.0, 0.8, reach * 0.85 + age * 0.75));
  float a = smoothstep(torn, torn + 0.16, body + 0.04) * mix(0.8, 0.5, reach);
  // It has no outline: the far rim, the old end and a weak throw all come apart thread by thread.
  float ragged = 0.85 * (hair - 0.5) + 0.6 * (bead - 0.5);
  a *= smoothstep(0.0, 0.42, vFan.z + 0.35 * ragged) * smoothstep(0.0, 0.14, vFan.z) * (1.0 - smoothstep(0.3, 0.9, age + ragged)) * (1.0 - smoothstep(0.34, 0.96, reach + ragged));
  // Once it has left the rail the trailing hem is as torn as the leading one.
  a *= mix(1.0, smoothstep(0.04, 0.46, reach + 0.36 * (comb - 0.5)), smoothstep(0.03, 0.16, age));
  vec3 toPoint = vWorld - cameraPosition;
  float away = length(toPoint);
  // From a helicopter its threads are finer than a pixel and would add up to a white slug: it thins to a haze.
  a *= smoothstep(0.8, 3.0, away) * mix(1.0, 0.5, smoothstep(25.0, 80.0, away));
  if (a < 0.01) discard;
  float back = safePow(max(dot(safeUnit(toPoint), uSunDir), 0.0), 5.0);
  vec3 white = mix(uZenith, uHorizon, 0.6) * 0.66 + 0.2 + uSunColor * (0.16 + 0.12 * body + 0.35 * back);
  vec3 glass = uMid * 0.8 + uGlow * uGlowPower * (0.28 + 0.4 * back);
  vec3 color = mix(glass, white * (0.62 + 0.7 * hair), smoothstep(0.1, 0.62, reach * 0.6 + body * 0.6));
  gl_FragColor = vec4(applyHaze(color, toPoint), clamp(a, 0.0, 0.88));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,ml=e=>.92+.13*Math.sin(e*1.9)+.1*Math.sin(e*4.7+1.3)+.08*Math.sin(e*9.1+.4);function na(e,t,o,s,a){const i=(1-Math.exp(-Rn*s))/Rn;return e+t*o*i-.5*a*s*s}class wl{mesh;points=[];position=new Float32Array(eo*It*3);fan=new Float32Array(eo*It*4);strength=new Float32Array(eo);sinceLast=0;mark=0;constructor(t,o=new Uo){const s=new gt;s.setAttribute("position",new nt(this.position,3).setUsage(qt)),s.setAttribute("fan",new nt(this.fan,4).setUsage(qt));const a=[];for(let i=0;i<eo-1;i+=1)for(let n=0;n<It-1;n+=1){const r=i*It+n;a.push(r,r+1,r+It,r+1,r+It+1,r+It)}s.setIndex(a),s.setDrawRange(0,0),this.mesh=new Y(s,new se({vertexShader:fl,fragmentShader:pl,uniforms:{...t,uFocus:{value:o}},transparent:!0,depthWrite:!1,side:Ht})),this.mesh.frustumCulled=!1,this.mesh.renderOrder=5}update(t,o,s){let a=0;for(const l of this.points)l.age+=s,l.age<aa&&(this.points[a++]=l);this.points.length=a,this.sinceLast+=s;const i=this.points[0];(o.power>.02||i&&i.power>.02)&&(!i||this.sinceLast>=aa/(eo-2)?(this.sinceLast=0,this.mark+=i?Math.hypot(o.x-i.x,o.z-i.z):0,this.points.unshift({...o,age:0,mark:this.mark}),this.points.length>eo&&this.points.pop()):Object.assign(i,o,{age:0}));const n=this.points.length;for(let l=0,h=o.power;l<n;l+=1)h=this.strength[l]=Math.min(this.points[l].power,h+Tn);for(let l=n-1,h=0;l>=0;l-=1)h=this.strength[l]=Math.min(this.strength[l],h+Tn);for(let l=0;l<n;l+=1){const h=this.points[l],c=this.strength[l]*y(0,.06,h.age),u=ml(h.mark),d=1/Math.hypot(1,2*($(t,h.x,h.z+.25)-$(t,h.x,h.z-.25)));for(let p=0;p<It;p+=1){const f=p/(It-1),m=(l*It+p)*3,w=na(h.x,h.vx,f*u,h.age,0),g=na(h.y,h.vy,f*u,h.age,dl),b=na(h.z,h.vz,f*u,h.age,0);this.position[m]=w,this.position[m+1]=g,this.position[m+2]=b;const x=y(-.02,.1+2.2*Math.min(h.age,.22),(g-$(t,w,b))*d),k=(l*It+p)*4;this.fan[k]=f,this.fan[k+1]=h.age/aa,this.fan[k+2]=c*x,this.fan[k+3]=h.mark}}const{geometry:r}=this.mesh;r.setDrawRange(0,Math.max(n-1,0)*(It-1)*6),r.getAttribute("position").needsUpdate=!0,r.getAttribute("fan").needsUpdate=!0}clear(){this.points=[],this.mesh.geometry.setDrawRange(0,0)}dispose(){this.mesh.geometry.dispose(),this.mesh.material.dispose(),this.mesh.removeFromParent()}}const Co=84,ia=2.6,gl=`
attribute vec3 trail;
varying vec3 vTrail;
varying vec3 vWorld;
void main() {
  vTrail = trail;
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  gl_Position.z -= 0.0006 * gl_Position.w;
}
`,vl=`
${_t}
uniform float uBeam;
varying vec3 vTrail;
varying vec3 vWorld;
void main() {
  float side = abs(vTrail.x);
  float across = vTrail.x * uBeam;
  float driftWarp = (texture2D(uNoise, vec2(vTrail.x * 0.24 + 0.17, vTrail.z * 0.068)).r - 0.5) * 0.92;
  float lace = texture2D(uNoise, vec2(across * 0.34 + driftWarp * 0.55, vTrail.z * 0.14)).a;
  float curd = texture2D(uNoise, vec2(across * 0.82 + 0.2 - driftWarp * 0.42, vTrail.z * 0.37)).a;
  float soft = texture2D(uNoise, vec2(vTrail.x * 0.18 + 0.4, vTrail.z * 0.085)).r;
  float web = 0.44 * lace + 0.38 * curd + 0.18 * soft;

  // Organic domain-warped aerated carve trench & jet-ski prop wash (zero straight parallel ribbon stripes!).
  float fresh = smoothstep(0.02, 0.55, vTrail.y);
  float warpedSide = clamp(side + driftWarp * (0.48 + 0.38 * (1.0 - fresh)), 0.0, 1.4);
  float isWake = step(1.2, uBeam);
  float coreBoil = (1.0 - smoothstep(0.05, 0.92, warpedSide)) * (0.45 + 0.55 * fresh);
  // Subtle turbulent shoulder lace for narrow board carves; pure swirling prop wash for wide ski wakes.
  float shoulder = smoothstep(0.22, 0.65, warpedSide) * (1.0 - smoothstep(0.68, 1.0, warpedSide)) * mix(0.55, 0.0, isWake);
  float trench = (1.0 - smoothstep(0.0, 0.82, warpedSide)) * smoothstep(0.04, 0.45, vTrail.y) * 0.36;
  float foamCover = max(coreBoil * mix(0.68, 0.84, isWake), shoulder * 0.72) * min(vTrail.y * 1.2, 1.0);
  float foamMask = smoothstep(0.76 - 0.68 * foamCover, 1.08 - 0.54 * foamCover, web + 0.08) * smoothstep(0.0, 0.15, foamCover);

  float a = clamp(max(foamMask * 0.72, trench * (0.35 + 0.65 * web)), 0.0, 0.74);
  a *= smoothstep(1.2, 4.2, length(vWorld - cameraPosition));
  if (a < 0.01) discard;
  vec3 aeratedWater = mix(uDeep * 0.65 + uMid * 0.65, uMid * 0.9 + uGlow * 0.2, 0.45 + 0.45 * web);
  vec3 seaFoam = (mix(uZenith, uHorizon, 0.58) * 0.54 + uSunColor * 0.16 + 0.16) * (0.7 + 0.44 * web);
  vec3 color = mix(aeratedWater, seaFoam, smoothstep(0.1, 0.68, foamMask));
  gl_FragColor = vec4(applyHaze(color, vWorld - cameraPosition), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;class ra{constructor(t,o=1,s=4){this.beam=o,this.reach=s;const a=new gt;a.setAttribute("position",new nt(this.position,3).setUsage(qt)),a.setAttribute("trail",new nt(this.trail,3).setUsage(qt));const i=[];for(let n=0;n<Co-1;n+=1){const r=n*2;i.push(r,r+1,r+2,r+1,r+3,r+2)}a.setIndex(i),a.setDrawRange(0,0),this.mesh=new Y(a,new se({vertexShader:gl,fragmentShader:vl,uniforms:{...t,uBeam:{value:o}},transparent:!0,depthWrite:!1,side:Ht})),this.mesh.frustumCulled=!1,this.mesh.renderOrder=1}mesh;points=[];position=new Float32Array(Co*6);trail=new Float32Array(Co*6);sinceLast=0;mark=0;update(t,o,s,a,i,n){let r=0;for(let u=0;u<this.points.length;u+=1){const d=this.points[u];d.z+=i*n,d.age+=n,d.age<ia&&(d.outside||d.z<Q(d.x)+this.reach)&&(this.points[r]=d,r+=1)}this.points.length=r,this.sinceLast+=n;const l=this.points[0];a>0&&(!l||this.sinceLast>ia/Co)?(this.sinceLast=0,this.mark+=l?Math.hypot(o-l.x,s-l.z):0,this.points.unshift({x:o,z:s,age:0,power:a,mark:this.mark,outside:s>=Q(o)+this.reach}),this.points.length>Co&&this.points.pop()):a>0&&l&&(l.x=o,l.z=s);const h=this.points.length;for(let u=0;u<h;u+=1){const d=this.points[u],p=this.points[Math.max(u-3,0)],f=this.points[Math.min(u+3,h-1)],m=f.x-p.x,w=f.z-p.z,g=Math.hypot(m,w)||1,b=this.beam*(.2+d.age*(.38+.78*d.power)*(this.beam>1?.6:1)),x=Math.min(.26+d.power,1)*(1-d.age/ia)**1.45*Math.min(u/3,(h-1-u)/5,1);for(let k=-1;k<=1;k+=2){const A=u*6+(k>0?3:0),T=d.x-w/g*b*k,E=d.z+m/g*b*k;this.position[A]=T,this.position[A+1]=$(t,T,E)+.07,this.position[A+2]=E,this.trail[A]=k,this.trail[A+1]=x,this.trail[A+2]=d.mark}}const{geometry:c}=this.mesh;c.setDrawRange(0,Math.max(h-1,0)*6),c.getAttribute("position").needsUpdate=!0,c.getAttribute("trail").needsUpdate=!0}clear(){this.points=[],this.mesh.geometry.setDrawRange(0,0)}dispose(){this.mesh.geometry.dispose(),this.mesh.material.dispose(),this.mesh.removeFromParent()}}function bl(){const e=()=>({value:0});return{uAmp:e(),uWidth:{value:30},uPower:{value:2},uBreakRight:e(),uBreakLeft:e(),uHollow:{value:24},uSlab:e(),uBowl:e(),uBowlAt:{value:300},uBowlSpan:{value:60},uWind:{value:1},uChannelRight:{value:600},uChannelLeft:{value:-600},uFlow:e(),uTime:e()}}function xl(e,t){e.uAmp.value=t.amp,e.uWidth.value=t.width,e.uPower.value=t.power,e.uBreakRight.value=t.breakRightX,e.uBreakLeft.value=t.breakLeftX,e.uHollow.value=t.hollow,e.uSlab.value=t.slab,e.uBowl.value=t.bowl,e.uBowlAt.value=t.bowlAt,e.uBowlSpan.value=t.bowlSpan,e.uWind.value=t.wind,e.uChannelRight.value=t.channelRightX,e.uChannelLeft.value=t.channelLeftX,e.uFlow.value=t.flow,e.uTime.value=t.time}const ja=`
vec3 foamLight(vec3 n, float grain) {
  // Bubbles scatter the light right through, so the far side of a heap is dimmer but never grey.
  float sun = clamp(dot(n, uSunDir) * 0.62 + 0.38, 0.1, 1.0);
  // Whitewater stays white: it only borrows a third of the warmth of a low sun.
  vec3 sunTint = mix(vec3(dot(uSunColor, vec3(0.3, 0.55, 0.15))), uSunColor, 0.34);
  // From below it is lit by the bright sea it hangs over.
  vec3 dome = mix(uZenith, uHorizon, clamp(0.5 + 0.22 * n.y, 0.4, 0.75));
  vec3 ambient = mix(vec3(dot(dome, vec3(0.3, 0.55, 0.15))), dome, 0.55) * 0.42 + 0.32;
  vec3 hollow = uMid * 0.72 + uZenith * 0.17 + 0.075;
  return mix(hollow, ambient + sunTint * 0.27 * sun, smoothstep(0.12, 0.72, grain));
}

float glint(vec3 n, vec3 v, float sharp) {
  vec3 halfVec = v + uSunDir;
  float hLen = length(halfVec);
  vec3 h = hLen > 0.001 ? halfVec / hLen : vec3(0.0, 1.0, 0.0);
  return safePow(max(dot(n, h), 0.0), sharp);
}

/** How much daylight still comes through the slab a thrown lip hangs from, next to the thin top of an open wall. */
const float LIP_ROOT_THIN = 0.3;

/** 1 on the side of a sheet of water that the sun is behind, 0 on the side it shines on. */
float backlit(vec3 n) {
  return 1.0 - smoothstep(-0.4, 0.1, dot(n, uSunDir));
}

/**
 * Sunlight that has come through moving water: a net of bright lines where the ripples of the roof draw it
 * together, crossing and parting as they go by. 0 in between, 1 on a knot.
 */
float caustic(vec2 p) {
  vec2 sway = (texture2D(uNoise, p * 0.021 + vec2(0.013, -0.02) * uClock).gb - 0.5) * 0.5;
  float a = texture2D(uNoise, p * 0.047 + sway + vec2(0.021, 0.034) * uClock).a;
  float b = texture2D(uNoise, p * vec2(0.059, 0.052) - sway + vec2(-0.027, 0.019) * uClock + 0.43).a;
  return safePow(min(a, b) * 1.45, 2.2);
}

/** What a ray leaving the water finds: sky above the horizon, more sea below it. */
vec3 seaMirror(vec3 r, float rough) {
  vec3 up = safeUnit(vec3(r.x, max(r.y, 0.0) + 0.05 + 0.13 * rough, r.z));
#ifdef CLOUD_MIRROR
  vec3 sky = skyMirror(up);
#else
  vec3 sky = skyGradient(up);
#endif
  // The near side of every wavelet leans toward the eye and shows it the sky overhead, so open water is
  // always bluer than the horizon it lies under.
  sky = mix(sky, uZenith * 1.15, 0.7 * (1.0 - uCloud) * (1.0 - smoothstep(0.1, 0.7, up.y))) * vec3(0.9, 1.0, 1.05);
  vec3 sea = uDeep * 0.8 + uHorizon * 0.03;
  // Every facet is a crowd of smaller ones, so the edge between the two is never a line.
  return mix(sea, sky, smoothstep(-0.4, 0.16 + 0.1 * rough, r.y));
}

/**
 * Light coming out of the water itself, before anything is mirrored on top of it.
 *   lift     0 = the open deep seen from above, 1 = a standing wall with its lit upper water in view
 *   thin     0 = metres of sea behind the surface, 1 = a sheet that daylight passes through
 *   sun      0..1 direct sun on this side of the surface
 *   through  0..1 looking toward the sun through the water
 */
vec3 waterBody(float lift, float thin, float sun, float through) {
  vec3 body = mix(uDeep, uMid, lift) * (0.7 + 0.42 * sun);
  vec3 lit = uGlow * uGlowPower * (0.34 + 0.66 * through);
  return mix(body, body * 0.3 + lit, thin);
}
`,yl=`
${Ee}
${we}
uniform vec2 uCenter;
varying vec3 vWorld;
varying vec3 vNormalW;
${vo}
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
`,Ml=`
${we}
${_t}
uniform vec4 uRider;
uniform float uShoreZ;
varying vec3 vWorld;
varying vec3 vNormalW;
${vo}
${ja}
// The wind blows offshore and a little across the line. Chop crests lie along the first axis of each frame.
const mat2 WIND = mat2(0.94, 0.342, -0.342, 0.94);
const mat2 CROSS = mat2(0.829, -0.559, 0.559, 0.829);

/** Slope of one sheet of chop, sampled in its own frame and turned back to world x and z. */
vec2 chop(vec4 s, mat2 frame, float ratio, float gain) {
  return ((s.gb - 0.5) * vec2(ratio, 1.0) * gain) * frame;
}

void main() {
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  vec3 v = -toPoint / dist;
  vec3 ng = safeUnit(vNormalW);

  // Coordinates that ride with the water, not with the wave.
  vec2 g = vec2(vWorld.x, vWorld.z - uFlow);
  float q = wavePocket(vWorld.x);
  float d = waveCrestZ(vWorld.x) - vWorld.z;
  float width = waveWidth(q);
  float u = d / width;
  float channel = waveChannel(vWorld.x);
  float size = waveSwellSize(q) * channel * (1.0 + 0.06 * waveBowl(vWorld.x));
  float hollow = waveHollow(vWorld.x);
  // Height as a share of the crest standing here, which is taller than the swell where the peak converges.
  float h01 = clamp((vWorld.y + 0.04 * uAmp) / max(uAmp * max(size, 0.3) * 0.96, 0.001), 0.0, 1.0);
  float steep = clamp(1.0 - ng.y, 0.0, 1.0);
  // How much of a wall this is. Slope alone decides, so the colour never changes at a line on the water.
  float wall = smoothstep(0.08, 0.5, steep);
  float near = 1.0 / (1.0 + dist * dist * 0.0009);

  // ---- the surface: swell trains marching in with the set, then sheets of wind chop, each finer and steeper
  vec4 warp = texture2D(uNoise, g * 0.0021 + vec2(0.0009, -0.0006) * uTime);
  // A gentle wander only: pushed further, the chop is dragged round every bump of the warp into a whirlpool.
  vec2 wob = (warp.gb - 0.5) * 1.2;
  vec2 w = WIND * g + wob;
  vec2 w2 = CROSS * g - wob * 0.6;
  vec4 c1 = texture2D(uNoise, w * vec2(0.0034, 0.0125) + vec2(0.0, -0.038) * uTime);
  vec4 c2 = texture2D(uNoise, w2 * vec2(0.013, 0.049) + vec2(0.004, -0.09) * uTime);
  vec4 c3 = texture2D(uNoise, w * vec2(0.055, 0.19) + vec2(-0.01, -0.21) * uTime + c2.gb * 0.02);
  float p1 = dot(g, vec2(0.012, 0.058)) + 0.55 * uTime + 1.6 * warp.r;
  float p2 = dot(g, vec2(-0.027, 0.079)) + 0.71 * uTime - 1.1 * warp.r + 1.7;
  // A train too fine for the pixel grid fades out instead of shimmering on the horizon.
  vec2 swell = vec2(0.012, 0.058) * cos(p1) * 1.15 * (1.0 - smoothstep(0.5, 1.8, fwidth(p1)))
    + vec2(-0.027, 0.079) * cos(p2) * 0.6 * (1.0 - smoothstep(0.5, 1.8, fwidth(p2)));
  // Long chop is nearly flat; the steepness is all in the short stuff, as it is at sea. The two long sheets
  // only tilt across their crests: a bump that tilted every way would mirror the sky in rings, like a whirlpool.
  vec2 bump = swell * (1.0 - 0.7 * wall) + chop(c1, WIND, 0.1, 0.17) + chop(c2, CROSS, 0.18, 0.38) + chop(c3, WIND, 0.29, 0.9);
#if WATER_TIER >= 2
  vec4 c4 = texture2D(uNoise, w2 * vec2(0.31, 0.78) + vec2(0.05, -0.33) * uTime + c3.gb * 0.03);
  bump += chop(c4, CROSS, 0.4, 0.75) * near;
#endif
  bump *= uRipple * mix(1.0, 0.78, wall);
  // Seen almost along the water, the facets that lean away are hidden behind the ones that lean this way:
  // what is left to see is far smoother than what is there.
  float facing = dot(ng, v);
  bump *= mix(0.3, 1.0, smoothstep(0.02, 0.42, facing));
  vec3 tx = safeUnit(vec3(ng.y, -ng.x, 0.0));
  vec3 tz = safeUnit(vec3(0.0, -ng.z, ng.y));
  vec3 n = safeUnit(ng - tx * bump.x - tz * bump.y);

  // ---- whitewater, laid out first: both sides of the surface need it
  float hit = lipThrow(vWorld.x);
  float cover = waveFoam(vWorld.x, vWorld.z);
  vec4 fa = texture2D(uNoise, g * 0.052 + bump * 0.02 + c2.gb * 0.012);
  vec4 fb = texture2D(uNoise, (CROSS * g) * 0.165 - bump * 0.02);
  // Old foam drawn up the wall: long threads that belong to the water and stretch as it stands up.
  vec4 st = texture2D(uNoise, vec2(g.x * 0.071 + (c1.r - 0.5) * 0.25, g.y * 0.0085 + c2.r * 0.02));
  float streak = st.r;
  float vein = st.a;
  float web = fa.a * 0.55 + fb.a * 0.45;
#if WATER_TIER >= 2
  vec4 st2 = texture2D(uNoise, vec2(g.x * 0.23 + 0.37 + (c2.r - 0.5) * 0.2, g.y * 0.027));
  streak = streak * 0.62 + st2.r * 0.38;
  vein = vein * 0.6 + st2.a * 0.4;
  // Bubbles inside the lace, so foam still has a grain a metre from the lens.
  web = mix(web, web * (0.6 + 0.75 * texture2D(uNoise, g * 0.61 + bump * 0.03).a), near);
#endif
  float churn = clamp(0.5 + 0.8 * (fa.r - 0.5) + 0.75 * (c1.r - 0.5), 0.0, 1.0);
  float onFace = smoothstep(-0.05, 0.12, u) * (1.0 - smoothstep(0.8, 1.25, u)) * wall;

  // Everything the breaker has already run over stays marbled behind it.
  float wake = smoothstep(-6.0, 30.0, -q - max(-d, 0.0) * 0.8) * (1.0 - smoothstep(-20.0, 8.0, d)) * exp(min(d, 0.0) / 150.0) * smoothstep(0.3, 0.6, channel);
  float dregs = onFace * (0.2 + 0.38 * exp(-max(q, 0.0) / 45.0)) * smoothstep(0.3, 0.7, size);
  // The feathering edge about to throw.
  // Torn by the wind: its back edge wanders with the noise, or from on top of the wave it is a ruled line.
  float ragged = 9.0 * (fa.r - 0.5) + 6.0 * (fb.a - 0.5);
  float feather = smoothstep(-9.0, 1.0, d + ragged) * (0.62 + 0.38 * smoothstep(0.35, 0.65, web)) * (1.0 - smoothstep(0.02, 0.16, u)) * (1.0 - smoothstep(15.0, 110.0, q)) * smoothstep(0.55, 0.8, size);
  // Whitecaps: only the very lip of the steepest chop is solid white, a torn line along the crest. Behind it the
  // gust drags the foam off downwind in long lacy threads, which thin out before they end. Nowhere is it a patch.
  float gust = smoothstep(0.44, 0.72, 0.62 * c1.r + 0.38 * warp.r + 0.07 * sin(p1) + 0.04 * sin(p2));
  float capAt = mix(0.84, 0.64, uWhitecaps);
  float flat_ = (1.0 - wall) * (1.0 - smoothstep(600.0, 1500.0, dist));
  float toppling = 0.44 * c2.r + 0.38 * c3.r + 0.18 * fa.r;
  float torn = smoothstep(0.3, 0.72, web + 0.3 * (fb.r - 0.5));
  float lipline = smoothstep(capAt, capAt + 0.09, toppling + 0.05 * (torn - 0.5)) * (0.25 + 0.75 * torn);
  float thread = smoothstep(0.56, 0.9, vein + 0.42 * (streak - 0.5)) * (0.35 + 0.65 * smoothstep(0.2, 0.6, fb.a));
  float tail = smoothstep(capAt - 0.17, capAt + 0.02, toppling + 0.1 * (fa.r - 0.5)) * thread;
  float caps = max(lipline * 0.95, tail * 0.62) * gust * flat_;
  // In a gale old foam lies on the sea in long thin windrows.
  float rows = thread * smoothstep(0.36, 0.7, 0.6 * c1.r + 0.4 * fa.r) * flat_ * uWhitecaps * uWhitecaps;
  // Shorebreak lines along Praia do Norte.
  float shoreBand = 1.0 - smoothstep(uShoreZ + 12.0, uShoreZ + 185.0, vWorld.z);
  float sbWaveA = smoothstep(0.42, 0.85, sin(vWorld.z * 0.11 + uTime * 0.55 + c1.r * 7.5 + sin(vWorld.x * 0.009) * 2.2));
  float sbWaveB = smoothstep(0.55, 0.9, sin(vWorld.z * 0.18 + uTime * 0.78 + c2.r * 6.0));
  float surf = shoreBand * clamp(sbWaveA * 0.85 + sbWaveB * 0.55, 0.0, 1.0);

  float solid = smoothstep(0.98 - cover * 1.22, 1.42 - cover * 1.06, 0.62 * churn + 0.5 * web + cover * 0.22);
  solid *= smoothstep(0.03, 0.2, cover);
  solid = max(solid, smoothstep(0.82, 1.0, cover) * 0.96);
  float thinFoam = max(wake * 0.62, max(feather * 0.85, surf));
  // On the flat, lace. On the wall the same foam is drawn out into threads by the water climbing under it.
  float marbled = smoothstep(0.86 - thinFoam * 0.62, 1.24 - thinFoam * 0.42, mix(web, 0.62 * vein + 0.38 * fb.a, wall) + 0.18 * churn);
  // Veins: threads of foam that break off the crest and stream down the steep wall.
  float veins = smoothstep(0.58, 0.95, vein + 0.3 * (streak - 0.5)) * onFace * smoothstep(0.35, 0.75, size)
    * (0.1 + 0.42 * exp(-max(q, 0.0) / 38.0)) * (0.4 + 0.6 * h01);
  // Where the lip comes down the trough is beaten white and stays aerated all round it.
  float landing = bell((d - lipOut(vWorld.x, 1.0)) / (0.2 * width)) * smoothstep(0.86, 1.0, hit) * (1.0 - smoothstep(0.58 * hollow, 0.8 * hollow, q));
  solid = max(solid, smoothstep(0.75 - 0.72 * landing, 1.1 - 0.6 * landing, web * 0.7 + churn * 0.5) * smoothstep(0.02, 0.3, landing));
  // Drawn out by the climbing water, so it reads as threads up the wall and never as floes.
  float combing = smoothstep(0.54, 0.8, streak) * dregs * (0.3 + 0.7 * smoothstep(0.3, 0.75, vein));
  float capFoam = max(caps, rows * (0.1 + 0.3 * fb.a));
  float foam = clamp(max(max(solid, capFoam), max(marbled * min(thinFoam * 1.5, 1.0), max(combing, veins))), 0.0, 1.0);

  vec3 color;
  if (gl_FrontFacing) {
    n = safeUnit(n + v * max(0.0, 0.06 - dot(n, v)));

    // Under the lip there is no sky, only the light that comes through the roof.
    float ceiling = lipLanding() * hit;
    float thrown = smoothstep(0.3, 0.85, hit);
    float roofed = thrown * smoothstep(-0.02, 0.05, u) * (1.0 - smoothstep(ceiling - 0.14, ceiling + 0.03, u)) * smoothstep(-16.0, -4.0, q);
    float deepIn = 1.0 - smoothstep(-6.0, 0.75 * hollow, q);

    // ---- the water itself: one function of slope, height and light for flats, wall and crest alike
    float fvLen = length(v.xz);
    vec2 flatView = fvLen > 0.001 ? -v.xz / fvLen : vec2(0.0, 1.0);
    float through = max(dot(flatView, safeUnit(uSunDir.xz)), 0.0);
    float lift = clamp(0.2 + 0.5 * h01 + 0.8 * steep, 0.0, 1.0);
    // Only the top of the wall is a thin sheet, and it only shows on the side the sun is behind: the broad
    // back of the swell is metres of water, and so is the slab a thrown lip hangs from.
    float thin = smoothstep(0.62, 1.0, h01);
    thin = thin * thin * smoothstep(0.3, 0.75, size) * backlit(ng) * mix(0.6, LIP_ROOT_THIN, thrown) * (0.35 + 0.65 * through);
    // From overhead the eye goes down into the deep, not through the wedge to the lit side.
    thin *= 1.0 - 0.75 * smoothstep(0.25, 0.75, v.y);
    float sunLit = max(dot(n, uSunDir), 0.0) * (1.0 - 0.8 * roofed);
    vec3 body = waterBody(lift, thin * (0.55 + 0.6 * streak), sunLit, through);
    // Sand and bubbles churned into the wall show as paler and darker threads up it.
    body *= mix(1.0, 0.74 + 0.5 * streak, wall);
    // Behind the avalanche the sea stays milky with air for a long time.
    float aerated = clamp(max(wake * 0.75, cover) * (0.45 + 0.7 * churn), 0.0, 1.0);
    body = mix(body, uGlow * (0.42 + 0.16 * uGlowPower) + uMid * 0.42 + 0.03, aerated * 0.62);
    body *= 1.0 - 0.3 * roofed * deepIn;

    // Unresolved chop never adds up to a perfect mirror, and a concave wall mostly mirrors itself.
    float fresnel = 0.02 + 0.98 * safePow(1.0 - clamp(0.55 * dot(n, v) + 0.45 * facing + 0.07, 0.0, 1.0), 5.0);
    fresnel *= mix(0.95, 0.56, wall);
    float farness = smoothstep(40.0, 900.0, dist);
    vec3 mirror = seaMirror(reflect(-v, n), farness + 0.4 * uRipple);
    mirror = mix(mirror, waterBody(1.0, 0.5, 0.0, through) * mix(1.0, 0.55, deepIn), roofed * 0.9);
    color = mix(body, mirror, fresnel);

    // Sun on the chop: a tight sparkle near the lens that widens into a road of light toward the horizon.
    float open = (1.0 - 0.85 * uCloud * uCloud) * (1.0 - 0.9 * roofed);
    float sparkle = glint(n, v, mix(360.0, 34.0, farness)) * mix(2.2, 0.42, farness) + glint(n, v, 22.0) * 0.07;
    color += mix(uSunColor, vec3(dot(uSunColor, vec3(0.3, 0.55, 0.15))), 0.3) * sparkle * open;

    // Where the sun comes through the pitching lip it lays its net over the lower wall and the trough.
    if (roofed > 0.02 && uCloud < 0.95) {
      // It belongs to the lip and not to the water under it, which runs up the wall through the light.
      vec2 fallen = vec2(vWorld.x + 0.35 * d, 0.6 * d + 0.24 * vWorld.y);
      // Beside the lens its meshes are a hand wide. Down the line only the broad ones can be told apart.
      float net = mix(0.4 * caustic(fallen * 2.1 + 0.31), 0.85 * caustic(fallen), smoothstep(5.0, 34.0, dist));
      float shaft = smoothstep(0.38, 0.68, 0.65 * c1.r + 0.35 * warp.r) * smoothstep(0.06, 0.34, u) * (0.4 + 0.6 * smoothstep(-8.0, 0.5 * hollow, q));
      vec3 beam = uGlow * uGlowPower * 0.95 + uSunColor * vec3(0.075, 0.095, 0.024);
      color += beam * (0.1 + 1.05 * net) * shaft * roofed * (1.0 - uCloud * uCloud) * (0.45 + 0.55 * through);
    }

    if (foam > 0.003) {
      vec2 rough = (fa.gb - 0.5) * 1.5 + (fb.gb - 0.5) * 1.1;
      vec3 fn = safeUnit(ng - tx * rough.x - tz * rough.y);
      // Each clump is lit on the side that faces the sun.
      float relief = dot(rough, safeUnit(uSunDir.xz)) * 0.9;
      // A field of whitewater is heaps with water-grey valleys between them, not a sheet of paper.
      float heap = smoothstep(0.36, 0.6, 0.42 * fa.r + 0.33 * c2.r + 0.25 * fb.r + 0.16 * relief);
      float valley = (1.0 - heap) * smoothstep(0.25, 0.8, max(cover, wake));
      vec3 white = foamLight(fn, 0.3 + 0.42 * web + 0.3 * churn + relief - 0.34 * valley);
      white *= 1.05 - 0.2 * valley;
      // Thin foam still lets the green through.
      white = mix(white * 0.82 + uGlow * 0.08, white, max(solid, capFoam));
      white = mix(white, white * vec3(0.56, 0.74, 0.68) + uGlow * 0.06, roofed * mix(0.6, 1.0, deepIn));
      color = mix(color, white, foam);
    }

    // ---- contact shadow under the board
    vec2 toRider = vWorld.xz - uRider.xz;
    color *= 1.0 - uRider.w * 0.55 * exp(-dot(toRider, toRider) * 0.55);
  } else {
    // ---- from below: a window of sky straight up, the dim mirror of the deep all round it
    vec3 upRay = -v;
    float window = smoothstep(0.6, 0.8, clamp(dot(upRay, n), 0.0, 1.0));
    vec3 sky = skyGradient(safeUnit(vec3(upRay.x + n.x * 0.7, abs(upRay.y) + 0.4, upRay.z + n.z * 0.7))) * vec3(0.7, 0.94, 0.88);
    sky += uSunColor * 0.5 * glint(n, upRay, 14.0) * (1.0 - 0.85 * uCloud * uCloud);
    color = mix(uDeep * 0.95 + uMid * 0.3, sky, window);
    // Foam overhead is a lamp: daylight scattered down through a ceiling of bubbles.
    float lamp = smoothstep(0.12, 0.7, max(cover, 0.75 * wake) * (0.55 + 0.9 * churn));
    vec3 milk = (uGlow * uGlowPower * 0.75 + mix(uZenith, uHorizon, 0.5) * 0.5 + 0.1) * (0.5 + 0.7 * web * churn + 0.3 * fa.r);
    color = mix(color, milk, lamp * 0.9);
  }

  color = applyHaze(color, toPoint);
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function kl(e){const t=Math.round(e*.54),o=-16,s=50,a=(s-o)/t,i=[];for(let u=0;u<=t;u+=1)i.push(o+a*u);const n=(u,d)=>{let p=1.0001,f=3;for(let b=0;b<60;b+=1){const x=(p+f)/2;a*(x**u-1)/(x-1)<d?p=x:f=x}const m=[];let w=0,g=a;for(let b=0;b<u;b+=1)w+=g,g*=p,m.push(w);return m},r=e-t,l=Math.round(r*.52),h=n(l,3200).map(u=>o-u),c=n(r-l,1500).map(u=>s+u);return[...h.reverse(),...i,...c]}function Sl(e){const t=[];for(let s=0;s<=e;s+=1)t.push(Math.sinh(6.2*(s/e*2-1))/Math.sinh(6.2)*3200);return t}function zl(e){const t=Sl(e),o=kl(e),s=new Float32Array(t.length*o.length*3);let a=0;for(const l of o)for(const h of t)s[a]=h,s[a+2]=l,a+=3;const i=[],n=t.length;for(let l=0;l<o.length-1;l+=1)for(let h=0;h<n-1;h+=1){const c=l*n+h;i.push(c,c+1,c+n,c+1,c+n+1,c+n)}const r=new gt;return r.setAttribute("position",new nt(s,3)),r.setIndex(i),r}const Yi=-560,Al={low:0,medium:1,high:2};function Qi(e){const t={WATER_TIER:Al[e.tier]};return e.tier!=="low"&&(t.CLOUD_MIRROR=1),t}class Tl{mesh;center=new yt;rider=new Uo;constructor(t,o,s){const a=new se({vertexShader:yl,fragmentShader:Ml,uniforms:{...o,...s,uCenter:{value:this.center},uRider:{value:this.rider},uShoreZ:{value:Yi}},side:Ht,defines:Qi(t)});this.mesh=new Y(zl(t.oceanSegments),a),this.mesh.frustumCulled=!1}follow(t,o,s){this.center.set(t,0),this.rider.set(o.x,o.y,o.z,s)}dispose(){this.mesh.geometry.dispose(),this.mesh.material.dispose()}}const Ga=`
vec4 calm(vec2 uv) { return textureLod(uNoise, uv, 5.0); }
`,Rl=`
${Ee}
${we}
uniform sampler2D uNoise;
uniform float uDir;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec4 vLip;
varying vec2 vJet;
varying vec2 vFoot;
${vo}
${Ga}
vec3 lipPoint(float x, float s) {
  return vec3(x, lipHeightAt(x, s), waveCrestZ(x) - lipOut(x, s));
}
void main() {
  float along = 1.0 - safePow(1.0 - position.x, 1.45);
  float x = waveLineX(uDir, mix(-30.0, 1.3 * uHollow * (1.0 + 0.3 * uBowl), along));
  float q = wavePocket(x);
  float width = waveWidth(q);
  float thrown = lipThrow(x);
  float arc = position.y;

  // A ragged leading edge: fingers of water reach ahead of the curtain, clamped so they never hook past s=1 into a sharp shard.
  float ragged = calm(vec2(x * 0.021, uTime * 0.02)).r;
  float finger = calm(vec2(x * 0.083 + 0.4, uTime * 0.05)).r;
  float shred = calm(vec2(x * 0.13 + 0.1, uTime * 0.09)).r;
  float reach = smoothstep(0.35, 0.85, thrown);
  float hung = min(1.0, 0.78 + 0.14 * ragged + (0.28 * (finger - 0.5) + 0.18 * (shred - 0.5)) * reach);
  // The sheet falls steeply at the end: with the throw all but complete its edge is still metres up. Only
  // where it is really in the water does it hang to its full length.
  float hangs = lipHeightAt(x, 1.0) - waveHeight(x, waveCrestZ(x) - lipOut(x, 1.0));
  float landed = (1.0 - smoothstep(0.3, 3.0, hangs)) * smoothstep(0.6, 0.95, thrown);
  float s = sin(1.5707963 * arc) * mix(hung, 1.0, landed);
  vec3 p = lipPoint(x, s);

  float e = 0.03;
  vec3 side = lipPoint(x + 0.5, s) - lipPoint(x - 0.5, s);
  vec3 fall = lipPoint(x, s + e) - lipPoint(x, max(s - e, 0.0));
  float fallLen = length(fall);
  fall = fallLen > 0.0001 ? fall / fallLen : vec3(0.0, 0.0, -1.0);
  vec3 out_ = safeUnit(cross(side, fall));

  // A slab where it leaves the crest, drawn out to a sheet a hand thick at its edge. It thins to nothing
  // at the mouth, where the wave has only begun to throw, and at the back, where it has already fallen in.
  float backTaper = smoothstep(-28.0, -9.0, q);
  float mouthTaper = smoothstep(0.05, 0.34, thrown);
  float lump = calm(vec2(x * 0.045, arc * 0.5 * thrown - uTime * 0.16)).r;
  float slab = smoothstep(0.0, 0.2, arc) * mix(1.0, 0.13, smoothstep(0.2, 0.95, arc));
  float thick = uAmp * 0.075 * slab * (0.3 + 0.7 * thrown) * mouthTaper * backTaper * (0.75 + 0.5 * lump);

  float round_ = 3.14159265 * position.z;
  float ca = cos(round_);
  float sa = sin(round_);
  p += out_ * thick * (0.5 + 0.5 * ca);
  p += fall * thick * 0.5 * sa;

  // The edge is broken water and heaves about.
  vec4 rough = calm(vec2(x * 0.11, arc * 0.5 - uTime * 0.2));
  p += (vec3(rough.g, rough.r, rough.b) - 0.5) * vec3(0.5, 1.0, 1.0) * uAmp * 0.04 * smoothstep(0.6, 1.0, arc) * (0.35 + 0.65 * thrown) * backTaper;
  // Its foot stands in the water, not on it: no hem to be seen.
  p.y -= 1.6 * landed * smoothstep(0.88, 1.0, arc);
  // The far end sinks into the pile it has become.
  p.y -= (1.0 - backTaper) * 1.6 * smoothstep(0.1, 0.8, arc);
  // The root starts inside the crest, just behind its line, and comes up through the surface: two opaque
  // sheets of the same water crossing, with no edge to line up.
  float seat = 1.0 - smoothstep(0.0, 0.1, arc);
  seat *= seat;
  p.z += seat * 0.05 * width;
  p.y = mix(p.y, waveHeight(p.x, p.z) - 0.15, seat);

  vFoot = vec2(p.y - waveHeight(p.x, p.z), landed);
  vNormalW = safeUnit(out_ * ca + fall * sa + vec3(0.0, 0.0001, 0.0));
  vWorld = p;
  vLip = vec4(q, arc, thrown, position.z);
  vJet = vec2(x, arc * uAmp * (0.35 + 1.15 * thrown));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`,_l=`
${we}
${_t}
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec4 vLip;
varying vec2 vJet;
/** Height over the water, and whether the edge below has reached it, 0..1. */
varying vec2 vFoot;
${ja}
${Is}
void main() {
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  vec3 v = -toPoint / dist;
  vec3 smoothN = safeUnit(vNormalW);
  float q = vLip.x;
  float arc = vLip.y;
  float thrown = vLip.z;
  float inside = smoothstep(0.4, 0.75, vLip.w);
  float landed = vFoot.y;
  float fromTip = (1.0 - arc) * uAmp * (0.35 + 1.15 * thrown);
  float near = 1.0 / (1.0 + dist * dist * 0.004);

  // ---- water drawn out into threads along the fall
  vec2 jet = vec2(vJet.x, vJet.y - 7.0 * uTime);
  vec4 wide = texture2D(uNoise, jet * vec2(0.046, 0.014));
  vec4 tight = texture2D(uNoise, jet * vec2(0.17, 0.045) + wide.r * 0.09);
  vec4 thread = texture2D(uNoise, jet * vec2(0.55, 0.12) + (wide.gb - 0.5) * 0.16 + 0.31);
  // The finest one is what its edges are made of, so no machine goes without it.
  vec4 hair = texture2D(uNoise, jet * vec2(1.7, 0.42) + (tight.gb - 0.5) * 0.22 + 0.73);

  // ---- where the sheet has come apart: fingers first, then rags, then nothing
  float rag = (0.4 * thread.r + 0.3 * tight.r + 0.3 * hair.r - 0.22) / 0.56;
  // Hanging in the air the edge is long fingers and drips; where it goes into the water only its last metre is torn.
  float tear = 1.0 - smoothstep(0.0, mix(7.5, 0.9, landed), fromTip + (7.0 * (wide.r - 0.5) + 6.0 * (thread.r - 0.5)) * (1.0 - 0.85 * landed));
  // The last of it is always gone, or a piece of the mesh's own straight hem is left hanging.
  tear = max(tear, 1.0 - smoothstep(0.3, 1.8, fromTip));
  float unborn = 1.0 - smoothstep(0.08, 0.42, thrown);
  float spent = 1.0 - smoothstep(-27.0, -11.0, q + 10.0 * (wide.r - 0.5));
  // No outline either: where the sheet turns its back it frays against whatever is behind it.
  float edgeOn = 1.0 - smoothstep(0.04, 0.34, abs(dot(smoothN, v)));
  // Where it leaves the crest the ocean's own surface lies just under it, so it can come out of that in tongues.
  // From on top of the wave a sheet that starts all at once is a ruled line across the picture.
  float root = (1.0 - smoothstep(0.0, 0.2, arc + 0.34 * (wide.r - 0.5) + 0.26 * (thread.r - 0.5))) * (1.0 - inside);
  float gone = max(max(max(tear, root) * 0.98, mix(0.62, 0.8, landed) * edgeOn * smoothstep(0.3, 0.8, arc)), max(unborn, spent));
  // Between the lens and the surfer the curtain hangs in strings: whatever else happens, they can be made out through it.
  vec3 mv = (viewMatrix * vec4(vWorld, 1.0)).xyz;
  gone = max(gone, 0.8 * (1.0 - inTheWay(mv, max(-mv.z, 0.05), 1.4 * (0.5 - wide.r))));
  float alpha = clamp((rag - gone * 1.1) / 0.08 + 1.0, 0.0, 1.0) * smoothstep(0.65, 2.4, dist);
#ifdef LIP_COVERAGE
  // One pixel of soft edge, resolved by the multisample mask.
  alpha = clamp((alpha - 0.5) / max(fwidth(alpha), 0.001) + 0.5, 0.0, 1.0);
  if (alpha < 0.03) discard;
#else
  if (alpha < 0.5) discard;
  alpha = 1.0;
#endif

  // Seen through a tear, from inside the sheet, the far skin is still the same water.
  if (dot(smoothN, v) < 0.0) smoothN = -smoothN;
  float weave = smoothstep(0.3, 0.7, 0.2 * wide.r + 0.28 * tight.r + 0.3 * thread.r + 0.22 * mix(0.5, hair.r, near));
  vec2 bump = (wide.gb - 0.5) * 0.5 + (tight.gb - 0.5) * 0.6 + (thread.gb - 0.5) * 0.6 + (hair.gb - 0.5) * 0.7 * near;
  vec3 n = safeUnit(smoothN + vec3(bump.x, bump.y * 0.3, bump.y * 0.6) * mix(0.5, 0.4, inside) * (0.25 + 0.75 * smoothstep(0.0, 0.3, arc)));

  // ---- the water in the sheet: the ocean's own colour, thinner toward the edge
  float fvLen = length(v.xz);
  vec2 flatView = fvLen > 0.001 ? -v.xz / fvLen : vec2(0.0, 1.0);
  float through = max(dot(flatView, safeUnit(uSunDir.xz)), 0.0);
  float deepIn = 1.0 - smoothstep(-6.0, 0.75 * uHollow, q);
  float sheet = mix(LIP_ROOT_THIN, 1.0, smoothstep(0.2, 0.95, arc)) * (0.62 + 0.6 * (1.0 - weave));
  // Ropes of thicker water hang in it, darker than the glass between them.
  float thin = clamp(sheet * (0.5 + 0.62 * smoothstep(0.3, 0.72, wide.r + 0.4 * (tight.r - 0.5))), 0.0, 1.0) * backlit(smoothN);
  float sunLit = max(dot(n, uSunDir), 0.0) * (1.0 - inside);
  vec3 body = waterBody(1.0, thin, sunLit, through);
  body *= (0.74 + 0.5 * weave) * (1.0 - 0.3 * inside * deepIn);

  // The outside mirrors the sky like any other water. The roof of the tube has only the tube to mirror.
  float fresnel = min(0.02 + 0.98 * grazing(n, v, 5.0), 0.6) * 0.62;
  vec3 mirror = seaMirror(reflect(-v, n), 0.4 * uRipple);
  mirror = mix(mirror, waterBody(1.0, 0.5, 0.0, through) * mix(1.0, 0.55, deepIn), inside * 0.9);
  vec3 color = mix(body, mirror, fresnel);
  float open = (1.0 - 0.85 * uCloud * uCloud) * (1.0 - 0.9 * inside);
  color += mix(uSunColor, vec3(dot(uSunColor, vec3(0.3, 0.55, 0.15))), 0.3) * (glint(n, v, 240.0) * 1.3 + glint(n, v, 22.0) * 0.07) * open;

  // The roof lights up in ripples thrown back from the water below.
  if (inside > 0.02 && uCloud < 0.95) {
    float net = caustic(vec2(1.2 * vWorld.x, 1.6 * vWorld.y - 0.5 * vWorld.z));
    color += uGlow * uGlowPower * (0.55 * net) * inside * (0.25 + 0.75 * thin) * (1.0 - uCloud * uCloud) * (1.0 - 0.5 * deepIn);
  }

  // ---- air beaten into it: threads that thicken toward the edge until the edge is all white
  float strand = 0.2 * tight.a + 0.3 * thread.a + 0.22 * thread.r + 0.28 * mix(thread.r, hair.a, near);
  float torn = mix(1.04, 0.54, smoothstep(0.2, 0.95, arc)) + 0.1 * inside - 0.25 * (wide.r - 0.5);
  float strands = smoothstep(torn - 0.06, torn + 0.26, strand + 0.14 * smoothstep(0.8, 1.0, arc));
  float froth = (1.0 - smoothstep(0.2, 4.0, fromTip + 5.0 * (weave - 0.5) + 6.0 * (tight.r - 0.5))) * smoothstep(0.24, 0.72, thrown);
  float crest = (1.0 - smoothstep(0.03, 0.3, arc)) * smoothstep(0.5, 0.72, 0.5 * tight.r + 0.5 * thread.r) * (1.0 - inside) * 0.68;
  // Outside, the curtain is white from where it lands. Inside, the roof stays green water for a few
  // lengths behind the rider: the foam ball is further back than the lens.
  float ragged = 9.0 * (wide.r - 0.5) + 7.0 * (thread.r - 0.5);
  float broken = mix(1.0 - smoothstep(-14.0, 2.0, q + ragged), 1.0 - smoothstep(-25.0, -10.0, q + ragged), inside);
  float splash = smoothstep(0.78, 1.0, thrown) * (1.0 - smoothstep(0.2, 2.2, vFoot.x + 1.2 * (tight.r - 0.5)));
  // Where the wave has only begun to throw, the stub of lip is still green water: it thins out, it does not whiten.
  float heavy = max(max(froth, broken), max(splash, smoothstep(0.08, 0.45, max(tear * 0.85, spent))));
  float foam = clamp(max(heavy, max(strands * 0.88, crest)), 0.0, 1.0);
  if (foam > 0.003) {
    vec2 lumps = vec2(vWorld.x * 0.12 + vWorld.z * 0.09, vWorld.y * 0.085 + vWorld.z * 0.05 + uTime * 0.42);
#if WATER_TIER >= 2
    vec4 clot = texture2D(uNoise, lumps);
#else
    vec4 clot = tight.brga;
#endif
    float relief = mix(0.42 + 0.34 * tight.r + 0.3 * thread.r, 0.46 + 2.2 * (clot.r - 0.5) + 1.1 * (hair.r - 0.5) + 1.0 * (tight.r - 0.5), heavy);
    vec2 heap = (clot.gb - 0.5) * 1.5 + (hair.gb - 0.5) * 0.8;
    vec3 fluffy = safeUnit(mix(n, n * 0.45 + vec3(0.0, 0.45, 0.0), heavy) + vec3(heap.x, heap.y, 0.6 * (heap.x - heap.y)) * heavy);
    vec3 white = foamLight(fluffy, max(relief, 0.34));
    // Thin foam still lets the green through, and inside the tube it is lit by the tube.
    white = mix(white * 0.82 + uGlow * 0.08, white, heavy);
    // Falling water is a bundle of ropes, and between them there is shadow.
    white *= 0.72 + 0.4 * thread.r + 0.24 * (tight.r - 0.2);
    // From a few metres away the threads themselves can be made out.
    white *= mix(1.0, 0.62 + 0.76 * hair.r, near * (1.0 - 0.5 * inside));
    white = mix(white, white * vec3(0.56, 0.74, 0.68) + uGlow * 0.06, inside * mix(0.6, 1.0, deepIn) * (1.0 - 0.5 * froth));
    color = mix(color, white, foam);
  }

  gl_FragColor = vec4(applyHaze(color, toPoint), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,Cl=`
${Ee}
${we}
uniform sampler2D uNoise;
uniform float uDir;
varying vec3 vWorld;
varying vec4 vHeap;
varying float vLeft;
${vo}
${Ga}
${Is}
void main() {
  float x = waveLineX(uDir, mix(-46.0, 0.7 * uHollow * (1.0 + 0.3 * uBowl), position.x));
  float v = position.y;
  float heave = calm(vec2(x * 0.021 + 0.2, v * 0.06 - uTime * 0.17)).r;
  float knot = calm(vec2(x * 0.062 + 0.3, v * 0.17 - uTime * 0.31)).r;
  float curd = textureLod(uNoise, vec2(x * 0.15, v * 0.34 - uTime * 0.52), 4.0).r;
  float z = waveCrestZ(x) - splashOut(x, v);
  float rise = splashHeight(x, v) * clamp(0.18 + 0.75 * heave + 0.55 * (knot - 0.35) + 0.4 * (curd - 0.5), 0.1, 1.0);
  vec3 p = vec3(x, waveHeight(x, z) + rise - 0.06, z);
  // Billows lean about: a heap that is a function of its footprint alone still looks ironed.
  float loose = smoothstep(0.0, 2.0, rise);
  p.x += (knot - 0.5) * 3.4 * loose;
  p.z += (curd - 0.5) * 2.4 * loose;
  vWorld = p;
  vHeap = vec4(v, splashSize(x), rise, curd);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  // White water stands behind it as well: letting the rider through leaves no hole.
  vLeft = inTheWay(mv.xyz, max(-mv.z, 0.4), 0.3);
  gl_Position = projectionMatrix * mv;
}
`,Pl=`
${we}
${_t}
varying vec3 vWorld;
varying vec4 vHeap;
varying float vLeft;
${ja}
void main() {
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  vec3 v = -toPoint / dist;
  vec3 facet = safeUnit(cross(dFdx(vWorld), dFdy(vWorld)));
  if (dot(facet, v) < 0.0) facet = -facet;
  // Three planes would be better; one that leans with the heap is a third of the price.
  vec2 at = vec2(vWorld.x + 0.35 * vWorld.z, vWorld.y * 1.3 + 0.8 * vWorld.z);
  vec4 roll = texture2D(uNoise, at * 0.045 + vec2(0.03, -0.32) * uTime);
  vec4 grain = texture2D(uNoise, at * 0.15 + roll.gb * 0.1 + vec2(-0.06, -0.5) * uTime);
  vec4 gob = texture2D(uNoise, at * 0.55 + grain.gb * 0.12 + vec2(0.0, -0.9) * uTime);
  float mass = 0.4 * roll.r + 0.35 * grain.r + 0.25 * gob.r;
  // It has no outline to speak of: seen edge-on, along its foot and along its rim it comes apart into rags.
  float square = clamp(dot(facet, v), 0.0, 1.0);
  float rim = 1.0 - smoothstep(0.05, 0.55, square);
  float foot = max(smoothstep(0.5, 1.0, abs(vHeap.x)), 1.0 - smoothstep(0.05, mix(0.45, 0.9, smoothstep(0.3, 0.7, vHeap.y)), vHeap.z));
  float gone = 0.2 + 0.28 * rim + 0.34 * foot + 0.24 * (1.0 - smoothstep(0.0, 0.3, vHeap.y));
  float a = smoothstep(gone, gone + 0.16, mass + 0.05 * (gob.a - 0.5)) * (1.0 - smoothstep(0.88, 1.0, abs(vHeap.x))) * smoothstep(0.0, 0.1, vHeap.y);
  a *= smoothstep(1.2, 5.0, dist) * vLeft;
  if (a < 0.02) discard;
  vec3 bumps = vec3((roll.g - 0.5) * 1.5 + (grain.g - 0.5) * 1.7 + (gob.g - 0.5) * 1.1, 0.35, (roll.b - 0.5) * 1.5 + (grain.b - 0.5) * 1.7 + (gob.b - 0.5) * 1.1);
  vec3 n = safeUnit(facet * 0.75 + bumps);
  // Hollows between the billows are where the light does not get to.
  float depth = 0.3 + 1.35 * (mass - 0.32) + 0.22 * smoothstep(0.0, 3.0, vHeap.z) + 0.3 * (vHeap.w - 0.5);
  vec3 color = foamLight(n, depth);
  gl_FragColor = vec4(applyHaze(color, toPoint), clamp(a * 0.96, 0.0, 0.96));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,Ll=`
${we}
uniform sampler2D uNoise;
uniform float uDir;
uniform float uRipple;
varying vec3 vWorld;
varying vec4 vDrift;
varying float vClear;
${vo}
${Ga}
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
  p.y = lipHeightAt(x, 0.0) - 0.25 + lift + (flap - 0.5) * 4.5 * t;
  p.x += (flap - 0.5) * 3.0 * t;
  float water = waveHeight(p.x, p.z);
  p.y = max(p.y, water + 2.5 * t);
  vClear = p.y - water;
  vWorld = p;
  float broken = 1.0 - smoothstep(-55.0, -18.0, q);
  float ahead = 1.0 - smoothstep(1.2 * uHollow, 3.0 * uHollow, q);
  vDrift = vec4(x, t, smoothstep(0.45, 0.85, size) * ahead * (1.0 - broken), gust);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`,El=`
${we}
${_t}
varying vec3 vWorld;
varying vec4 vDrift;
varying float vClear;
void main() {
  float t = vDrift.y;
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  float run = t * 0.55 - uTime * 0.62;
  float comb = texture2D(uNoise, vec2(vDrift.x * 0.09 + t * 0.12, run * 0.5)).r;
  float hair = texture2D(uNoise, vec2(vDrift.x * 0.31 + comb * 0.1, run * 1.3)).r;
  float puff = texture2D(uNoise, vec2(vDrift.x * 0.028, run * 0.8 + 0.3)).r;
  float body = 0.42 * comb + 0.26 * hair + 0.32 * puff;
  // Streamers combed out by the wind, with gaps between them: seen flat-on it is a veil, never a sheet.
  float a = smoothstep(0.4 + 0.26 * t, 0.74 + 0.16 * t, body) * safePow(1.0 - t, 1.25) * smoothstep(0.0, 0.16, t);
  a *= vDrift.z * (0.7 + 0.8 * vDrift.w) * (0.62 + 0.4 * uRipple);
  a *= smoothstep(2.0, 9.0, dist) * smoothstep(0.1, 2.2, vClear);
  vec3 flatN = cross(dFdx(vWorld), dFdy(vWorld));
  float flatLen = length(flatN);
  float square = flatLen > 0.0000001 ? abs(dot(flatN / flatLen, toPoint / dist)) : 0.0;
  a *= mix(1.0, 0.4, smoothstep(0.25, 0.8, square));
  if (a < 0.005) discard;
  float back = safePow(max(dot(toPoint / dist, uSunDir), 0.0), 4.0);
  vec3 color = mix(uZenith, uHorizon, 0.62) * 0.58 + 0.19 + uSunColor * (0.12 * body + 0.28 * back);
  gl_FragColor = vec4(applyHaze(color, toPoint), clamp(a, 0.0, 0.62));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function Nl(e,t){const o=[];for(let s=0;s<=e;s+=1)o.push({s:s/e,round:0});for(let s=1;s<t;s+=1)o.push({s:1,round:s/t});for(let s=e;s>=0;s-=1)o.push({s:s/e,round:1});return o}function la(e,t,o){const s=new Float32Array((e+1)*t*3),a=[];for(let n=0;n<t;n+=1){const[r,l]=o(n);for(let h=0;h<=e;h+=1)s.set([h/e,r,l],(n*(e+1)+h)*3);if(n===t-1)break;for(let h=0;h<e;h+=1){const c=n*(e+1)+h,u=c+e+1;a.push(c,c+1,u,c+1,u+1,u)}}const i=new gt;return i.setAttribute("position",new nt(s,3)),i.setIndex(a),i}const Dl={high:{along:180,down:44,nose:11},medium:{along:132,down:34,nose:9},low:{along:96,down:26,nose:7}};function _n(e,t,o,s,a=new Uo){const{along:i,down:n,nose:r}=Dl[t.tier],l={...o,...s,uDir:{value:e},uFocus:{value:a}},h=Qi(t),c=(m,w,g,b)=>{const x=new se({vertexShader:w,fragmentShader:g,uniforms:l,transparent:!0,depthWrite:!1,side:Ht,defines:h}),k=new Y(m,x);return k.frustumCulled=!1,k.renderOrder=b,k},u=Nl(n,r),d=t.tier==="low"?10:18,p=new Y(la(i,u.length,m=>[u[m].s,u[m].round]),new se({vertexShader:Rl,fragmentShader:_l,uniforms:l,side:Ht,alphaToCoverage:t.antialias,defines:t.antialias?{...h,LIP_COVERAGE:1}:h}));p.frustumCulled=!1;const f=new ue;return f.add(p,c(la(i,d+1,m=>[m/d*2-1,0]),Cl,Pl,4),c(la(Math.round(i*.8),d+1,m=>[(m/d)**1.4,0]),Ll,El,5)),f}function qa(e,t,o,s,a){e.fog=!1,e.defines={...e.defines,...s.defines},e.customProgramCacheKey=()=>`nazare-${a}`,e.onBeforeCompile=i=>{Object.assign(i.uniforms,t,{uUnit:{value:o}}),i.vertexShader=i.vertexShader.replace("#include <common>",`#include <common>
attribute vec3 shade;
varying vec3 vShade;
varying vec3 vPlace;
varying vec3 vUpright;
varying vec3 vSeen;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vShade = shade;
vPlace = position;
vUpright = normal;
vSeen = (modelMatrix * vec4(position, 1.0)).xyz;`),i.fragmentShader=i.fragmentShader.replace("#include <common>",`#include <common>
${_t}
uniform float uUnit;
varying vec3 vShade;
varying vec3 vPlace;
varying vec3 vUpright;
varying vec3 vSeen;`).replace("#include <map_fragment>",`#include <map_fragment>
float coastWet = 0.0;
float coastSoft = 0.0;
{
${s.color}
}`).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.3, coastWet);`).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
normal = safeUnit(mix(normal, nonPerturbedNormal, coastSoft));`).replace("#include <opaque_fragment>",`outgoingLight = applyHaze(outgoingLight, vSeen - cameraPosition);
#include <opaque_fragment>`)}}const Fl=`
  float metres = vPlace.y * uUnit;
  vec2 ground = vPlace.xz * uUnit;
  vec4 broad = texture2D(uNoise, ground * 0.0021 + metres * 0.0013);
  vec4 local = texture2D(uNoise, vMapUv * 0.37 + 0.21);
  vec3 far = texture2D(map, vMapUv * 0.231 + 0.37).rgb;
  vec3 rock = diffuseColor.rgb * (0.58 + 2.15 * dot(far, vec3(0.333)));

  // Fractured limestone & basalt strata: dramatic cool charcoal-slate and salt-weathered stone (no flat tan clay).
  float bed = metres + 13.0 * (broad.r - 0.5) + 2.4 * (local.r - 0.5);
  float layer = texture2D(uNoise, vec2(0.137, bed * 0.0093)).r;
  float leaf = texture2D(uNoise, vec2(0.613, bed * 0.047)).r;
  vec3 tint = mix(vec3(0.56, 0.54, 0.51), vec3(0.92, 0.86, 0.76), smoothstep(0.46, 0.72, layer));
  tint = mix(tint, vec3(0.66, 0.54, 0.44), smoothstep(0.56, 0.78, leaf) * 0.34);
  tint = mix(tint, vec3(0.32, 0.34, 0.37), (1.0 - smoothstep(0.34, 0.56, layer)) * 0.72 * smoothstep(0.32, 0.62, leaf));
#ifdef SHORE
  tint = mix(tint, vec3(0.72, 0.64, 0.53), 0.26);
  float black = 1.0 - smoothstep(10.0, 28.0, bed + 7.0 * (local.r - 0.5));
#else
  float black = 1.0 - smoothstep(20.0, 46.0, bed + 10.0 * (local.r - 0.5));
#endif
  // Dark wet North Atlantic charcoal basalt across the lower cliff & surge zone.
  tint = mix(tint, vec3(0.16, 0.175, 0.2), black * 0.92);
  rock *= tint;
  // Rain, salt, and iron seepage draw deep dark vertical curtains down the strata.
  float curtain = texture2D(uNoise, vec2(vMapUv.x * 0.83, vMapUv.y * 0.05)).r;
  rock *= 1.0 - 0.44 * smoothstep(0.48, 0.74, curtain);

  // Muted dark North Atlantic coastal heather & scrub on upper slopes and headland plateau.
  float flat_ = safeUnit(vUpright).y;
  float bushy = texture2D(uNoise, ground * 0.031).r;
  float fine = texture2D(uNoise, ground * 0.19).r;
  float room = smoothstep(0.42, 0.72, flat_ + 0.5 * (bushy - 0.5)) * smoothstep(0.1, 0.5, vShade.y);
  float ledge = smoothstep(0.45, 0.8, flat_) * smoothstep(0.5, 0.66, bushy) * smoothstep(24.0, 44.0, metres) * 0.75;
  float green = clamp(max(room, ledge), 0.0, 1.0);
  vec3 grass = mix(vec3(0.1, 0.125, 0.068), vec3(0.22, 0.195, 0.115), smoothstep(0.35, 0.68, broad.r + 0.5 * (fine - 0.5)));
  grass = mix(grass, vec3(0.055, 0.08, 0.042), smoothstep(0.42, 0.72, bushy + 0.3 * (fine - 0.5)) * 0.85);
  grass *= 0.65 + 0.65 * fine;
  grass = mix(grass, vec3(0.3, 0.25, 0.18), (1.0 - smoothstep(0.012, 0.035, abs(broad.r - 0.52))) * 0.55);
  rock = mix(rock, grass, green);
  coastSoft = green * 0.7;

  // Praia do Norte beach sand & breaking white shorebreak swash lines.
  float sandy = smoothstep(0.3, 0.75, vShade.z + 0.5 * (bushy - 0.5) + 0.25 * (local.r - 0.5)) * step(0.004, vShade.z);
  if (sandy > 0.001) {
    float comb = texture2D(uNoise, ground * vec2(0.045, 0.21)).r;
    vec3 sand = mix(vec3(0.46, 0.39, 0.31), vec3(0.58, 0.5, 0.39), comb) * (0.86 + 0.24 * fine);
    float reach = 1.2 + 1.15 * sin(uClock * 0.38 + broad.r * 21.0) + 1.5 * (bushy - 0.5);
    float damp_ = 1.0 - smoothstep(1.8, 5.2, metres + 2.4 * (bushy - 0.5));
    sand = mix(sand, sand * vec3(0.38, 0.36, 0.35), damp_);
    float wash = texture2D(uNoise, ground * 0.043 + vec2(0.0, uClock * 0.014)).a;
    // Primary swash tongue + secondary rolling shorebreak foam line.
    float lip = (1.0 - smoothstep(reach - 0.12, reach + 0.28, metres)) * smoothstep(0.24, 0.68, wash + smoothstep(reach - 1.0, reach, metres) * 0.55);
    float breaker = (1.0 - smoothstep(0.2, 2.4, abs(metres - (0.35 + 0.5 * sin(uClock * 0.6 + ground.x * 0.008 + broad.r * 6.0))))) * smoothstep(0.35, 0.78, wash);
    float surfFoam = clamp(max(lip * 0.9, breaker * 0.85), 0.0, 1.0);
    sand = mix(sand, vec3(0.84, 0.87, 0.88), surfFoam);
    rock = mix(rock, sand, sandy);
    coastWet = damp_ * (1.0 - surfFoam) * sandy * 0.92;
    coastSoft = max(coastSoft, sandy * 0.95);
  }
#ifndef SHORE
  // Atlantic surf surge soaking the dark basalt shelves and draining back in white lace threads.
  float surge = 0.5 + 0.5 * sin(uClock * 0.55 + broad.g * 30.0 + local.r * 4.0);
  float soaked = 1.0 - smoothstep(6.0, 19.0, metres + 9.0 * (local.r - 0.5));
  rock *= 1.0 - 0.54 * soaked;
  coastWet = max(coastWet, soaked * 0.92);
  float thread = texture2D(uNoise, vec2(vMapUv.x * 0.9, vMapUv.y * 0.45 + uClock * 0.05)).r;
  float lace = texture2D(uNoise, vMapUv * 0.9 + vec2(0.0, uClock * 0.05)).a;
  float climb = 2.6 + 6.8 * surge;
  float white = (1.0 - smoothstep(climb * 0.25, climb, metres)) * smoothstep(0.5, 0.86, 0.5 * thread + 0.55 * lace + 0.3 * (1.0 - smoothstep(0.0, climb, metres)));
  rock = mix(rock, vec3(0.76, 0.81, 0.83), white * 0.85);
  coastWet *= 1.0 - white;
#endif
  diffuseColor.rgb = rock * vShade.x;
`,Wl=`
  float metres = vPlace.y * uUnit;
  vec4 broad = texture2D(uNoise, vMapUv * 0.13 + 0.4);
  float curtain = texture2D(uNoise, vec2(vMapUv.x * 0.9, vMapUv.y * 0.07)).r;
  vec3 stone = diffuseColor.rgb * (0.95 + 0.7 * broad.r);
  stone = mix(stone, vec3(dot(stone, vec3(0.3, 0.55, 0.15))), 0.22);
  // Salt-bleached to windward, soot and lichen under the ledges.
  stone = mix(stone, stone * vec3(0.52, 0.5, 0.46), smoothstep(0.5, 0.8, curtain) * 0.55);
  stone = mix(stone, stone * vec3(0.95, 0.82, 0.58), smoothstep(0.52, 0.7, broad.a) * 0.25);
  diffuseColor.rgb = stone * vShade.x;
`,Il=`
  float grime = texture2D(uNoise, vec2(vPlace.x + vPlace.z, vPlace.y * 0.22) * 0.043).r;
  float blotch = texture2D(uNoise, vec2(vPlace.x - vPlace.z, vPlace.y) * 0.09).r;
  diffuseColor.rgb *= vShade.x * (0.8 + 0.3 * blotch) * (1.0 - 0.3 * smoothstep(0.5, 0.78, grime));
`;function Cn(e,t,o,s){const a=new Re({...e,side:Ht,roughness:1});return a.normalScale.setScalar(s?1.3:1.15),qa(a,t,o,{color:Fl,defines:s?{SHORE:1}:{}},s?"shore":"rock"),a}function Hl(e,t,o){const s=new Re({...e,vertexColors:!0,side:Ht});return qa(s,t,o,{color:Wl},"masonry"),s}function Ol(e,t,o){const s=new Re({vertexColors:!0,roughness:o,side:Ht});return qa(s,e,t,{color:Il},"paint"),s}function Hs(e,t,o){return new se({vertexShader:t,fragmentShader:o,uniforms:{...e},transparent:!0,depthWrite:!1,side:Ht})}const Ul=`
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
`,Bl=`
${_t}
varying vec2 vEdge;
varying vec3 vWorld;
varying float vSurge;
void main() {
  // Organic, softly feathered surf-surge foam around cliffs & sea stacks (zero hard polygonal skirts).
  vec2 at = vec2(vEdge.y, vEdge.x * 58.0);
  vec2 roll = vec2(0.0, -uClock * 0.95);
  vec4 big = texture2D(uNoise, (at + roll) * 0.014);
  vec4 mid = texture2D(uNoise, (at + roll * 1.6) * vec2(0.042, 0.052) + big.gb * 0.14);
  vec4 tiny = texture2D(uNoise, (at + roll * 0.7) * 0.15 + mid.gb * 0.09);
  float web = 0.52 * mid.a + 0.48 * tiny.a;
  float reach = 0.14 + 0.46 * big.r + 0.18 * vSurge;
  float warped = vEdge.x + 0.3 * (mid.r - 0.5) + 0.18 * (big.g - 0.5);
  float boil = (1.0 - smoothstep(reach * 0.15, reach, warped)) * smoothstep(0.28, 0.66, web + 0.25 * vSurge);
  float veil = (1.0 - smoothstep(0.22, 0.92, warped)) * smoothstep(0.46, 0.82, web + 0.65 * (big.r - 0.5));
  float innerSoft = smoothstep(0.0, 0.12, vEdge.x);
  float outerSoft = 1.0 - smoothstep(0.55, 0.98, vEdge.x + 0.22 * (big.r - 0.5));
  float a = clamp(max(boil * 0.82, veil * 0.55) * innerSoft * outerSoft, 0.0, 0.84);
  if (a < 0.015) discard;
  vec2 slope = (mid.gb - 0.5) * 1.3 + (tiny.gb - 0.5) * 0.9;
  vec3 n = safeUnit(vec3(slope.x, 1.0, slope.y));
  float sun = clamp(dot(n, uSunDir) * 0.75 + 0.25, 0.0, 1.0);
  vec3 sunTint = mix(vec3(dot(uSunColor, vec3(0.3, 0.55, 0.15))), uSunColor, 0.45);
  vec3 color = mix(uZenith, uHorizon, 0.5) * 0.42 + 0.15 + sunTint * 0.24 * sun;
  color *= 0.48 + 0.58 * smoothstep(0.25, 0.75, 0.5 * mid.r + 0.4 * tiny.r + 0.15 * boil);
  color = mix(uMid * 0.85 + uGlow * 0.18, color, smoothstep(0.08, 0.58, a));
  gl_FragColor = vec4(applyHaze(color, vWorld - cameraPosition), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,jl=`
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
  float size = puff.w * mix(0.85 + 0.4 * life, (0.55 + 0.75 * sqrt(life)) * (0.65 + 0.6 * wild), burst.w);
  vec3 p = puff.xyz;
  p.x += burst.w * (wild - 0.5) * puff.w * 1.4;
  // A veil drifts up whole. A burst stays rooted on the rock that threw it: only its top climbs and falls.
  p.y += burst.z * up * mix(1.0, 0.12, burst.w);
  // Offshore wind carries it back out to sea.
  p.z += life * puff.w * 0.42;
  vec4 center = modelMatrix * vec4(p, 1.0);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  float wide = mix(2.3, 1.0, burst.w);
  float tall = mix(1.0, clamp((0.5 + 1.5 * up) * (0.7 + 0.6 * wild) * burst.z / max(puff.w, 1.0), 0.45, 1.15), burst.w);
  vec3 w = center.xyz + right * position.x * size * wide + vec3(0.0, (position.y + 0.42 * burst.w) * size * tall, 0.0);
  vWorld = w;
  float fade = mix(smoothstep(0.0, 0.3, life) * (1.0 - smoothstep(0.55, 1.0, life)), smoothstep(0.0, 0.07, life) * (1.0 - life) * (1.0 - life) * 1.5, burst.w);
  vPuff = vec4(burst.y * 7.31 + wild, life, fade, burst.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`,Gl=`
${_t}
varying vec2 vUv;
varying vec4 vPuff;
varying vec3 vWorld;
void main() {
  vec2 c = vUv * 2.0 - 1.0;
  float r = length(c);
  float n = texture2D(uNoise, vUv * vec2(0.4, 0.26) + vec2(vPuff.x + uClock * 0.006, vPuff.x * 1.7 - vPuff.y * 0.12)).r;
  float m = texture2D(uNoise, vUv * 0.9 + vec2(vPuff.x * 2.3, -vPuff.y * 0.35)).r;
  float veil = (1.0 - smoothstep(0.15, 1.0, r + 0.7 * (0.5 - m))) * smoothstep(0.25, 0.85, n) * (0.42 + 0.3 * uCloud);
  // A burst off rock is a fan: narrow where it leaves the stone, spread and torn where it tops out,
  // and it comes apart in rags as it falls back rather than fading as a ball.
  float h = vUv.y;
  float side = abs(c.x) / mix(0.5, 0.98, sqrt(h));
  vec2 rays = vec2(c.x / mix(0.3, 1.0, h) * 0.21 + vPuff.x, h * 0.075 - vPuff.y * 0.11 + vPuff.x * 1.7);
  float comb = texture2D(uNoise, rays).r;
  float body = 0.5 * comb + 0.3 * m + 0.2 * n;
  float spent = smoothstep(0.2, 1.0, vPuff.y);
  float blast = (1.0 - smoothstep(0.2, 1.0, side + 1.1 * (0.5 - comb))) * (1.0 - smoothstep(0.3, 0.95, h + 0.9 * (0.5 - m))) * smoothstep(0.0, 0.14, h);
  blast *= smoothstep(0.62 * spent - 0.08, 0.62 * spent + 0.2, body + 0.22 * (1.0 - side) * (1.0 - h));
  float a = clamp(mix(veil * (1.0 - smoothstep(0.85, 1.0, r)), blast * 0.72, vPuff.w) * vPuff.z, 0.0, 1.0);
  if (a < 0.004) discard;
  vec3 toPoint = vWorld - cameraPosition;
  float top = clamp(0.5 + c.y * 0.4 + (n - 0.5) * 0.9, 0.0, 1.0);
  vec3 color = mix(uZenith, uHorizon, 0.62) * mix(0.55, 0.62, vPuff.w) + mix(0.19, 0.3, vPuff.w);
  color = color * mix(0.72, 1.08, top) + uSunColor * mix(0.16, 0.24, vPuff.w) * top * (0.6 + 0.8 * body);
  gl_FragColor = vec4(applyHaze(color, toPoint), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function ql(e){return Hs(e,Ul,Bl)}function Vl(e){return Hs(e,jl,Gl)}const $l=`
${Ee}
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
`,Kl=`
${_t}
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
`;function Xl(e,t){const o=Hs(e,$l,Kl);return o.uniforms.uLength={value:t},o.uniforms.uStrength={value:.5},o.blending=Si,o}const Zl=`
${Ee}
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
`,Yl=`
${Ee}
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
`;function Ql(e){const t=Hs(e,Zl,Yl);return t.uniforms.uStrength={value:.5},t.uniforms.uSweep={value:0},t.blending=Si,t}function Se(e,t,o){const s=Math.min(Math.max((o-e)/(t-e),0),1);return s*s*(3-2*s)}function te(e,t,o,s,a){const i=new Float32Array(e*e);let n=1,r=0;for(let l=0;l<s;l+=1){const h=t*2**l,c=o*2**l;if(h>e/2||c>e/2)break;const u=Float32Array.from({length:h*c},a);for(let d=0;d<e;d+=1){const p=d/e*c,f=Math.floor(p),m=p-f,w=m*m*(3-2*m),g=f*h,b=(f+1)%c*h;for(let x=0;x<e;x+=1){const k=x/e*h,A=Math.floor(k),T=k-A,E=T*T*(3-2*T),N=(A+1)%h,W=u[g+A]*(1-E)+u[g+N]*E,_=u[b+A]*(1-E)+u[b+N]*E;i[d*e+x]+=n*(W*(1-w)+_*w)}}r+=n,n*=.55}return i.map(l=>l/r)}function Ji(e,t,o,s){e[t*4]=o[0]*s,e[t*4+1]=o[1]*s,e[t*4+2]=o[2]*s,e[t*4+3]=255}function tr(e,t,o){return[e[0]+(t[0]-e[0])*o,e[1]+(t[1]-e[1])*o,e[2]+(t[2]-e[2])*o]}function Jl(e){const t=Le(4711),o=te(e,3,2,3,t),s=te(e,10,26,5,t),a=te(e,7,7,5,t),i=te(e,40,40,2,t),n=te(e,9,4,3,t),r=te(e,14,3,3,t),l=te(e,48,64,3,t),h=[];for(let m=0;m<1;m+=.022+t()**2*.085)h.push({from:m,hard:t(),tint:t()});const c=new Uint8Array(e*2);for(let m=0,w=0;m<c.length;m+=1){for(;w<h.length-1&&h[w+1].from<=m/c.length;)w+=1;c[m]=w}const u=new Float32Array(e*e),d=new Float32Array(e*e),p=new Uint8ClampedArray(e*e*4),f=[[114,108,100],[92,88,84],[128,120,109],[72,74,78],[102,97,90]];for(let m=0;m<e;m+=1)for(let w=0;w<e;w+=1){const g=m*e+w;let b=m/e+(o[g]-.5)*.11+(s[g]-.5)*.012;b-=Math.floor(b);const x=c[Math.floor(b*c.length)],k=h[x],A=x+1<h.length?h[x+1].from:1,T=Math.min(b-k.from,A-b)*e,E=(1-Se(.2,5.5,T+5*a[g]))*Se(.3,.62,r[g]+.25*k.hard),N=(1-Se(.012,.05,Math.abs(n[g]-.42-.16*k.hard)))*Se(.35,.7,k.hard),W=.44*k.hard+.3*a[g]+.26*s[g]-.34*E-.32*N-.2*Se(.62,.8,i[g]);u[g]=W;const _=tr(f[Math.floor(k.tint*f.length)],[128,118,108],Se(.5,.78,r[g])*.75),C=(.5+.78*(W-.05)+.34*(l[g]-.5))*(1-.3*E)*(1-.34*N);Ji(p,g,_,C),d[g]=.78+.2*a[g]}return{size:e,relief:u,albedo:p,rough:d,depth:e/46}}function th(e){const t=Le(1577),o=te(e,12,12,4,t),s=te(e,60,60,2,t),a=te(e,18,2,3,t),i=16,n=7,r=new Float32Array(e*e),l=new Float32Array(e*e),h=new Uint8ClampedArray(e*e*4),c=[[152,144,130],[138,130,116],[162,154,140],[124,118,108],[144,135,120]],u=Array.from({length:i},()=>{const d=t(),p=Array.from({length:n},(f,m)=>(m+.28*(t()-.5)+d)%n/n).sort((f,m)=>f-m);return{cuts:p,looks:p.map(()=>({stone:Math.floor(t()*c.length),light:.88+t()*.18,out:t()}))}});for(let d=0;d<e;d+=1){const p=d/e*i,f=Math.floor(p),m=Math.min(p-f,1-(p-f))*(e/i),{cuts:w,looks:g}=u[f];for(let b=0;b<e;b+=1){const x=d*e+b,k=b/e;let A=w.findIndex(I=>I>k);A<0&&(A=0);const T=w[A]<k?w[A]+1:w[A],E=w[(A+w.length-1)%w.length],N=E>k?E-1:E,W=Math.min(m,(k-N)*e,(T-k)*e)+(o[x]-.5)*3,_=Se(.4,3.4,W),C=g[A],F=_*(.55+.25*C.out)+.22*o[x]+.1*s[x];r[x]=F;const H=Se(.5,.8,a[x])*.34,D=tr([158,146,124],c[C.stone],_);Ji(h,x,D,(.72+.3*o[x])*C.light*(1-H)*(.8+.2*_)),l[x]=.86+.12*o[x]-.06*_}}return{size:e,relief:r,albedo:h,rough:l,depth:e/100}}const Pn=new Map;function ha(e,t,o){const s=document.createElement("canvas");s.width=e,s.height=e;const a=s.getContext("2d");if(!a)throw new Error("coastTextures: 2D canvas is unavailable");const i=a.createImageData(e,e);t(i.data),a.putImageData(i,0,0);const n=new Mi(s);return n.wrapS=Fo,n.wrapT=Fo,n.anisotropy=o,n}function eh({size:e,relief:t,albedo:o,rough:s,depth:a},i){const n=c=>(c+e)%e,r=ha(e,c=>c.set(o),i);r.colorSpace=ki;const l=ha(e,c=>{for(let u=0;u<e;u+=1)for(let d=0;d<e;d+=1){const p=u*e+d,f=(t[u*e+n(d-1)]-t[u*e+n(d+1)])*a,m=(t[n(u+1)*e+d]-t[n(u-1)*e+d])*a,w=Math.hypot(f,m,1);c[p*4]=(.5+.5*f/w)*255,c[p*4+1]=(.5+.5*m/w)*255,c[p*4+2]=(.5+.5/w)*255,c[p*4+3]=255}},i),h=ha(e,c=>{for(let u=0;u<s.length;u+=1)c[u*4]=255,c[u*4+1]=s[u]*255,c[u*4+2]=0,c[u*4+3]=255},i);return{map:r,normalMap:l,roughnessMap:h}}const oh={rock:Jl,masonry:th};function Ln(e,t,o){const s=`${e}${t}`,a=Pn.get(s)??oh[e](t);return Pn.set(s,a),eh(a,o)}function sh(e){e.map.dispose(),e.normalMap.dispose(),e.roughnessMap.dispose()}function Jt(e,t,o){let s=Math.imul(e,374761393)^Math.imul(t,668265263)^Math.imul(o,2147483647);return s=Math.imul(s^s>>>13,1274126177),((s^s>>>16)>>>0)/4294967295}function ca(e){return e*e*e*(e*(e*6-15)+10)}function ke(e,t,o){return e+(t-e)*o}function Ss(e,t,o=0){const s=Math.floor(e),a=Math.floor(t),i=Math.floor(o),n=ca(e-s),r=ca(t-a),l=ca(o-i),h=ke(ke(Jt(s,a,i),Jt(s+1,a,i),n),ke(Jt(s,a+1,i),Jt(s+1,a+1,i),n),r),c=ke(ke(Jt(s,a,i+1),Jt(s+1,a,i+1),n),ke(Jt(s,a+1,i+1),Jt(s+1,a+1,i+1),n),r);return ke(h,c,l)}function ut(e,t,o,s){let a=0,i=.5,n=0,r=1;for(let l=0;l<s;l+=1)a+=i*(Ss(e*r+l*17.3,t*r-l*9.1,o*r+l*5.7)*2-1),n+=i,i*=.5,r*=2.03;return a/n}function zs(e,t,o){const s=e/t,a=Math.floor(s),i=s-a,n=Math.min(Math.max((i-.78)/.22,0),1);return ke(Jt(a,o,7),Jt(a+1,o,7),n*n*(3-2*n))}const ft=38,En=470,uo=26,oe=-7;function V(e,t,o){return Z.smoothstep(o,e,t)}function Va(e){return ft+48*V(95,330,-e)}function mo(e,t){return Va(t)+2.6*V(78,130,-t)*ut(e*.035,3.1,t*.035,3)}function As(e){return 23+24*V(60,170,e)+62*V(150,430,e)}class $a{constructor(t,o){this.columns=t,this.rows=o;const s=t*o;this.position=new Float32Array(s*3),this.shade=new Float32Array(s*3),this.uv=new Float32Array(s*2)}position;shade;uv;set(t,o,s,a,i,n,r,l,h){const c=o*this.columns+t;this.position.set([s,a,i],c*3),this.shade.set([1,l,h],c*3),this.uv.set([n,r],c*2)}occlude(t,o){for(let s=0;s<this.rows;s+=1)for(let a=0;a<this.columns;a+=1){const i=t(a,s);let n=0;for(let l=1;l<=5&&s+l<this.rows;l+=1)n+=Math.max(t(a,s+l)-i,0)/(l+1);let r=0;for(const l of[2,4]){const h=t(Math.max(a-l,0),s),c=t(Math.min(a+l,this.columns-1),s);r+=Math.max((h+c)/2-i,0)/l}this.shade[(s*this.columns+a)*3]=1/(1+o*(n*.55+r*.6))}}build(){const t=[];for(let s=0;s<this.rows-1;s+=1)for(let a=0;a<this.columns-1;a+=1){const i=s*this.columns+a,n=i+this.columns;t.push(i,i+1,n+1,i,n+1,n)}const o=new gt;return o.setAttribute("position",new nt(this.position,3)),o.setAttribute("shade",new nt(this.shade,3)),o.setAttribute("uv",new nt(this.uv,2)),o.setIndex(t),o.computeVertexNormals(),o}}function er(e,t,o,s){const a=t+3.2*ut(e*.012,1.7,0,2),i=5.2*(zs(a,5.4,11)-.45)+1.9*(zs(a+1.1,1.9,23)-.5),n=.45+.95*Ss(e*.05,a*.11,5),r=1-Math.abs(ut(e*.021,8.3,t*.004,3)),l=-13*V(.78,1,r)*(1-.35*o),h=7*ut(e*.034+4,t*.012,2.2,3),c=2.6*ut(e*.13,t*.15,9.4,3)+1.1*ut(e*.42,t*.5,1.3,2);return(i*n+l+h+c)*s}function ah(){const e=[];for(let t=0;t<=26;t+=1){const o=En*(1-t/26)**1.25;e.push(new yt(-As(o),-o-12))}for(let t=1;t<8;t+=1){const o=Math.PI*(1-t/8);e.push(new yt(Math.cos(o)*23,-12+Math.sin(o)*17))}for(let t=0;t<=18;t+=1){const o=En*(t/18)**1.25;e.push(new yt(As(o),-o-12))}return e}function nh(e){const t=new Yr(ah());t.arcLengthDivisions=600;const o=t.getLength(),s=.5,a=new yt,i=new yt,n=[],r=.72;for(let l=0;l<e;l+=1){const h=l/(e-1),c=h<r?s*(1-(1-h/r)**1.35):s+(1-s)*((h-r)/(1-r))**1.5;t.getPointAt(Math.min(c,1),a),t.getTangentAt(Math.min(c,1),i),n.push({x:a.x,z:a.y,nx:-i.y,nz:i.x,along:c*o})}return n}const or={high:{columns:420,rows:78,shoreColumns:460,shoreRows:62},medium:{columns:280,rows:56,shoreColumns:300,shoreRows:46},low:{columns:170,rows:34,shoreColumns:190,shoreRows:30}},ua=9;function _a(e,t){const o=Va(e.z),s=oe+(o-oe)*t,a=17*(1-t)**1.9,i=-4.5*Math.exp(-(((s-3.5)/2.6)**2)),n=-4*V(.9,1,t)**2,r=a+i+n+er(e.along,s,t,1),l=V(108,70,-e.z),h=Math.min(Math.max(r,1.5+a*.4),a+9-5*V(.6,.85,t));return r+(h-r)*l}function ih(e){const t=nh(e.columns),o=e.rows+ua,s=new $a(t.length,o),a=new Float32Array(t.length*o);return t.forEach((i,n)=>{const r=Va(i.z);let l=0,h=0,c=oe,u=0;for(let p=0;p<e.rows;p+=1){const f=p/(e.rows-1),m=_a(i,f),w=i.x+i.nx*m,g=i.z+i.nz*m,b=f<1?oe+(r-oe)*f+.8*ut(i.along*.2,f*9,3,2):mo(w,g);p>0&&(h+=Math.hypot(b-c,(m-u)*.35)),c=b,u=m,l=m,a[p*t.length+n]=m,s.set(n,p,w,b,g,i.along/uo,h/uo,V(.9,1,f),0)}const d=As(Math.max(-i.z-12,0));for(let p=1;p<=ua;p+=1){const f=l-(d+l)*(p/ua)**1.6,m=i.x+i.nx*f,w=i.z+i.nz*f,g=e.rows-1+p;a[g*t.length+n]=f,s.set(n,g,m,mo(m,w),w,i.along/uo,(h+(l-f)*.6)/uo,1,0)}}),s.occlude((i,n)=>a[n*t.length+i],.42),{geometry:s.build(),feet:t}}const rh=[{x:-30,z:22,radius:8.5,height:17},{x:-47,z:9,radius:5.5,height:9},{x:8,z:32,radius:6.5,height:10},{x:29,z:25,radius:9,height:14},{x:-62,z:-22,radius:6.5,height:7.5},{x:-74,z:-70,radius:7.5,height:10}];function lh(e,t,o){return Array.from({length:t},(s,a)=>{const i=a/(t-1)*Math.PI*2,n=Math.cos(-i),r=Math.sin(-i),l=1+.35*ut(n*1.1+o,r*1.1,o*3.3,2);return{x:e.x+n*e.radius*l,z:e.z+r*e.radius*l*.8,nx:n,nz:r,along:i*e.radius}})}function hh(e,t,o){const s=Math.round(o.columns*.12)+9,a=Math.round(o.rows*.42),i=lh(e,s,t),n=new $a(s,a),r=new Float32Array(s*a);return i.forEach((l,h)=>{const c=h===s-1?i[0]:l;for(let u=0;u<a;u+=1){const d=u/(a-1),p=oe+(e.height*(1+.5*ut(c.nx*1.4+t*7,c.nz*1.4,1,2)*d)-oe)*d,f=Math.sqrt(1-d**7),m=2.2*d*d,w=t*40+(c.nx+1)*9+(c.nz+1)*14,g=3*(1-d)**2-e.radius*.34*d+er(w,p*1.3+t*11,d,.5),b=e.x+(c.x-e.x+c.nx*g)*f+m,x=e.z+(c.z-e.z+c.nz*g)*f;r[u*s+h]=g-(1-f)*e.radius,n.set(h,u,b,p,x,l.along/uo+t*.31,(p-oe)/uo,0,0)}}),n.occlude((l,h)=>r[h*s+l],.3),{geometry:n.build(),feet:i}}function Nn(e,t,o,s){const a=[0,.12,.28,.48,.72,1],i=e.filter((c,u)=>u%o===0||u===e.length-1),n=[],r=[],l=[];i.forEach((c,u)=>{const d=s(c)-2.2,p=t*(.72+.56*(.5+.5*ut(c.x*.06,c.z*.06,2.3,2)));for(const f of a){const m=d+(p+2.2)*f;n.push(c.x+c.nx*m,.45-.38*f,c.z+c.nz*m),r.push(f,c.along*1.55)}if(u!==i.length-1)for(let f=0;f<a.length-1;f+=1){const m=u*a.length+f,w=m+a.length;l.push(m,m+1,w,m+1,w+1,w)}});const h=new gt;return h.setAttribute("position",new Rt(n,3)),h.setAttribute("edge",new Rt(r,2)),h.setIndex(l),h}function Dn(e){const t=vi(e,!1);if(!t)throw new Error("terrain: parts do not share the same attributes");for(const o of e)o.dispose();return t}function ch(e){const t=or[e],o=ih(t),s=(.8-oe)/(ft-oe),a=[o.geometry],i=e==="low"?2:3,n=[Nn(o.feet,44,i,l=>_a(l,s))],r=o.feet.filter(l=>l.x<26&&l.z>-250).map(l=>{const h=_a(l,s)+2;return{...l,x:l.x+l.nx*h,z:l.z+l.nz*h}});return rh.forEach((l,h)=>{const c=hh(l,h+1,t);a.push(c.geometry),n.push(Nn(c.feet,13,1,()=>1)),r.push(...c.feet.filter(u=>u.nz>.2))}),{rock:Dn(a),apron:Dn(n),impacts:r}}function uh(e,t){const o=or[e],s=o.shoreColumns,a=Math.round(o.shoreRows*.62),i=Math.round(o.shoreRows*.24),n=[8,26,60,130,260,480,800,1300,2e3],r=i+a+n.length,l=new $a(s,r),h=new Float32Array(s*r),c=[[48,-5],[26,-2.2],[6,.1],[-14,1.8],[-44,4.4],[-128,8.2],[-172,13]],u=f=>{const m=f*(c.length-1),w=Math.min(Math.floor(m),c.length-2),g=c[w],b=c[w+1];return[g[0]+(b[0]-g[0])*(m-w),g[1]+(b[1]-g[1])*(m-w)]},d=46,p=260;for(let f=0;f<s;f+=1){const m=p+2900*Math.sinh(2.6*(f/(s-1)*2-1))/Math.sinh(2.6),w=26*Math.sin(m*.0042)+9*Math.sin(m*.019),g=V(-620,-60,m),b=V(260,900,m),x=V(420,1050,m)*(.75+.25*Math.sin(m*.0067)),k=34+16*Math.sin(m*.0031+1.2)+9*Math.sin(m*.013)+84*g+62*x+9*ut(m*.011,2,0,3),A=t+w+60*b;let T=0,E=0,N=A+c[0][0],W=c[0][1];const _=(H,D,I,st,et)=>{E+=Math.hypot(H-N,D-W)*(et>.5?1:.9),N=H,W=D,h[T*s+f]=I,l.set(f,T,m,D,H,m/d,E/d,st,et),T+=1};for(let H=0;H<i;H+=1){const D=H/i,[I,st]=u(D),et=3.2*V(.62,.95,D)*ut(m*.03,I*.03,4,3)+.35*ut(m*.02,I*.05,8,2)*V(.3,.6,D);_(A+I,st+et,0,V(.88,1,D)*.5,1)}const C=A-176;for(let H=0;H<a;H+=1){const D=H/(a-1),I=12+(k+2)*D,st=58*(.55*V(0,.34,D)+.45*D),et=1-Math.abs(ut(m*.0085,5.1,D*.35,4)),it=-34*V(.7,1,et)*V(0,.3,D),rt=V(.16,.36,D),K=9*(zs(I+6*ut(m*.006,1,0,2),11.5,31)-.5)+3.4*(zs(I,4.1,47)-.5),tt=.4+Ss(m*.018,I*.05,2),lt=9*ut(m*.024,I*.02,6,4)+2.4*ut(m*.1,I*.12,3,2),ht=it+rt*K*tt+lt*(.35+.65*rt)-6*V(.92,1,D)**2,Wt=.65*(1-V(.02,.14,D+.14*(Ss(m*.02,4.4)-.5)));_(C-st+ht,I,ht,Math.max(V(.93,1,D),.42*Wt),Wt)}const F={z:N,y:W};for(const H of n){const D=F.z-H,I=26*V(200,1300,H)*(.5+ut(m*.0021,D*.0021,1,3))+2.4*ut(m*.02,D*.02,1,2);_(D,F.y+(I+H*.012)*V(0,60,H),-H,1,0)}}return l.occlude((f,m)=>h[m*s+f],.11),l.build()}function dh(e,t,o){const s=Le(907),a=new Io(1,1),i=new Ia;i.index=a.index,i.setAttribute("position",a.getAttribute("position")),i.setAttribute("uv",a.getAttribute("uv"));const n=t+o,r=new Float32Array(n*4),l=new Float32Array(n*4);for(let h=0;h<n;h+=1){const c=e[Math.floor(s()*e.length)];h<t?(r.set([c.x+c.nx*(4+s()*14),6+s()*9,c.z+c.nz*6,26+s()*26],h*4),l.set([.028+s()*.03,s(),7+s()*9,0],h*4)):(r.set([c.x+c.nx*s()*3,2+s()*2,c.z+c.nz*s()*3,9+s()*13],h*4),l.set([.13+s()*.12,s(),7+s()*15,1],h*4))}return i.setAttribute("puff",new Ho(r,4)),i.setAttribute("burst",new Ho(l,4)),i.instanceCount=n,i}const Fn=11,fe=9.6,Wn=-10;function fh(e,t){const o=e.getAttribute("position"),s=e.getAttribute("normal"),a=new Float32Array(o.count*2),i=new Float32Array(o.count*3);for(let n=0;n<o.count;n+=1){const r=o.getX(n),l=o.getY(n),h=o.getZ(n),c=n-n%3;let u=0,d=0,p=0;for(let w=0;w<3;w+=1)u+=s.getX(c+w),d+=s.getY(c+w),p+=s.getZ(c+w);const f=Math.hypot(u,p),m=Math.abs(d)>f*1.4;a[n*2]=(m?r:(r*-p+h*u)/Math.max(f,1e-6))/Fn,a[n*2+1]=(m?h:l)/Fn,i.set([t(r,l,h)*(d<-.5*Math.hypot(u,d,p)?.45:1),0,0],n*3)}return e.setAttribute("uv",new nt(a,2)),e.setAttribute("shade",new nt(i,3)),e}const U=(e,t,o,s,a)=>P(new Ls(e,t,o),s,a);function ze(e,t,o){const s=[];for(let a=0;a<e.length-1;a+=1){const[i,n,r]=e[a],[l,h]=e[a+1],c=new zi([new yt(Math.max(i,.001),n),new yt(Math.max(l,.001),h)],t);s.push(P(c,r,{at:o}))}return s}const oo=[[-17.5,-78],[-20.5,-62],[-17.5,-52],[-17.5,-36],[-19.5,-24],[-12.5,-11],[-4.2,-3.5],[4.2,-3.5],[12.5,-11],[19.5,-24],[17.5,-36],[17.5,-52],[20.5,-62],[17.5,-78]],ph=[4,9],os=[0,-40];function so([e,t],o){return[os[0]+(e-os[0])*o,os[1]+(t-os[1])*o]}function mh(){const e=[],t=(u,d,p,f,m,w,g,b)=>{e.push(u[0],d,u[1],p[0],f,p[1],m[0],w,m[1],u[0],d,u[1],m[0],w,m[1],g[0],b,g[1])},o=[],s=ft+fe,a="#b9b09f",i="#a69d8c",n="#9c9282",r="#c4baa8",l=[[Wn,1.24],[1.8,1.1],[7.2,1.018],[7.55,1.036],[8.05,1.042],[8.45,1.028],[8.7,1],[fe,1]];for(let u=0;u<oo.length;u+=1){const d=oo[u],p=oo[(u+1)%oo.length];for(let b=0;b<l.length-1;b+=1){const[x,k]=l[b],[A,T]=l[b+1];t(so(d,k),ft+x,so(p,k),ft+x,so(p,T),ft+A,so(d,T),ft+A)}const f=Math.hypot(p[0]-d[0],p[1]-d[1]),m=Math.atan2(-(p[1]-d[1]),p[0]-d[0]),[w,g]=so([(d[0]+p[0])/2,(d[1]+p[1])/2],.962);o.push(U(f*.99,1.35,1.15,i,{at:[w,s+.65,g],turn:[0,m,0]})),o.push(U(f*1,.24,1.35,n,{at:[w,s+1.4,g],turn:[0,m,0]}))}const h=new gt;h.setAttribute("position",new Rt(e,3)),h.computeVertexNormals(),o.push(P(h,a));const c=new Wa(oo.map(([u,d])=>new yt(u,-d)));o.push(P(new yi(c),"#989083",{at:[0,s-.08,0],turn:[-Math.PI/2,0,0]}));for(const u of ph){const[d,p]=so(oo[u],1.02);o.push(...ze([[.3,-2.6,i],[.85,-1.6,i],[1.22,-.5,a],[1.2,2,a],[1.42,2.2,n],[1.25,2.85,n],[.62,3.35,n],[0,3.6,n]],12,[d,s+.3,p]));for(let f=0;f<3;f+=1){const m=f/3*Math.PI*2+.4;o.push(U(.14,.85,.28,"#171412",{at:[d+Math.cos(m)*1.22,s+1.35,p+Math.sin(m)*1.22],turn:[0,-m,0]}))}}for(const u of[-1,1]){const d=u*18.6,p=[0,0,u*.03];o.push(U(2.2,6.8,7.6,i,{at:[d,ft+3.2,-46],turn:p})),o.push(U(2.6,.55,8.4,n,{at:[d,ft+6.8,-46],turn:p}));const f=d+u*1.15;o.push(U(.16,3.5,3.2,"#14110e",{at:[f,ft+1.6,-46]})),o.push(P(new Tt(1.6,1.6,.16,18,1,!1,0,Math.PI),"#14110e",{at:[f,ft+3.35,-46],turn:[Math.PI/2,0,Math.PI/2]}));for(const m of[-31,-59,-69])o.push(U(.95,1,1.35,n,{at:[u*18.6,ft+5,m]})),o.push(U(1.1,.62,.88,"#14110e",{at:[u*18.7,ft+5,m]}))}o.push(U(17.5,4.8,25,r,{at:[0,s+2.3,-55]})),o.push(U(18.6,.5,26.2,n,{at:[0,s+4.85,-55]})),o.push(P(Ts(18.8,2.6,26.4),"#7a4532",{at:[0,s+5.1,-55]}));for(const u of[-1,1])for(let d=0;d<4;d+=1){const p=-46-d*5.2;o.push(U(.28,1.9,1.45,n,{at:[u*8.8,s+2.6,p]})),o.push(U(.34,1.4,.95,"#191817",{at:[u*8.82,s+2.6,p]}))}return o.push(U(7.2,3,8.8,i,{at:[0,s+6.4,-62]})),fh(ae(o),(u,d,p)=>{const f=d-ft,m=.4*V(5.8,7.6,f)*(1-V(7.65,7.85,f)),w=.48*(1-V(Wn,3.5,f)),g=Math.hypot(u/18.5,(p+40)/38)<.9&&f>fe-.5?.22*(1-V(fe,fe+2.5,f)):0;return 1-Math.max(m,w,g)})}const ss="#8f291f",ao="#701e16",dt="#242322",as="#8b8375",sr=[0,ft+fe-.1,-9.8],Eo=5.4,wh=1+Eo+1.85;function gh(){const e=sr,[t,o,s]=e,a=1,i=a+Eo,n=[];n.push(...ze([[3.35,-.35,as],[3.25,.35,as],[2.95,.45,as],[2.9,a,as],[2.45,a+.05,ao]],16,e));const r=p=>2.08+.32*(1-p)**1.4,l=[],h=12;for(let p=0;p<=h;p+=1){const f=p/h,m=p%3===0?ao:ss,w=p%3===0?.035:0;l.push([r(f)+w,a+Eo*f,m])}n.push(...ze(l,32,e)),n.push(U(1.1,2,.35,ao,{at:[t,o+a+1,s-2.3]})),n.push(U(.72,1.65,.42,"#181716",{at:[t,o+a+.9,s-2.34]}));for(const p of[-1,1]){const f=p>0?.45:Math.PI-.45,m=r(.55);n.push(U(.28,.95,.58,dt,{at:[t+Math.cos(f)*m,o+a+Eo*.55,s+Math.sin(f)*m],turn:[0,-f,0]})),n.push(U(.34,.68,.34,"#14171c",{at:[t+Math.cos(f)*m,o+a+Eo*.55,s+Math.sin(f)*m],turn:[0,-f,0]}))}n.push(...ze([[2.08,i-.35,ao],[2.32,i-.12,dt],[2.95,i,dt],[3.02,i+.22,dt],[1.72,i+.24,"#454341"]],32,e));const c=o+i+.22,u=18;for(let p=0;p<u;p+=1){const f=p/u*Math.PI*2,m=Math.cos(f),w=Math.sin(f);n.push(P(new Tt(.04,.048,1.05,6),dt,{at:[t+m*2.86,c+.52,s+w*2.86]}))}for(const p of[.35,.72,1.05])n.push(P(new ee(2.86,p>.9?.055:.032,5,34),dt,{at:[t,c+p,s],turn:[Math.PI/2,0,0]}));n.push(...ze([[1.68,i+.24,ao],[1.68,i+.92,dt],[1.76,i+.96,dt],[1.52,i+1,dt]],24,e));const d=10;for(let p=0;p<d;p+=1){const f=p/d*Math.PI*2;n.push(P(new Tt(.036,.036,2.05,5),dt,{at:[t+Math.cos(f)*1.56,o+i+1.95,s+Math.sin(f)*1.56]}))}return n.push(P(new ee(1.56,.038,5,28),dt,{at:[t,o+i+1.95,s],turn:[Math.PI/2,0,0]})),n.push(...ze([[1.56,i+2.95,dt],[1.88,i+3,ao],[1.86,i+3.18,ss],[1.58,i+3.62,ss],[1.05,i+4.02,ss],[.42,i+4.28,dt],[.34,i+4.62,dt],[.44,i+4.78,dt],[.08,i+5.05,dt],[.04,i+6.4,dt]],24,e)),n.push(U(1.1,.08,.08,dt,{at:[t,o+i+5.75,s]})),ar(ae(n),(p,f)=>1-.28*V(i-1.5,i-.2,f-o)*(1-V(i-.05,i+.1,f-o)))}function vh(){const e=[];for(let s=0;s<7;s+=1){const a=s/6,i=.44+.48*Math.sin(Math.PI*(.12+.76*a)),n=-.88+1.76*a;e.push(new yt(i*.86,n-.09),new yt(i,n),new yt(i*.9,n+.09))}const o=new zi(e,20);return o.normalizeNormals(),o}function ar(e,t){const o=e.getAttribute("position"),s=new Float32Array(o.count*3);for(let a=0;a<o.count;a+=1)s[a*3]=t(o.getX(a),o.getY(a),o.getZ(a));return e.setAttribute("shade",new nt(s,3)),e}const bh=["#8a442b","#7b3c26","#944e32","#6f3622"],xh=["#dbd5c7","#e2dcd0","#d1cab9","#cfc7b5","#c8beaa"],yh=["#3b5169","#8a7648","#5e666a","#48596b","#763b2b"];function Ts(e,t,o){const s=e/2,a=o/2,i=[[-s,0,a],[s,0,a],[0,t,a],[s,0,-a],[-s,0,-a],[0,t,-a],[-s,0,-a],[-s,0,a],[0,t,a],[-s,0,-a],[0,t,a],[0,t,-a],[s,0,a],[s,0,-a],[0,t,-a],[s,0,a],[0,t,-a],[0,t,a]].flat(),n=new gt;return n.setAttribute("position",new Rt(i,3)),n.computeVertexNormals(),n}function Mh(e,t,o){const s=m=>m[Math.floor(o()*m.length)],a=6+o()*4.5,i=7+o()*6,n=o()<.45?1:o()<.75?2:3,r=1+n*2.7,l=mo(e,t)-.6,h=Math.round(o()*2)*(Math.PI/2)+(o()-.5)*.35,c=Math.cos(h),u=Math.sin(h),d=(m,w,g)=>({at:[e+m*c+g*u,l+w,t-m*u+g*c],turn:[0,h,0]}),p=s(yh),f=[U(a,r,i,s(xh),d(0,r/2,0)),U(a+.08,.9,i+.08,p,d(0,.7,0)),P(Ts(a+1,1.5+o()*.9,i+1),s(bh),d(0,r,0)),U(.8,1.8,.8,"#d6cfc0",d(a*.24,r+1.2,i*.2))];for(let m=0;m<n;m+=1){const w=1.9+m*2.7;for(const g of[-a*.25,a*.25])for(const b of[-1,1])f.push(U(1.05,1.5,.12,m===0&&g<0?p:"#23282f",d(g,w,b*(i/2+.03))));for(const g of[-i*.27,i*.27])for(const b of[-1,1])f.push(U(.12,1.5,1.05,"#23282f",d(b*(a/2+.03),w,g)))}return f}function kh(e,t){const o=mo(e,t)-.5,s=(r,l,h)=>({at:[e+r,o+l,t+h]}),a="#ded8ca",i="#b5a892",n=[U(17,14,34,a,s(0,7,-17)),P(Ts(18.4,5,35),"#834129",s(0,14,-17)),U(17.4,.7,1.2,i,s(0,14,.2)),P(Ts(13,5.5,1.2),a,s(0,14.3,.2)),U(3.4,5.6,.5,i,s(0,2.8,.4)),U(2.4,4.8,.6,"#2d221b",s(0,2.4,.45)),U(2.6,3,.5,i,s(0,9.8,.3)),U(1.8,2.3,.6,"#23282f",s(0,9.8,.35)),U(26,1,8,i,s(0,0,4)),U(30,1,11,i,s(0,-.8,5)),...ze([[5,14,a],[5,18,i],[5.3,18.3,"#8e9496"],[4.4,20.6,"#8e9496"],[2.6,22.4,"#8e9496"],[.8,23.2,i],[.7,24.6,i],[0,25.4,i]],12,[e,o,t-26])];for(const r of[-1,1]){const l=r*11;n.push(U(6,20,6,a,s(l,10,-2))),n.push(U(6.7,.7,6.7,i,s(l,14,-2))),n.push(U(6.8,.8,6.8,i,s(l,20,-2)));for(const h of[-1,1])n.push(U(.5,20,.5,i,s(l+h*2.95,10,1))),n.push(U(.2,3.2,1.7,"#23282f",s(l+h*3,17,-2)));n.push(U(1.7,3.2,.2,"#23282f",s(l,17,1.02))),n.push(...ze([[3.1,20.4,a],[2.7,21.4,"#9ea4a6"],[3,22.6,"#9ea4a6"],[2.5,24.4,"#9ea4a6"],[1.3,26,"#9ea4a6"],[.6,27.6,"#9ea4a6"],[.2,30,i],[.05,32,i]],8,[e+l,o,t-2])),n.push(U(1.2,.16,.16,i,s(l,31.4,-2)))}return n}const ns=[-34,-262];function Sh(e,t){const o=kh(...ns),s=[];for(let i=0;s.length<t&&i<t*14;i+=1){const n=205+235*e()**1.15,r=As(n-12)-13,l=-r+r*1.7*e()**1.6,h=-n;Math.abs(l-ns[0])<22&&h>ns[1]-46&&h<ns[1]+26||s.some(([u,d])=>Math.hypot(u-l,d-h)<11.5)||(s.push([l,h]),o.push(...Mh(l,h,e)))}const a=new Map;return ar(ae(o),(i,n,r)=>{const l=`${Math.round(i/6)},${Math.round(r/6)}`,h=a.get(l)??mo(i,r);return a.set(l,h),.68+.32*V(0,5,n-h)})}const zh=-172,no=1.55,Ah=420,Th={high:{maps:512,anisotropy:8,veils:16,blasts:46,houses:92},medium:{maps:512,anisotropy:4,veils:11,blasts:28,houses:70},low:{maps:256,anisotropy:2,veils:6,blasts:12,houses:44}};function Rh(){const e=[],t=[];for(const a of[-1,1])for(let i=0;i<=14;i+=1){const n=e.length/3;e.push((i/14)**1.6,-1,a,(i/14)**1.6,1,a),i<14&&t.push(n,n+1,n+2,n+1,n+3,n+2)}const s=new gt;return s.setAttribute("position",new Rt(e,3)),s.setIndex(t),s}class _h{group=new ue;headland=new ue;beams;glare;crowd;fans=[];flag;matrix=new Te;maps;constructor(t,o){const s=Le(1577),a=Th[t.tier],i=Ln("rock",a.maps,a.anisotropy),n=Ln("masonry",a.maps,a.anisotropy);this.maps=[i,n];const r=ch(t.tier),l=new Y(r.rock,Cn(i,o,no,!1)),h=new Y(mh(),Hl(n,o,no)),c=Ol(o,no,.72),u=new Y(gh(),c),d=new Y(Sh(s,a.houses),c),p=new Y(r.apron,ql(o));p.renderOrder=1;const f=new Y(dh(r.impacts,a.veils,a.blasts),Vl(o));f.frustumCulled=!1,f.renderOrder=1;const[m,w,g]=sr,b=w+wh,x=new Y(vh(),new Re({color:"#ffedd0",emissive:"#ffaa38",emissiveIntensity:1.65,roughness:.2,flatShading:!0,fog:!1}));x.position.set(m,b,g);const k=new Y(new Tt(1.52,1.52,2.05,20,1,!0),new Re({color:"#9ab0b8",transparent:!0,opacity:.22,roughness:.1,metalness:.35,depthWrite:!1,fog:!1}));k.position.copy(x.position),this.beams=new Y(Rh(),Xl(o,Ah)),this.beams.position.copy(x.position),this.beams.frustumCulled=!1,this.beams.renderOrder=1,this.glare=new Y(new Io(2,2),Ql(o)),this.glare.position.copy(x.position),this.glare.frustumCulled=!1,this.glare.renderOrder=1;const A=ae([P(new zt(.28,.62,3,8),"#ffffff",{at:[0,1.08,0],scale:[1.05,1,.78]}),P(new zt(.12,.56,2,6),"#171a20",{at:[-.14,.38,0]}),P(new zt(.12,.56,2,6),"#171a20",{at:[.14,.38,0]}),P(new me(.18,8,7),"#22262e",{at:[0,1.76,0]}),P(new zt(.08,.5,2,5),"#ffffff",{at:[-.36,1.02,0],turn:[0,0,-.14]}),P(new zt(.08,.5,2,5),"#ffffff",{at:[.36,1.02,0],turn:[0,0,.14]})]),T=Math.round(95*t.particleScale);this.crowd=new Na(A,new hn({vertexColors:!0}),T),this.crowd.frustumCulled=!1;const E=["#181c22","#222730","#2b3038","#36322d","#1e262c","#3d2a27","#252a26","#2e343d"],N=new St;for(let I=0;I<T;I+=1){const st=I<T*.72,et=st?-14-s()*58:-84-s()*78,it=et>-26?5+13*((-et-4)/22)**.85:et>-54?16.5:17.5,rt=st?-(it-2.2-s()*2):-14-s()*12,K=st?ft+fe+.05:mo(rt,et)-.1;this.fans.push({x:rt,y:K,z:et,phase:s()*6.28,pace:.7+s()*.8}),this.crowd.setColorAt(I,N.set(E[Math.floor(s()*E.length)]??"#222730"))}const W=new hn({vertexColors:!0,side:Ht}),_=new Y(ae([P(new Tt(.08,.13,10,8),"#c5c1b8"),P(new me(.2,8,6),"#a88d42",{at:[0,5.1,0]})]),W);_.position.set(0,ft+fe+11.5,-55);const C=new Io(5.8,3.8,16,5);C.translate(2.9,0,0);const F=[],H=C.getAttribute("position");for(let I=0;I<H.count;I+=1){const st=Math.hypot(H.getX(I)-2.3,H.getY(I));N.set(st<.8?"#c7ae42":H.getX(I)<2.3?"#0e5229":"#961820").toArray(F,I*3)}C.setAttribute("color",new Rt(F,3)),this.flag=new Y(C,W),this.flag.position.set(0,ft+fe+14.3,-55),this.flag.rotation.y=-2.3,this.headland.add(l,h,u,d,p,f,x,k,this.beams,this.glare,this.crowd,_,this.flag),this.headland.scale.set(-no,no,no),this.headland.position.set(0,0,zh);const D=new Y(uh(t.tier,Yi),Cn(i,o,1,!0));this.group.add(this.headland,D)}update(t,o,s){this.group.position.x=t,this.beams.rotation.y=o*.42;const a=.1+.55*s;this.beams.material.uniforms.uStrength.value=a,this.glare.material.uniforms.uStrength.value=a,this.glare.material.uniforms.uSweep.value=o*.42,this.fans.forEach((n,r)=>{const l=Math.sin(o*n.pace+n.phase)*.08;this.crowd.setMatrixAt(r,this.matrix.makeRotationY(n.phase+l).setPosition(n.x,n.y,n.z))}),this.crowd.instanceMatrix.needsUpdate=!0;const i=this.flag.geometry.getAttribute("position");for(let n=0;n<i.count;n+=1){const r=i.getX(n);i.setZ(n,Math.sin(r*1.1-o*7+i.getY(n)*.4)*.12*r)}i.needsUpdate=!0}dispose(){po(this.group);for(const t of this.maps)sh(t);this.group.removeFromParent()}}const In=.021,da=.05,Ch=.42,Ph=.0075,Lh=()=>({x:0,y:0,r:0,fall:0,slip:0,tail:0,age:0,life:1,seed:0,since:0});class Eh{constructor(t,o=Math.random){this.random=o,this.beads=Array.from({length:t},Lh)}beads;film=0;spare=0;due=0;get wet(){return this.film>.004||this.beads.some(t=>t.r>0)}splash(t,o){this.film=Math.max(this.film,y(.3,1,t));for(let s=Math.round(this.beads.length*.7*t);s>0;s-=1)this.land(o,s%5===0)}speckle(t,o,s){for(this.due+=t*s;this.due>=1;this.due-=1)this.land(o,this.random()<.08)}clear(){for(const t of this.beads)t.r=0;this.film=0,this.due=0}update(t,o,s,a,i){this.film=this.film<.004?0:R(this.film,0,2.6,t);for(const n of this.beads){if(n.r<=0)continue;if(n.age+=t,n.r>In){const l=.5+.5*Math.sin(n.age*(2.1+1.7*n.seed)+n.seed*40),h=2.6*y(In,da,n.r)*(.12+1.2*l*l);n.fall=R(n.fall,h,4.5,t);const c=.5*i*n.x/Math.max(o,.4);n.slip=R(n.slip,c+.16*n.fall*Math.sin(n.age*5+n.seed*17),6,t),n.x+=(s*n.fall+a*-n.slip)*t,n.y+=(a*n.fall+s*n.slip)*t;const u=n.fall*t;n.since+=u,n.r-=.011*u,n.since>.05+.09*n.seed&&(n.since=0,this.put(n.x-1.5*n.r*s,n.y-1.5*n.r*a,.0035+.0045*this.random(),.9+.8*this.random())),this.drink(n)}else n.fall=R(n.fall,0,5,t),n.y+=a*n.fall*t,n.age>n.life&&(n.r-=.012*t);n.tail=R(n.tail,L(2.6*n.fall,0,1.8),7,t),(n.r<.0022||Math.abs(n.y)>1.2||Math.abs(n.x)>o+.2)&&(n.r=0)}}land(t,o){const{random:s}=this,a=(2*s()-1)*t,i=2*s()-1,n=o?M(.026,da,s()**1.6):M(.004,.019,s()**2.4),r=Math.hypot(a/Math.max(t,.7),i)<Ch;this.put(r&&o?Math.sign(a||1)*t*(.6+.35*s()):a,i,r?Math.min(n,Ph):n,.9+2.6*s())}put(t,o,s,a){this.spare=(this.spare+1)%this.beads.length;const i=this.beads[this.spare];Object.assign(i,{x:t,y:o,r:s,fall:0,slip:0,tail:0,age:0,life:a,seed:this.random(),since:0})}drink(t){for(const o of this.beads)o===t||o.r<=0||o.r>t.r||o.age<.25||Math.hypot(o.x-t.x,o.y-t.y)>t.r+.4*o.r||(t.r=Math.min(Math.cbrt(t.r**3+o.r**3),da),o.r=0)}}const Nh=`
attribute vec2 corner;
attribute vec4 bead;
attribute vec3 skin;
uniform float uAspect;
uniform vec2 uDown;
varying vec2 vAt;
varying vec2 vMiddle;
varying vec3 vSkin;
varying float vRadius;
void main() {
  // x, y, radius, tail / age 0..1, seed, share still to come
  float tail = bead.w;
  vAt = vec2(corner.x, corner.y > 0.0 ? corner.y * (1.0 + tail) : corner.y) * 1.12;
  vec2 at = bead.xy + (vec2(-uDown.y, uDown.x) * vAt.x - uDown * vAt.y) * bead.z;
  vMiddle = bead.xy;
  vSkin = skin;
  vRadius = bead.z;
  vAt.y = corner.y > 0.0 ? vAt.y / (1.0 + tail) : vAt.y;
  gl_Position = bead.z > 0.0 ? vec4(at.x / uAspect, at.y, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
`,Dh=`
${_t}
uniform sampler2D uFrame;
uniform float uAspect;
uniform vec2 uDown;
varying vec2 vAt;
varying vec2 vMiddle;
varying vec3 vSkin;
varying float vRadius;
void main() {
  // Water does not sit in circles: each bead has its own lopsided outline, fuller at the foot.
  vec2 p = vAt;
  p.x *= 1.0 + 0.26 * smoothstep(-0.2, 1.0, p.y) + 0.1 * sin(p.y * 3.1 + vSkin.y * 40.0);
  p.y *= 1.0 + 0.09 * sin(p.x * 3.7 + vSkin.y * 71.0);
  float d = length(p);
  // Wider than the edge of the bead, narrower than half of it, whatever its size on this screen.
  float soft = clamp(1.6 * fwidth(d), 0.05, 0.7);
  float a = (1.0 - smoothstep(1.0 - soft, 1.0, d)) * vSkin.z;
  if (a < 0.01) discard;
  float bulge = d * d;
  vec2 side = vec2(-uDown.y, uDown.x);
  vec2 tilt = side * p.x - uDown * p.y;
#ifdef REFRACT
  // A bead is a tiny fisheye: across it runs the whole picture round it, the wrong way up.
  vec2 seen = vMiddle - tilt * (0.1 + 0.2 * bulge);
  vec2 uv = clamp(vec2(seen.x / uAspect, seen.y) * 0.5 + 0.5, 0.002, 0.998);
  vec2 blur = vec2(0.006 / uAspect, 0.006);
  vec3 color = 0.25 * (texture2D(uFrame, uv + blur).rgb + texture2D(uFrame, uv - blur).rgb
    + texture2D(uFrame, uv + vec2(blur.x, -blur.y)).rgb + texture2D(uFrame, uv + vec2(-blur.x, blur.y)).rgb);
#else
  vec3 color = mix(uZenith * 0.5 + uHorizon * 0.42, uMid * 0.9 + uDeep * 0.4, smoothstep(-0.55, 0.35, p.y));
#endif
  // Dark where it turns away at the top, lit from below by the sky it has turned over.
  color *= 1.0 - 0.42 * smoothstep(0.45, 1.0, d) * smoothstep(-0.5, 0.7, p.y);
  color *= 1.0 + 0.4 * smoothstep(0.35, 0.95, d) * smoothstep(0.1, 0.8, -p.y);
  float spark = 1.0 - smoothstep(0.0, 0.2, length(p - vec2(-0.32, 0.42)));
  color += 0.34 * spark * smoothstep(0.006, 0.02, vRadius);
#ifdef REFRACT
  gl_FragColor = vec4(color, a * 0.94);
#else
  gl_FragColor = vec4(color, a * 0.5);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
#endif
}
`,Fh=`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`,Wh=`
${_t}
uniform sampler2D uFrame;
uniform float uAspect;
uniform float uFilm;
uniform float uRun;
varying vec2 vUv;
void main() {
  vec2 at = vec2(vUv.x * uAspect, vUv.y);
  float thick = texture2D(uNoise, vec2(at.x * 0.4, at.y * 0.12 + uRun * 0.22)).r;
  // Soft ropes of it, sliding down. Water this close to the lens is all curves and no detail.
  float rope = at.x * 4.7 + 1.6 * sin(at.y * 1.9 + uRun * 1.3) + 3.0 * thick;
  vec2 bend = vec2(0.6 * cos(rope) + 0.4 * cos(2.3 * rope - at.y * 2.0 - uRun), 0.55 * sin(1.3 * rope + at.y * 3.1 + uRun * 2.1));
  vec2 rim = min(vUv, 1.0 - vUv);
  bend *= smoothstep(0.0, 0.07, min(rim.x, rim.y));
  // The wind of the ride keeps the middle of the glass clear: it parts there first, and from the top down.
  float middle = 1.0 - smoothstep(0.16, 0.72, length((vUv - vec2(0.5, 0.46)) * vec2(1.25, 1.0)));
  float cover = smoothstep(0.0, 0.42, uFilm * 1.5 - 0.95 * middle - 0.22 * vUv.y - 0.5 * thick);
  if (cover < 0.01) discard;
#ifdef REFRACT
  vec2 uv = clamp(vUv + bend * 0.034 * cover / vec2(uAspect, 1.0), 0.002, 0.998);
  vec2 blur = vec2(0.004 / uAspect, 0.004) * cover;
  vec3 color = 0.5 * (texture2D(uFrame, uv + blur).rgb + texture2D(uFrame, uv - blur).rgb);
  color = mix(color, vec3(0.8, 0.87, 0.88), 0.16 * smoothstep(0.42, 0.7, thick) * cover);
  gl_FragColor = vec4(color, cover);
#else
  vec3 color = mix(uZenith, uHorizon, 0.7) * 0.7 + 0.2;
  gl_FragColor = vec4(color, 0.22 * smoothstep(0.4, 0.7, thick) * cover);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
#endif
}
`;class Ih{constructor(t,o,s){this.refract=s,this.water=new Eh(o),this.uniforms={uFrame:{value:null},uAspect:{value:1},uDown:{value:new yt(0,-1)},uFilm:{value:0},uRun:{value:0}};const a=new Ia;a.setAttribute("position",new nt(new Float32Array(12),3)),a.setAttribute("corner",new nt(new Float32Array([-1,-1,1,-1,1,1,-1,1]),2)),a.setIndex([0,1,2,0,2,3]),this.bead=new Ho(new Float32Array(o*4),4).setUsage(qt),this.skin=new Ho(new Float32Array(o*3),3).setUsage(qt),a.setAttribute("bead",this.bead),a.setAttribute("skin",this.skin),a.instanceCount=o;const i={uniforms:{...t,...this.uniforms},defines:s?{REFRACT:""}:{},transparent:!0,depthTest:!1,depthWrite:!1};this.beads=new Y(a,new se({...i,vertexShader:Nh,fragmentShader:Dh})),this.film=new Y(new Io(2,2),new se({...i,vertexShader:Fh,fragmentShader:Wh})),this.beads.renderOrder=1;for(const n of[this.film,this.beads])n.frustumCulled=!1,this.scene.add(n)}water;scene=new Ai;camera=new Qr(-1,1,1,-1,0,1);bead;skin;uniforms;beads;film;frame=null;size=new yt;splash(t){this.water.splash(t,this.uniforms.uAspect.value)}speckle(t,o){this.water.speckle(t,this.uniforms.uAspect.value,o)}clear(){this.water.clear()}update(t,o,s,a){const{water:i,uniforms:n}=this;if(n.uAspect.value=o,!i.wet)return;const r=-Math.sin(s),l=-Math.cos(s);n.uDown.value.set(r,l),t>0&&i.update(t,o,r,l,a),n.uFilm.value=i.film,n.uRun.value+=t*M(.6,1.4,i.film),i.beads.forEach((h,c)=>{const u=y(0,.09,h.age);this.bead.setXYZW(c,h.x,h.y,h.r*M(1.7,1,u),h.tail),this.skin.setXYZ(c,h.age,h.seed,M(.35,1,u))}),this.bead.needsUpdate=!0,this.skin.needsUpdate=!0}render(t){if(this.water.wet){if(this.refract){const{x:o,y:s}=t.getDrawingBufferSize(this.size);(!this.frame||this.frame.image.width!==o||this.frame.image.height!==s)&&(this.frame?.dispose(),this.frame=new Jr(o,s),this.frame.minFilter=Wo,this.frame.magFilter=Wo,this.uniforms.uFrame.value=this.frame),t.copyFramebufferToTexture(this.frame)}this.film.visible=this.water.film>.004,t.autoClear=!1,t.render(this.scene,this.camera),t.autoClear=!0}}dispose(){this.frame?.dispose();for(const t of[this.film,this.beads])t.geometry.dispose(),t.material.dispose()}}const Hh=2.5,Hn=["WNW","NW","WNW","W","WNW","NW"],Oh={classic15:14,nazare22:17,giant30:19},Uh={classic15:"Inside Peak",nazare22:"Canyon Peak",giant30:"Canyon Giant"};function Bh(e,t){const o=bo(e),s=t==="left"?"Left":"Right";return o.slab>.5?`${o.height>1?"Heavy":"Hollow"} ${s} Slab`:o.bowl>.78?`${o.bowlAt<.5?"Early":"Late"} ${s} Bowl`:o.hollow>1.08?`Long ${s} Tube`:o.slab<-.55?`Rolling ${s} Wall`:o.height>1?`Solid ${s} Set`:`${o.wind>1.1?"Combed":"Clean"} ${s} Wall`}function jh(e,t,o){const s=bo(t),a=Hn[Math.floor(Math.abs(s.bank)*97)%Hn.length]??"WNW",i=Oh[e]+Math.round(1.6*(s.hollow-1)/.15);return{swell:`${a} ${Math.min(Math.max(i,12),21)}s`,size:`${(J[e].faceHeight*s.height).toFixed(1)}m ${Uh[e]}`,call:Bh(t,o)}}const Gh=1/120,qh={steer:0,trim:0,pump:!1,release:!1},Rs=9.81,Vh=.021,Ae=Math.PI/2,nr=25.5,On=.92,$h=2,Kh=.5,Xh=.95,Zh=4.6,Yh=1.7,Qh=9,Jh=.08,Un=.52,tc=.65,ec=.3,oc=.82,sc=.3,ac=1,nc=.45,ic=.09,rc=2.1,Bn=1.05,lc=34,hc=13,cc=30,uc=12,jn=14,dc=7,fc=.7,pc=1.35,mc=13,wc=.8,gc=4,vc=1.7,bc=14,xc=28,yc=2500,Mc=14,ir=38,kc=62,Sc=.3,zc=70,rr=.95,Ac=.15,Tc=1.1,Ca=.35,Rc=.8,Gn=2,_c=.8,Cc=.9,Pc=.6,qn=.4,Lc=.6,Ec=.26,Nc=.62,Vn=1.1,Dc=1.5,Fc=.45,Wc=38,Ic=30,Hc=.04,Oc=1200,Uc=600,$n=4,Bc=.7,jc=2,Gc=.3,Kn=1.5,Xn=1.4,qc=1.3,Vc=.85,lr=.05,$c=.85,Zn=2.4,Kc=1.4,Xc=7,Zc=12,Yc=.25,Qc=.5,Jc=.72,tu=36,eu=28,ou=.4,su=.8,au=1,Yn={far:0,low:1,crest:1,foam:2,foamLow:2,lip:2,land:2,roof:3,nose:3},nu=.7,iu=.4,ru=.5,lu=.4,hu=2.2,cu=7,uu=1,du=.6,fu=.2,pu=.1,mu=.55,wu=.25,gu=.68,vu=.12;function bu(e,t,o){return Math.abs(t-e)<=o?t:e+Math.sign(t-e)*o}function Qn(e){return Number.isFinite(e)?L(e,-1,1):0}function hr(e,t,o){return 3.6*Math.hypot(.75*t,.92*e.waveSpeed-.35*o)}function cr(e){const t=(e-lc)/hc;return Math.exp(-t*t)}function qe(e,t){return(t===0?Math.abs(e):t*e)-Ae}function He(e){return Math.abs(e.towAim)>.3?e.towAim<0?-1:1:Math.abs(e.x)>1.5?e.x<0?-1:1:e.waveSeed%2===0?1:-1}function ur(e,t){return Math.max(gu**(e[t]??0),vu)}function xu(e,t,o,s){return o>.9?"deep":s<.02?"soft":e<.62?"slow":t<.2?"flat":null}function yu(e,t){return t<.06?"soft":e<.55?"slow":null}function dr(e,t){return{...e,[t]:(e[t]??0)+1}}function Jn(e,t=0,o="gun"){const s=J[e],a=Ce(0,s,t),i=0,n=Q(i)+fr,r=Pe(a,i,n);return{swell:e,waveSeed:t,board:o,phase:"tow",t:0,phaseTime:0,x:i,y:r.height,z:n,speed:3,heading:0,headingRate:0,direction:0,rideSide:"right",towAim:0,lean:0,crouch:.2,speedKmh:3.6*s.waveSpeed,carveG:0,turnLoad:0,pumpPhase:0,pumpDrive:0,rhythm:0,lipPlay:"none",air:0,peakAir:0,airSpeed:0,airTime:0,floatTime:0,carveIntensity:0,lipProximity:0,wave:r,towSweetSpot:cr(r.pocket),releaseQuality:0,inBarrel:!1,barrelRun:0,barrelGap:0,deepAgo:1/0,pendingBarrelScore:0,barrelTime:0,bestSingleBarrel:0,foamExposure:0,lipExposure:0,pearlExposure:0,lipStrikes:0,warning:null,warnedFor:0,forwardHeld:0,pumpHeld:0,pumpRest:Ca,squat:0,steered:0,endedLow:!1,endedLeaning:!1,rangeTop:1,rangeBase:0,repertoire:{},turnCooldown:0,dropDepth:0,climbedFrom:0,lipTurn:0,topClimb:0,topReach:1,cutbackSwing:0,cutbackPocket:1/0,flow:0,multiplier:1,score:0,rideTime:0,distance:0,topSpeedKmh:0,peakWaveM:0,underwater:!1,wipeoutCause:null,exit:null,events:[]}}function Mu(e,t,o){if(!Number.isFinite(o)||o<=0)return e;const s={steer:Qn(t.steer),trim:Qn(t.trim),pump:t.pump,release:t.release};switch(e.phase){case"tow":return Su(e,s,o);case"drop":case"riding":return e.lipPlay==="none"?Pu(e,s,o):Lu(e,s,o);case"wipeout":return Nu(e,o);case"complete":return Du(e,o)}}function Ka(e){return(1-y(4,62,Math.abs(e.pocket)))*(1-.5*y(.8,1.6,e.faceU))}const fr=15,ku=4.5;function Su(e,t,o){const s=J[e.swell],a=e.t+o,i=Ce(a,s,e.waveSeed),n=Math.abs(t.steer)>.15?R(e.towAim,Math.sign(t.steer),16,o):e.towAim,r=R(e.lean,t.steer*.7,5,o),l=dc*r,h=L(e.x+l*o,-jn,jn),c=Q(h)+M(fr,ku,y(0,4.2,a)),u=R(e.z,c,4,o),d=Pe(i,h,u),p=cr(d.pocket),f=R(e.speedKmh,3.6*Math.hypot(l,s.waveSpeed),4,o),m={...e,t:a,phaseTime:e.phaseTime+o,x:h,y:d.height,z:u,speed:Math.hypot(l,3),heading:R(e.heading,.55*r,5,o),headingRate:0,rideSide:d.side,towAim:n,lean:r,crouch:R(e.crouch,.25,5,o),speedKmh:f,carveIntensity:R(e.carveIntensity,.12+.3*Math.abs(r),6,o),lipProximity:.6*Ka(d),wave:d,towSweetSpot:p,events:[]},w=At(i,Ge(i))<cc||m.phaseTime>uc;if(!t.release&&!w)return m;const g=t.release?p:.25*p,b=Math.abs(t.steer)>.2?t.steer<0?-1:1:He(m);return{...m,phase:"drop",phaseTime:0,direction:b,speed:fc*s.peelSpeed+2.4*g,heading:.62*b,releaseQuality:g,flow:.25*g,score:Math.round(350*g*s.scoreScale),events:[{type:"release",sweetSpot:g,auto:!t.release}]}}function zu(e,t){if(e.direction===0)return e.rideSide==="left"?-1:1;if(e.phase!=="drop"||e.lean*e.direction>-.75)return e.direction;const o=e.direction*(e.x-Ge(t)),s=At(t,Ge(t))-mc;return o<wc*s-gc?e.direction>0?-1:1:e.direction}function Au({x:e,waveSeed:t,wave:o,phase:s,board:a}){if(s==="drop")return 0;const{bank:i,phase:n}=bo(t),r=Math.abs(e);return ic*xt[a].hull.chatter*(Math.sin(r/13+3*i)+Math.sin(r/21+7*n))*(1-y(.85,1.1,o.faceU))*(1-o.barrelDepth)}function Tu({phase:e,wave:t}){if(e==="drop")return 0;const{faceU:o,barrelDepth:s,pocket:a}=t;return ac*L(nc-o,-.35,.35)*y(-.02,.1,o)*(1-y(.85,1.05,o))*(1-lu*s)*y(0,10,a)}function Ru(e,t,o,s){const{faceU:a}=e.wave,i=Math.atan2(Q(e.x+t)-Q(e.x-t),2),n=(e.phase==="drop"?M(tc,Un,y(0,.4,a)):M(Jh,Un,y(.08,.72,a)))*(1-y(.88,1.08,a))*(1-sc*(1+.6*xt[e.board].hull.tube)*e.wave.barrelDepth),r=Math.min(n+ec*o*(1-y(.85,1.05,a)),oc);return i-r+Au(e)+.16*s*y(.1,.4,a)}function _u(e){const{wave:t,params:o,dir:s,climb:a,last:i}=e,{faceU:n,pocket:r}=t;if(e.pearlExposure>.04)return"nose";const l=i==="foam"||i==="foamLow",h=e.tucked?Kc:l?Zn+1:Zn,c=e.tucked?3:l?Zc:Xc,u=e.foamExposure>0||r<2,d=u||r<c||r-3<h*e.closing,p=a<(i==="foamLow"?.24:-.1)||n>.62&&a<.24,f=e.lean*s<-.2;if(!e.soft&&!f&&n<.45){const b=e.speed*Math.sin(a);if(e.strikes>0?n<.2:!u&&b>.5&&(n-.04)*e.width/b<$c)return"crest"}if(u)return p?"foamLow":"foam";const m=-e.speed*Math.sin(a)/e.width,w=r>-5&&r<.7*e.hollow&&Math.abs(n-$e(o))<lr+.02;if(e.tall)return"roof";if(e.lipExposure>(i==="lip"?0:Yc)||w&&!d&&Math.abs(m)<.2)return"lip";if(d)return p?"foamLow":"foam";const g=e.lean*s>.2;return(r<ir||e.fat<.16)&&(i==="low"?a<.26&&n>.4:!g&&a<.1&&n>.42&&n+Qc*m>Jc)?"low":!e.soft&&(i==="far"?r>eu&&e.closing<3:r>tu&&e.closing<1)?"far":null}function Cu(e,t,o,s,a,i){const{faceU:n,barrelDepth:r,pocket:l,slope:h}=e.wave,c=e.phase==="riding",u=e.inBarrel||r>.16,d=u&&t.pump,p=t.pump?e.pumpRest:e.pumpHeld>0?i:e.pumpRest+i,f=c&&t.pump&&!u&&p>=Ca&&e.pumpHeld<Tc;let{squat:m}=e;u||!t.pump&&p>=Ca?m=Math.max(m-Gn*i,0):c&&t.pump&&!f&&(m=Math.min(m+Gn*i,1));let w;d?w=.96:u?w=L(.44+.26*r+.15*Math.abs(e.lean),.35,.74):f?w=L(.5-1.35*s,.06,.95):t.pump&&m>0?w=M(.4,.86,m):w=L(.2+.28*Math.abs(e.lean)+.25*Math.max(t.trim,0)+.14*Math.max(-t.trim,0)-.22*s,.08,.86);const g=R(e.crouch,w,d||f?10.5:6.5,i),b=(e.crouch-g)/i,x=e.carveG*(o||1),k=a*e.speed/Rs,A=Math.max(h,0),T=A/(A+.42)*(1-y(.86,1.18,n))*(u?0:1)*y(-2,5,l),E=f?L(b*Math.max(x,0),0,5)*T:0,N=!f&&c?L(b*Math.max(x-.6,0)*.22,0,1)*T:0,W=E+N,_=L(E/1.1,0,1),C=R(e.rhythm,_,_>e.rhythm?2.6:.45,i);let F=e.turnLoad*Math.exp(-.35*i);const H=y(qn,qn+.25,n)*(1-y(1.4,1.9,n))*(1-Lc*r);k>.28&&s<.35&&(F+=(1-F)*3.1*L(k/2.1,0,1)*H*i);const D=F*(1-Math.exp(-M(Pc*y(-.45,-.2,s),Cc,y(.02,.36,s))*i));F=L(F-D,0,1);const I=f&&Math.abs(a)+Math.abs(x)>.35?e.pumpPhase+(2.6+2.2*_)*i:0;return{crouch:g,turnLoad:F,pumpPhase:I,pumpDrive:R(e.pumpDrive,_,7,i),rhythm:C,push:Ac*J[e.swell].peelSpeed*W,sling:_c*J[e.swell].peelSpeed*D,rest:p,squat:m}}function Pu(e,t,o){const s=J[e.swell],{hull:a}=xt[e.board],i=[],n=e.wave,r=Ce(e.t,s,e.waveSeed),l=zu(e,r),h=Math.max(t.trim,0),c=Math.max(-t.trim,0),u=h>.3?e.forwardHeld+o:0,d=t.pump?e.pumpHeld+o:0,f=Math.abs(t.steer)>Math.abs(e.lean)&&t.steer*e.lean>=0?Math.abs(e.lean)<.6?Zh:Yh:Qh,m=bu(e.lean,t.steer,f*a.roll*o),w=L(e.speed/s.peelSpeed,.4,1.4),g=Math.max(n.slope,0),b=M(.62,1,1-y(.95,1.6,n.faceU)),x=qe(e.heading,l),k=(1+.78*c+.32*e.turnLoad)*(1-.24*h),A=m*l>0?1-(e.phase==="drop"?y(-.75,-.3,x):y(Kh,M(Xh,1.18,c),x)):1-y(.8,M(1.35,2.3,Math.min(2*c,1)),-x),T=e.phase==="drop"&&x<-1.1&&m*l>0?vc:1,E=Math.sin(m*On)/Math.sin(On)*$h*a.turn*w*k*b*A*T,N=(1-Math.abs(m))**2*b*(e.phase==="drop"?.62:1),W=l*N*L(rc*a.track*(Ru(e,l,h,c)-x),-Bn,Bn);let _=Math.max(e.lipTurn-o,0),C;_>0?C=R(e.heading,l*(Ae-(e.lipStrikes>0?.35:.75)),11,o):C=e.heading+(E+W+l*Tu(e))*o,C=l*(Ae+L(qe(C,l),-2.28,1.18));const F=(C-e.heading)/o,H=F*l,D=qe(C,l),I=Cu(e,t,l,D,_>0?0:H,o),{crouch:st}=I,et=n.gradX*Math.sin(C)-n.gradZ*Math.cos(C),it=(e.phase==="drop"?pc:1)*-Rs*et/(1+g*g),rt=y(-.06,.1,n.faceU)*(1-y(.86,1.26,n.faceU)),K=.52+.48*L(Math.cos(D),0,1),tt=y(ir,kc,n.pocket)*y(je,je+7,e.t),lt=g/(g+.36),ht=(e.inBarrel||n.barrelDepth>.16)&&t.pump?1:0,Wt=nu*s.push*s.peelSpeed*s.peelSpeed*lt*rt*K*(1-tt)*(1+fu*h-.34*c)*(1-Rc*I.squat)*(1-iu*(1-.5*a.tube)*n.barrelDepth*(1-Math.max(h,ru*ht))),Ct=.14*m*m,Ot=Vh*a.drag*(1-.14*st*(1-.6*c)-.16*ht*(1-c)-pu*h+1.05*c+Ct+hu*y(.86,1.05,n.faceU)),Vt=it+Wt+I.push*a.drive-Ot*e.speed*e.speed;let ot=L(e.speed+Vt*o+I.sling*a.drive,2.2,Math.min(1.65*s.peelSpeed,nr));const Ut=e.t+o,wt=Ce(Ut,s,e.waveSeed),ge=ot*Math.sin(C),xo=-ot*Math.cos(C),vt=e.x+ge*o,ve=Q(vt);let ne=e.z+(xo+Sc*s.waveSpeed*tt)*o,$t=Math.max(e.turnCooldown-o,0),be=0,{flow:Kt,repertoire:Ne}=e,Pt=null,ie=Math.max(e.climbedFrom,n.faceU),Lt=Math.min(e.rangeTop,n.faceU),De=Math.max(e.rangeBase,n.faceU);const xe=(pt,Ao,We)=>{const To=ur(Ne,pt),Ze=Math.round(Ao*To*s.scoreScale);return Ne=dr(Ne,pt),be+=Ze,Kt+=We*To,Ze},yo=()=>$t===0&&De-Lt>wu,re=()=>{$t=rr,Lt=n.faceU,De=n.faceU},le=e.rideTime+o;let{lipPlay:Mo,airSpeed:Go,lipStrikes:z}=e;n.faceU>du&&(z=0);let j=0,X=!1;const Mt=l>0?vt>wt.channelRightX:vt<wt.channelLeftX,Bt=le>Mc&&Mt||tt>.25,ye=ve-.04*s.faceWidth;if(ne>ye&&D>0&&e.phase==="riding")if(Bt)ne>ve+5.5&&(Pt=Mt?"kickout":"faded");else{const pt=ot/s.peelSpeed,Ao=Math.min(t.steer*l,m*l)<-.2;if(_===0){const We=d>0&&d<Vn,To=u>0&&u<Vn,Ze=We?xu(pt,D,mt(wt,vt),mt(wt,vt-l*cu)):To?yu(pt,mt(wt,vt)):null;(We||To)&&!Ze&&!e.inBarrel&&n.barrelDepth<.12&&ie>.26?(Mo=We?"air":"floater",We&&(Go=(2.6+L(.32*ot*Math.sin(D)*g,0,2.8))*a.pop),ie=0,z=0):(Ao?(yo()&&pt>.45&&(i.push({type:"snap",bonus:xe("snap",(260+240*L(pt-.5,0,1))*a.bite,.12)}),re()),ot*=.94,z=0):(Ze&&i.push({type:"miss",move:We?"air":"floater",reason:Ze}),ot*=Nc,z+=1,X=z>uu),ie=0,_=Ec)}ne=ye}ne=Math.max(ne,ve-2.6*s.faceWidth);const B=Pe(wt,vt,ne),G=R(e.speedKmh,hr(s,ge,xo),8,o),bt=e.phase==="riding",ko=R(e.carveG,L(F*ot/Rs,-6,6),6,o);let{topClimb:he,topReach:Et}=e;if(B.faceU>.52||!bt||_>0||Mo!=="none")he=0,Et=1;else if((B.faceU<.42||he>0)&&(he=Math.max(he,D),Et=Math.min(Et,B.faceU),he>.18&&D<he-.7&&D<-.2&&ko*l<-1.7)){if(yo()&&ot>.55*s.peelSpeed){const pt=Et<.15?"snap":"carve";i.push({type:pt,bonus:xe(pt,(240+220*L(ot/s.peelSpeed-.55,0,1)+120*L(-H/3,0,1))*(pt==="snap"?a.bite:1),.12)}),re(),ie=0}he=0,Et=1}let So=D<-.2?Math.max(e.dropDepth,B.faceU):e.dropDepth;So>.48&&D>.18&&H>.25&&yo()&&(i.push({type:"bottomTurn",bonus:xe("bottomTurn",160+180*L(ot/s.peelSpeed-.75,0,1),.1)}),re(),So=0);let{turnLoad:qo}=I,Fe=bt&&t.steer*l<-.2&&B.faceU<1.05||e.cutbackSwing>0&&D<-.35?Math.max(e.cutbackSwing,-D):e.cutbackSwing,Os=Fe>0?Math.min(e.cutbackPocket,B.pocket):1/0;D>-.45&&Fe>0&&(Fe>1.15&&$t===0&&B.pocket<60&&(Os<.72*Ve(wt,vt)?(i.push({type:"roundhouse",bonus:xe("roundhouse",540+220*L(Fe-1.15,0,1),.22)}),ot=Math.max(ot,Ra(e.t,s,e.waveSeed))+1.8,qo=Math.max(qo,.72)):i.push({type:"cutback",bonus:xe("cutback",320+160*L(Fe-1.15,0,1),.14)}),re()),Fe=0,Os=1/0);const br=L(Math.abs(F)/1.9+.35*Math.abs(t.steer)+.3*qo,0,1),xr=_>0||i.some(pt=>pt.type==="snap"||pt.type==="carve"||pt.type==="roundhouse")?1:R(e.carveIntensity,br*L(ot/s.peelSpeed,0,1),7,o),Vo=B.foamIntensity>.52?e.foamExposure+o*(1+1.4*(B.foamIntensity-.52)):Math.max(e.foamExposure-2.2*o,0),Xa=mt(wt,vt),Za=Ve(wt,vt),Us=bt&&le>Kn&&Xa>.74&&B.pocket>-5&&B.pocket<.62*Za&&Math.abs(B.faceU-$e(wt))<lr,Ya=bt&&e.inBarrel&&B.barrelDepth>.78&&st<.62-.2*a.tube&&wt.slab>.15,Bs=Us||Ya?e.lipExposure+o*(Us?1:Xn/qc):Math.max(e.lipExposure-1.8*o,0),js=h>.65&&le>Kn&&D<-.92&&B.faceU>.02&&B.faceU<1&&g>.3&&ot>.72*s.peelSpeed?e.pearlExposure+o:Math.max(e.pearlExposure-2.5*o,0),Qa=B.barrelDepth>.5?0:e.deepAgo+o;let Nt=null;X?Nt="falls":Vo>mu?Nt=Qa<.5?"closeout":"whitewater":Bs>Xn?Nt="lip":js>Vc&&(Nt="pearl");const yr=l>0?vt-wt.channelRightX:wt.channelLeftX-vt;Pt===null&&yr>zc&&(Pt="shoulder");let{inBarrel:Xt,barrelRun:Dt,barrelGap:zo,pendingBarrelScore:Xe,barrelTime:Ja,bestSingleBarrel:Gs}=e;const Mr=Xt&&t.pump,tn=()=>{if(Dt>=Fc){Ja+=Dt,Gs=Math.max(Gs,Dt);const pt=$n*(1-Math.exp(-Dt/$n))/Dt,Ao=xe("barrel",320+pt*Xe,.22);i.push({type:"barrelExit",seconds:Dt,bonus:Ao})}};bt&&!Nt&&B.inBarrelZone?(Xt||(Xt=!0,Dt=0,Xe=0,i.push({type:"barrelEnter"})),zo=0,Dt+=o,Xe+=(Oc+(t.pump?Uc:0))*B.barrelDepth*(1-Bc*Math.abs(m))*(1+.25*a.tube)*o):Xt&&!Nt&&(zo+=o,zo>Gc&&(Vo===0&&Xa<.9?tn():Dt>=au&&i.push({type:"barrelLost",seconds:Dt}),Xt=!1,Dt=0,zo=0,Xe=0));const en=1-y(.6,.88,B.faceU),on=Math.exp(-(((B.pocket-bc)/xc)**2)),kr=on>.45&&Kt<.3?.03:-.035;Kt=L(Kt+(kr+(Xt?.1*(1-jc*Math.abs(m)):Hc*I.rhythm*en))*o,0,1);const Sr=1+2*Kt+(Xt?1+B.barrelDepth:0)+(Mr?1:0),zr=L(ot/s.peelSpeed,0,1.6),Ar=(8+(Wc+Ic*I.rhythm)*en*on*zr)*(1+2*Kt);let sn=e.score+Ar*s.scoreScale*o;const an=e.phase==="drop"&&(B.faceU<.15||B.faceU<.56&&e.phaseTime<3.2&&D<-.15);Nt?i.push({type:"wipeout",cause:Nt}):Pt&&(Xt&&tn(),i.push({type:"complete",exit:Pt}),Pt!=="faded"&&(be+=Math.round(yc*s.scoreScale)));const Zt=Nt!==null||Pt!==null;Zt&&(Dt=0,Xe=0),sn+=be;const qs=Zt?null:_u({wave:B,params:wt,dir:l,climb:D,lean:m,speed:ot,closing:Ra(Ut,s,e.waveSeed)-ge*l,width:s.faceWidth,hollow:Za,tall:Ya&&!Us,soft:Bt,fat:tt,tucked:Xt||B.barrelDepth>.12,last:e.warning,foamExposure:Vo,lipExposure:Bs,pearlExposure:js,strikes:z}),Vs=!Zt&&e.warning!==null&&e.warnedFor<ou&&(qs===null||Yn[qs]<=Yn[e.warning])?e.warning:qs;return{...e,phase:Nt?"wipeout":Pt?"complete":an?"drop":"riding",phaseTime:Zt||e.phase==="drop"&&!an?0:e.phaseTime+o,t:Ut,x:vt,y:B.height,z:ne,speed:ot,heading:C,headingRate:F,direction:l,rideSide:B.side,lean:m,crouch:st,speedKmh:G,carveG:ko,turnLoad:qo,pumpPhase:I.pumpPhase,pumpDrive:I.pumpDrive,rhythm:I.rhythm,lipPlay:Zt?"none":Mo,air:0,peakAir:j,airSpeed:Go,airTime:0,floatTime:0,carveIntensity:xr,lipProximity:Ka(B),wave:B,towSweetSpot:0,inBarrel:Xt&&!Zt,barrelRun:Dt,barrelGap:Zt?0:zo,deepAgo:Qa,pendingBarrelScore:Xe,barrelTime:Ja,bestSingleBarrel:Gs,foamExposure:Vo,lipExposure:Bs,pearlExposure:js,lipStrikes:z,warning:Vs,warnedFor:Vs===null?0:Vs===e.warning?e.warnedFor+o:o,forwardHeld:u,pumpHeld:d,pumpRest:I.rest,squat:I.squat,endedLow:Zt&&B.faceU>.82,endedLeaning:Zt&&u>su,steered:e.steered+(Math.abs(t.steer)>.2?o:0),rangeTop:Lt,rangeBase:De,repertoire:Ne,turnCooldown:$t,dropDepth:So,climbedFrom:ie,lipTurn:_,topClimb:he,topReach:Et,cutbackSwing:Fe,cutbackPocket:Os,flow:Kt,multiplier:Zt?1:Sr,score:sn,rideTime:le,distance:e.distance+Math.hypot(ge,.45*s.waveSpeed-.75*xo)*o,topSpeedKmh:Math.max(e.topSpeedKmh,G),peakWaveM:Math.max(e.peakWaveM,B.localFaceHeight),underwater:Nt!==null,wipeoutCause:Nt,exit:Nt?null:Pt,events:i}}function Lu(e,t,o){const s=J[e.swell],a=e.t+o,i=Ce(a,s,e.waveSeed),n=e.direction===0?1:e.direction,r=Ra(a,s,e.waveSeed),l=e.lipPlay==="floater";let h=Math.max(e.speed-(l?1.5:.45)*o,Math.min(e.speed,1.02*r)),c=l?R(e.heading,n*(Ae-.04),7,o):R(e.heading+t.steer*1.9*Math.max(xt[e.board].hull.pop,1)*o,n*(Ae-.42),.45,o);c=n*(Ae+L(qe(c,n),-1.4,1.05));const u=e.x+h*Math.sin(c)*o,d=Q(u);let{lipPlay:p,airSpeed:f,airTime:m,floatTime:w,peakAir:g,turnLoad:b,crouch:x,foamExposure:k,flow:A}=e,T,E=0,N,W=null;const _=[];let{score:C,repertoire:F}=e;if(l){w+=o,T=R(e.z,d-.012*s.faceWidth,8,o),N=Pe(i,u,T),x=R(x,.45+.18*Math.sin(9*w),7,o);const et=mt(i,u)<.06,it=t.steer*n<-.3||t.trim<-.35;(w>Dc||w>.35&&(et||it))&&(p="air",f=.85)}else if(m+=o,f-=Rs*o,T=e.z-(w>0?3.2:1.5+1.2*Math.max(t.trim,0))*o,N=Pe(i,u,T),E=e.y+e.air+f*o-N.height,g=Math.max(g,E),x=R(x,E<1.2&&f<0?.35:.8,7,o),E<=0&&m>.1){const et=qe(c,n);if(w===0&&g>1.35&&(et>.52||N.faceU>1.18&&g>2.1))W="landing",_.push({type:"wipeout",cause:"landing"});else{const rt=w>0?w+m:m,K=w>0?340+210*rt:400+280*rt,tt=w>0?"floater":"air",lt=ur(F,tt),ht=Math.round(K*lt*s.scoreScale);F=dr(F,tt),_.push({type:tt,seconds:rt,bonus:ht}),C+=ht,A=L(A+.18*lt,0,1),h=Math.min(Math.max(h,r)+1,1.65*s.peelSpeed,nr),b=.55,k=-.55}p="none",E=0,g=0,f=0}else E=Math.max(E,0);const H=R(e.speedKmh,hr(s,h*Math.sin(c),-h*Math.cos(c)),8,o),D=p==="none",st=!l&&!W&&m>.25?w===0&&qe(c,n)>.42?"land":N.pocket<4?"foam":null:null;return{...e,phase:W?"wipeout":"riding",phaseTime:W?0:e.phaseTime+o,t:a,x:u,y:N.height,z:T,speed:h,heading:c,headingRate:(c-e.heading)/o,rideSide:N.side,lean:R(e.lean,.4*t.steer,6,o),crouch:D?Math.max(x,.75):x,speedKmh:H,carveG:R(e.carveG,0,6,o),turnLoad:b,pumpPhase:0,pumpDrive:R(e.pumpDrive,0,5,o),rhythm:R(e.rhythm,0,.3,o),lipPlay:p,air:E,peakAir:D?0:g,airSpeed:f,airTime:D?0:m,floatTime:D?0:w,carveIntensity:R(e.carveIntensity,l?.75:0,l?8:5,o),lipProximity:Ka(N),wave:N,foamExposure:k,lipExposure:0,pearlExposure:0,lipStrikes:0,warning:st,warnedFor:st?e.warnedFor+o:0,forwardHeld:t.trim>.3?e.forwardHeld+o:0,pumpHeld:t.pump?e.pumpHeld+o:0,deepAgo:e.deepAgo+o,rangeTop:N.faceU,rangeBase:N.faceU,repertoire:F,turnCooldown:D?.6:rr,dropDepth:0,climbedFrom:0,lipTurn:0,topClimb:0,topReach:1,cutbackSwing:0,cutbackPocket:1/0,flow:A,multiplier:W?1:1+2*A,score:C,rideTime:e.rideTime+o,distance:e.distance+Math.hypot(h,.45*s.waveSpeed)*o,topSpeedKmh:Math.max(e.topSpeedKmh,H),peakWaveM:Math.max(e.peakWaveM,N.localFaceHeight),underwater:W!==null,wipeoutCause:W,exit:null,events:_}}const Eu=1.7;function Nu(e,t){const o=J[e.swell],s=e.t+t,a=Ce(s,o,e.waveSeed),i=e.phaseTime+t,n=R(e.speed,1.5,1.6,t),r=e.x+n*Math.sin(e.heading)*t,l=o.waveSpeed*.75*y(.3,2.2,i),h=Math.min(e.z+l*t,Q(r)+78),c=Pe(a,r,h);return{...e,t:s,phaseTime:i,x:r,y:c.height,z:h,speed:n,heading:R(e.heading,(e.direction||1)*Ae,2,t),headingRate:0,lean:R(e.lean,0,3,t),speedKmh:R(e.speedKmh,0,3,t),carveIntensity:R(e.carveIntensity,0,6,t),lipProximity:R(e.lipProximity,.15,.9,t),wave:c,underwater:i<Eu,events:[]}}function Du(e,t){const o=J[e.swell],s=e.t+t,a=Ce(s,o,e.waveSeed),i=e.phaseTime+t,n=R(e.speed,3,.7,t),r=R(e.heading,(e.direction||1)*(Ae+.25),1.5,t),l=e.x+n*Math.sin(r)*t,h=o.waveSpeed*.6*y(0,2.5,i),c=Math.min(e.z+(h-n*Math.cos(r))*t,Q(l)+70),u=Pe(a,l,c);return{...e,t:s,phaseTime:i,x:l,y:u.height,z:c,speed:n,heading:r,headingRate:0,lean:R(e.lean,0,3,t),crouch:R(e.crouch,0,3,t),speedKmh:R(e.speedKmh,n*3.6,2,t),carveIntensity:R(e.carveIntensity,0,4,t),lipProximity:R(e.lipProximity,.05,1.5,t),wave:u,events:[]}}function Fu(e){switch(e.wipeoutCause){case null:return e.exit==="faded"?"far":null;case"whitewater":return e.steered<.4?"steer":e.endedLow?"low":e.endedLeaning?"late":"slow";case"closeout":return"deep";case"lip":return"lip";case"falls":return"crest";case"pearl":return"nose";case"landing":return"landing"}}function Wu(e){return e.phase!=="wipeout"&&e.phase!=="complete"?null:{outcome:e.phase,cause:e.wipeoutCause,lesson:Fu(e),exit:e.exit,side:e.direction<0?"left":"right",peakWaveM:e.peakWaveM,topSpeedKmh:e.topSpeedKmh,distanceM:e.distance,barrelSec:e.barrelTime,bestBarrelSec:e.bestSingleBarrel,rideSec:e.rideTime,score:Math.round(e.score),swell:e.swell,board:e.board,commitment:e.releaseQuality,moves:e.repertoire}}const Iu=1.5,Hu=-2.1;function Ou(e){if(e.phase==="tow")return{yaw:.3*Math.abs(e.towAim),pitch:-.12*y(3,6,e.t)};const t=e.direction;if(t===0||e.phase==="wipeout")return{yaw:0,pitch:-.25};const o=qe(e.heading,t),{faceU:s,barrelDepth:a}=e.wave,i=L(e.carveG*t/2.5,0,1);let n=0,r=M(0,-.3,y(.2,1,-o));const l=Math.max(i,.8*e.turnLoad)*y(.3,.7,s);n=M(n,1.05,l),r=M(r,.6,l);const h=(1-y(.1,.35,s))*y(.15,.6,o);n=M(n,-.7,h),r=M(r,-.35,h);const c=y(.3,1,e.cutbackSwing);n=M(n,-Math.PI,c),r=M(r,.05,c);const u=e.inBarrel?y(.1,.6,a):0;return n=M(n,0,u),r=M(r,.06,u),e.lipPlay!=="none"&&(n=M(n,-.35,.8),r=-.45),{yaw:L(n-o,Hu,Iu),pitch:r}}const ti=1.25;function Uu(e,t,o){let s=t+(e-t)*o;return s=L(s,e-ti,e+ti),{shoulders:s,head:e}}function Bu(e,t,o,s=0){const a=Math.abs(e),i=Math.atan(.75*a),n=(1-.5*s)*L(.3*Math.abs(t)+.62*i,0,1.02)*y(0,.12,Math.abs(t)+.2*a),r=t+.25*e<0?-1:1,l=L(a/3.2,0,1);return{edge:r*n,incline:r*n*M(.62,-.9,s),dig:.035*l+.01*o,stomp:.05+.13*Math.max(l,o)}}function ju(e,t,o,s,a){const i=Math.hypot(o,s),n=i>1e-6?o/i:0,r=i>1e-6?s/i:1,l=t.y-.3*a;let h={x:t.x+n*a*.8,y:t.y-.5*a,z:t.z+r*a*.8,hold:0},c=1/0;for(let u=3;u<=14;u+=1){const d=u/14*a,p=t.x+n*d,f=t.z+r*d,m=e(p,f),w=Math.hypot(d,m-t.y),g=1-y(.96*a,1.35*a,w),b=Math.abs(m-l)+2*Math.max(w-a,0);b<c&&(c=b,h={x:p,y:m,z:f,hold:g})}return h}const is=["hip","chest","frontHand","backHand","frontFoot","backFoot"],ei=(e,t)=>({hip:e.clone(),chest:t.clone(),frontHand:t.clone(),backHand:t.clone(),frontFoot:e.clone(),backFoot:e.clone()}),Gu={hip:[-.04,-.62,-.02],chest:[.06,-.2,.02],frontHand:[.34,.5,.24],backHand:[-.5,-.12,.2],frontFoot:[.16,-1.22,.16],backFoot:[-.3,-1.26,-.16]},qu=[["hip","chest",.42,.45],["chest","frontHand",.16,.6],["chest","backHand",.16,.6],["hip","frontFoot",.3,.86],["hip","backFoot",.3,.86],["frontFoot","backFoot",.16,1.2]],rs={hip:.35,chest:.4,frontHand:1,backHand:1,frontFoot:.9,backFoot:.9},jt=1/90;class Vu{at=ei(new S,new S(0,.44,0));was=ei(new S,new S(0,.44,0));centre=new S;arm=new S;push=new S;spin=new S;rest=0;time=0;start(t,o){for(const s of is)this.at[s].copy(t[s]),this.was[s].copy(t[s]);this.spin.set(-4.5*o,1.6*o,-7.5),this.time=0,this.rest=0}step(t,o){for(this.rest=Math.min(this.rest+t,.1);this.rest>=jt;)this.rest-=jt,this.tick(o)}tick(t){const{at:o,was:s,centre:a,arm:i,push:n,spin:r}=this;this.time+=jt;const l=this.time;a.set(0,0,0);for(const u of is)a.addScaledVector(o[u],1/is.length);r.multiplyScalar(Math.exp(-(.9+3*t)*jt));const h=(1-t)*(9+16*Math.exp(-1.2*l)),c=Math.exp(-(2.4+2.2*t)*jt);for(const[u,d]of is.entries()){const p=o[d],f=s[d];i.subVectors(p,a),n.set(Math.sin(5.1*l+1.7*u)+.6*Math.sin(9.7*l+2.9*u),Math.sin(4.3*l+2.3*u+1)+.6*Math.sin(8.3*l+1.1*u),Math.sin(4.7*l+3.1*u+2)+.6*Math.sin(10.1*l+.7*u)).multiplyScalar(h),n.x+=(r.y*i.z-r.z*i.y)*14*(1-t),n.y+=(r.z*i.x-r.x*i.z)*14*(1-t),n.z+=(r.x*i.y-r.y*i.x)*14*(1-t);const m=Gu[d],w=t*.16,g=3+30*t,b=t>0?1:.4;n.x+=(m[0]*t+w*Math.sin(2.3*l+2.1*u)-p.x)*g*b,n.y+=(m[1]*t+(d==="frontHand"?w:.5*w)*Math.sin(3.1*l+1.3*u)-p.y)*g*b,n.z+=(m[2]*t+w*Math.cos(2.7*l+1.9*u)-p.z)*g*b;const x=(p.x-f.x)*c+n.x*jt*jt,k=(p.y-f.y)*c+n.y*jt*jt,A=(p.z-f.z)*c+n.z*jt*jt;f.copy(p),p.set(p.x+x,p.y+k,p.z+A)}for(let u=0;u<6;u+=1)for(const[d,p,f,m]of qu){i.subVectors(o[p],o[d]);const w=i.length();if(w<1e-6){o[p].y+=f;continue}const g=L(w,f,m),b=rs[d]+rs[p];i.multiplyScalar((g-w)/w/b),o[p].addScaledVector(i,rs[p]),o[d].addScaledVector(i,-rs[d])}}}const pr=1.2;function _s(e,{x:t,y:o,z:s}){if(mt(e,t)<.03)return 0;const a=Q(t),i=a-kt(e,t,1).z;if(i<pr||s>=a)return 0;const n=(a-s)/i;return n>=1||o>kt(e,t,n).y?1:-1}function oi(e,{x:t,y:o,z:s}){const a=Q(t),i=a-kt(e,t,1).z;return i<pr||s>=a||a-s>=i?null:o-kt(e,t,(a-s)/i).y}function Pa(e,t,o){if(mt(e,t)<.86)return 0;const s=Q(t)-o,a=oa(e,t,-1),i=oa(e,t,1);if(s<=a||s>=i)return 0;let n=-1,r=1;for(let l=0;l<8;l+=1){const h=(n+r)/2;oa(e,t,h)<s?n=h:r=h}return al(e,t,(n+r)/2)}function si(e,t,o,s=16){let a=1/0,i=_s(e,o);const n={x:0,y:0,z:0};for(let r=1;r<=s;r+=1){const l=(r/s)**1.6;n.x=o.x+(t.x-o.x)*l,n.y=o.y+(t.y-o.y)*l,n.z=o.z+(t.z-o.z)*l,a=Math.min(a,n.y-$(e,n.x,n.z)-Pa(e,n.x,n.z));const h=_s(e,n);if(h!==0&&i!==0&&h!==i)return Math.min(a,-1);i=h}return a}const $u=1.95,Qt=30,Gt=6,Ku=.0055,Xu=7e-4;class Zu{mesh;bight=new S;wet=0;position=new Float32Array(Qt*Gt*3);normal=new Float32Array(Qt*Gt*3);line=Array.from({length:Qt},()=>new S);loop=new S;swing=new S;target=new S;middle=new S;side=new S;along=new S;over=new S;a=new S;b=new S;fresh=!0;constructor(t){const o=new gt;o.setAttribute("position",new nt(this.position,3).setUsage(qt)),o.setAttribute("normal",new nt(this.normal,3).setUsage(qt));const s=[];for(let i=0;i<Qt-1;i+=1)for(let n=0;n<Gt;n+=1){const r=i*Gt+n,l=i*Gt+(n+1)%Gt;s.push(r,r+Gt,l,l,r+Gt,l+Gt)}o.setIndex(s);const a=new Re({color:"#a9bab6",roughness:.3,envMapIntensity:.6,side:Ht});t&&ys(a,t,1.3),this.mesh=new Y(o,a),this.mesh.name="leash",this.mesh.frustumCulled=!1}reset(){this.fresh=!0}update(t,o,s,a,i,n,r){const{target:l,loop:h,swing:c,middle:u,side:d,line:p,a:f,b:m}=this,w=t.distanceTo(o),g=.5*Math.sqrt(Math.max($u**2-w**2,0)),b=s.length();if(u.lerpVectors(t,o,.5),l.copy(s).multiplyScalar(1/Math.max(b,4)),l.y-=.75*(1-y(2,14,b))+.12,l.normalize().multiplyScalar(g),this.fresh||r>.1)h.copy(l),c.set(0,0,0),this.fresh=!1;else if(r>0){const A=Math.ceil(r/.012),T=r/A;for(let E=0;E<A;E+=1)c.addScaledVector(this.along.subVectors(l,h),95*T).multiplyScalar(Math.exp(-9*T)),h.addScaledVector(c,T);h.clampLength(0,g)}d.set(-h.z,0,h.x),d.lengthSq()<1e-8&&d.set(0,0,1),d.normalize();const x=.1+.07*Math.sin(n*2.3);f.copy(t).addScaledVector(h,1.3).addScaledVector(d,x),m.copy(o).addScaledVector(h,1.3).addScaledVector(d,-x);let k=0;for(let A=0;A<Qt;A+=1){const T=A/(Qt-1),E=1-T,N=p[A];N.copy(t).multiplyScalar(E*E*E).addScaledVector(f,3*E*E*T).addScaledVector(m,3*E*T*T).addScaledVector(o,T*T*T);const W=Math.sin(Math.PI*T)**2*L(g,0,1)*y(1,8,b);N.addScaledVector(d,.035*W*Math.sin(17*T-n*21)),N.y+=.02*W*Math.sin(23*T-n*27+1);const _=a(N.x,N.z)+.012;N.y<_+.05&&(k+=W),T>.04&&T<.96&&(N.y=Math.max(N.y,_))}this.wet=L(k/(.3*Qt),0,1),this.bight.copy(p[Qt>>1]),this.skin(i)}skin(t){const{line:o,along:s,side:a,over:i}=this;let n=0;for(let r=0;r<Qt;r+=1){const l=o[r];s.subVectors(o[Math.min(r+1,Qt-1)],o[Math.max(r-1,0)]),s.lengthSq()<1e-10&&s.set(1,0,0),s.normalize(),a.set(0,1,0).cross(s),a.lengthSq()<1e-6&&a.set(1,0,0),a.normalize(),i.crossVectors(s,a);const h=Math.max(Ku,Xu*l.distanceTo(t));for(let c=0;c<Gt;c+=1){const u=c/Gt*Math.PI*2,d=Math.cos(u),p=Math.sin(u),f=a.x*d+i.x*p,m=a.y*d+i.y*p,w=a.z*d+i.z*p;this.position[n]=l.x+f*h,this.position[n+1]=l.y+m*h,this.position[n+2]=l.z+w*h,this.normal[n]=f,this.normal[n+1]=m,this.normal[n+2]=w,n+=3}}this.mesh.geometry.getAttribute("position").needsUpdate=!0,this.mesh.geometry.getAttribute("normal").needsUpdate=!0}dispose(){this.mesh.geometry.dispose(),this.mesh.material.dispose(),this.mesh.removeFromParent()}}const Yu={stand:{hip:[-.06,.67,-.12],chest:[.05,1.1,.03],frontHand:[.56,.97,.27],backHand:[-.56,.99,-.14],shoulders:.72,hips:.4},tow:{hip:[-.18,.61,-.11],chest:[-.28,1.07,-.05],frontHand:[.22,.98,.06],backHand:[.2,.95,-.06],shoulders:1.2,hips:.75},tuck:{hip:[-.18,.39,-.18],chest:[.1,.66,.04],frontHand:[.58,.66,.28],backHand:[-.16,.22,-.31],shoulders:1,hips:.52},carveUp:{hip:[-.12,.44,.04],chest:[.09,.76,.34],frontHand:[.58,.92,.56],backHand:[-.42,.24,.82],shoulders:1.15,hips:.38},carveDown:{hip:[-.1,.46,-.32],chest:[.1,.87,-.3],frontHand:[.56,1,-.48],backHand:[-.46,.48,-.8],shoulders:1.48,hips:.82},fly:{hip:[-.08,.45,-.1],chest:[.1,.82,.04],frontHand:[.62,1.05,.3],backHand:[-.58,1.18,-.16],shoulders:1.05,hips:.55},cheer:{hip:[-.03,.77,-.05],chest:[.02,1.25,0],frontHand:[.34,1.82,.26],backHand:[-.34,1.84,-.24],shoulders:.7,hips:.4}},ls=.28,hs=-.34,Qu=.45,Ju=.43,td=.3,ed=.27,fa=.56,pa=.1,od=new St(.46,.66,.64),cs=.42,ai=.8,sd=new Da,ct=new S,pe=new S;function ni(e,t,o,s,a,i){ct.subVectors(t,e);const n=Z.clamp(ct.length(),Math.abs(o-s)+.02,(o+s)*.992);ct.lengthSq()<1e-10&&ct.set(0,-1,0),ct.normalize(),t.copy(e).addScaledVector(ct,n);const r=(o*o-s*s+n*n)/(2*n),l=Math.sqrt(Math.max(o*o-r*r,0));pe.copy(a).addScaledVector(ct,-a.dot(ct)),pe.lengthSq()<1e-10&&pe.set(ct.y,-ct.x,0),pe.normalize(),i.copy(e).addScaledVector(ct,r).addScaledVector(pe,l)}const ad=[.35,.3,.88],nd=[.5,.2,.84],id=[-.1,-.85,.15],rd=[-.32,-.78,-.22];class ld{constructor(t,o=4,s,a="gun"){this.sky=s;const i=q0(o),n=V0();if(this.anisotropy=o,this.art=[i,n],this.leash=new Zu(s),this.suit=new ps({map:i,bumpMap:n,bumpScale:1.6,roughness:.56,clearcoat:.5,clearcoatRoughness:.34,envMapIntensity:cs}),this.paint=new Re({vertexColors:!0,roughness:.48,envMapIntensity:cs*.85}),this.visor=new ps({color:"#59666e",metalness:.9,roughness:.17,envMapIntensity:ai,side:Ht}),s)for(const c of[this.suit,this.paint,this.visor])ys(c,s);const r=(c,u)=>this.made(c,u);this.setBoard(a),this.trunk=new Po(Pi,26,Jo.trunk,this.suit,.3),this.vest=new Po(Li,22,Jo.vest,this.suit,.3),this.head=r(Di("#f3f0e8","#e0432a")),this.head.add(r(Ei(),this.visor));const l=()=>({sleeve:new Po(Ci,24,Jo.arm,this.suit,.13),hand:r(Fi(za,.36))}),h=c=>({sleeve:new Po(_i,30,Jo.leg,this.suit,.12),foot:r(Wi("#1b212a","#39424f",c))});this.arms={front:l(),back:l()},this.legs={front:h(),back:h("#e0432a")},this.body.add(this.trunk.mesh,this.vest.mesh,this.head);for(const{sleeve:c,hand:u}of Object.values(this.arms))this.body.add(c.mesh,u);for(const{sleeve:c,foot:u}of Object.values(this.legs))this.body.add(c.mesh,u);this.roll.add(this.board,this.body),this.group.add(this.roll),this.group.scale.setScalar(t)}group=new ue;hands=new S;fingertips=new S;backShoulder=new S;leash;roll=new ue;body=new ue;board=new ue;glass={};suit;paint;visor;art;anisotropy;rack=new Map;riding=null;shape=xt.gun.shape;cuff=new S;plug=new S;trunk;vest;head;doll=new Vu;fallen=0;arms;legs;hip=new S;chest=new S;frontHand=new S;backHand=new S;neck=new S;waist=new S;mid=new S;end=new S;root=new S;spine=new S;shoulderFront=new S;hipFront=new S;shoulderSide=new S;hipSide=new S;target=new S;pole=new S;bone=new S;tilt=new Te;basis=new Te;turn=new go;plumb=new S;ankles={front:new S,back:new S};eyes={yaw:0,pitch:0};held=0;facing=1;made(t,o=this.paint){const s=new Y(t,o);return s.castShadow=!0,s.receiveShadow=!0,s}setBoard(t){if(t===this.riding)return;this.riding=t,this.shape=xt[t].shape;let o=this.rack.get(t);if(!o){const s=K0(this.anisotropy,this.shape);this.art.push(s);const a=new ps({map:s,roughness:.38,clearcoat:.8,clearcoatRoughness:.1,envMapIntensity:cs,envMap:this.suit.envMap});this.sky&&ys(a,this.sky),this.glass[t]=a,o=new ue,o.name=`board:${t}`,o.add(this.made(W0(this.shape),a),this.made(H0(ls,hs,this.shape))),this.rack.set(t,o),this.board.add(o)}for(const[s,a]of this.rack)a.visible=s===t}get materials(){return[...Object.values(this.glass),this.suit,this.paint,this.visor]}setSky(t){for(const o of this.materials)o.envMap=t}trailLeash(t,o,s,a,i){const{foot:n}=this.legs.back;n.localToWorld(this.cuff.set(0,.1,-.075)),this.board.localToWorld(this.plug.set(...Hi(this.shape))),this.leash.update(this.cuff,this.plug,t,o,s,a,i)}clearTrunk(t,o){ct.subVectors(this.chest,this.hip);const s=Math.max(ct.lengthSq(),1e-6),a=Z.clamp(pe.subVectors(t,this.hip).dot(ct)/s,-.05,1.05);pe.copy(this.hip).addScaledVector(ct,a),ct.subVectors(t,pe);const i=.22,n=ct.length();n<i&&(n<1e-4&&ct.set(-.2,0,o*this.facing),ct.normalize(),t.copy(pe).addScaledVector(ct,i))}update(t){for(const C of this.materials)C!==this.visor&&(C.color.setRGB(1,1,1).lerp(od,t.shade),C.envMapIntensity=cs*(1-.55*t.shade));this.visor.envMapIntensity=ai*(1-.6*t.shade);const{stand:o,tow:s,tuck:a,carveUp:i,carveDown:n,cheer:r,fly:l}=Yu,{smoothstep:h,lerp:c}=Z,u=h(Math.abs(t.lean),.04,.85)*(1-.45*t.crouch*t.crouch);this.facing=t.facing;const d=t.tumble,p=1-Math.exp(-7*t.dt);this.eyes.yaw+=(t.gaze.yaw-this.eyes.yaw)*p,this.eyes.pitch+=(t.gaze.pitch-this.eyes.pitch)*p,this.held+=(t.drag-this.held)*(1-Math.exp(-9*t.dt)),this.seat(t);const f=t.lean*t.facing>0?i:n,m=1-t.towing,w=(C,F)=>{F(C(o),1),F(C(a),t.crouch*m),F(C(f),u*m),F(C(l),t.aloft*m),F(C(s),t.towing),F(C(r),t.cheering)},g=(C,F)=>{w(H=>H[C],(H,D)=>F.lerp(this.target.set(...H),D)),F.z*=t.facing},b=C=>{let F=0;return w(H=>H[C],(H,D)=>F=c(F,H,D)),F};g("hip",this.hip),g("chest",this.chest),g("frontHand",this.frontHand),g("backHand",this.backHand);const x=Math.sin(t.clock*13)*.009+Math.sin(t.clock*7.3)*.014;this.hip.y+=x,this.chest.y+=x*.5;const k=(1-.75*t.crouch)*m,A=Math.sin(t.clock*2.1)*.6+Math.sin(t.clock*3.7+1)*.4;this.frontHand.y+=(.055*A+Math.sin(t.clock*5.1)*.018)*k,this.backHand.y+=(-.065*A+Math.sin(t.clock*4.3+1)*.018)*k,this.backHand.x+=.045*A*k;const T=Math.sin(t.stroke)*t.drive;this.hip.y+=.07*T,this.hip.x-=.05*Math.cos(t.stroke)*t.drive,this.chest.y+=.09*T,this.chest.x+=.08*Math.cos(t.stroke)*t.drive,this.frontHand.y+=.22*T,this.backHand.y+=.18*T,this.hip.x-=.45*t.rail.stomp*m*(1-t.crouch),t.cheering>0&&(this.frontHand.x+=Math.sin(t.clock*8)*.1*t.cheering,this.backHand.x-=Math.sin(t.clock*8+.6)*.1*t.cheering,this.hip.y+=Math.abs(Math.sin(t.clock*4))*.03*t.cheering),this.group.updateWorldMatrix(!0,!1),this.plumb.set(0,1,0).applyQuaternion(this.turn.setFromRotationMatrix(this.basis.extractRotation(this.group.matrixWorld)).invert());const E=(.55-.3*Math.min(Math.abs(t.g)/2.5,1))*m*(1-t.aloft);for(const C of[this.hip,this.chest,this.frontHand]){const F=E*Math.max(C.y-.1,0);C.x+=this.plumb.x*F,C.z+=this.plumb.z*F}this.held>.01&&(this.roll.updateWorldMatrix(!0,!1),this.roll.worldToLocal(this.target.copy(t.wall)),this.backHand.lerp(this.target,this.held),this.chest.addScaledVector(this.pole.subVectors(this.target,this.chest).setX(0),.08*this.held)),d<.1&&t.towing<.5&&(this.clearTrunk(this.backHand,-1),this.clearTrunk(this.frontHand,1)),this.ankles.front.set(ls,No(ls,this.shape)+pa,-.045*t.facing).applyMatrix4(this.tilt),this.ankles.back.set(hs,No(hs,this.shape)+pa,-.045*t.facing).applyMatrix4(this.tilt),d>0?this.fall(t):this.fallen=0;const N=(C,F)=>F.set(Math.sin(C),0,Math.cos(C)*t.facing),W=Uu(Math.PI/2-this.eyes.yaw,b("shoulders"),.42*m*(1-d));this.spine.subVectors(this.chest,this.hip).normalize(),N(b("hips")+.35*(W.shoulders-b("shoulders")),this.hipFront),N(W.shoulders,this.shoulderFront);for(const C of[this.hipFront,this.shoulderFront])C.addScaledVector(this.spine,-C.dot(this.spine)),C.lengthSq()<1e-6&&C.set(0,0,1),C.normalize();this.shoulderSide.crossVectors(this.spine,this.shoulderFront).multiplyScalar(t.facing<0?-1:1),this.hipSide.crossVectors(this.spine,this.hipFront).multiplyScalar(t.facing<0?-1:1),this.neck.copy(this.hip).addScaledVector(this.spine,fa),this.waist.lerpVectors(this.hip,this.neck,.5).addScaledVector(this.shoulderFront,.01-.07*t.crouch-.025*u),this.end.copy(this.hip).addScaledVector(this.spine,-.095),this.trunk.set(this.end,this.waist,this.neck,this.hipFront,this.shoulderFront),this.root.lerpVectors(this.hip,this.waist,.42),this.end.lerpVectors(this.waist,this.neck,.9),this.vest.set(this.root,this.waist,this.end,this.hipFront,this.shoulderFront),this.poseArm(this.arms.front,1,this.frontHand,id,t),this.poseArm(this.arms.back,-1,this.backHand,rd,t),this.head.position.copy(this.neck).addScaledVector(this.spine,.018),this.head.position.y+=.012*(1-d);const _=Math.cos(this.eyes.pitch);this.pole.set(Math.sin(W.head)*_,Math.sin(this.eyes.pitch)+.25*t.cheering,Math.cos(W.head)*_*t.facing).normalize(),this.pole.lerp(this.shoulderFront,d*(1-.6*t.afloat)).normalize(),this.bone.set(0,1,0).lerp(this.spine,.35+.6*d*(1-t.afloat)),this.bone.z-=Math.sin(t.rail.incline)*.3*(1-d),Qs(this.head,this.bone,this.pole),this.poseLeg(this.legs.front,"front",ls,.08,ad,.42,d),this.poseLeg(this.legs.back,"back",hs,-.08,nd,.05,d),this.group.updateMatrixWorld(!0),this.hands.addVectors(this.frontHand,this.backHand).multiplyScalar(.5),this.body.localToWorld(this.hands),this.arms.back.hand.localToWorld(this.fingertips.set(0,.14,0)),this.body.localToWorld(this.backShoulder.copy(this.hip).addScaledVector(this.spine,fa*.845).addScaledVector(this.shoulderSide,-.172))}seat(t){const o=1-t.tumble,s=1-t.aloft,{edge:a,incline:i,dig:n,stomp:r}=t.rail;this.roll.rotation.x=i*o,this.roll.position.y=-n*o*s,this.board.rotation.set((a-i)*o,0,(r*s+.22*t.aloft+.05*Math.cos(t.stroke)*t.drive)*o),this.board.position.set(0,-Math.sin(this.board.rotation.z)*.24,0),this.board.updateMatrix(),this.tilt.copy(this.board.matrix)}fall(t){const o={hip:this.hip,chest:this.chest,frontHand:this.frontHand,backHand:this.backHand,frontFoot:this.ankles.front,backFoot:this.ankles.back},s=t.facing<0?-1:1;this.fallen===0&&this.doll.start(o,s),this.fallen+=t.dt,this.doll.step(t.dt,t.afloat);for(const[r,l]of Object.entries(o))l.lerp(this.doll.at[r],Z.smoothstep(t.tumble,0,.35));const a=this.fallen,i=1-Math.exp(-1.15*a),n=t.afloat;this.board.position.set(-1.9*i,.85*Math.sin(Math.PI*Math.min(a/1.6,1))-.1*n+.05*n*Math.sin(1.9*a),-1.25*s*i),this.board.rotation.set(Math.PI*4*i*s+.09*n*Math.sin(1.6*a),(.7+Math.PI*2*i)*s*Math.min(a,1),-Math.PI*2*i+.05*n*Math.sin(2.1*a+1))}dispose(){po(this.group),this.leash.dispose();for(const t of this.art)t.dispose();this.group.removeFromParent()}mirrored([t,o,s]){return this.pole.set(t,o,s*this.facing).normalize()}poseArm({sleeve:t,hand:o},s,a,i,n){this.root.copy(this.hip).addScaledVector(this.spine,fa*.845).addScaledVector(this.shoulderSide,.172*s),this.end.copy(a),ni(this.root,this.end,td,ed,this.mirrored(i),this.mid),a.copy(this.end),this.target.set(0,1,0).addScaledVector(this.shoulderFront,.4),t.set(this.root,this.mid,this.end,this.shoulderFront,this.target),this.bone.subVectors(this.end,this.mid).normalize(),o.position.copy(this.end),this.target.set(0,-1,0).addScaledVector(this.shoulderFront,.9*n.cheering+.2),Qs(o,this.bone,this.target),o.scale.x=s*this.facing>0?-1:1}poseLeg({sleeve:t,foot:o},s,a,i,n,r,l){this.root.copy(this.hip).addScaledVector(this.hipSide,i).addScaledVector(this.spine,.035),this.end.copy(this.ankles[s]),ni(this.root,this.end,Qu,Ju,this.mirrored(n),this.mid),o.position.set(a,No(a,this.shape)+.004,-.048*this.facing).applyMatrix4(this.tilt),o.quaternion.setFromEuler(sd.set(0,this.facing<0?Math.PI-r:r,0)).premultiply(this.board.quaternion),l>0&&(this.bone.subVectors(this.mid,this.end).normalize(),this.target.crossVectors(this.bone,this.hipSide).addScaledVector(this.bone,-1.1),Qs(o,this.bone,this.target),o.position.copy(this.end).addScaledVector(this.bone,-pa)),this.target.set(Math.sin(r),.1,Math.cos(r)*this.facing),t.set(this.root,this.mid,this.end,this.mirrored(n),this.target)}}const ma=26,hd=8;class cd{group=new ue;rope;paint;hitch=new S;from=new S;to=new S;middle=new S;span=new S;stretch=new S(1,1,1);turn=new go;matrix=new Te;constructor(t,o){this.paint=new ps({vertexColors:!0,roughness:.58,clearcoat:.16,clearcoatRoughness:.38,envMapIntensity:.48}),o&&ys(this.paint,o);const s=new Y(B0(),this.paint);s.castShadow=!0,s.receiveShadow=!0,this.group.add(s),this.group.scale.setScalar(t),this.rope=new Na(new Tt(.017,.017,1,7),new Re({color:"#b8a468",roughness:.78}),ma),this.rope.frustumCulled=!1}setSky(t){this.paint.envMap=t}drawRope(t,o,s,a,i){this.group.updateMatrixWorld(!0),this.group.localToWorld(this.hitch.set(-1.54,1.12,0));const n=(r,l)=>{l.lerpVectors(this.hitch,t,r);const h=Math.exp(-(((r-.14)/.12)**2))*.18,c=Math.sin(Math.PI*r)*o*Z.smoothstep(r,.12,.45);l.y+=h-c;const u=s*r*Math.sin(r*9-a*15);return l.y+=u*.75,l.z+=u,l};n(0,this.from);for(let r=0;r<ma;r+=1){n((r+1)/ma,this.to),this.span.subVectors(this.to,this.from);const l=Math.min(this.from.distanceTo(i),this.to.distanceTo(i));this.stretch.x=this.stretch.z=Math.min(l/hd,1)*Z.smoothstep(l,1.2,3.2),this.stretch.y=this.span.length()*1.03,this.turn.setFromUnitVectors(Fa.DEFAULT_UP,this.span.normalize()),this.middle.addVectors(this.from,this.to).multiplyScalar(.5),this.rope.setMatrixAt(r,this.matrix.compose(this.middle,this.turn,this.stretch)),this.from.copy(this.to)}this.rope.instanceMatrix.needsUpdate=!0}dispose(){po(this.group),po(this.rope),this.group.removeFromParent(),this.rope.removeFromParent()}}const wa=["chase","barrel","heli"],Cs=1,ga=11.5,ud=.08,dd=2.5,fd=.68*Cs,pd=.05,io=.9*Cs,md=16,us=.3,wd=.17,gd=.22,vd=.12,ii=40,ri=60,li=98,va=1.1,bd=.58,xd=6,yd=.5,Md=.42,hi=Math.PI/2,kd=85;function Sd(e){return-195}const zd=["yaw","back","side","up","ahead","lookSide","lookUp"];function ci(){return{yaw:0,back:12,side:0,up:5,ahead:10,lookSide:0,lookUp:0,fov:64}}function ro(e,t,o,s,a){e.yaw=t,e.back=o,e.side=s,e.up=a}function lo(e,t,o,s,a){e.ahead=t,e.lookSide=o,e.lookUp=s,e.fov=a}const Ad={plume:"plumeL",fringe:"fringeL",impact:"impactL",rubble:"rubbleL"},Td={plume:"plumeR",fringe:"fringeR",impact:"impactR",rubble:"rubbleR"};function Rd(e,t,o){return e<=t?e:t+(o-t)*(1-Math.exp((t-e)/(o-t)))}function q(e){return(Math.random()-.5)*2*e}class _d{controls={...qh};container;quality;events;renderer;scene=new Ai;camera=new t0(64,1,.2,7e3);noise;panorama;atmosphere;waveUniforms;ocean;leftLipMesh;rightLipMesh;coast;surfer;ski;spray;fan;trail;fingerTrail;wake;lens;resizeObserver;handleContextLost;swell;weather;cameraMode;board;ride;wave;paused=!1;disposed=!1;lastFrame=0;clock=0;hudTimer=0;beyond=!0;outside=1;shake=0;tumble=0;cheer=0;towing=1;spitTimer=0;spitting=0;loaded=!1;mist=0;aloft=0;dive=0;hurry=0;depthWas=0;slip=0;slipping=0;crossing=0;sinking=0;faceWas=0;loftWas=0;gapWas=null;duck=0;sinceDive=0;low=!1;perch=0;shade=0;surge=0;drag=0;punch=0;kick=0;plunge=0;squash=0;hush=0;hushAgain=0;gust=0;motion=typeof window.matchMedia=="function"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches?.15:1;bank=0;lead=0;lift=0;slowFrames=0;fastFrames=0;resolutionScale=1;cutCamera=!0;lineUp=0;meshLead=0;frameTime=0;facing=1;facingGoal=1;warned=null;whistledAt=-1/0;pick=0;hands=1;rig=ci();aim=ci();rider=new S;wall=new S;gaze={yaw:0,pitch:0};throwing={x:0,y:0,z:0,vx:0,vy:0,vz:0,power:0};skiAt={x:0,z:0,vx:0,vz:0,heading:0,relX:0,relZ:0,aim:1};ropeEnd=new S;budget={rail:0,ski:0,peak:0,plumeL:0,fringeL:0,impactL:0,rubbleL:0,plumeR:0,fringeR:0,impactR:0,rubbleR:0,wake:0,leash:0,breath:0,spit:0,tip:0};drop={x:0,y:0,z:0,vx:0,vy:0,vz:0,life:1,size:1,grow:1,alpha:1,wet:0,gravity:0,drag:0};forward=new S;up=new S;right=new S;basis=new Te;turn=new go;lookAt=new S;body=new S;flow=new S;seat=new S;trailing=new S;target=new S;constructor(t){const{container:o,quality:s,session:a}=t;this.container=o,this.quality=s,this.events=t.events,this.swell=a?.swell??t.swell??"nazare22",this.weather=a?.weather??"golden",this.cameraMode=a?.camera??"chase",this.board=a?.board??t.board??"gun",this.hands=this.mirrored?-1:1,this.ride=a?.ride??Jn(this.swell,t.waveSeed??1+Math.floor(Math.random()*9999),this.board),this.wave=this.waveNow(),this.renderer=new e0({antialias:s.antialias,powerPreference:"high-performance"}),this.renderer.toneMapping=o0,this.renderer.shadowMap.enabled=s.shadows,this.renderer.shadowMap.type=s0,this.renderer.domElement.className="game-canvas",this.renderer.domElement.setAttribute("aria-hidden","true"),this.handleContextLost=r=>{r.preventDefault(),!this.disposed&&(this.renderer.setAnimationLoop(null),at.stopAllLoops(),this.events.onContextLost?.())},this.renderer.domElement.addEventListener("webglcontextlost",this.handleContextLost),o.append(this.renderer.domElement);const i=Math.min(this.renderer.capabilities.getMaxAnisotropy(),s.tier==="low"?2:8);this.noise=z0(i,s.tier==="low"?256:512),this.atmosphere=new tl(this.scene,this.noise,this.weather,s.shadows?s.shadowMapSize:0,s.tier!=="low");const n=this.atmosphere.uniforms;if(this.waveUniforms=bl(),this.ocean=new Tl(s,this.waveUniforms,n),this.spray=new ul(Math.round(5200*s.particleScale),this.waveUniforms,n,s.tier!=="low"),this.leftLipMesh=_n(-1,s,this.waveUniforms,n,this.spray.focus),this.rightLipMesh=_n(1,s,this.waveUniforms,n,this.spray.focus),this.coast=new _h(s,n),this.surfer=new ld(Cs,i,n,this.ride.board),this.surfer.group.name="surfer",this.ski=new cd(Cs,n),this.panorama=An(this.weather),this.surfer.setSky(this.panorama),this.ski.setSky(this.panorama),this.fan=new wl(n,this.spray.focus),this.trail=new ra(n),this.fingerTrail=new ra(n,.3),this.wake=new ra(n,2,60),this.lens=new Ih(n,s.tier==="high"?72:s.tier==="medium"?52:28,s.tier!=="low"),this.scene.add(this.ocean.mesh,this.leftLipMesh,this.rightLipMesh,this.coast.group,this.surfer.group,this.surfer.leash.mesh,this.ski.group,this.ski.rope,this.trail.mesh,this.fingerTrail.mesh,this.wake.mesh,this.fan.mesh,this.spray.mesh),this.towing=this.ride.phase==="tow"?1:0,this.lineUp=this.ride.phase==="riding"?1:0,this.facingGoal=this.ride.direction||He(this.ride),this.skiAt.aim=this.facingGoal,this.ride.phase!=="tow"){const r=this.ride.direction||1;this.skiAt.x=this.ride.x-r*12,this.skiAt.z=this.ride.z+24,this.skiAt.vx=-r*6,this.skiAt.vz=15,this.skiAt.aim=r,this.skiAt.heading=r*2.5,this.ropeEnd.set(this.skiAt.x,$(this.wave,this.skiAt.x,this.skiAt.z)+.3,this.skiAt.z-6)}this.resizeObserver=new ResizeObserver(()=>this.resize()),this.resizeObserver.observe(o),this.resize()}start(){at.startNazareAmbience(),this.emitHud(),this.renderer.setAnimationLoop(t=>{const o=t/1e3,s=this.lastFrame===0?1/60:o-this.lastFrame;this.lastFrame=o,this.watchFrameRate(s),this.frame(L(s,0,pd))})}dispose(){this.disposed||(this.disposed=!0,this.renderer.setAnimationLoop(null),this.renderer.domElement.removeEventListener("webglcontextlost",this.handleContextLost),this.resizeObserver.disconnect(),this.ocean.dispose(),po(this.leftLipMesh),po(this.rightLipMesh),this.coast.dispose(),this.surfer.dispose(),this.ski.dispose(),this.spray.dispose(),this.fan.dispose(),this.trail.dispose(),this.fingerTrail.dispose(),this.wake.dispose(),this.lens.dispose(),this.atmosphere.dispose(),this.noise.dispose(),this.panorama.dispose(),this.scene.clear(),this.renderer.dispose(),this.renderer.getContext().isContextLost()||this.renderer.forceContextLoss(),this.renderer.domElement.remove())}nextWave(){this.ride=Jn(this.swell,this.ride.waveSeed+1,this.board),this.wave=this.waveNow(),this.controls.release=!1,this.towing=1,this.tumble=0,this.cheer=0,this.shake=0,this.lineUp=0,this.facingGoal=He(this.ride),this.pick=0,this.cutCamera=!0,this.skiAt.vx=0,this.skiAt.vz=0,this.skiAt.aim=this.facingGoal,this.trail.clear(),this.fingerTrail.clear(),this.wake.clear(),this.fan.clear(),this.spray.clear(),this.spitting=0,this.loaded=!1,this.mist=0,this.lens.clear(),this.aloft=0,this.perch=0,this.shade=0,this.surge=0,this.drag=0,this.punch=0,this.kick=0,this.plunge=0,this.squash=0,this.hush=0,this.hushAgain=0,this.gust=0,this.sinceDive=0,this.lead=0,this.lift=0,this.emitHud()}dropIn(t=0){if(this.ride.phase!=="tow")return;this.controls.release=!0;const o=this.controls.steer*this.hands;this.pick=t!==0?this.mirrored?t<0?1:-1:t:Math.abs(o)>.2?o<0?-1:1:0}get mirrored(){return this.cameraMode==="heli"}get phase(){return this.ride.phase}get phaseTime(){return this.ride.phaseTime}get settings(){return{swell:this.swell,weather:this.weather,camera:this.cameraMode,board:this.board}}setSwell(t){t!==this.swell&&(this.swell=t,this.nextWave())}setBoard(t){this.board=t,this.ride.phase==="tow"&&(this.ride={...this.ride,board:t}),this.emitHud()}setWeather(t){if(t!==this.weather){const o=this.panorama;this.panorama=An(t),this.surfer.setSky(this.panorama),this.ski.setSky(this.panorama),o.dispose()}this.weather=t,this.emitHud()}setCamera(t){this.cameraMode=t,this.cutCamera=!0,this.emitHud()}cycleCamera(){const t=wa[(wa.indexOf(this.cameraMode)+1)%wa.length];this.setCamera(t??"chase")}setPaused(t){this.paused=t,this.lastFrame=0}exportSession(){return{...this.settings,ride:this.ride}}waveNow(){return Ce(this.ride.t,J[this.swell],this.ride.waveSeed)}frame(t){const o=this.paused?0:t;this.clock+=o,o>0&&this.simulate(o);const{ride:s,wave:a}=this;this.body.set(this.rider.x,this.rider.y+io,this.rider.z);const i=oi(a,this.body)??this.body.y-kt(a,s.x,0).y,n=this.cutCamera||o<=0||s.lipPlay==="none"?0:L((i-this.loftWas)/o,-14,14);this.loftWas=i;const r=i+.16*n>0;this.perch=R(this.perch,s.lipPlay==="floater"?1:s.lipPlay==="air"&&r?y(.1,.28,Math.max(mt(a,s.x),mt(a,this.camera.position.x))):0,r?6:10,o),this.rider.set(s.x,s.y+s.air+.045*a.amp*mt(a,s.x)*this.perch,s.z),xl(this.waveUniforms,a),this.placeSurfer(o),this.placeSki(o),this.emitSpray(o),this.spray.setFocus(this.rider.x,this.rider.y+.9,this.rider.z,s.phase==="wipeout"?.35:1),o>0&&this.spray.update(o);const l=s.phase==="drop"||s.phase==="riding"||s.phase==="tow",h=J[this.swell].waveSpeed;o>0&&(this.trail.update(a,s.x,s.z,l&&s.air<.1?.35+.65*s.carveIntensity:0,h,o),this.fingerTrail.update(a,this.surfer.fingertips.x,this.surfer.fingertips.z,this.drag>.35?this.drag:0,h,o)),o>0&&this.wake.update(a,this.ski.group.position.x,this.ski.group.position.z,this.ski.group.visible?.9:0,h,o),this.feel(o),this.placeCamera(t),this.meshLead=R(this.meshLead,s.phase==="tow"?0:12*s.direction,2,o),this.ocean.follow(s.x+this.meshLead,this.rider,s.phase==="wipeout"?0:1),o>0&&this.coast.update(Sd(this.swell),this.clock,this.weather==="glassy"?.1:this.weather==="storm"?1:.5);const{position:c}=this.camera,u=y(-.15,.2,$(a,c.x,c.z)-c.y);this.coast.group.visible=u<.5,this.atmosphere.update(this.weather,this.rider,u,this.clock,t),this.renderer.toneMappingExposure=this.atmosphere.exposure,this.renderer.render(this.scene,this.camera),this.lens.update(o,this.camera.aspect,this.bank,L(s.speed/22,0,1)),this.lens.render(this.renderer);const d=!this.paused&&this.ski.group.visible&&(s.phase==="wipeout"&&s.phaseTime>1.3||s.phase==="complete"&&s.phaseTime>1),p=d?Math.hypot(this.skiAt.x-s.x,this.skiAt.z-s.z):100;at.updateNazareAudio({speedKmh:this.paused?0:s.speedKmh,carveIntensity:this.paused?0:s.carveIntensity,lipProximity:this.paused?.1:s.lipProximity,barrelDepth:s.inBarrel?s.wave.barrelDepth:0,towActive:s.phase==="tow"&&!this.paused,rescueActive:d,skiProximity:d?L(1-p/75,.15,1):0,underwater:s.underwater,plunge:this.paused?0:this.plunge,gust:this.paused?0:this.gust}),this.hudTimer-=t,this.hudTimer<=0&&this.emitHud()}simulate(t){const{ride:o}=this;let s=1;o.inBarrel&&(s=M(1,.8,o.wave.barrelDepth)),o.phase==="riding"&&(s*=M(1,bd,y(0,.85,this.hush)*y(va,va-.12,this.hush))),o.phase==="wipeout"&&(s=M(.45,1,y(0,.6,o.phaseTime)));const a=t*s,i=Math.max(Math.ceil(a/Gh),1);Math.abs(this.controls.steer)<.1&&(this.hands=this.mirrored?-1:1);const n={...this.controls,steer:this.controls.steer*this.hands},r={...n,steer:this.pick};for(let l=0;l<i;l+=1)this.ride=Mu(this.ride,this.pick!==0&&this.ride.phase==="tow"?r:n,a/i),this.ride.events.length>0&&this.react(this.ride.events),this.warn();this.controls.release=!1,this.pick=0,this.wave=this.waveNow()}warn(){const{warning:t,lipStrikes:o}=this.ride,s=t!==null&&t!==this.warned;this.warned=t,!(!s||t==="low"||t==="far"||t==="crest"&&o===0||this.clock-this.whistledAt<dd)&&(this.whistledAt=this.clock,this.hudTimer=0,at.playSurfWarning())}react(t){for(const o of t){switch(o.type){case"release":at.playRopeRelease(),this.punch=4,this.skiAt.vz=3,this.ropeEnd.copy(this.surfer.hands);break;case"barrelExit":at.playBarrelBonus(),this.spitting=1.1,this.punch=9,this.shake=Math.max(this.shake,.6),this.gust=1,this.hush=0;for(let s=0;s<90*this.quality.particleScale;s+=1)this.spitDrop(.8+.7*Math.random());this.soak(.85);break;case"snap":at.playRailCarve(.95),this.railBurst(1.15),this.punch=Math.max(this.punch,3),this.shake=Math.max(this.shake,.35);break;case"carve":at.playRailCarve(.85),this.railBurst(1);break;case"bottomTurn":at.playRailCarve(.75),this.railBurst(.85),this.punch=Math.max(this.punch,4.5);break;case"cutback":at.playRailCarve(.85),this.railBurst(.95);break;case"roundhouse":at.playRailCarve(1),this.railBurst(1.25),this.foamBurst(40),this.punch=Math.max(this.punch,5),this.shake=Math.max(this.shake,.4);break;case"floater":case"air":at.playBoardSlap(o.type==="air"?.95:.78),this.foamBurst(o.type==="floater"?46:28),this.punch=Math.max(this.punch,4),this.shake=Math.max(this.shake,.45);break;case"wipeout":at.playWipeoutSplash(),this.wipeoutBurst(),this.shake=1,this.soak(1);break;case"barrelEnter":this.hushAgain<=0&&(this.hush=va,this.hushAgain=xd);break}if(this.events.onMoment(o),o.type==="wipeout"||o.type==="complete"){const s=Wu(this.ride);s&&this.events.onRideEnd(s),this.emitHud()}}}orient(t,o,s,a,i,n,r,l=0,h=0){const c=Pe(this.wave,o,s),u=.2*J[this.swell].waveSpeed,d=Math.max(this.ride.speed,6),p=Math.sin(a)*d,f=-Math.cos(a)*d-(this.ride.phase==="wipeout"?0:u);this.forward.set(p,M(c.gradX*p+c.gradZ*f,.55*this.ride.airSpeed,l)-h*Math.hypot(p,f),f).normalize(),this.up.set(c.nx,c.ny,c.nz).lerp(Fa.DEFAULT_UP,M(i,1,l)),this.up.addScaledVector(this.forward,-this.up.dot(this.forward)).normalize(),this.right.crossVectors(this.forward,this.up),this.turn.setFromRotationMatrix(this.basis.makeBasis(this.forward,this.up,this.right)),t.quaternion.slerp(this.turn,n>=1e3?1:1-Math.exp(-n*r))}placeSurfer(t){const{ride:o}=this;this.towing=R(this.towing,o.phase==="tow"?1:0,5,t),this.tumble=R(this.tumble,o.phase==="wipeout"?1:0,9,t),this.cheer=R(this.cheer,o.phase==="complete"?1:0,3,t);const s=o.phase==="tow"?He(o):o.direction||this.facingGoal;this.facingGoal=s,this.facing=this.cutCamera?s:R(this.facing,s,6,t),this.aloft=R(this.aloft,o.lipPlay==="air"||o.air>.25?1:0,9,t);const a=o.phase==="wipeout",i=a?y(.8,2,o.phaseTime):0;this.surfer.group.position.copy(this.rider),a&&(this.surfer.group.position.y-=M(1.7,0,i)*y(0,.35,o.phaseTime)),this.surfer.setBoard(o.board),this.orient(this.surfer.group,o.x,o.z,o.heading,a?M(.4,.85,i):.3,this.cutCamera?1e3:13,t,this.aloft,a?0:.5*y(0,.6,o.pearlExposure)),this.shade=R(this.shade,o.inBarrel?.75*o.wave.barrelDepth:0,4,t),this.reachForWall(t),this.gaze=Ou(o);const n=o.lean*o.direction<0?y(.5,1.6,Math.hypot(o.wave.gradX,o.wave.gradZ)):0;this.surfer.update({lean:o.lean,facing:this.facing,crouch:o.crouch,towing:this.towing,cheering:this.cheer,gaze:this.gaze,rail:Bu(o.phase==="tow"?0:o.carveG,o.lean,o.turnLoad,n),g:o.carveG,drive:o.pumpDrive,stroke:o.pumpPhase,drag:this.drag,wall:this.wall,aloft:this.aloft,shade:this.shade,tumble:this.tumble,afloat:i,clock:this.clock,dt:t}),this.trailLeash(t)}trailLeash(t){const{ride:o,wave:s,surfer:a,flow:i}=this,{gradX:n,gradZ:r}=o.wave,l=Math.sin(o.heading)*o.speed,h=-Math.cos(o.heading)*o.speed-(o.phase==="wipeout"?0:.2*J[this.swell].waveSpeed);i.set(-l,-M(n*l+r*h,o.airSpeed,this.aloft),-h),this.cutCamera&&a.leash.reset(),a.trailLeash(i,(d,p)=>$(s,d,p),this.camera.position,this.clock,t);const{bight:c,wet:u}=a.leash;if(!(o.phase==="wipeout"||o.phase==="complete"))for(let d=this.quota("leash",60*u*y(8,20,o.speed),t);d>0;d-=1)this.puff(c.x+q(.12),c.y,c.z+q(.12),q(1)-.25*i.x,1.4+Math.random()*1.6-.2*i.y,q(1)-.25*i.z,.22+Math.random()*.2,.12+Math.random()*.14,1.4,.5,1,9.8,.8)}reachForWall(t){const{ride:o,wave:s,surfer:a}=this,i=o.direction;let n=0;if(o.phase==="riding"&&i!==0&&o.air===0){const r=o.wave,l=o.inBarrel&&this.controls.pump,h=o.inBarrel&&!l?y(.2,.6,r.barrelDepth):0,c=y(.9,2.2,o.carveG*i)*y(.3,.6,r.faceU);if(n=Math.max(h,.95*c),n>.01){const u=Math.max(Math.hypot(r.gradX,r.gradZ),1e-4),d=.85*r.gradX/u-.55*Math.sin(o.heading),p=.85*r.gradZ/u+.55*Math.cos(o.heading),f=ju((m,w)=>$(s,m,w),a.backShoulder,d,p,fd);n*=f.hold,this.wall.set(f.x,f.y,f.z)}}this.drag=R(this.drag,n,8,t)}placeSki(t){const{ride:o,skiAt:s,ski:a,wave:i}=this,n=o.phase==="wipeout"&&o.phaseTime>1.3||o.phase==="complete"&&o.phaseTime>1;let r=!0,l=0,h=!1;if(o.phase==="tow"){const c=o.z-Q(o.x),u=Math.acos(L((c-1.5)/ga,0,1)),d=R(s.aim,He(o),3,t);s.aim=d;const p=u*d,f=o.x+ga*Math.sin(p),m=Math.max(o.z-ga*Math.cos(p),Q(f)+1)+.5*Math.sin(this.clock*.9);s.vx=9*d,s.x=this.cutCamera?f:R(s.x,f,6,t),s.z=this.cutCamera?m:R(s.z,m,6,t),s.heading=p*.85+.06*Math.cos(this.clock*.9),h=!0}else if(n){const c=this.facingGoal;a.group.visible||(s.relX=70*c,s.relZ=34,s.heading=-c*1.1),s.relX=R(s.relX,5*c,1.1,t),s.relZ=R(s.relZ,1.5,1.1,t),s.x=o.x+s.relX,s.z=o.z+s.relZ,s.heading=R(s.heading,-c*1.2,.8,t)}else if(o.phase==="wipeout"||o.phase==="complete")r=!1;else{const c=o.rideTime;s.vz=R(s.vz,15,1.4,t),s.x+=s.vx*t,s.z+=s.vz*t,s.heading=R(s.heading,s.aim*2.5,1.5,t),r=c<5,l=y(0,.35,c)*(1-y(.7,1.5,c)),h=c<1.5}a.group.visible=r,a.rope.visible=r&&h,r&&(a.group.position.set(s.x,$(i,s.x,s.z)+.05,s.z),this.orient(a.group,s.x,s.z,s.heading,.35,this.cutCamera?1e3:8,t),h&&(o.phase==="tow"?(this.ropeEnd.copy(this.surfer.hands),a.drawRope(this.ropeEnd,.35+.18*Math.sin(this.clock*2.3),0,this.clock,this.camera.position)):(this.ropeEnd.x+=s.vx*.8*t,this.ropeEnd.z+=(s.z-this.ropeEnd.z)*1.6*t,this.ropeEnd.y=R(this.ropeEnd.y,$(i,this.ropeEnd.x,this.ropeEnd.z)+.3,5,t),a.drawRope(this.ropeEnd,.6,l,this.clock,this.camera.position))))}quota(t,o,s){this.budget[t]+=o*this.quality.particleScale*s;const a=Math.floor(this.budget[t]);return this.budget[t]-=a,a}puff(t,o,s,a,i,n,r,l,h,c,u,d,p){const f=this.drop;f.x=t,f.y=o,f.z=s,f.vx=a,f.vy=i,f.vz=n,f.life=r,f.size=l,f.grow=h,f.alpha=c,f.wet=u,f.gravity=d,f.drag=p,this.spray.emit(f)}emitSpray(t){if(t===0)return;const{ride:o}=this,a=J[this.swell].faceHeight/22;if(this.railSpray(t),this.drag>.3){const{fingertips:i}=this.surfer;for(let n=this.quota("tip",260*this.drag,t);n>0;n-=1){const r=.5+Math.random();this.puff(i.x+q(.08),i.y+q(.08),i.z+q(.08),.45*o.speed*Math.sin(o.heading)+2.6*r*o.wave.nx+q(.9),1.2+2*r*o.wave.ny+q(.7),2.4-2.6*r+q(.9),.28+Math.random()*.34,.1+Math.random()*.22,1.3,.85,Math.random()<.8?1:.2,9.8,.9)}}if(this.wallSpray(-1,t,a),this.wallSpray(1,t,a),this.peakPlume(t,a),this.ski.group.visible){const i=this.ski.group.position;this.forward.set(1,0,0).applyQuaternion(this.ski.group.quaternion);for(let n=this.quota("ski",95,t);n>0;n-=1){const r=3+Math.random()*4;this.puff(i.x-this.forward.x*4.4+q(.4),i.y+.15,i.z-this.forward.z*4.4+q(.4),-this.forward.x*r+q(.8),2.2+Math.random()*3.6,3-this.forward.z*r+q(.8),.35+Math.random()*.4,.3+Math.random()*.7,1.8,.5,Math.random()<.65?.9:.2,9,.6)}for(let n=this.quota("wake",60,t);n>0;n-=1){const r=Math.random()<.5?-1:1,l=1.4-Math.random()*2.6,h=2+Math.random()*2.4;this.puff(i.x+this.forward.x*l-this.forward.z*r*.85,i.y+.1,i.z+this.forward.z*l+this.forward.x*r*.85,-this.forward.z*r*h,.8+Math.random()*1.4,this.forward.x*r*h+2,.35+Math.random()*.35,.3+Math.random()*.5,1.8,.42,Math.random()<.6?.9:.2,9.8,.5)}}this.spit(t)}spit(t){const{ride:o,wave:s}=this,a=o.direction!==0&&o.phase==="riding"&&o.wave.pocket<2.2*s.hollow,i=s.section>.55;if(i&&!this.loaded&&a&&(this.spitting=Math.max(this.spitting,.95)),this.loaded=i,o.inBarrel){this.spitTimer-=t,this.spitTimer<=0&&(this.spitTimer=1.9+Math.random()*1.4,this.spitting=Math.max(this.spitting,.5));for(let l=this.quota("breath",34*o.wave.barrelDepth,t);l>0;l-=1)this.spitDrop(.45)}else this.spitTimer=.8;const n=this.spitting>0;if(n){this.spitting-=t;for(let l=this.quota("spit",420,t);l>0;l-=1)this.spitDrop(1)}const r=a&&this.cameraMode!=="heli"?y(0,.4,Math.max(o.wave.barrelDepth,this.mist)):0;this.mist=R(this.mist,n?.85*r:0,n?5:1.1,t),r>0&&this.lens.speckle((n?34:2.5)*r,t)}soak(t){this.cameraMode!=="heli"&&(this.mist=t,this.lens.splash(t))}wallSpray(t,o,s){const{wave:a}=this,i=J[this.swell],n=Ie(a,t,0),r=1-y(150,420,Math.abs(n-this.ride.x));if(r<=0)return;const l=t<0?Ad:Td,h=At(a,Ge(a)),c=a.wind*(this.weather==="storm"?1.35:this.weather==="glassy"?.7:1);for(let d=this.quota(l.plume,130*r*c,o);d>0;d-=1){const p=M(-60,i.hollow*2.3,Math.random()**.8);if(p<h)continue;const f=Ie(a,t,p),m=kt(a,f,0);this.puff(f,m.y+Math.random(),m.z+q(1.5),q(2),3+Math.random()*5*s,(9+Math.random()*11)*c,1.2+Math.random()*1.6,1.4+Math.random()*3*s,2.8,.26,Math.random()<.3?.8:.1,3,.45)}if(h>0)return;const u=a.hollow*(1+.3*a.bowl);for(let d=this.quota(l.fringe,330*r,o);d>0;d-=1){const p=M(.1,1.25,Math.random())*u,f=Ie(a,t,p);if(p>1.25*Ve(a,f))continue;const m=kt(a,f,.8+.2*Math.random()),w=Math.random()<.9;this.puff(f+q(.8),m.y+q(.9),m.z+q(.8),q(1.4)+t,q(1.6)-1,-(1+Math.random()*5),.5+Math.random()*.7,.5+Math.random()*1.2,1.6,w?.6:.16,w?.95:.1,9.8,.4)}for(let d=this.quota(l.impact,430*r,o);d>0;d-=1){const p=M(-34,.66*u,Math.sqrt(Math.random()));if(p<h)continue;const f=Ie(a,t,p);if(p>.66*Ve(a,f))continue;const m=kt(a,f,1),w=.65+Math.random()*.85,g=y(.45*u,-14,p),b=(1+Math.random()*M(1.2,3.4,g))*s;this.puff(f,m.y+.35,m.z-.6*b-Math.random()*3.2,q(2.6)-2*t,(3.4+M(3.5,8,g)*Math.random())*w*s,-(3+6*Math.random()),.7+Math.random()*.9,b,1.5,.6,Math.random()<.4?.9:.12,9,.68),d%12===0&&this.puff(f,m.y+(2+Math.random()*5)*s,m.z-5*s-Math.random()*6,q(1.5),.8+Math.random()*1.4,(2+Math.random()*3)*c,2.6+Math.random()*2,(5+Math.random()*6)*s,1.2,.2,0,.2,.5)}for(let d=this.quota(l.rubble,200*r,o);d>0;d-=1){const p=-4-Math.random()**1.6*110;if(p<h)continue;const f=Ie(a,t,p),m=Q(f)-i.faceWidth*M(.12,1.35,Math.random());this.puff(f,$(a,f,m)+.2,m,q(3),2.5+Math.random()*6*s,-1-Math.random()*6,.8+Math.random()*1.1,(2.4+Math.random()*4)*s,1.1,.62,Math.random()<.25?.8:.1,8,.6)}}peakPlume(t,o){const{wave:s}=this,a=Ge(s),i=At(s,a),n=y(16,2,i)*y(-150,-20,i);if(n<=0)return;const r=L(8-i,8,60);for(let l=this.quota("peak",150*n,t);l>0;l-=1){const h=a+q(r),c=Q(h)-J[this.swell].faceWidth*Math.random()*.9,u=.5+Math.random();this.puff(h,$(s,h,c)+1,c,q(4),9*u*o,2+Math.random()*7,1.6+Math.random()*1.8,(3.5+Math.random()*5)*o,1.9,.42,Math.random()<.2?.7:.05,5,.6)}}railSpray(t){const{ride:o,throwing:s}=this,a=(o.phase==="drop"||o.phase==="riding")&&o.air<.1,i=L(o.speed/J[this.swell].peelSpeed,0,1.35),n=Math.max(L((Math.abs(o.carveG)-.5)/1.9,0,1),o.lipTurn>0?1:0,this.surge);this.surge=Math.max(this.surge-2.6*t,0);const r=a?n*i:0;if(this.throwRail(r,s),this.fan.update(this.wave,s,t),!a&&o.phase!=="tow")return;const l=26*i;for(let h=this.quota("rail",l+460*r*r+110*r,t);h>0;h-=1)this.railDrop(r)}throwRail(t,o){const{ride:s,rider:a}=this,i=s.lean+.2*s.carveG>0?-1:1;this.right.set(0,0,1).applyQuaternion(this.surfer.group.quaternion),this.forward.set(1,0,0).applyQuaternion(this.surfer.group.quaternion),this.up.set(0,1,0).applyQuaternion(this.surfer.group.quaternion);const n=2.4+7.5*t,r=2.8+8.6*t,l=.3*s.speed;o.x=a.x-this.forward.x*1.15+this.right.x*i*.12,o.y=a.y-this.forward.y*1.15+this.right.y*i*.12+.04,o.z=a.z-this.forward.z*1.15+this.right.z*i*.12,o.vx=Math.sin(s.heading)*l+this.right.x*i*n+this.up.x*r,o.vy=this.right.y*i*n*.6+this.up.y*r+2.4*t,o.vz=-Math.cos(s.heading)*l+this.right.z*i*n+this.up.z*r+3,o.power=L(t*1.15,0,1)}railDrop(t){const{throwing:o}=this,s=.35+.85*Math.random()**.6,a=-Math.random()*1.1,i=Math.random()<.86?1:.15;this.puff(o.x+this.forward.x*a,o.y+this.forward.y*a,o.z+this.forward.z*a,o.vx*s+q(.7+1.1*t),o.vy*s+q(.7+1.1*t),o.vz*s+q(.7+1.1*t),.4+Math.random()*(.35+.5*t),(i>.5?.14:.3)+Math.random()*(.2+.75*t),1.5,.45+.45*t,i,9.8,.8)}railBurst(t){this.surge=Math.max(this.surge,t),this.throwRail(t,this.throwing);for(let o=0;o<26*t*this.quality.particleScale;o+=1)this.railDrop(t)}foamBurst(t){const{rider:o,ride:s}=this;for(let a=0;a<t*this.quality.particleScale;a+=1){const i=Math.random()*Math.PI*2,n=1.5+Math.random()*4;this.puff(o.x+Math.cos(i)*.7,o.y+.1,o.z+Math.sin(i)*.7,.4*s.speed*Math.sin(s.heading)+Math.cos(i)*n,2+Math.random()*5,Math.sin(i)*n+1.5,.5+Math.random()*.7,.4+Math.random()*1.3,1.7,.6,Math.random()<.55?1:.15,9.8,.7)}}spitDrop(t){const{wave:o,ride:s}=this,a=s.direction<0?-1:1,i=J[this.swell].faceWidth,n=Ie(o,a,Math.random()*7-1),r=Q(n)-i*.38,l=$(o,n,r),h=Math.max(kt(o,n,.6).y-l,2)*.5,c=Math.random()*Math.PI*2,u=h*(.35+.5*Math.random()),d=(3+5*Math.random())*t;this.puff(n,l+h+Math.sin(c)*u*.9,r+Math.cos(c)*u,a*(s.speed+16+(10+16*Math.random())*t),Math.cos(c)*d,-Math.sin(c)*d,.9+Math.random()*.8,.8+Math.random()*1.6,2.8,.07+.09*t,Math.random()<.5?.9:.08,.8,.55)}wipeoutBurst(){const{rider:t}=this;for(let o=0;o<130*this.quality.particleScale;o+=1){const s=Math.random()*Math.PI*2,a=2+Math.random()*8;this.puff(t.x+q(1.5),t.y+.3,t.z+q(1.5),Math.cos(s)*a,4+Math.random()*11,Math.sin(s)*a,.9+Math.random()*1.2,.8+Math.random()*2.8,1.6,.7,Math.random()<.4?1:.15,9.8,.5)}}feel(t){const{ride:o}=this,s=o.phase==="drop"||o.phase==="riding",{gradX:a,gradZ:i,localFaceHeight:n}=o.wave,r=o.air>.1?-o.airSpeed:o.speed*(i*Math.cos(o.heading)-a*Math.sin(o.heading)),l=y(10,23,n),h=y(50,78,o.speedKmh),c=s?l*L(y(4,15,r)*(.45+.55*h)+.3*h,0,1)*(1-.6*o.wave.barrelDepth):0;this.plunge=R(this.plunge,c,c>this.plunge?4.5:1.7,t);const u=s&&o.air<.1?y(1.1,2.7,Math.abs(o.carveG)):0;this.squash=R(this.squash,u,u>this.squash?9:3.5,t),this.hush=Math.max(this.hush-t,0),this.hushAgain-=t,this.gust=Math.max(this.gust-t/2.6,0)}aimCamera(){const{ride:t,aim:o}=this,s=J[this.swell],a=L(t.speed/s.peelSpeed,0,1.6),{faceU:i,barrelDepth:n}=t.wave,r=t.direction||this.facingGoal,l=L(1.25-this.camera.aspect,0,.8),h=this.low?1:0;if(t.phase==="wipeout"){const T=y(.8,2.2,t.phaseTime);ro(o,r*M(1.25,.95,T),M(12,9.5,T),r*M(0,3.4,T),M(7.5,4.6,T)),lo(o,2.5,M(1.8*(1-l/.8),-4.2,h)*T,M(.6,-4.8-3.6*l+3.2*h,T),60);return}if(t.phase==="complete"){const T=Math.min(t.phaseTime*.1,.5),E=y(.2,1,t.phaseTime);ro(o,r*M(1.15,.72,T*2),9.5,r*3.4,2.8+T*2.6),lo(o,8.5,-9*h*E,M(2.4,-5.4-8*l+4.2*h,E),62);return}const c=this.cameraMode==="barrel";if(t.phase==="tow"){const T=y(1.2,5,t.t),E=.2*t.lean-.22*(1-l);if(c){ro(o,.6*E,M(4.6,4.1,T),0,M(1.9,2.4,T)),lo(o,9,0,M(1.3,.5,T)-1.4*l,78);return}ro(o,E,M(9.6,8.2,T),0,M(3.6,5.4,T)),lo(o,12,0,M(1.6,.8,T)-3.2*l,64);return}const u=t.direction===0?0:M(.45,.9,y(0,.6,i));this.lineUp=t.phase==="riding"?R(this.lineUp,1,2.5,this.frameTime):Math.max(u,this.lineUp);const d=this.lineUp,p=y(.15,.85,i),f=this.perch,m=this.aloft*(1-f),{plunge:w,squash:g}=this,b=y(0,.6,this.hush),x=M(.35,1,this.motion);if(c){ro(o,r*M(.3,hi,d),M(3.3,2.9,n)+1.2*f-.25*b+.2*g,r*(1.4*f-2*m-M(.75,1.15,p)*(1-.35*n)*(1-.6*l)*(1-f))*d,M(M(2.3,1.75,d),1.3,n)-.4*f-.16*g),lo(o,8,r*d*(M(.1,1.2,p)-.4*n)*(1-.8*l),M(-.5*(1-d)+.9,1.7,p)*(1-.35*n)+.3*n-1.1*l,78+5*y(.7,1.45,a)+4*n+x*(9*w+4*b));return}const k=M(6.5,6.8,p)-.55*n,A=M(2.1,3.4,p)*(1-.65*n)*(1-.82*l);ro(o,r*M(.3,hi,d),k+1.8*f-.35*w-.3*b+.35*g,r*(3.8*f-2.6*m-A*(1-f))*d,M(M(M(M(4.2,3.1,d),3.1,y(0,.3,i)),2.1,p),1.65,n)-.95*f-.3*g),lo(o,10.2,r*d*(M(-.2,2.5,p)-.85*n-2.6*l*p*(1-n)),M(-.7*(1-d)+.1,2.4,p)*(1-.45*n)+.35*n-2.8*l,58+9*y(.7,1.45,a)+4*t.rhythm*t.pumpDrive+7*n+x*(17*w+4*b))}droneSeat(t,o){const{ride:s,wave:a,rider:i}=this,{faceHeight:n}=J[this.swell],{pocket:r}=s.wave,l=s.wave.faceU+us*this.sinking,h=s.direction||this.facingGoal,c=Math.sin(this.clock*.16-.9),u=L(1.2*a.hollow-r,16,40);o.x=i.x+h*M(16+(.24+.03*c)*n,u,t);const d=$e(a),p=M(L(l,.44,d-.07),.42,y(d-.12,d-.02,s.wave.faceU)),f=this.beyond?Math.max(l+.04,d+.07):p,m=Math.max(1-y(-.2,.16,l),this.aloft,this.perch),w=M(Math.max(1.08+.06*c,l+.1),.8,m);return o.z=Q(o.x)-_e(a,At(a,o.x))*M(w,f,t),o.y=$(a,o.x,o.z)+M((.38+.6*m)*n,3,t),o}droneLens(t){const{camera:o,rider:s,ride:a}=this;if(a.phase!=="drop"&&a.phase!=="riding")return 50+24*t;const i=M(.085,.115,this.dive)*(1-.6*t)*(this.low?1.4:1),n=Z.radToDeg(2*Math.atan(io/(i*Math.max(o.position.distanceTo(s),8))));return L(n,24,50+24*t)}flyDrone(t,o){const{ride:s,wave:a,camera:i,rider:n,target:r,body:l}=this,{faceHeight:h}=J[this.swell],c=i.position,u=this.forward,d=s.phase==="drop"||s.phase==="riding",p=s.direction||He(s),f=L(1.25-i.aspect,0,.8),m=this.low?1:0,w=this.right;if(d){l.set(n.x,n.y+io,n.z);const{faceU:g}=s.wave;t||o<=0?this.sinking=0:this.sinking=R(this.sinking,L((g-this.faceWas)/o,-1,1),8,o),this.faceWas=g;const b=$e(a)*_e(a,s.wave.pocket),x=this.depthIn(gd)>b+(this.beyond?-.3:.3);this.crossing=t?0:x!==this.beyond?1:Math.max(this.crossing-2*o,0),this.beyond=x;const k=oi(a,l),A=k!==null&&this.gapWas!==null&&o>0&&!t?L((k-this.gapWas)/o,-14,14):0;this.gapWas=k;const T=k!==null&&k+us*A<0,N=g+.5*us*Math.min(this.sinking,0)<.03&&(k===null||k+.5*us*A>-.15)||Math.max(this.aloft,this.perch)>.3&&!T&&(k===null||k>0),W=!N&&(T||_s(a,l)<0||si(a,this.droneSeat(0,u),l)<.4||mt(a,s.x+5*p)>.9||!x&&mt(a,s.x)>.7);this.hurry=t?0:R(this.hurry,+(si(a,c,l)<0),9,o),this.sinceDive=W?0:this.sinceDive+o;const _=!N&&this.sinceDive<.9,C=t?Number(W):R(this.dive,Number(_),_?M(3.4,9,Math.max(this.hurry,Number(T))):N?8:1.1,o);this.dive=C,this.droneSeat(C,u),w.set(n.x-p*M(2.5,1,C),M(n.y+.09*h,n.y+1.3,C)-1.6*f,n.z)}else if(s.phase==="tow"){this.dive=0;const g=y(1.2,5,s.t),b=this.skiAt.aim*M(2.22,2.04,g),x=17+h*.36;u.set(n.x-Math.sin(b)*x,n.y+M(10.5,14.5,g)*(h/22)**.5,n.z+Math.cos(b)*x),w.set(n.x+2*Math.sin(b),n.y+h*.1,n.z-2*Math.cos(b))}else{const g=y(0,2,s.phaseTime),b=p*M(2.2,2.6,g),x=M(16,14,g);u.set(n.x-Math.sin(b)*x,n.y+M(8,7,g),n.z+Math.cos(b)*x);const k=-4.6*m*g;w.set(n.x+Math.cos(b)*k,n.y-(4+2*f-2*m)*g,n.z+Math.sin(b)*k)}if(u.y=Math.max(u.y,$(a,u.x,u.z)+2),t)c.copy(u),r.copy(w);else{c.x+=n.x-this.trailing.x,r.x+=n.x-this.trailing.x,!d&&s.phase!=="tow"&&(this.up.subVectors(n,this.trailing).setX(0),c.add(this.up),r.add(this.up));const g=d?Math.max(this.hurry,y(0,.3,this.crossing)*this.dive):0;c.add(u.sub(c).multiplyScalar(1-Math.exp(-M(2.8,8,g)*o)).clampLength(0,M(24,56,g)*o)),r.lerp(w,1-Math.exp(-7*o))}this.trailing.copy(n),c.y=Math.max(c.y,$(a,c.x,c.z)+1.4),this.lookAt.copy(r)}placeCamera(t){const{rig:o,aim:s,ride:a,camera:i}=this;this.frameTime=t;const n=this.cameraMode==="heli",r=this.cameraMode==="barrel",l=this.cutCamera,h=L(1.25-i.aspect,0,.8);this.trackDepth(l,t),n||this.aimCamera();for(const A of zd)o[A]=l?s[A]:R(o[A],s[A],A==="yaw"?3.2:3.8,t);const c=n?this.droneLens(h):Math.min(s.fov+h*24,94);o.fov=l?c:o.fov+L(R(o.fov,c,3,t)-o.fov,-ii*t,ii*t),this.punch=R(this.punch,0,2.2,t),this.kick=l?0:R(this.kick,this.punch*M(.4,1,this.motion)*(n?.5:1),1/vd,t);const u=a.phase==="riding"||a.phase==="drop",d=u&&!a.inBarrel?L(.2*a.headingRate,-.26,.26):0;if(this.lead=l?d:R(this.lead,d,2.6,t),this.cutCamera=!1,n)this.flyDrone(l,t);else{const A=1+h*(r?.2:.35),T=Math.sin(o.yaw),E=Math.cos(o.yaw);i.position.set(this.rider.x+(-T*o.back+E*o.side)*A,this.rider.y+o.up*A,this.rider.z+(E*o.back+T*o.side)*A);const N=Math.sin(o.yaw+this.lead),W=Math.cos(o.yaw+this.lead);this.lookAt.set(this.rider.x+N*o.ahead+E*o.lookSide,this.rider.y+o.lookUp,this.rider.z-W*o.ahead+T*o.lookSide),this.keepInTheOpen(Math.abs(T),l),this.keepBack(r),this.keepInSight(l,t),this.keepSteady(l,t),this.keepUnderRoof(l,t)}this.shake=R(this.shake,0,2.2,t);const f=((u?a.lipProximity**3*.14:0)+this.shake*.55)*(n?.4:r?.5:1)*(this.paused?0:this.motion),m=this.clock;i.position.x+=Math.sin(m*31)*f*.5,i.position.y+=(Math.sin(m*37+1)+Math.sin(m*53))*f*.4,this.lookAt.y+=Math.sin(m*29+2)*f*1.3,this.lookAt.z+=Math.sin(m*23)*f*1.3,i.up.set(0,1,0),this.keepInFrame(),i.lookAt(this.lookAt);const w=u?L(a.carveG,-3,3):0,g=this.hush>0&&!n?.055*(a.direction||1)*y(0,.6,this.hush):0,b=(r?-a.lean*.09-w*.034:(-a.lean*.035-w*.03)*(n?.3:1))+g;this.bank=l?b:R(this.bank,b,g!==0?6:14,t),i.rotateZ(this.bank*M(.4,1,this.motion)),n||this.buffet();const x=Math.min(o.fov+this.kick,li),k=l||t<=0?x:i.fov+L(x-i.fov,-ri*t,ri*t);Math.abs(i.fov-k)>.01&&(i.fov=k,i.updateProjectionMatrix(),this.updateLens())}buffet(){const{camera:t,clock:o}=this,s=this.paused?0:(.85*this.plunge+.5*this.gust*this.gust+.22*this.shade)*this.motion;s<.01||(t.rotateX(.0042*s*(Math.sin(o*47)+.7*Math.sin(o*71.3+1.9)+.5*Math.sin(o*19.7))),t.rotateY(.0034*s*(Math.sin(o*41.7+.6)+.6*Math.sin(o*63.1+2.4))),t.rotateZ(.0052*s*(Math.sin(o*23.3+1.1)+.5*Math.sin(o*53.9))))}depthIn(t){return this.depthWas+t*(this.slip+.5*t*this.slipping)}trackDepth(t,o){const{crestDistance:s}=this.ride.wave,a=t||o<=0?0:L((s-this.depthWas)/o,-20,20);t?this.slipping=0:o>0&&(this.slipping=R(this.slipping,L((a-this.slip)/o,-40,40),14,o)),(t||o>0)&&(this.slip=a),this.depthWas=s}keepSteady(t,o){const{camera:s,seat:a,wave:i}=this,n=s.position;this.forward.subVectors(n,this.rider),t?a.copy(this.forward):(this.forward.sub(a).multiplyScalar(1-Math.exp(-8*o)),a.add(this.forward.clampLength(0,md*o))),n.addVectors(this.rider,a),n.y=Math.max(n.y,$(i,n.x,n.z)+.8+Pa(i,n.x,n.z))}keepUnderRoof(t,o){const{camera:s,wave:a,ride:i,body:n}=this,r=s.position,h=(i.phase==="drop"||i.phase==="riding")&&_s(a,n.set(this.rider.x,this.rider.y+io,this.rider.z))<0;if(this.duck=t?Number(h):R(this.duck,Number(h),h?14:5,o),this.duck<.01)return;const c=Q(r.x),u=(c-r.z)/Math.max(c-kt(a,r.x,1).z,.1);if(u<=0||u>=1.1)return;const d=Math.max(kt(a,r.x,Math.min(u,1)).y-1.2,$(a,r.x,r.z)+.6);r.y=Math.min(r.y,M(r.y,d,this.duck))}keepBack(t){const{camera:o,ride:s,wave:a}=this,i=o.position;this.body.set(this.rider.x,this.rider.y+io,this.rider.z);const n=t?2.7:M(5.4,3.6,s.wave.barrelDepth),r=i.distanceTo(this.body);r>=n||(this.forward.subVectors(i,this.body).addScaledVector(this.up.set(0,.35,-1),1.2*(1-r/n)).normalize(),i.copy(this.body).addScaledVector(this.forward,n),i.y=Math.max(i.y,$(a,i.x,i.z)+.9))}keepInFrame(){const{camera:t,body:o,forward:s}=this;o.set(this.rider.x,this.rider.y+io,this.rider.z);const a=Math.tan(Math.min(this.rig.fov+this.kick,li)*Math.PI/360);for(let i=0;i<2;i+=1){t.lookAt(this.lookAt),t.updateMatrixWorld();const n=this.up.copy(o).applyMatrix4(t.matrixWorldInverse),r=Math.hypot(n.x,n.y);if(r<1e-4)return;const l=Math.atan2(r,-n.z),h=Math.atan(a*r/Math.max(Math.abs(n.x)/(yd*t.aspect),Math.abs(n.y)/Md)),c=l-Rd(l,.7*h,h);if(c<1e-4)return;const u=t.position.distanceTo(this.lookAt);s.subVectors(this.lookAt,t.position).normalize(),this.right.subVectors(o,t.position).cross(s).negate().normalize(),this.lookAt.copy(t.position).addScaledVector(s.applyAxisAngle(this.right,c),u)}}keepInSight(t,o){const{camera:s,wave:a,ride:i}=this,n=s.position;let r=0;if(i.wave.barrelDepth<.15||i.phase==="wipeout"){const h=this.rider.y+(i.phase==="wipeout"?.9:1.35);for(let c=0;c<=8;c+=1){const u=c/9.5,d=M(n.x,this.rider.x,u),p=M(n.z,this.rider.z,u);r=Math.max(r,($(a,d,p)+Pa(a,d,p)+.55-M(n.y,h,u))/(1-u))}}r=Math.min(r,16),this.lift=t?r:R(this.lift,r,r>this.lift?7:1.8,o),n.y+=this.lift}keepInTheOpen(t,o){const{camera:s,wave:a,ride:i}=this,n=s.position;if((i.phase==="drop"||i.phase==="riding")&&i.direction!==0){const d=i.direction,p=y(.12,.5,i.wave.faceU),f=Ie(a,d,Math.min(i.wave.pocket-M(1,5,p),M(1.2*a.hollow,1.5,i.phase==="drop"?p:1))),m=Math.max((f-n.x)*d,0);n.x+=d*m*y(.35,.85,t);const w=y(.02,.24,i.wave.faceU);if(w>0){const g=Q(n.x)-.05*a.width;n.z=M(n.z,Math.min(n.z,g),w)}}const r=kt(a,n.x,1),l=Q(n.x),h=(i.phase==="drop"||i.phase==="riding"?1:0)*y(.3,.7,mt(a,n.x))*(1-this.perch);if(h>0){const d=l-r.z,p=l-n.z,f=this.depthIn(wd)>d+(this.beyond?-.25:.15);f!==this.beyond&&h>.5&&!o&&(this.soak(1),this.hudTimer=0),this.beyond=f,this.outside=o?Number(f):R(this.outside,Number(f),9,this.frameTime);const{outside:m}=this;n.z=l-M(p,M(Math.min(p,d-2.4),Math.max(p,d+3),m),h)}else this.beyond=!0,this.outside=1;const c=$(a,n.x,n.z)+1.15;if(n.y=Math.max(n.y,c),this.perch>.05&&(n.y=Math.max(n.y,M(n.y,kt(a,n.x,0).y+2.6,y(.05,.8,this.perch))),this.perch>.5))return;const u=(l-n.z)/Math.max(l-r.z,.1);if(l-r.z>3&&u>0&&u<1.15){const d=kt(a,n.x,Math.min(u,1)).y-1.1;n.y>d&&(n.y=Math.max(d,c-.6))}}barView(){const{ride:t,wave:o}=this,s=Ge(o),a=Math.max(-At(o,s),0),i=.31*(1-Math.exp(-a/110)),n=(.5-i)/kd,r=(u,d)=>L(.5+u*(i+d*n),0,1),l=Math.abs(t.x-s),h=a>0?t.wave.pocket>0?r(t.x<s?-1:1,t.wave.pocket):.5+(t.x-s)/Math.max(a,l,1)*i:r(t.x<s?-1:1,l),c=.85*o.hollow*n;return{foamFrom:.5-i,foamTo:.5+i,leftBarrel:.5-i-c,rightBarrel:.5+i,barrelWidth:c,surfer:this.mirrored?1-h:h}}emitHud(){this.hudTimer=ud;const{ride:t}=this,o=t.phase==="riding"||t.phase==="drop",s=(t.direction||He(t))*(this.mirrored?-1:1)<0?"left":"right";this.events.onHud({phase:t.phase,swell:this.swell,weather:this.weather,camera:this.cameraMode,waveHeightM:t.wave.localFaceHeight,speedKmh:t.speedKmh,score:Math.round(t.score),multiplier:t.multiplier,direction:s,towSweetSpot:t.towSweetSpot,bar:this.barView(),inBarrel:t.inBarrel,grabbing:t.inBarrel&&this.controls.pump,barrelDepth:t.inBarrel?t.wave.barrelDepth:0,barrelRun:t.barrelRun,imminent:o&&(t.foamExposure>0||t.lipExposure>.5||t.pearlExposure>.3||t.lipStrikes>0),danger:o&&t.warning!==null&&(t.warning!=="crest"||t.lipStrikes>0)&&t.warning!=="low"&&t.warning!=="far",warning:o?t.warning:null,phaseTime:t.phaseTime,drive:o?t.rhythm:0,mist:this.mist,buoy:t.phase==="tow"&&t.t<Hh?jh(this.swell,t.waveSeed,s):null,board:this.board})}resize(){const t=Math.max(this.container.clientWidth,1),o=Math.max(this.container.clientHeight,1);this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,this.quality.maxDpr)*this.resolutionScale),this.renderer.setSize(t,o,!1),this.camera.aspect=t/o,this.low=t>o&&o<=540,this.camera.updateProjectionMatrix(),this.updateLens()}updateLens(){const t=this.renderer.domElement.height,o=Math.min(t,this.renderer.domElement.width);this.spray.setLens(t/(2*Math.tan(this.camera.fov*Math.PI/360)),o*(this.quality.tier==="low"?.19:.24))}watchFrameRate(t){this.paused||this.clock<2.5||t>1||(t>1/25?(this.slowFrames+=t>.25?2:1,this.fastFrames=0,this.slowFrames>=75&&this.resolutionScale>.68&&(this.slowFrames=0,this.resolutionScale=Math.max(.68,this.resolutionScale*.86),this.resize())):(this.slowFrames=Math.max(this.slowFrames-1.5,0),this.resolutionScale<1&&t<1/46?(this.fastFrames+=1,this.fastFrames>=120&&(this.fastFrames=0,this.resolutionScale=Math.min(1,this.resolutionScale/.86),this.resize())):this.fastFrames=Math.max(this.fastFrames-1,0)))}}const mr=5,Ps=e=>Math.min(Math.max(e,0),1),Ue=e=>Number.isFinite(e)?e:0,Cd={bottomTurn:.45,carve:.7,snap:.9,cutback:.8,floater:.85,roundhouse:1.1,air:1.2},ba=.3;function Pd(e){let t=0;for(const[o,s]of Object.entries(Cd)){const a=Ue(e[o]??0);a>0&&(t+=s*(1+ba*(1-ba**(a-1))/(1-ba)))}return 1-Math.exp(-t/2.4)}function Ld(e){const t=Math.max(Ue(e.bestBarrelSec),0),o=Math.max(Ue(e.barrelSec)-t,0);return{height:Ps((Ue(e.peakWaveM)-5)/22)**.85,commitment:Ps(Ue(e.commitment)),barrel:1-Math.exp(-(t+.4*o)/2.4),variety:Pd(e.moves)}}const Ed=[{height:.3,commitment:.12,barrel:.33,variety:.25},{height:.34,commitment:.14,barrel:.3,variety:.22},{height:.27,commitment:.12,barrel:.34,variety:.27},{height:.32,commitment:.16,barrel:.28,variety:.24},{height:.28,commitment:.1,barrel:.36,variety:.26}],Nd=.74;function Dd(e){return e>=10?"Perfect":e>=8?"Excellent":e>=6?"Good":e>=4?"Average":e>=2?"Fair":"Poor"}function Fd(e){const t=Ld(e),o=Ps(Ue(e.rideSec)/(2*mr)),s=(e.outcome==="complete"&&e.exit!=="faded"?1:Nd)*(.35+.65*o)*+(e.rideSec>0),a=Ed.map(l=>{const h=l.height*t.height+l.commitment*t.commitment+l.barrel*t.barrel+l.variety*t.variety;return Math.round(100*Ps(h*1.05*s))/10}),i=a.map((l,h)=>h).sort((l,h)=>a[l]-a[h]||l-h),n=new Set(i.slice(1,-1)),r=Math.round(a.reduce((l,h,c)=>l+(n.has(c)?h:0),0)/n.size*100)/100;return{score:r,panel:a.map((l,h)=>({score:l,counts:n.has(h)})),criteria:t,call:Dd(r)}}const wo=3,Wd=2,wr=e=>Math.round(e*100)/100,Id=(e,t)=>[...e.length>=wo?[]:e,wr(Math.min(Math.max(Ue(t),0),10))];function xa(e){const t=e.map((a,i)=>i).sort((a,i)=>e[i]-e[a]||a-i),o=new Set(t.slice(0,Wd)),s=e.length>=wo;return{waves:e.map((a,i)=>({score:a,counts:o.has(i),top:i===t[0]})),total:wr(e.reduce((a,i,n)=>a+(o.has(n)?i:0),0)),next:s?null:e.length+1,over:s}}const ui=e=>Math.round(e*10)/10,ya=(e,t)=>t>0&&e>t;function di(e,t){const o=e.outcome==="complete"||e.rideSec>=mr,s=o?ui(e.peakWaveM):0,a=o?e.score:0,i=ui(e.bestBarrelSec);return{card:{summary:{...e,bestBarrelSec:i},judged:Fd(e),bestScore:ya(a,t.bestScore),bestWave:ya(s,t.biggestWaveM),bestBarrel:ya(i,t.longestBarrelSec)},progress:{biggestWaveM:Math.max(t.biggestWaveM,s),bestScore:Math.max(t.bestScore,a),longestBarrelSec:Math.max(t.longestBarrelSec,i),wavesRidden:t.wavesRidden+1}}}const gr="atlantico.nazare.v1",La={board:"gun",heat:[],bestHeat:0,bestWaveScore:0},Ma=(e,t)=>typeof e=="number"&&e>=0&&e<=t;function Hd(e){if(typeof e!="object"||e===null)return La;const{board:t,heat:o,bestHeat:s,bestWaveScore:a}=e;return{board:A0(t)?t:La.board,heat:Array.isArray(o)&&o.length<=wo&&o.every(i=>Ma(i,10))?o:[],bestHeat:Ma(s,20)?s:0,bestWaveScore:Ma(a,10)?a:0}}function Od(){try{return Hd(JSON.parse(window.localStorage.getItem(gr)??"null"))}catch{return La}}function Ud(e){try{window.localStorage.setItem(gr,JSON.stringify(e))}catch{}}const bs=100,fi=28;function pi(e,t=0){const o=e.length*bs,s=i=>Array.from({length:fi+1},(n,r)=>{const l=.5-.5*Math.cos(Math.PI*r/fi);return`${(t+l*(o-2*t)).toFixed(1)} ${(i*Math.max(Ke(e,l)*bs-t,0)).toFixed(1)}`}),a=e.swallow>0?`L${(t+e.swallow*bs).toFixed(1)} 0`:"";return`M${s(-1).join("L")}L${s(1).reverse().join("L")}${a}Z`}const Bd=new Map(Ri.map(e=>[e,{rail:pi(xt[e].shape),deck:pi(xt[e].shape,3.6)}]));function vr({board:e,className:t}){const{shape:o}=xt[e],{rail:s,deck:a}=Bd.get(e),i=o.length*bs,n=o.stringer==="rails"?[-7,7]:[0];return v.jsxs("svg",{className:t,viewBox:"-2 -27 204 54","aria-hidden":"true",focusable:"false",children:[v.jsx("path",{d:s,fill:o.tint}),v.jsx("path",{d:a,fill:o.deck}),n.map(r=>v.jsx("line",{x1:.09*i,x2:.95*i,y1:r,y2:r,stroke:"#171b20",strokeWidth:o.stringer==="band"?6:1.8},r)),[.27,.56].map(r=>v.jsx("rect",{x:r*i-4,y:-14,width:8,height:28,rx:3.5,fill:"#20262d"},r)),v.jsx("rect",{x:.09*i,y:-11,width:13,height:22,rx:2.5,fill:"#20262d",opacity:.82})]})}const jd=[["drive","Drive"],["tube","Tube"],["carve","Carve"]];function Ea({board:e,onPick:t,layout:o}){return v.jsx("div",{className:"nz-quiver","data-layout":o,role:"group","aria-label":"Boards",children:Ri.map(s=>{const{size:a,name:i,short:n,role:r,blurb:l,stats:h}=xt[s];return v.jsxs("button",{type:"button",className:"nz-board","data-on":s===e?"":void 0,"aria-pressed":s===e,"aria-label":`${a} ${i}: ${r}`,onClick:c=>{c.stopPropagation(),c.detail>0&&c.currentTarget.blur(),t(s)},children:[v.jsx(vr,{board:s,className:"nz-board__glyph"}),o==="row"?v.jsxs("span",{className:"nz-board__tag",children:[v.jsx("b",{className:"mono",children:a})," ",n]}):v.jsxs(v.Fragment,{children:[v.jsxs("span",{className:"nz-board__name",children:[v.jsx("b",{className:"mono",children:a})," ",i]}),v.jsx("span",{className:"nz-board__blurb",children:l}),v.jsx("span",{className:"nz-board__stats","aria-hidden":"true",children:jd.map(([c,u])=>v.jsxs("span",{children:[u,v.jsx("i",{style:{"--fill":h[c]/5}})]},c))})]})]},s)})})}const Gd=new Intl.NumberFormat("en-US");function qd({card:e,heat:t,bestHeat:o,side:s,touch:a,board:i,onBoard:n,onNext:r}){const{summary:l,judged:h}=e,c=l.outcome==="wipeout",u=o?"Best heat":e.bestScore?"Best score":e.bestBarrel?"Longest barrel":e.bestWave?"Biggest wave":null;return v.jsxs("section",{className:"nz-card glass","aria-label":"Wave summary","aria-live":"polite","data-outcome":l.outcome,onClick:a?r:void 0,children:[v.jsxs("div",{children:[v.jsxs("header",{className:"nz-card__head",children:[v.jsxs("div",{children:[v.jsx("p",{className:"eyebrow",children:c?"Wipeout":"Praia do Norte"}),v.jsx("h2",{className:"nz-card__title",children:v0(l)})]}),u&&v.jsxs("span",{className:"nz-card__record",children:[v.jsx(Tr,{size:13,strokeWidth:2.5,"aria-hidden":"true"})," ",u]})]}),v.jsxs("div",{className:"nz-judged","data-call":h.call,children:[v.jsx("p",{className:"nz-judged__score mono","aria-label":`Judged ${h.score.toFixed(2)} out of 10`,children:h.score.toFixed(2)}),v.jsxs("div",{children:[v.jsx("p",{className:"nz-judged__call",children:h.call}),v.jsx("ol",{className:"nz-judged__panel mono","aria-label":"The five judges. The highest and the lowest do not count",children:h.panel.map(({score:d,counts:p},f)=>v.jsx("li",{"data-counts":p?"":void 0,children:d.toFixed(1)},f))})]})]}),v.jsx("p",{className:"nz-card__advice",children:b0({...l,side:s},a)})]}),v.jsxs("div",{className:"nz-card__book",children:[v.jsx($d,{card:e}),v.jsxs("p",{className:"nz-card__arcade mono",children:[v.jsx("b",{"data-best":e.bestScore?"":void 0,children:Gd.format(l.score)})," pts",v.jsxs("span",{children:[l.rideSec.toFixed(1)," s"]}),v.jsxs("span",{children:[Math.round(l.topSpeedKmh)," km/h"]})]}),v.jsx(Kd,{heat:t}),v.jsx(Ea,{board:i,onPick:n,layout:"row"}),!a&&v.jsxs("button",{type:"button",className:"btn btn--cta nz-card__next",onClick:r,children:[t.over?"New Heat":"Next Wave"," ",v.jsx("kbd",{className:"kbd",children:"Space"})]})]})]})}const Vd=e=>Object.entries(e).reduce((t,[o,s])=>t+(o==="barrel"?0:s),0);function $d({card:{summary:e,judged:t,bestWave:o,bestBarrel:s}}){const{criteria:a}=t,i=e.bestBarrelSec>0,n=[{label:"Size",value:e.peakWaveM.toFixed(1),unit:"m",fill:a.height,best:o},{label:"Drop",value:String(Math.round(100*a.commitment)),unit:"%",fill:a.commitment,best:!1},{label:"Barrel",value:i?e.bestBarrelSec.toFixed(1):"—",unit:i?"s":"",fill:a.barrel,best:s},{label:"Moves",value:String(Vd(e.moves)),unit:"",fill:a.variety,best:!1}];return v.jsx("dl",{className:"nz-card__grid",children:n.map(({label:r,value:l,unit:h,fill:c,best:u})=>v.jsxs("div",{className:"nz-figure","data-best":u?"":void 0,style:{"--fill":c.toFixed(3)},children:[v.jsx("dt",{children:r}),v.jsxs("dd",{className:"mono",children:[l,h&&v.jsx("small",{children:h})]})]},r))})}function Kd({heat:e}){return v.jsxs("div",{className:"nz-heat","data-over":e.over?"":void 0,children:[v.jsx("ol",{className:"nz-heat__waves mono","aria-label":"This heat: the best two waves count",children:Array.from({length:wo},(t,o)=>{const s=e.waves[o];return v.jsxs("li",{"data-counts":s?.counts?"":void 0,"data-top":s?.top?"":void 0,children:[v.jsx("small",{children:s?.top?"Top wave":`Wave ${o+1}`}),s?s.score.toFixed(2):"–"]},o)})}),v.jsxs("p",{className:"nz-heat__total",children:[v.jsx("small",{children:e.over?"Heat total":"Best two"}),v.jsx("b",{className:"mono",children:e.total.toFixed(2)})]})]})}const Xd=["golden","storm","glassy"],Zd=["chase","barrel","heli"],ka={golden:{label:"Golden",next:"storm"},storm:{label:"Storm",next:"glassy"},glassy:{label:"Glassy",next:"golden"}},mi={chase:"Chase",barrel:"Barrel",heli:"Heli"},Yd={wipeout:1.35,complete:1.1},Qd=.6,ds=3,Jd=1450,t1=.7,e1=.35,o1={phase:"tow",swell:"nazare22",weather:"golden",camera:"chase",waveHeightM:0,speedKmh:0,score:0,multiplier:1,direction:"right",towSweetSpot:0,bar:{foamFrom:.5,foamTo:.5,leftBarrel:.4,rightBarrel:.5,barrelWidth:.1,surfer:.5},inBarrel:!1,grabbing:!1,barrelDepth:0,barrelRun:0,danger:!1,imminent:!1,warning:null,phaseTime:0,drive:0,mist:0,buoy:null,board:"gun"};function s1(e){switch(e.type){case"release":return!e.auto&&e.sweetSpot>.85?{text:"Clean drop",bonus:0,tone:"gold"}:null;case"bottomTurn":return{text:"Bottom turn",bonus:e.bonus,tone:"azure"};case"snap":return{text:"Off the lip",bonus:e.bonus,tone:"azure"};case"carve":return{text:"Power carve",bonus:e.bonus,tone:"azure"};case"cutback":return{text:"Cutback",bonus:e.bonus,tone:"azure"};case"roundhouse":return{text:"Roundhouse",bonus:e.bonus,tone:"gold"};case"floater":return{text:"Floater",bonus:e.bonus,tone:"seafoam"};case"air":return{text:"Air",bonus:e.bonus,tone:"gold"};case"barrelExit":return{text:`${e.seconds.toFixed(1)}s barrel`,bonus:e.bonus,tone:"gold"};case"barrelLost":return{text:"Barrel not made: come out ahead of the lip",bonus:0,tone:"plain"};case"miss":return{text:x0(e),bonus:0,tone:"plain"};case"barrelEnter":case"wipeout":case"complete":return null}}const wi=new Intl.NumberFormat("en-US");function m1(e){const{quality:t,progress:o,onUpdateProgress:s}=e,a=O.useMemo(()=>Rr(),[]),i=O.useRef(null),n=O.useRef(null),r=O.useRef(null),l=O.useRef(!1),h=O.useRef({help:!1,away:!1}),c=O.useRef(()=>{}),u=O.useRef(0),d=O.useRef(-1/0),p=O.useRef(!1),[f,m]=O.useState(o1),[w,g]=O.useState(null),[b,x]=O.useState(null),[k,A]=O.useState(!1),[T,E]=O.useState(!1),[N,W]=O.useState(Od),[_,C]=O.useState(!1),[F,H]=O.useState(!1),[D,I]=O.useState(()=>typeof window<"u"?window.innerWidth<=760:!1),[st,et]=O.useState(0);O.useEffect(()=>{const z=()=>I(window.innerWidth<=760);return window.addEventListener("resize",z),()=>window.removeEventListener("resize",z)},[]);const it=a||D,rt=O.useMemo(()=>y0(a),[a]),K=O.useRef({progress:o,onUpdateProgress:s,save:N});O.useEffect(()=>{K.current={progress:o,onUpdateProgress:s,save:N}});const tt=O.useCallback(z=>{K.current.save=z,W(z),Ud(z)},[]),lt=O.useCallback(z=>{Object.assign(h.current,z);const j=h.current.help||h.current.away;l.current=j,j&&c.current();const X=n.current;X&&(X.setPaused(j),j&&Object.assign(X.controls,{steer:0,trim:0,pump:!1}))},[]),ht=O.useCallback(()=>{H(!1),lt({away:!1})},[lt]),Wt=O.useCallback(z=>{const{card:j}=di(z,K.current.progress.nazare);x(j),K.current.onUpdateProgress(B=>({...B,nazare:di(z,B.nazare).progress}));const{save:X}=K.current,Mt=Id(X.heat,j.judged.score),{over:Bt,total:ye}=xa(Mt);C(Bt&&X.bestHeat>0&&ye>X.bestHeat),tt({...X,heat:Mt,bestHeat:Bt?Math.max(X.bestHeat,ye):X.bestHeat,bestWaveScore:Math.max(X.bestWaveScore,j.judged.score)})},[tt]);O.useEffect(()=>{const z=i.current;if(!z)return;const j=new _d({container:z,quality:t,session:r.current,swell:K.current.progress.nazare.wavesRidden<ds?"classic15":"nazare22",board:K.current.save.board,events:{onHud:m,onMoment:X=>{const Mt=s1(X);if(!Mt)return;const Bt=performance.now();if(X.type==="barrelLost")d.current=Bt;else if(Bt-d.current<900&&Mt.tone!=="gold")return;u.current+=1,g({...Mt,id:u.current})},onRideEnd:Wt,onContextLost:()=>et(X=>X+1)}});return n.current=j,j.setPaused(l.current),j.start(),()=>{r.current=j.exportSession(),n.current=null,j.dispose()}},[t,st,Wt]),O.useEffect(()=>{if(!w)return;const z=window.setTimeout(()=>g(null),Jd);return()=>window.clearTimeout(z)},[w]);const Ct=O.useCallback(()=>{const{save:z}=K.current;z.heat.length>=wo&&tt({...z,heat:[]})},[tt]),Ot=O.useCallback(()=>{at.unlock(),x(null),g(null),A(!1),E(!1),Ct();const z=n.current;if(z&&!p.current&&z.settings.swell==="classic15"&&K.current.progress.nazare.wavesRidden>=ds){p.current=!0,z.setSwell("nazare22"),u.current+=1,g({id:u.current,text:"You are ready: 22 m",bonus:0,tone:"gold"});return}z?.nextWave()},[Ct]),Vt=O.useCallback((z=0)=>{at.unlock(),A(!1),E(!1),n.current?.dropIn(z)},[]),ot=O.useCallback(z=>{at.playUiTap();const j=n.current;p.current=!0,!(!j||j.settings.swell===z)&&(x(null),Ct(),j.setSwell(z))},[Ct]),Ut=O.useCallback(z=>{at.playUiTap();const j=n.current;K.current.save.board!==z&&(tt({...K.current.save,board:z}),j?.setBoard(z),!(j?.phase!=="drop"&&j?.phase!=="riding")&&(u.current+=1,g({id:u.current,text:`Next wave: ${xt[z].size} ${xt[z].name}`,bonus:0,tone:"plain"})))},[tt]),wt=O.useCallback(()=>{const z=n.current;if(!z)return;const j=ts[(ts.indexOf(z.settings.swell)+1)%ts.length];ot(j??"nazare22")},[ot]),ge=O.useCallback(z=>{at.playUiTap(),n.current?.setWeather(z)},[]),xo=O.useCallback(()=>{const z=n.current;z&&ge(ka[z.settings.weather].next)},[ge]),vt=O.useCallback(z=>{at.playUiTap(),n.current?.setCamera(z)},[]),ve=O.useCallback(()=>{at.playUiTap(),n.current?.cycleCamera()},[]);O.useEffect(()=>{const z=new Set,j=(...G)=>G.some(bt=>z.has(bt))?1:0,X=()=>{const G=n.current?.controls;G&&(G.steer=j("KeyD","ArrowRight")-j("KeyA","ArrowLeft"),G.trim=j("KeyW","ArrowUp")-j("KeyS","ArrowDown"),G.pump=j("ShiftLeft","ShiftRight")===1)},Mt=()=>{z.size!==0&&(z.clear(),X())};c.current=Mt;const Bt=G=>{const bt=n.current;if(bt&&h.current.away&&!h.current.help&&!G.repeat&&!G.ctrlKey&&!G.metaKey&&!G.altKey){ht(),G.preventDefault();return}if(!bt||l.current||G.ctrlKey||G.metaKey||G.altKey)return;const{target:ko}=G;if(ko instanceof HTMLElement&&ko.closest("button, a, input, dialog")!==null&&(G.code==="Space"||G.code==="Enter"))return;const Et=!G.repeat;switch(G.code){case"KeyW":case"ArrowUp":z.add(G.code),X(),Et&&bt.phase==="tow"&&Vt();break;case"KeyA":case"ArrowLeft":case"KeyD":case"ArrowRight":case"KeyS":case"ArrowDown":case"ShiftLeft":case"ShiftRight":z.add(G.code),X();break;case"Space":if(!Et)break;bt.phase==="tow"?Vt():(bt.phase==="wipeout"||bt.phase==="complete")&&bt.phaseTime>Qd&&Ot();break;case"KeyR":Et&&Ot();break;case"KeyC":Et&&ve();break;case"KeyB":Et&&E(So=>!So);break;case"Escape":if(!Et)break;A(!1),E(!1);break;default:return}G.preventDefault()},ye=G=>{z.delete(G.code)&&X()},B=()=>{if(document.hidden){Mt(),lt({away:!0});return}const G=n.current?.phase;G==="drop"||G==="riding"?H(!0):ht()};return window.addEventListener("keydown",Bt),window.addEventListener("keyup",ye),window.addEventListener("blur",Mt),document.addEventListener("visibilitychange",B),()=>{window.removeEventListener("keydown",Bt),window.removeEventListener("keyup",ye),window.removeEventListener("blur",Mt),document.removeEventListener("visibilitychange",B)}},[ht,ve,Vt,Ot,lt]);const ne=O.useCallback(z=>lt({help:z}),[lt]),$t=f.phase==="tow",be=f.phase==="drop"||f.phase==="riding",Kt=f.phase==="wipeout"||f.phase==="complete",Ne=f.towSweetSpot>t1,Pt=f.inBarrel&&f.barrelRun>=e1,ie=b!==null&&Kt&&f.phaseTime>=Yd[b.summary.outcome],Lt=be&&f.warning?m0(f.warning,f.direction,a):null,De=Lt?.from&&f.imminent&&!f.inBarrel?Lt.from:null,xe=o.nazare.wavesRidden<ds&&f.phase==="drop"&&!Lt,yo=be&&(f.danger||f.inBarrel||f.drive>.1||f.bar.foamTo-f.bar.foamFrom>.04),re=O.useMemo(()=>xa(N.heat),[N.heat]),le=!b&&re.over?xa([]):re,Mo=b?le.waves.length:le.next??1,Go=f.weather==="golden"?v.jsx(Er,{size:13}):f.weather==="storm"?v.jsx(l0,{size:13}):v.jsx(Nr,{size:13});return v.jsxs(_r,{game:"nazare",className:`nz${t.tier==="low"?" is-lowfx":""}${it?" is-compact":""}`,children:[v.jsx("div",{ref:i,className:"nz-view"}),v.jsx("div",{className:"hud-vignette","aria-hidden":"true"}),v.jsx("div",{className:"nz-hollow",style:{opacity:f.phase==="wipeout"?.9:Math.min(f.barrelDepth*.95,.9)},"aria-hidden":"true"}),v.jsx("div",{className:"nz-mist",style:{opacity:f.mist.toFixed(2)},"aria-hidden":"true"}),De&&v.jsx("div",{className:"nz-edge","data-from":De,"aria-hidden":"true"},De),v.jsx(Cr,{game:"nazare",qualityTier:e.qualityTier,onChangeQuality:e.onChangeQuality,muted:e.muted,onToggleMute:e.onToggleMute,onGoHome:e.onGoHome,onSwitchGame:e.onSwitchGame,controls:rt,onHelpOpenChange:ne,children:!it&&v.jsxs(v.Fragment,{children:[v.jsx($o,{icon:v.jsx(Pr,{size:13}),value:J[f.swell].label,tone:"default",onClick:wt,title:"Change swell size"}),v.jsx($o,{icon:Go,value:ka[f.weather].label,tone:"default",onClick:xo,title:"Change sky mood"}),v.jsx($o,{icon:v.jsx(nn,{size:13}),value:mi[f.camera],tone:"default",onClick:ve,title:"Change camera (C)"}),v.jsx($o,{icon:v.jsx(vr,{board:N.board,className:"nz-pill-board"}),value:`${xt[N.board].size} ${xt[N.board].short}`,tone:T?"gold":"default",onClick:()=>{at.playUiTap(),E(z=>!z)},title:"Change board (B)"})]})}),v.jsxs("aside",{className:"nz-telemetry","data-barrel":Pt?"":void 0,"data-card":ie?"":void 0,"aria-label":"Ride telemetry",children:[v.jsxs("div",{className:"nz-telemetry__primary mono",children:[v.jsxs("span",{children:[f.waveHeightM.toFixed(1),"m"]}),v.jsx("span",{className:"nz-telemetry__dot","aria-hidden":"true",children:"·"}),v.jsxs("span",{children:[Math.round(f.speedKmh)," km/h"]}),v.jsx("span",{className:"nz-telemetry__side","data-dir":f.direction,children:f.direction==="left"?"← L":"R →"})]}),!$t&&v.jsxs("div",{className:"nz-telemetry__score mono",children:[v.jsx("span",{children:wi.format(f.score)}),f.multiplier>1.08&&v.jsxs("span",{className:"nz-telemetry__mult",children:["×",f.multiplier.toFixed(1)]})]}),v.jsxs("div",{className:"nz-telemetry__heat mono",children:[v.jsxs("span",{children:["Heat ",Mo,"/",wo]}),le.waves.length>0&&v.jsx("b",{children:le.total.toFixed(2)})]})]}),!it&&T&&v.jsxs("div",{className:"nz-rack glass",role:"region","aria-label":"Quiver",children:[v.jsx(Ea,{board:N.board,onPick:Ut,layout:"rack"}),be&&v.jsx("p",{className:"nz-rack__note",children:"Changes on the next wave"})]}),it&&v.jsxs("div",{className:"nz-gear-wrap",children:[v.jsx("button",{type:"button",className:"nz-gear-btn","aria-label":"Wave & camera settings","aria-expanded":k,onClick:()=>{at.playUiTap(),A(z=>!z)},children:k?v.jsx(Lr,{size:16}):v.jsx(d0,{size:16})}),k&&v.jsxs("div",{className:"nz-drawer glass",role:"region","aria-label":"Nazaré settings",children:[v.jsxs("div",{className:"nz-drawer__group",children:[v.jsx("span",{className:"nz-drawer__label",children:"Board"}),v.jsx(Ea,{board:N.board,onPick:Ut,layout:"row"})]}),v.jsxs("div",{className:"nz-drawer__group",children:[v.jsx("span",{className:"nz-drawer__label",children:"Swell"}),v.jsx("div",{className:"nz-drawer__row",children:ts.map(z=>v.jsx("button",{type:"button",className:"nz-chip","data-on":f.swell===z?"":void 0,onClick:()=>ot(z),children:J[z].label},z))})]}),v.jsxs("div",{className:"nz-drawer__group",children:[v.jsx("span",{className:"nz-drawer__label",children:"Sky"}),v.jsx("div",{className:"nz-drawer__row",children:Xd.map(z=>v.jsx("button",{type:"button",className:"nz-chip","data-on":f.weather===z?"":void 0,onClick:()=>ge(z),children:ka[z].label},z))})]}),v.jsxs("div",{className:"nz-drawer__group",children:[v.jsx("span",{className:"nz-drawer__label",children:"Camera"}),v.jsx("div",{className:"nz-drawer__row",children:Zd.map(z=>v.jsx("button",{type:"button",className:"nz-chip","data-on":f.camera===z?"":void 0,onClick:()=>vt(z),children:mi[z]},z))})]}),v.jsxs("button",{type:"button",className:"nz-drawer__new",onClick:Ot,children:[v.jsx(c0,{size:14})," New Wave"]})]})]}),Pt&&v.jsxs("div",{className:"nz-tube",role:"timer","aria-label":"Time in the barrel",children:[v.jsxs("span",{className:"nz-tube__time mono",children:[f.barrelRun.toFixed(1),"s"]}),v.jsx("span",{className:"nz-tube__label",children:f.grabbing?"Tucked in":"In the Barrel"})]}),!k&&f.buoy&&!w&&v.jsx(a1,{report:f.buoy}),!k&&Lt&&v.jsxs("p",{className:"nz-alert","data-tone":Lt.tone,role:"status",children:[Lt.turn==="left"&&v.jsx(Ti,{size:20,strokeWidth:2.8,"aria-label":"left"}),Lt.text,Lt.turn==="right"&&v.jsx(gi,{size:20,strokeWidth:2.8,"aria-label":"right"})]},Lt.text),!k&&$t&&a&&!w&&o.nazare.wavesRidden<ds&&v.jsx("p",{className:"nz-alert","data-tone":"hint",children:"Push the stick ← or → to pick your side"}),!k&&xe&&v.jsx("p",{className:"nz-alert","data-tone":"hint",children:w0(f.direction)}),w&&!Pt&&!b&&v.jsxs("p",{className:"nz-moment","data-tone":w.tone,children:[w.text,w.bonus>0&&v.jsxs("span",{className:"nz-moment__bonus mono",children:["+",wi.format(w.bonus)]})]},w.id),$t&&!a&&v.jsx("div",{className:"hud-bottom-center nz-deck",children:v.jsx(n1,{aim:f.direction,hot:Ne,onDrop:Vt})}),yo&&v.jsx("div",{className:"hud-bottom-center nz-cue-wrap",children:v.jsx(i1,{hud:f})}),b&&ie&&v.jsx(qd,{card:b,heat:re,bestHeat:_,side:f.direction,touch:a,board:N.board,onBoard:Ut,onNext:Ot}),F&&v.jsxs("button",{type:"button",className:"nz-resume glass",onClick:ht,children:[v.jsx("strong",{children:"Paused"}),v.jsx("span",{children:a?"Tap to carry on":"Press any key to carry on"})]}),v.jsx(Dr,{visible:a,left:Kt?null:v.jsx(Ir,{size:118,label:$t?"← Side →":"Carve",onChange:(z,j)=>{const X=n.current?.controls;X&&(X.steer=z,X.trim=j)}}),right:v.jsxs("div",{className:"nz-pad",children:[v.jsx("div",{className:"nz-pad__row",children:v.jsx(Fr,{label:"Cam",icon:v.jsx(nn,{size:16}),onPress:ve})}),$t?v.jsx($s,{label:Ne?"Drop Now":"Drop In",size:"lg",variant:"accent",icon:v.jsx(n0,{size:20,strokeWidth:2.5}),onChange:z=>z&&Vt()},"drop"):be?v.jsx($s,{label:f.inBarrel?"Tuck In":"Pump",size:"lg",icon:v.jsx(Wr,{size:18,strokeWidth:2.3}),onChange:z=>{n.current&&(n.current.controls.pump=z)}},"pump"):ie?v.jsx($s,{label:re.over?"New Heat":"Next Wave",size:"lg",variant:"accent",onChange:z=>z&&Ot()},"next"):null]})})]})}function a1({report:e}){return v.jsxs("p",{className:"nz-buoy mono",role:"status",children:[v.jsx("span",{className:"nz-buoy__ping","aria-hidden":"true"}),v.jsxs("span",{children:[e.swell," · ",e.size]}),v.jsx("span",{className:"nz-buoy__call",children:e.call})]})}function n1({aim:e,hot:t,onDrop:o}){return v.jsxs("div",{className:"nz-drop","data-hot":t?"":void 0,children:[v.jsxs("button",{type:"button",className:"nz-drop__side","data-on":e==="left"?"":void 0,"aria-label":"Drop in to the left",onClick:()=>o(-1),children:[v.jsx(Ti,{size:15,strokeWidth:2.4,"aria-hidden":"true"})," Left"]}),v.jsxs("button",{type:"button",className:"nz-drop__go",onClick:()=>o(),children:[t?"Release Now":"Drop In"," ",v.jsx("kbd",{className:"kbd",children:"Space"})]}),v.jsxs("button",{type:"button",className:"nz-drop__side","data-on":e==="right"?"":void 0,"aria-label":"Drop in to the right",onClick:()=>o(1),children:["Right ",v.jsx(gi,{size:15,strokeWidth:2.4,"aria-hidden":"true"})]})]})}const fs=e=>`${(e*100).toFixed(1)}%`;function i1({hud:e}){const{bar:t}=e,o=s=>({left:fs(s),width:fs(t.barrelWidth)});return v.jsxs("div",{className:"nz-cue","data-in":e.inBarrel?"":void 0,"data-danger":e.danger?"":void 0,children:[v.jsxs("div",{className:"nz-cue__labels mono",children:[v.jsx("span",{children:"LEFT"}),v.jsx("span",{children:e.inBarrel?"BARREL":"FOAM"}),v.jsx("span",{children:"RIGHT"})]}),v.jsxs("div",{className:"nz-peak",role:"img","aria-label":"Position relative to peak whitewater and barrel pockets",children:[v.jsx("span",{className:"nz-peak__pocket","data-side":"left",style:o(t.leftBarrel)}),v.jsx("span",{className:"nz-peak__pocket","data-side":"right",style:o(t.rightBarrel)}),v.jsx("span",{className:"nz-peak__foam",style:{left:fs(t.foamFrom),width:fs(t.foamTo-t.foamFrom)}}),v.jsx("span",{className:"nz-peak__rail",style:{"--at":t.surfer.toFixed(3)},children:v.jsx("span",{className:"nz-peak__marker"})})]}),e.drive>.1&&v.jsx("div",{className:"nz-cue__pump",children:v.jsx("span",{className:"nz-cue__pump-fill",style:{"--drive":e.drive.toFixed(2)}})})]})}export{m1 as NazareGame,m1 as default};
