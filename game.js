import * as T from './three/build/three.module.js';
import {RoundedBoxGeometry} from './three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from './three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoomEnvironment} from './three/examples/jsm/environments/RoomEnvironment.js';
import {EffectComposer} from './three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from './three/examples/jsm/postprocessing/RenderPass.js';
import {GTAOPass} from './three/examples/jsm/postprocessing/GTAOPass.js';
import {OutputPass} from './three/examples/jsm/postprocessing/OutputPass.js';
import {ShaderPass} from './three/examples/jsm/postprocessing/ShaderPass.js';
import {FXAAShader} from './three/examples/jsm/shaders/FXAAShader.js';
import {BokehPass} from './three/examples/jsm/postprocessing/BokehPass.js';
import {createCoopClient} from './coop-client.js';

const $=id=>document.getElementById(id), clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), lerp=(a,b,t)=>a+(b-a)*t;
const TAU=Math.PI*2, rand=(a,b)=>a+Math.random()*(b-a);
const COLORS={cream:0xf6ecd6,wood:0xe3bc87,teal:0x357b73,dark:0x233f43,orange:0xf99055,skin:0xffce9d,red:0xec715b};
const profiles=[{name:'阿准',perk:'冲刺恢复更快',color:0xf5aa54,speed:3.65,cool:2.3,duration:.32,hide:4},
 {name:'椅神',perk:'漂移距离更远',color:0x7bb5ae,speed:3.5,cool:3.3,duration:.46,hide:4},
 {name:'摸鱼喵',perk:'桌下躲藏更久',color:0xdb98a6,speed:3.5,cool:3.1,duration:.34,hide:6}];
const levels=[
 {name:'新人试用期',tag:'周一 · 先溜为敬',tip:'老板正在巡视，工位能挡住他的视线。',duration:60,boss:1,invite:0,
  tables:[[-6.6,-2.6,3.3,1.65],[-1.3,-2.6,3.3,1.65],[4.7,-2.5,3.3,1.65],[-4.2,3.1,3.5,1.65],[2.0,3.0,3.5,1.65]],
  stamps:[[-8.9,-3.0,'交付确认'],[6.9,-2.6,'工时签字'],[4.6,3.5,'出门审批']],start:[-9,5.7],enemies:[[0,-.1,0]],
  routes:[[[-8,-.1],[-1,-5.3],[7,-.1],[7,5.4],[-1,5.6]]]},
 {name:'临时需求来了',tag:'周三 · 紧急开溜',tip:'同事也会递来新需求。用 Q 假装接电话争取时间。',duration:60,boss:2,invite:9,
  tables:[[-6.8,-3.0,3.3,1.65],[-1.2,-3.0,3.3,1.65],[5.0,-3.0,3.3,1.65],[-6.0,2.8,3.3,1.65],[.4,2.7,3.3,1.65],[6.0,3.1,3.2,1.65]],
  stamps:[[-9.1,-3.6,'交付确认'],[7.5,-3.2,'工时签字'],[3.4,3.5,'出门审批']],start:[-9,5.7],enemies:[[0,0,0],[8.2,1.0,1]],
  routes:[[[-8,0],[-2,-5.6],[8,0],[2,5.4]],[[-4,5.4],[8.8,4.9],[8.9,-4.7],[-1,-.1]]]},
 {name:'周五最后一分钟',tag:'周五 · 全员大逃亡',tip:'会议邀请会封路。看见橙色圈，赶紧离开！',duration:60,boss:2,invite:6.5,
  tables:[[-6.5,-2.8,3.6,1.7],[.0,-3.1,3.8,1.7],[6.6,-2.7,2.8,1.7],[-6.2,3.0,3.7,1.7],[.0,2.8,3.7,1.7],[6.6,3.0,2.8,1.7]],
  stamps:[[-9.1,-3.4,'交付确认'],[8.8,3.6,'工时签字'],[2.7,-4.8,'出门审批']],start:[-9,5.7],enemies:[[2.8,.1,0],[-2.5,5.3,1]],
  routes:[[[-8,.0],[-2,-5.4],[9,.1],[3,5.6]],[[-9,5.4],[-8.9,-5.5],[8,-5.2],[8,5.5]]]}
];
let saved={unlocked:0,bests:[null,null,null],wins:0,role:0,sound:true};
try{Object.assign(saved,JSON.parse(localStorage.getItem('officeEscape.v1')||'{}'))}catch{}
saved.unlocked=clamp(Number(saved.unlocked)||0,0,2);saved.role=clamp(Number(saved.role)||0,0,2);if(!Array.isArray(saved.bests))saved.bests=[null,null,null];
const save=()=>{try{localStorage.setItem('officeEscape.v1',JSON.stringify(saved))}catch{}};
let role=saved.role,level=0,mode='menu',worldTime=0,playTime=0,remaining=60,count=0,countNum=-1,player,enemies=[],stamps=[],solids=[],desks=[],particles=[],invitations=[],inviteClock=0,toastTimer=0,hudClock=0,keys={},dashCD=0,dashLeft=0,phoneCD=0,phoneLeft=0,invulnerable=0,hiding=null,hideLeft=0,lastMove=new T.Vector3(1,0,0),accumulator=0,last=performance.now(),lastResult=null,losing=false,tag,slowShake=0;
let coop=null,coopSceneReady=false,coopActors=new Map(),coopInvitations=new Map(),coopLastPhase='',coopLastSnapshot=null,coopOwnLabel=null;
const canvas=$('world');
let renderer;
try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});}catch(err){$('compat').hidden=false;throw err}
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.setClearColor(0x16252a);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.94;
renderer.info.autoReset=false;renderer.shadowMap.autoUpdate=false;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,16/9,.1,150);
camera.position.set(19,27,31);camera.lookAt(0,0,0);
const target=new T.Vector3(0,0,0);const right=new T.Vector3(.852,0,-.524),up=new T.Vector3(-.524,0,-.852);
scene.background=new T.Color(0x18272d);scene.fog=new T.FogExp2(0x273d42,.003);
scene.add(new T.HemisphereLight(0xd7e7f5,0x40382e,.44));
const sun=new T.DirectionalLight(0xffc287,2.8);sun.position.set(-8,10,-12);sun.castShadow=true;sun.shadow.mapSize.set(window.innerWidth<700?2048:4096,window.innerWidth<700?2048:4096);Object.assign(sun.shadow.camera,{left:-19,right:19,top:18,bottom:-18,near:1,far:58});sun.shadow.bias=-.00018;sun.shadow.normalBias=.025;sun.shadow.radius=3;scene.add(sun);
const fill=new T.DirectionalLight(0xa9d5ee,.7);fill.position.set(9,9,15);scene.add(fill);
const rimLight=new T.DirectionalLight(0xffaf72,1.2);rimLight.position.set(2,5,-10);scene.add(rimLight);
const room=new T.Group(),dynamic=new T.Group(),fx=new T.Group();scene.add(room,dynamic,fx);
const mats=new Map(),geo=new Map();
const cachedMaterials=new Set(),cachedGeometries=new Set();
const textureAssets=new Map();
const pmrem=new T.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(new RoomEnvironment(),.04).texture;pmrem.dispose();
scene.environmentIntensity=.27;
// Screen-space contact occlusion, then one explicit output transform. The
// materials keep their own metal/cloth/wood highlights instead of a flat wash.
const composer=new EffectComposer(renderer);
composer.addPass(new RenderPass(scene,camera));
const contactPass=new GTAOPass(scene,camera,800,500,undefined,{radius:.45,thickness:.8,distanceExponent:1.5,scale:1.15});
contactPass.blendIntensity=.55;composer.addPass(contactPass);
const portraitPass=new BokehPass(scene,camera,{focus:8.9,aperture:.0018,maxblur:.009});composer.addPass(portraitPass);
composer.addPass(new OutputPass());
const aaPass=new ShaderPass(FXAAShader);composer.addPass(aaPass);
function disposeUnique(root){const ownedMaterials=new Set();root.traverse(o=>{if(!o.isSprite&&o.geometry&&!cachedGeometries.has(o.geometry))o.geometry.dispose();if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material])if(!cachedMaterials.has(m))ownedMaterials.add(m)}});for(const m of ownedMaterials){for(const value of Object.values(m))if(value?.isTexture)value.dispose();m.dispose()}}
function proceduralTexture(kind){if(textureAssets.has(kind))return textureAssets.get(kind);let c=document.createElement('canvas'),x=c.getContext('2d');c.width=kind==='sky'?1024:512;c.height=512;
 if(kind==='carpet'){let grad=x.createLinearGradient(0,0,0,512);grad.addColorStop(0,'#758e77');grad.addColorStop(.5,'#697f68');grad.addColorStop(1,'#566d59');x.fillStyle=grad;x.fillRect(0,0,512,512);for(let i=0;i<5200;i++){let px=(i*137.51)%512,py=(i*73.61)%512;x.globalAlpha=.025+(i%5)*.009;x.fillStyle=['#e3ca91','#173e36','#c5c2a2','#0a2825'][i%4];x.fillRect(px,py,i%7===0?3:1,i%3===0?2:1)}x.globalAlpha=.2;for(let i=0;i<256;i+=4){x.fillStyle=i%8===0?'#9ea786':'#3b5747';x.fillRect(0,i,512,1);x.fillRect(i,0,1,512)}x.globalAlpha=.05;for(let i=-512;i<1024;i+=34){x.strokeStyle='#ded0a7';x.lineWidth=1;x.beginPath();x.moveTo(i,0);x.lineTo(i+512,512);x.stroke()}}
 if(kind==='wood'){x.fillStyle='#977253';x.fillRect(0,0,512,512);let g=x.createLinearGradient(0,0,0,512);g.addColorStop(0,'#a27e59');g.addColorStop(.24,'#bb966b');g.addColorStop(.52,'#c7a174');g.addColorStop(.77,'#ae8961');g.addColorStop(1,'#997553');x.fillStyle=g;x.fillRect(0,0,512,512);for(let i=0;i<900;i++){let yy=(i*19.73)%512,xx=(i*113.27)%512;x.globalAlpha=.05+(i%5)*.012;x.strokeStyle=i%2?'#ffe2ac':'#513e32';x.lineWidth=i%13===0?2:.7;x.beginPath();x.moveTo(xx,yy);let w=rand(24,180);x.bezierCurveTo(xx+w*.3,yy+rand(-4,4),xx+w*.7,yy+rand(-4,4),xx+w,yy+rand(-2,2));x.stroke()}x.globalAlpha=.14;for(let i=0;i<8;i++){let yy=i*74;x.strokeStyle='#634a35';x.lineWidth=1;x.beginPath();x.moveTo(0,yy);x.lineTo(512,yy);x.stroke()} }
 if(kind==='sky'){let g=x.createLinearGradient(0,0,0,512);g.addColorStop(0,'#8ba9bc');g.addColorStop(.27,'#a8bcc0');g.addColorStop(.52,'#edb789');g.addColorStop(.69,'#f9d29a');g.addColorStop(.79,'#c5b18e');g.addColorStop(1,'#82948b');x.fillStyle=g;x.fillRect(0,0,1024,512);for(let i=0;i<20;i++){let xx=(i*173+74)%1024,yy=36+(i*41)%176;x.globalAlpha=.09;x.fillStyle='#fff2dc';x.beginPath();x.ellipse(xx,yy,60+(i%4)*25,7+(i%3)*4,-.1,0,Math.PI*2);x.fill()}x.globalAlpha=1;for(let i=0;i<51;i++){let bw=15+(i*23)%34,bh=38+(i*47)%150,bx=(i*37)%1024,by=512-bh;x.fillStyle=['#62716a','#63736c','#58685f','#6d7467'][i%4];x.fillRect(bx,by,bw,bh);x.fillStyle=['#ffdb9b','#f8ce8a','#c5d6b4','#ffb877'][i%4];x.globalAlpha=.78;for(let wy=by+8;wy<503;wy+=13)for(let wx=bx+4;wx<bx+bw-3;wx+=8)if((wx+wy+i)%3!==0)x.fillRect(wx,wy,2.7,5);x.globalAlpha=1}let sunGlow=x.createRadialGradient(755,282,2,755,282,160);sunGlow.addColorStop(0,'#fff6daee');sunGlow.addColorStop(.17,'#ffe3af99');sunGlow.addColorStop(1,'#ffd08700');x.fillStyle=sunGlow;x.fillRect(580,108,350,350);x.fillStyle='#f9dfa6';x.globalAlpha=.95;x.beginPath();x.arc(755,282,38,0,Math.PI*2);x.fill();x.globalAlpha=1;for(let i=0;i<1024;i+=6){x.globalAlpha=.025;x.fillStyle=i%2?'#fff3db':'#263934';x.fillRect(i,(i*53)%512,2,1)}}
 if(kind==='sunlight'){let g=x.createRadialGradient(256,256,14,256,256,250);g.addColorStop(0,'rgba(255,211,148,.28)');g.addColorStop(.38,'rgba(255,198,130,.14)');g.addColorStop(1,'rgba(255,190,116,0)');x.fillStyle=g;x.fillRect(0,0,512,512)}
 if(kind==='concrete'){x.fillStyle='#777a73';x.fillRect(0,0,512,512);for(let i=0;i<11000;i++){let px=(i*83.17)%512,py=(i*137.73)%512;x.globalAlpha=.006+(i%6)*.003;x.fillStyle=['#b1b1a7','#4c514d','#989b92'][i%3];x.fillRect(px,py,i%7===0?2:1,i%4===0?2:1)}x.globalAlpha=1}
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());if(kind==='carpet')t.repeat.set(14,9);if(kind==='concrete')t.repeat.set(1,1);textureAssets.set(kind,t);return t}
function mat(color,extra={}){const key=color+JSON.stringify(Object.entries(extra).map(([k,v])=>[k,v?.uuid||v]));if(!mats.has(key)){const material=new T.MeshStandardMaterial({color,roughness:.78,metalness:0,...extra});mats.set(key,material);cachedMaterials.add(material)}return mats.get(key)}
function surfaceMap(kind){
 const key='surface-'+kind;if(textureAssets.has(key))return textureAssets.get(key);
 const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d'),img=ctx.createImageData(512,512);
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){
  const n=Math.sin(x*127.1+y*311.7)*43758.5453,f=n-Math.floor(n);
  const v=kind==='weave'?130+35*Math.sin(x*Math.PI)*Math.cos(y*Math.PI)+f*60:kind==='woodgrain'?130+Math.sin(y*.8+Math.sin(x*.015)*3)*24+f*12:140+f*70;
  const i=(y*512+x)*4;img.data[i]=img.data[i+1]=img.data[i+2]=v;img.data[i+3]=255;
 }ctx.putImageData(img,0,0);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());if(kind==='weave')t.repeat.set(18,12);textureAssets.set(key,t);return t;
}
function mesh(geometry,material,parent,x=0,y=0,z=0,cast=true){const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=true;parent.add(m);return m}
function box(parent,w,h,d,color,x=0,y=0,z=0,r=.06,extra={}){let key=`b${w},${h},${d},${r}`;if(!geo.has(key)){const geom=r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d);geo.set(key,geom);cachedGeometries.add(geom)}return mesh(geo.get(key),mat(color,extra),parent,x,y,z)}
function sphere(parent,rx,ry,rz,color,x,y,z,extra={}){let key='s';if(!geo.has(key)){const geom=new T.SphereGeometry(1,24,16);geo.set(key,geom);cachedGeometries.add(geom)}let o=mesh(geo.get(key),mat(color,extra),parent,x,y,z);o.scale.set(rx,ry,rz);return o}
function cyl(parent,rt,rb,h,color,x,y,z,n=12){let key=`c${rt},${rb},${h},${n}`;if(!geo.has(key)){const geom=new T.CylinderGeometry(rt,rb,h,n);geo.set(key,geom);cachedGeometries.add(geom)}return mesh(geo.get(key),mat(color),parent,x,y,z)}
function shadow(parent,x,z,rx,rz,opacity=.12){let m=new T.Mesh(new T.CircleGeometry(1,40),new T.MeshBasicMaterial({color:0x172722,transparent:true,opacity,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(x,.083,z);m.scale.set(rx,rz,1);parent.add(m);return m}
function textTexture(text,{color='#36574f',bg=null,size=50,w=512,h=128,weight=800}={}){let c=document.createElement('canvas');c.width=w;c.height=h;let x=c.getContext('2d');if(bg){x.fillStyle=bg;x.fillRect(0,0,w,h)}x.fillStyle=color;x.font=`${weight} ${size}px "Microsoft YaHei",sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillText(text,w/2,h/2,w-24);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
function sign(parent,text,x,y,z,w,h,opts={}){const t=textTexture(text,opts);const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}));o.position.set(x,y,z);parent.add(o);return o}
function billboard(text,color='#244b44',bg='#fff4da',w=2.2,h=.42){const t=textTexture(text,{color,bg,size:29,w:512,h:96});const s=new T.Sprite(new T.SpriteMaterial({map:t,depthTest:false}));s.scale.set(w,h,1);return s}
// Contemporary sunset-lit workstations. Existing callers can keep their chair,
// monitor, mug and desk signatures unchanged. Floor-facing fronts point toward +Z.
function workstationWoodTexture(){
 const key='office-wood-maple-v1';if(textureAssets.has(key))return textureAssets.get(key);
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;
 const ctx=canvas.getContext('2d');let bg=ctx.createLinearGradient(0,0,0,512);
 bg.addColorStop(0,'#b2906d');bg.addColorStop(.19,'#d2af84');bg.addColorStop(.43,'#ad8b65');bg.addColorStop(.69,'#c7a077');bg.addColorStop(1,'#a67e59');ctx.fillStyle=bg;ctx.fillRect(0,0,1024,512);
 for(let i=0;i<180;i++){
  const y=(i*29.17)%512,x=(i*83.41)%1024,len=95+(i*73)%700;
  ctx.globalAlpha=.025+(i%5)*.008;ctx.strokeStyle=i%3?'#fff7dc':'#906c45';ctx.lineWidth=i%17===0?2.4:.8;
  ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+len*.27,y+Math.sin(i)*2.8,x+len*.66,y+Math.cos(i*2)*2.4,x+len,y+Math.sin(i*.7)*1.6);ctx.stroke();
 }
 ctx.globalAlpha=1;
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
 tex.wrapS=T.RepeatWrapping;tex.wrapT=T.RepeatWrapping;tex.repeat.set(1,1);
 tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());textureAssets.set(key,tex);return tex;
}

function workstationScreen(index=0){
 const variant=((Math.floor(Number(index)||0)%5)+5)%5,key=`office-luminescent-screen-${variant}-v2`;
 if(textureAssets.has(key))return textureAssets.get(key);
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=480;const c=canvas.getContext('2d');
 const base=['#15292b','#192b30','#1b292a','#162b30','#202a2a'][variant];c.fillStyle=base;c.fillRect(0,0,768,480);
 const mint='#91d1ad', coral='#ffb178', paper='#deead0',dim='#7b978d',blue='#78b5c0';
 c.fillStyle='#22383a';c.fillRect(0,0,768,38);c.fillStyle='#e18864';c.beginPath();c.arc(19,19,5,0,7);c.fill();c.fillStyle='#e3c67e';c.beginPath();c.arc(38,19,5,0,7);c.fill();c.fillStyle='#79b18e';c.beginPath();c.arc(57,19,5,0,7);c.fill();
 c.fillStyle='#1d3335';c.fillRect(0,38,113,442);c.strokeStyle='#39504b';c.lineWidth=2;c.beginPath();c.moveTo(113,38);c.lineTo(113,480);c.stroke();
 c.fillStyle=mint;c.font='600 14px "Microsoft YaHei",sans-serif';c.fillText(['工作台','灵感板','设计概览','项目计划','数据中心'][variant],17,70);
 c.fillStyle=dim;c.font='11px "Microsoft YaHei",sans-serif';['文件空间','本周进度','已收尾','备忘清单','晚间计划'].forEach((s,i)=>{let yy=109+i*39;if(i===((variant+1)%5)){c.fillStyle='#385b4e';c.fillRect(10,yy-19,91,27);c.fillStyle='#b0ddb4'}else c.fillStyle=dim;c.fillText('◈  '+s,21,yy);});
 const title=['今日进度','工作灵感','项目空间','版本记录','运营概览'][variant];c.fillStyle=paper;c.font='600 21px "Microsoft YaHei",sans-serif';c.fillText(title,145,77);
 c.fillStyle=dim;c.font='12px "Microsoft YaHei",sans-serif';c.fillText(['一切准备就绪 · 再见，周一','好设计，留给明天的自己','专注此刻，下班不延期','版本 5.9 · 进度 98%','本周效率，稳步向上'][variant],145,101);
 // Crisp miniature cards hold their contrast from the distant camera, while
 // a close crop still reads as a real, intentionally arranged desktop.
 let widths=[178,178,178];for(let i=0;i<3;i++){
  let x=145+i*192,y=127;c.fillStyle=['#223c38','#273b3a','#243a3a'][i];c.beginPath();c.roundRect(x,y,widths[i],70,8);c.fill();
  c.fillStyle=dim;c.font='11px "Microsoft YaHei",sans-serif';c.fillText(['今日目标','团队协作','准点率'][i],x+13,y+22);
  c.fillStyle=[mint,coral,paper][i];c.font='600 23px sans-serif';c.fillText([['07/08','4 人','96%'][i]][0],x+13,y+53);
  c.fillStyle=i===0?mint:i===1?coral:paper;c.strokeStyle=c.fillStyle;c.lineWidth=4;c.beginPath();c.arc(x+151,y+36,10,4.25,4.25+Math.PI*1.65*(i===0?.84:i===1?.62:.96));c.stroke();
 }
 // A distinctive live chart and real-looking baseline grid.
 c.fillStyle='#1d3333';c.beginPath();c.roundRect(145,217,363,209,8);c.fill();c.fillStyle=paper;c.font='500 12px "Microsoft YaHei",sans-serif';c.fillText(['专注时间','灵感收集','项目节奏','每日提交','本周产出'][variant],160,243);
 c.fillStyle=dim;c.font='10px sans-serif';c.fillText('08:00       10:00       12:00       14:00       16:00',162,407);
 c.strokeStyle='#40534a';c.lineWidth=1;for(let i=0;i<4;i++){c.beginPath();c.moveTo(163,266+i*35);c.lineTo(490,266+i*35);c.stroke();}
 const vals=[[326,306,346,281,318,266,295],[347,323,290,307,271,294,258],[341,353,313,326,289,274,260],[310,341,293,318,272,300,258],[349,319,335,288,300,262,243]][variant];
 c.beginPath();for(let i=0;i<vals.length;i++){let x=166+i*51,y=vals[i];if(!i)c.moveTo(x,y);else c.bezierCurveTo(x-14,vals[i-1],x-11,y,x,y)}c.strokeStyle=variant%2?blue:mint;c.lineWidth=3;c.lineCap='round';c.lineJoin='round';c.stroke();
 for(let i=0;i<vals.length;i++){c.beginPath();c.arc(166+i*51,vals[i],4,0,7);c.fillStyle=i===5?coral:(variant%2?blue:mint);c.fill();}
 c.fillStyle='#1e3532';c.beginPath();c.roundRect(526,217,206,209,8);c.fill();c.fillStyle=paper;c.font='12px "Microsoft YaHei",sans-serif';c.fillText(['最近文件','今日灵感','大家正在做','稍后处理','下班提醒'][variant],542,243);
 for(let i=0;i<4;i++){let y=274+i*34;c.fillStyle=['#e59c69','#70b5a1','#86aeba','#dfc780'][i];c.beginPath();c.roundRect(543,y-10,22,21,5);c.fill();c.fillStyle=paper;c.fillRect(575,y-7,115-(i%2)*18,3);c.fillStyle=dim;c.fillRect(575,y,75,2);}
 c.fillStyle='#30423a';c.fillRect(142,448,592,1);
 c.fillStyle=dim;c.font='10px sans-serif';c.fillText('FRIDAY    /    DESIGN TEAM    /    LEAVE ON TIME',145,469);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());textureAssets.set(key,tex);return tex;
}

function chair(parent,x,z,rot=0,col=0x43867c){
 const p=new T.Group();p.position.set(x,0,z);p.rotation.y=rot;parent.add(p);
 const upholstery=mat(col,{roughness:.64,metalness:.02}),meshWith=(geom,m,xx,yy,zz)=>mesh(geom,m,p,xx,yy,zz);
 shadow(p,0,0,.43,.42,.19);
 // Sturdy five-star, matte graphite aluminium base with quiet nickel wheels.
 cyl(p,.105,.135,.25,0x40504d,0,.22,0,20);
 for(let i=0;i<5;i++){
  let a=i*Math.PI*2/5,dx=Math.cos(a),dz=Math.sin(a),arm=box(p,.075,.075,.43,0x53615d,dx*.225,.135,dz*.225,.018);
  arm.rotation.y=-a;
  let stem=cyl(p,.045,.045,.16,0xa9ada1,dx*.385,.115,dz*.385,10);stem.rotation.z=Math.PI/2;
  sphere(p,.075,.066,.091,0x313c3a,dx*.405,.074,dz*.405);
  let cap=cyl(p,.045,.045,.014,0xa8a695,dx*.405,.074,dz*.405,12);cap.rotation.x=Math.PI/2;
 }
 cyl(p,.083,.105,.31,0x77827a,0,.38,0,18);
 // Upholstered, softly crowned seat and waterfall front edge.
 box(p,.66,.125,.64,col,0,.555,.055,.13);
 box(p,.60,.046,.55,0xffffff,0,.627,.052,.12,{color:col,roughness:.9});
 // Subtle stitched perimeter and curved seat piping.
 const seamPts=[];for(let i=0;i<=32;i++){let a=Math.PI*2*i/32;seamPts.push(new T.Vector3(Math.cos(a)*.285,.611,.048+Math.sin(a)*.275))}
 const seamCurve=new T.CatmullRomCurve3(seamPts);mesh(new T.TubeGeometry(seamCurve,32,.006,4,false),mat(0xffffff,{color:new T.Color(col).lerp(new T.Color(0xffffff),.32)}),p);
 // Bent, polished-steel back support and contemporary lumbar panel.
 for(let s of[-1,1]){
  let arm=box(p,.065,.40,.065,0x88918a,s*.30,.85,-.205,.027);arm.rotation.x=-.18;
  let rest=box(p,.085,.07,.42,0x697773,s*.325,.96,.01,.033);rest.rotation.x=-.16;
  sphere(p,.07,.055,.065,0x7b8982,s*.30,.635,-.22);
 }
 box(p,.70,.64,.105,col,0,1.055,-.265,.09);
 box(p,.61,.53,.055,0xffffff,0,1.07,-.199,.075,{color:col,roughness:.68});
 // Pleated, inset lumbar detail makes the chair read at desk height.
 box(p,.36,.13,.029,0xffffff,0,.94,-.166,.048,{color:new T.Color(col).lerp(new T.Color(0xffffff),.20)});
 for(let i=-2;i<=2;i++){let rib=box(p,.012,.29,.009,0xffffff,i*.085,1.07,-.165,.004,{color:new T.Color(col).lerp(new T.Color(0xffffff),.19)});rib.rotation.z=i*.012}
 return p;
}

// Layered rubber-fig foliage. Each plant uses eight meshes, including its
// contact shadow; all leaves and all branches are merged before insertion.
function cinematicPlantTexture(kind){
 const key='cinematic-plant-'+kind+'-v1';if(textureAssets.has(key))return textureAssets.get(key);
 const c=document.createElement('canvas');c.width=kind==='leaf'?256:256;c.height=kind==='leaf'?512:256;
 const g=c.getContext('2d');
 if(kind==='leaf'){
  const fill=g.createLinearGradient(0,0,256,0);fill.addColorStop(0,'#386448');fill.addColorStop(.38,'#91a765');fill.addColorStop(.5,'#8b9b59');fill.addColorStop(.63,'#7b9958');fill.addColorStop(1,'#365f42');g.fillStyle=fill;g.fillRect(0,0,256,512);
  for(let i=0;i<2400;i++){g.globalAlpha=.025+(i%5)*.006;g.fillStyle=i%2?'#e4e6ad':'#173e2d';g.fillRect((i*73.173)%256,(i*151.711)%512,1+(i%3),2)}
  g.globalAlpha=.38;g.strokeStyle='#c3c689';g.lineWidth=1.1;
  for(let i=0;i<13;i++){const y=55+i*32;for(const s of[-1,1]){g.beginPath();g.moveTo(128,y+23);g.bezierCurveTo(128+s*35,y+9,128+s*71,y-17,128+s*119,y-28);g.stroke();}}
  g.globalAlpha=.67;g.strokeStyle='#c4c58a';g.lineWidth=2.2;g.beginPath();g.moveTo(128,0);g.bezierCurveTo(125,170,130,320,128,512);g.stroke();
  g.globalAlpha=.12;g.strokeStyle='#fff9d6';g.lineWidth=1;for(let i=0;i<50;i++){let y=i*10;g.beginPath();g.moveTo(4,y);g.quadraticCurveTo(127,y+6,252,y-3);g.stroke()}
 }else{
  g.fillStyle='#bba68f';g.fillRect(0,0,256,256);
  for(let i=0;i<8000;i++){g.globalAlpha=.035+(i%5)*.009;g.fillStyle=i%3?'#f4e3c9':'#544839';g.fillRect((i*137.17)%256,(i*63.83)%256,1+(i%3===0),1)}
  g.globalAlpha=.07;for(let i=0;i<256;i+=3){g.fillStyle=i%2?'#fff5df':'#8c7c69';g.fillRect(0,i,256,1)}
 }
 g.globalAlpha=1;const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;textureAssets.set(key,tex);return tex;
}
function plant(parent,x,z,scale=1){
 const p=new T.Group();p.position.set(x,0,z);p.scale.setScalar(scale);parent.add(p);
 shadow(p,0,0,.40,.34,.23);
 // A thrown stoneware planter: a broad rounded shoulder, slightly tapering
 // foot, real inner wall and lip rather than a solid flat cylinder.
 const profile=[[.21,.06],[.235,.065],[.25,.10],[.286,.47],[.294,.51],[.291,.535],[.278,.548],[.265,.543],[.26,.515],[.252,.47],[.217,.12]];
 const potGeo=new T.LatheGeometry(profile.map(v=>new T.Vector2(v[0],v[1])),48);
 mesh(potGeo,mat(0xe4ddca,{map:cinematicPlantTexture('pot'),roughness:.82,metalness:0}),p);
 const foot=new T.Mesh(new T.TorusGeometry(.221,.014,7,40),mat(0x756d59,{roughness:.85}));foot.rotation.x=Math.PI/2;foot.position.y=.075;p.add(foot);
 mesh(new T.CylinderGeometry(.252,.25,.025,36),mat(0x2d2920,{roughness:1}),p,0,.497,0);
 const branches=[],leaves=[],veins=[],gravel=[];
 const append=(list,geometry,matrix)=>{if(matrix)geometry.applyMatrix4(matrix);list.push(geometry);};
 const tube=(list,pts,radius,sides=5)=>append(list,new T.TubeGeometry(new T.CatmullRomCurve3(pts),Math.max(7,pts.length*5),radius,sides,false));
 tube(branches,[new T.Vector3(0,.49,0),new T.Vector3(-.025,.93,.018),new T.Vector3(.025,1.42,.022),new T.Vector3(-.012,1.94,.008)],.019,7);
 const leafData=[
  [.77,.10,.46,.53],[.94,2.77,.43,.57],[1.10,4.78,.41,.58],[1.20,1.40,.43,.57],
  [1.36,3.54,.37,.53],[1.48,5.75,.34,.51],[1.62,2.12,.32,.49],[1.73,4.28,.27,.46],
  [1.84,.12,.22,.40],[1.03,5.65,.37,.52],[1.54,.67,.31,.48]
 ];
 leafData.forEach(([height,angle,reach,length],i)=>{
  const root=new T.Vector3(.012*Math.sin(height*7),height,0);
  const base=new T.Vector3(Math.cos(angle)*reach,height+.115+(i%3)*.035,Math.sin(angle)*reach);
  tube(branches,[root,new T.Vector3(Math.cos(angle)*reach*.42,height+.045,Math.sin(angle)*reach*.42),base],.0085,5);
  // The blade has a tapered silhouette, curved midrib, gently curled edges,
  // a shallow central fold and individually varied lengths and orientations.
  const direction=new T.Vector3(Math.cos(angle)*.76,.31+(i%3)*.075,Math.sin(angle)*.76).normalize();
  const across=new T.Vector3(-Math.sin(angle),0,Math.cos(angle));
  const normal=new T.Vector3().crossVectors(across,direction).normalize();
  if(normal.y<0)normal.negate();
  const width=length*(.31+(i%3)*.025),positions=[],uv=[],colors=[],indices=[],rows=14,cols=6;
  const vertex=(t,s)=>{
   const spread=Math.pow(Math.max(.001,Math.sin(Math.PI*t)),.73)*(1-.13*t),side=s*width*spread;
   const ridge=.036*(1-s*s)*Math.sin(Math.PI*t),curl=.031*s*s*Math.sin(Math.PI*t*1.35),bow=-.10*t*t+.052*Math.sin(Math.PI*t);
   return base.clone().addScaledVector(direction,t*length).addScaledVector(across,side*(1+.045*Math.sin(t*16+i))).addScaledVector(normal,ridge+curl+bow);
  };
  const tint=new T.Color([0x879a65,0x6f8657,0x8e9b65,0x678653][i%4]);
  for(let row=0;row<=rows;row++)for(let col=0;col<=cols;col++){
   const t=row/rows,s=col/cols*2-1,v=vertex(t,s);positions.push(v.x,v.y,v.z);uv.push(col/cols,t);
   const light=.88+.12*(1-Math.abs(s));colors.push(tint.r*light,tint.g*light,tint.b*light);
   if(row<rows&&col<cols){let a=row*(cols+1)+col,b=a+1,c=a+cols+1,d=c+1;indices.push(a,b,c,b,d,c)}
  }
  const blade=new T.BufferGeometry();blade.setAttribute('position',new T.Float32BufferAttribute(positions,3));blade.setAttribute('uv',new T.Float32BufferAttribute(uv,2));blade.setAttribute('color',new T.Float32BufferAttribute(colors,3));blade.setIndex(indices);blade.computeVertexNormals();leaves.push(blade);
  const midrib=[];for(let j=0;j<=10;j++){let v=vertex(j/10,0).addScaledVector(normal,.004);midrib.push(v)}tube(veins,midrib,.0038,4);
 });
 // Fine crushed bark / pebbles above the soil makes the open top legible.
 for(let i=0;i<22;i++){
  const a=i*2.399963,rr=.07+((i*37)%100)/100*.17;
  const geom=new T.DodecahedronGeometry(.012+(i%4)*.003,0);
  const matrix=new T.Matrix4().compose(new T.Vector3(Math.cos(a)*rr,.519,Math.sin(a)*rr),new T.Quaternion().setFromEuler(new T.Euler(i,.5*i,.7*i)),new T.Vector3(1,.55,.72));append(gravel,geom,matrix);
 }
 const finish=(list,material)=>{const geom=mergeGeometries(list,false);list.forEach(g=>g.dispose());return mesh(geom,material,p);};
 finish(branches,mat(0x63533b,{roughness:.89}));
 finish(leaves,mat(0xffffff,{map:cinematicPlantTexture('leaf'),vertexColors:true,roughness:.49,metalness:0,side:T.DoubleSide}));
 finish(veins,mat(0xa6ad6a,{roughness:.68}));
 finish(gravel,mat(0x8a7858,{roughness:1}));
 return p;
}


function monitor(parent,x,z,rot=0,index=0){
 const p=new T.Group();p.position.set(x,1.055,z);p.rotation.y=rot;parent.add(p);
 // Tidy weighted stand; designed to read as a slim height-adjustable arm.
 box(p,.43,.025,.31,0x65716a,0,.028,0,.048,{metalness:.55,roughness:.4});
 box(p,.32,.026,.22,0xc4b79d,0,.047,.018,.042,{metalness:.38,roughness:.43});
 let stem=box(p,.065,.24,.07,0x8d9689,0,.155,-.075,.028,{metalness:.57,roughness:.38});stem.rotation.x=-.14;
 let hinge=cyl(p,.075,.075,.06,0xb4aa94,0,.282,-.121,20);hinge.rotation.z=Math.PI/2;
 // Cast-aluminium bezel, fine dual inset and low-profile bottom camera.
 box(p,1.28,.85,.085,0x253737,0,.684,-.095,.075,{metalness:.17,roughness:.36});
 box(p,1.239,.806,.015,0x41514a,0,.686,-.045,.05);
 const texture=workstationScreen(index);
 const face=new T.Mesh(new T.PlaneGeometry(1.192,.749),mat(0xffffff,{map:texture,emissive:0xafd6bd,emissiveMap:texture,emissiveIntensity:.36,roughness:.25,metalness:.02}));
 face.position.set(0,.69,-.034);face.renderOrder=1;p.add(face);
 box(p,.10,.035,.012,0x1f302d,0,.256,-.034,.009);
 sphere(p,.013,.013,.007,0x92bc94,.075,.257,-.022);
 // Sympathetic one-line surround accent.
 box(p,.44,.009,.014,0xc6a27c,0,.251,-.034,.004);
 return p;
}

function mug(parent,x,z,color=0xe47e48,baseY=1.49){
 // Double-wall ceramic body, beveled foot and a real, open, dark coffee well.
 const h=.225,r=.109,cx=x,cy=baseY+.112,front=z;
 let body=cyl(parent,r*.90,r,h*.82,color,cx,cy,front,32);
 let foot=cyl(parent,r*.75,r*.91,.036,0xffffff,cx,baseY+.022,front,32);foot.material=mat(color,{roughness:.3,metalness:.035});
 cyl(parent,r*.94,r*.94,.022,0xffffff,cx,baseY+h-.011,front,32).material=mat(color,{roughness:.31,metalness:.025});
 cyl(parent,r*.69,r*.69,.005,0x40362d,cx,baseY+h+.002,front,32);
 const ring=mesh(new T.TorusGeometry(.081,.017,10,32),mat(color,{roughness:.3}),parent,cx+r*.93,cy,front);
 ring.rotation.y=Math.PI/2;
 // Glossy glazing creates a narrow sunset highlight.
 const sheen=mesh(new T.TorusGeometry(r*.56,.004,5,28,.85),mat(0xffffff,{color:new T.Color(color).lerp(new T.Color(0xffffff),.65),roughness:.24}),parent,cx,cy,front+r*.87);
 sheen.rotation.x=Math.PI/2;sheen.rotation.z=Math.PI*.83;
 return {body,ring};
}

function deskExtras(parent,w,d,index){
 const i=Math.abs(Math.floor(index||0)),front=d/2-.14,back=-d/2+.12;
 // Alternate bespoke, restrained personal touches so a row of stations feels lived in.
 if(i%4===0){
  // A slim anodised gooseneck lamp with a warm, frosted shade.
  let foot=cyl(parent,.107,.118,.025,0x526360,-w*.38,1.075,back+.16,24);
  const path=new T.CatmullRomCurve3([new T.Vector3(-w*.38,1.09,back+.16),new T.Vector3(-w*.39,1.30,back+.17),new T.Vector3(-w*.36,1.55,back+.2),new T.Vector3(-w*.28,1.64,back+.24)]);
  mesh(new T.TubeGeometry(path,24,.019,8,false),mat(0xb59a71,{metalness:.58,roughness:.31}),parent);
  const shade=cyl(parent,.062,.13,.135,0xe7c88e,-w*.26,1.618,back+.24,20);shade.rotation.z=-.35;
  const lamp=mat(0xffedc8,{color:0xffedc8,emissive:0xffc36f,emissiveIntensity:.34,roughness:.38});
  cyl(parent,.063,.071,.012,0xffedd3,-w*.26,1.551,back+.24,20).material=lamp;
 }else if(i%4===1){
  // Open, dark navy notebook with deck-led edge detailing.
  const book=box(parent,.46,.035,.57,0x183d48,w*.36,1.079,front-.52,.04,{roughness:.62,metalness:.025});book.rotation.y=-.16;
  const pages=box(parent,.441,.016,.545,0xf3ead3,w*.36,1.099,front-.52,.028);pages.rotation.y=-.16;
  const strap=box(parent,.055,.008,.56,0xe5a16a,w*.36+.12,1.111,front-.52,.006);strap.rotation.y=-.16;
  for(let j=0;j<5;j++)box(parent,.18-j*.012,.006,.007,[0x67836d,0x668a86,0xd19a68][j%3],w*.33,1.11,front-.64+j*.043,0);
 }else if(i%4===2){
  // Folded headphones parked beside a real glass tumbler.
  const band=mesh(new T.TorusGeometry(.205,.022,8,32,Math.PI),mat(0x233f49,{roughness:.42,metalness:.26}),parent,w*.36,1.19,front-.55);
  band.rotation.z=Math.PI*.05;
  for(let sign of[-1,1]){box(parent,.105,.135,.085,0x335963,w*.36+sign*.188,1.166,front-.55,.026);box(parent,.075,.098,.02,0xd3c9ad,w*.36+sign*.188,1.166,front-.504,.016)}
  const bottle=cyl(parent,.058,.062,.245,0xffffff,w*.38,1.205,back+.18,24);
  bottle.material=mat(0xffffff,{color:0xa8d2c4,transparent:true,opacity:.68,roughness:.17,metalness:.04,depthWrite:false});
  cyl(parent,.031,.031,.062,0x344c48,w*.38,1.361,back+.18,16);
  const cap=cyl(parent,.037,.039,.038,0xe69265,w*.38,1.406,back+.18,16);
 }else{
  // Stacking tray with two beautifully aligned, slightly offset forms.
  box(parent,.62,.027,.44,0x506861,-w*.37,1.073,front-.50,.018,{metalness:.15,roughness:.46});
  for(let j=0;j<2;j++){
   let y=1.094+j*.012;
   box(parent,.48,.013,.32,j?0xf1dfbb:0xfff5db,-w*.37+j*.028,y,front-.50-j*.014,.009);
   for(let k=0;k<3;k++)box(parent,.25-k*.028,.004,.007,[0x729485,0xc69568,0x779ca0][(k+j)%3],-w*.37+j*.028,y+.009,front-.57+k*.048-j*.014,0);
  }
 }
 // A tactile desk-mounted privacy wing frames each monitor without blocking the view.
 if(i%3===0){
  const matDivider=mat(i%2===0?0x718f83:0x6f8580,{roughness:.88});
  box(parent,1.65,.40,.044,0xffffff,-w*.255,.811,back+.01,.025,{color:i%2===0?0x809688:0x71898a,roughness:.9});
  box(parent,.87,.034,.025,0xffffff,-w*.255,1.028,back+.04,.012,{color:0xc89d6d,roughness:.58,metalness:.24});
  // Small fabric pinboard and hand-drawn colour swatches.
  for(let j=0;j<4;j++)box(parent,.085,.085,.018,[0xe59b71,0x87b6a2,0xe4ca82,0x99b8bd][j],-w*.48+j*.13,.86,back+.045,.019);
 }else if(i%3===1){
  // Desktop USB-C dock with three deep-bottle-green indicator apertures.
  box(parent,.40,.045,.18,0x31494b,w*.38,1.088,back+.18,.023,{metalness:.26,roughness:.4});
  for(let j=0;j<3;j++)sphere(parent,.012,.012,.008,j===0?0x92d1a3:0x65756b,w*.38-.1+j*.052,1.112,back+.09);
 }else{
  // A modest paperweight and smoked-brass cable port.
  let weight=sphere(parent,.062,.045,.055,0xffffff,-w*.40,1.105,back+.13,{metalness:.32,roughness:.27});weight.material=mat(0xffffff,{color:0x89aea1,metalness:.2,roughness:.22});
  cyl(parent,.07,.07,.014,0x81735b,-w*.4,1.075,back+.13,18);
 }
 // Slim, understated dark ocean cable sweeps back to the monitor and cable port.
 const cablePoints=[new T.Vector3(.28,1.068,-.22),new T.Vector3(.36,1.054,-.31),new T.Vector3(.38,.93,-.43),new T.Vector3(.35,.26,-d/2+.13)];
 const cableCurve=new T.CatmullRomCurve3(cablePoints);mesh(new T.TubeGeometry(cableCurve,18,.011,5,false),mat(0x25383a,{roughness:.75}),parent,0,0,0,false);
}

function desk(parent,x,z,w,d,index){
 const idx=Math.abs(Math.floor(index||0)),p=new T.Group();p.position.set(x,0.08,z);parent.add(p);
 // Four low-pedestal legs sit directly on the shared 8 cm floor datum.
 shadow(p,0,.07,w*.61,d*.66,.16);
 const oak=mat(0xf5dcae,{map:workstationWoodTexture(),roughness:.53,metalness:.018});
 const apron=mat(0xdfbd8c,{map:workstationWoodTexture(),roughness:.58,metalness:.015});
 const metal=mat(0x78867b,{metalness:.58,roughness:.34});
 const darkMetal=mat(0x344946,{metalness:.32,roughness:.42});
 // Golden edge-banded solid timber, with a delicate hand-finished bevel.
 box(p,w,.103,d,0xffffff,0,.925,0,.034,{map:workstationWoodTexture(),bumpMap:surfaceMap('woodgrain'),bumpScale:.012,color:0xe5cba9,roughness:.43,metalness:.018});
 box(p,w-.036,.018,d-.04,0xffffff,0,.981,0,.012,{map:workstationWoodTexture(),bumpMap:surfaceMap('woodgrain'),bumpScale:.01,color:0xf4e2c6,roughness:.4,metalness:.015});
 box(p,w-.08,.015,.035,0xe0be8e,0,.891,d/2-.016,.008);
 box(p,w-.08,.015,.035,0xc6a77d,0,.891,-d/2+.016,.008);
 for(let side of[-1,1])for(let face of[-1,1]){
  const lx=side*(w/2-.15),lz=face*(d/2-.13),leg=box(p,.082,.833,.082,0x7c8980,lx,.484,lz,.025,{metalness:.48,roughness:.37});
  box(p,.14,.018,.15,0x58645d,lx,.074,lz,.019,{metalness:.4,roughness:.39});
  box(p,.077,.014,.076,0xcab697,lx,.063,lz,.012,{metalness:.25,roughness:.44});
 }
 // Deep honey edge apron and realistic structural crossbars.
 box(p,w-.31,.09,.075,0xd1ac79,0,.839,d/2-.19,.018,{map:workstationWoodTexture(),color:0xe9c998,roughness:.65});
 box(p,w-.32,.40,.055,0xffffff,0,.60,-d/2+.24,.014,{map:workstationWoodTexture(),color:0xdec096,roughness:.7});
 box(p,w-.34,.032,.052,0xa88e6a,0,.396,-d/2+.24,.012);
 // Desk-integrated triple-drawer pedestal, centered under an outer end.
 const pedestalX=-w*.35,pedestalZ=-d*.31;
 box(p,.61,.492,.62,0x8b785f,pedestalX,.60,pedestalZ,.05,{metalness:.035,roughness:.63});
 box(p,.595,.453,.60,0xffffff,pedestalX,.602,pedestalZ+.015,.041,{map:workstationWoodTexture(),color:idx%2?0xe5d2ac:0xefdbb5,roughness:.68});
 for(let j=0;j<3;j++){
  let yy=.443+j*.148;
  box(p,.53,.128,.024,0xffffff,pedestalX,yy,pedestalZ+.323,.016,{map:workstationWoodTexture(),color:idx%2?0xd7bb8e:0xe8cc9e,roughness:.61});
  box(p,.12,.019,.023,0x756d5f,pedestalX,yy+.035,pedestalZ+.341,.009,{metalness:.32,roughness:.38});
  box(p,.035,.035,.021,0xb19367,pedestalX,yy-.036,pedestalZ+.342,.012,{metalness:.25,roughness:.44});
 }
 box(p,.52,.027,.027,0xa7987a,pedestalX,.343,pedestalZ+.319,.012);
 // Inlaid leather writing mat is aligned to the working side of the desk.
 const matTop=box(p,1.22,.022,.64,0xffffff,-.10,1.002,.34,.07,{color:[0x24494a,0x3e4d45,0x254a50,0x324c48,0x24464c][idx%5],roughness:.9});
 box(p,1.15,.006,.012,0xffffff,-.10,1.015,.649,.005,{color:idx%2===0?0xd4af7d:0xbba67f,roughness:.65});
 // Work surface lamp, real fabric partition, needle-sharp edge details.
 const centerX=-w*.14,centerZ=-d*.265;
 const screen=monitor(p,centerX,centerZ,[0,-.035,.025,-.025,.035][idx%5],idx);
 // Rotate only the screen and stand together, keeping world placement simple.
 screen.position.x=centerX;screen.position.z=centerZ;
 // Under-screen ribbed soundbar / hub in an alternating anodised colour.
 const barColor=[0x334747,0x374640,0x32444a,0x3c4742,0x2f4848][idx%5];
 box(p,.69,.075,.11,barColor,centerX,.133,centerZ+.185,.024,{metalness:.18,roughness:.43});
 for(let j=0;j<9;j++)box(p,.012,.026,.008,0x819088,centerX-.27+j*.067,.137,centerZ+.242,.003,{metalness:.15,roughness:.5});
 sphere(p,.016,.016,.01,0xf1ad77,centerX+.29,.137,centerZ+.245);
 // Full-size compact mechanical keyboard, sculpted key profile and coloured function keys.
 const kx=-.14,kz=.38;
 box(p,.91,.053,.292,0xffffff,kx,1.045,kz,.035,{color:0x283a3d,metalness:.12,roughness:.42});
 box(p,.862,.009,.238,0xffffff,kx,1.074,kz,.026,{color:0x3c4d4d,roughness:.43});
 const cols=14,rows=4,kw=.047,kd=.041,kGap=.009;
 for(let row=0;row<rows;row++){
  for(let col=0;col<cols;col++){
   let keyW=(row===3&&col===6)? .212:(row===3&&(col===5||col===7))?.081:kw;
   if(row===3&&col===7)continue;
   let realCol=col;if(row===3&&col>7)realCol=col-1.45;
   let xx=kx-.397+realCol*(kw+kGap),zz=kz-.092+row*(kd+kGap);
   const enter=col===cols-1&&row===2,fn=row===0&&(col===0||col===13||col===7);
   box(p,keyW,.018,kd,0xffffff,xx,1.086,zz,.003,{color:fn?(idx%2?0x8ebbb0:0xe69c6f):enter?0xc59064:[0xe4ded0,0xdbd8c9,0xe5dfd0][(row+col+idx)%3],roughness:.51});
   if(row===0&&(col===1||col===3||col===5||col===7||col===9||col===11))box(p,.014,.002,.003,0xb7ad98,xx,1.097,zz+.009,.001);
  }
 }
 // Aligned large space bar with a fine chamfered, graphite edge.
 box(p,.24,.021,.046,0xffffff,kx-.03,1.087,kz+.104,.007,{color:0xc9c7b9,roughness:.46});
 // Low-slung mousepad and asymmetric, sculpted optical mouse.
 let mouseX=w*.31, mouseZ=kz+.03;
 box(p,.48,.018,.42,0xffffff,mouseX,1.009,mouseZ,.088,{color:[0x344a48,0x384844,0x29464a,0x3a4943,0x364b49][idx%5],roughness:.89});
const mouse=sphere(p,.092,.055,.127,[0xced2c4,0xc9cdbf,0xd7d2c3,0xd3d0c4,0xbfc9c0][idx%5],mouseX,1.056,mouseZ,{roughness:.3});mouse.rotation.x=-.12;
 let mouseLine=mesh(new T.TorusGeometry(.079,.0028,5,28,2.7),mat(0xffffff,{color:0x697870,roughness:.42}),p,mouseX,1.08,mouseZ-.004);mouseLine.rotation.x=-.02;
 box(p,.004,.036,.003,0x59635b,mouseX,1.099,mouseZ-.028,.001);
 // Braided mouse lead and monitor lead fade naturally behind the monitor.
 const cable=new T.CatmullRomCurve3([new T.Vector3(mouseX,1.062,mouseZ+.1),new T.Vector3(mouseX+.03,1.045,mouseZ+.22),new T.Vector3(mouseX+.09,1.035,centerZ+.36),new T.Vector3(centerX+.22,1.028,centerZ+.34)]);
 mesh(new T.TubeGeometry(cable,18,.007,5,false),mat(0x47534a,{roughness:.59}),p,0,0,0,false);
 // Paper notebook, custom anodised pen, creased sticky note.
 const padX=-w*.38,padZ=kz+.08;
 box(p,.43,.031,.34,0xffffff,padX,1.043,padZ,.03,{color:idx===1?0xe7d1a7:0xf4f0de,roughness:.82});
 box(p,.41,.012,.32,0xffffff,padX-.008,1.064,padZ,.022,{color:idx%2?0xe2d6ba:0xfff5dc,roughness:.82});
 for(let j=0;j<4;j++)box(p,.22-j*.026,.004,.006,0xffffff,padX-.045,1.074,padZ-.08+j*.058,0,{color:[0x9aa998,0x89a897,0xdaa174][(j+idx)%3]});
 const penX=padX+.17,penZ=padZ+.12;
 let pen=mesh(new T.CylinderGeometry(.009,.012,.34,10),mat([0x355e66,0x4b5953,0x385d5e,0x4b6258,0x375768][idx%5],{metalness:.36,roughness:.31}),p,penX,1.087,penZ);pen.rotation.z=Math.PI/2-.12;
 cyl(p,.014,.014,.026,0xc18b5c,penX+.167,1.09,penZ,12).rotation.z=Math.PI/2;
 for(let j=0;j<3;j++)box(p,.26-j*.035,.012,.23,[0xedd68c,0xa8c9a1,0xe9aa89][(idx+j)%3],w*.31,1.023,-d*.31+j*.24,.017);
 // Porcelain espresso cup on a thin matching saucer; tea/mug position per station.
 const cupColor=[0xef9666,0xe4ead9,0x4e8a82,0xe8b87d,0x528177][idx%5];
 const cupX=w*.34,cupZ=-.10;
 cyl(p,.146,.126,.015,0xffffff,cupX,1.017,cupZ,32).material=mat(cupColor,{roughness:.29,metalness:.015});
 mug(p,cupX,cupZ,cupColor,1.025);
 // One intentionally varied extra elevates the personal character of each pod.
 deskExtras(p,w,d,idx);
 // A slightly tucked-in, ergonomic mesh-back swivel chair leaves a clear aisle.
 chair(p,0,d/2+.28,Math.PI+(idx%2?.055:-.035),idx%2?0xd38151:0x358273);
 return p;
}
function coffeeStation(parent){let p=new T.Group();p.position.set(-10.75,0,-5.6);parent.add(p);box(p,1.3,1.2,2.2,0xe9c494,0,.6,0,.07);box(p,1.42,.12,2.28,0xffedd1,0,1.25,0,.05);box(p,.7,.75,.66,0x48615c,.05,1.66,-.5,.09);box(p,.45,.14,.12,0x263f3f,.05,1.7,-.12,.02);box(p,.44,.12,.3,0xb5bbab,.05,1.36,-.02,.02);sphere(p,.04,.04,.04,0xffc782,.32,1.89,-.16);mug(p,-.1,.49,0xffeed6);box(p,.43,.1,.42,0xd0a57a,.05,1.38,.91,.04);plant(parent,-10.7,-7.2,.8)}
function sofa(parent,x,z,rot=0){let p=new T.Group();p.position.set(x,0,z);p.rotation.y=rot;parent.add(p);shadow(p,0,0,1.7,.7);box(p,3.2,.5,1.0,0xd09b74,0,.6,0,.15);box(p,3.15,.65,.24,0xe7ad7d,0,1.0,-.45,.12);for(let a of[-1,1])box(p,.25,.7,1.1,0xe6ab7c,a*1.54,.82,0,.12);for(let a of[-1,0,1])box(p,.9,.22,.8,0xf0bd8c,a*.97,.9,.04,.1);let pillow=box(p,.58,.55,.22,0x679b88,-.9,1.15,-.2,.12);pillow.rotation.z=.18;box(p,.64,.5,.2,0xf7d994,.85,1.12,-.2,.1);for(let x of[-1.25,1.25])for(let z of[-.32,.32])cyl(p,.05,.04,.32,0x7d6a50,x,.19,z,8)}
function clock(parent){let p=new T.Group();p.position.set(-3.4,2.47,-7.87);parent.add(p);let ring=cyl(p,.49,.49,.1,0xf1dcc1,0,0,0,40);ring.rotation.x=Math.PI/2;let face=cyl(p,.43,.43,.015,0xfff4de,0,0,.06,40);face.rotation.x=Math.PI/2;for(let j=0;j<12;j++){let a=j*TAU/12;const mark=box(p,.03,.07,.016,0x627b6e,Math.sin(a)*.34,Math.cos(a)*.34,.08,.008);mark.rotation.z=-a}const hour=box(p,.045,.23,.018,0x466d60,0,.11,.1,.01);hour.rotation.z=-Math.PI*11/6;hour.position.set(-.055,.1,.1);const minute=box(p,.025,.32,.02,0xe88b55,0,.14,.12,.01);minute.rotation.z=.1;sphere(p,.05,.05,.018,0xe88b55,0,0,.14)}
function makeRoom(){
 disposeUnique(room);room.clear();solids=[];desks=[];
 const ground=mesh(new T.PlaneGeometry(220,220),mat(0x23373b,{map:proceduralTexture('concrete'),roughness:1}),room,0,-.665,0,false);ground.rotation.x=-Math.PI/2;
 box(room,25.6,.52,18.7,0x202a2d,0,-.36,0,.12);box(room,25.25,.14,18.3,0x544534,0,-.04,0,.06);
 box(room,24,.04,16,0x50656b,0,.052,0,.02,{bumpMap:surfaceMap('weave'),bumpScale:.035,roughness:.96});
 // Woven commercial carpet with a stitched seam every two carpet widths.
 for(let z=-7.5;z<8;z+=1.6)for(let x=-11.2;x<12;x+=1.6){box(room,1.58,.002,1.58,(Math.round(x*10+z*10)%3===0)?0x405459:0x42565b,x,.075,z,0,{bumpMap:surfaceMap('weave'),bumpScale:.016,roughness:.96});}
 box(room,25,.07,1.2,0xe9c594,0,.06,8.65,.02);box(room,.9,.07,17,0xe9c594,-12.3,.06,0,.02);box(room,.9,.07,17,0xe9c594,12.3,.06,0,.02);
 // Tall rear wall, picture windows and a cutaway left wall.
 box(room,25,.75,.25,0x4a4941,0,.42,-8.25,.04);box(room,25,.12,.36,0x977553,0,.85,-8.25,.04);
 // City at sunset behind bronze mullions and clear blue-green glass.
 for(let x of[-10,-6.8,-.3,3.0,6.3]){let skyTexture=proceduralTexture('sky').clone();skyTexture.offset.x=((x+11.4)/25);skyTexture.repeat.x=.14;skyTexture.needsUpdate=true;let outside=new T.Mesh(new T.PlaneGeometry(2.8,2.4),new T.MeshBasicMaterial({map:skyTexture,side:T.FrontSide,toneMapped:false}));outside.position.set(x,2.03,-8.39);outside.castShadow=false;room.add(outside);let glass=new T.Mesh(new T.PlaneGeometry(2.75,2.28),new T.MeshStandardMaterial({color:0xc2d5cb,transparent:true,opacity:.105,roughness:.24,metalness:.08,depthWrite:false,side:T.DoubleSide}));glass.position.set(x,2.03,-8.32);glass.receiveShadow=false;room.add(glass);box(room,2.94,.1,.3,0x967751,x,.88,-8.15,.015);for(let side of[-1,1])box(room,.14,2.47,.2,0x826a4c,x+side*1.45,2.04,-8.18,.022);box(room,.09,2.4,.12,0xd4bc91,x,2.03,-8.35,.012);box(room,2.8,.075,.13,0xe7d0a0,x,2.6,-8.35,.01);box(room,2.8,.11,.14,0x876d51,x,3.16,-8.33,.014);
   for(let k=0;k<4;k++){let h=.25+((k*7+Math.round(x*3))%9+9)%9*.13;box(room,.09,h+.10,.025,0x826b50,x-1.05+k*.58,1.0+h/2,-8.34,.008)}
 }
 for(let [x,z,w,d] of [[-7.4,-5.5,4.3,3.8],[-1.5,-5.4,4.6,4.0],[4.6,-5.2,4.4,4.0]]){let beam=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:proceduralTexture('sunlight'),transparent:true,opacity:.82,depthWrite:false,side:T.DoubleSide,toneMapped:false}));beam.rotation.x=-Math.PI/2;beam.position.set(x,.083,z);beam.renderOrder=1;room.add(beam)}
 box(room,25,.18,.32,0xe8d4b7,0,3.3,-8.23,.03);
 box(room,.22,1.35,17,0xf1d9b8,-12.1,.7,0,.04);box(room,.35,.1,17.1,0xffedce,-12.1,1.4,0,.03);
 box(room,.22,.38,17,0xf1d9b8,12.1,.2,0,.04);box(room,24,.2,.2,0xe9c794,0,.18,8.05,.03);
 // Framed office notices in the space between windows.
 box(room,2.4,2.45,.25,0xf0d6b3,-3.5,2.04,-8.28,.025);clock(room);box(room,1.75,1.02,.06,0xfff3d7,-3.5,1.55,-8.1,.03);sign(room,'GOOD WORK.',-3.5,1.74,-8.06,1.55,.32,{size:38,color:'#4e7d6b'});sign(room,'GREAT EVENING.',-3.5,1.42,-8.06,1.65,.28,{size:31,color:'#dd8e57'});
 // Elevator with animated sliding doors.
 box(room,2.9,3.45,.42,0x41685f,10.3,1.72,-8.1,.1);box(room,2.48,2.72,.2,0x26473f,10.3,1.44,-7.85,.05);box(room,2.9,.2,.65,0x94a791,10.3,.15,-7.71,.035);
 box(room,2.3,.4,.08,0xffe9b6,10.3,3.17,-7.85,.025);sign(room,'EXIT  ↗',10.3,3.16,-7.79,1.8,.32,{size:48,color:'#347963'});
 let doors=new T.Group();doors.position.set(10.3,0,-7.67);dynamic.add(doors);let dl=box(doors,1.12,2.55,.09,0xa5bab0,-.57,1.52,0,.01),dr=box(doors,1.12,2.55,.09,0xa5bab0,.57,1.52,0,.01);box(doors,.02,2.4,.01,0xc5d5c3,-.05,1.5,.06,0);tag={doors,dl,dr,open:0};
 let label=billboard('收齐签字后开放','#3b6c5a','#fff1cc',2.9,.45);label.position.set(10.3,3.9,-7.6);dynamic.add(label);tag.label=label;
 box(room,.29,.68,.2,0xe9d8b9,11.97,1.27,-7.83,.04);sphere(room,.065,.065,.045,0xf4a25c,11.97,1.36,-7.7);sphere(room,.065,.065,.045,0x8fc9a5,11.97,1.13,-7.7);
 // Common area and actual colliders.
 coffeeStation(room);solids.push({x:-10.75,z:-5.6,w:1.3,d:2.2,kind:'decor'});
 sofa(room,-7.6,-6.85);solids.push({x:-7.6,z:-6.85,w:3.5,d:1.2,kind:'decor'});
 plant(room,8.6,-7.12,1.05);plant(room,-11.1,6.8,1.2);plant(room,11,5.8,1.2);
 for(let [x,z,s] of[[-3.6,-6.2,.7],[3.8,-6.8,.85],[10.8,-.3,1],[-11,.3,.85]]){plant(room,x,z,s);solids.push({x,z,w:.55*s,d:.55*s,kind:'plant'})}
 // A low break-area bookshelf, colorful books, weekly motto.
 box(room,3.0,.8,.65,0xe2bc8d,1.3,.41,-7.24,.05);box(room,3.1,.08,.74,0xf6d6a8,1.3,.86,-7.24,.035);for(let i=0;i<10;i++){let b=box(room,.13,.43+(i%3)*.04,.3,[0x64947e,0xf1b263,0xd68b75,0xffe5a9][i%4],.16+i*.25,.45,-6.95,.012);b.rotation.z=i===2?.2:0}solids.push({x:1.3,z:-7.24,w:3.1,d:.7,kind:'decor'});
 // Work pods with office chairs.
 levels[level].tables.forEach(([x,z,w,d],i)=>{let obj=desk(room,x,z,w,d,i);solids.push({x,z,w:w+.08,d:d+.06,kind:'desk',id:i});desks.push({x,z,w,d,obj});});
 // Coffee-ring markings on the carpet, emergency wayfinding, little bins.
 for(let [x,z]of[[-1.0,6.9],[9.6,5.2],[-10.8,2.3]]){cyl(room,.23,.18,.46,0xa4b9a3,x,.26,z);cyl(room,.19,.19,.02,0x7f9585,x,.51,z);solids.push({x,z,w:.45,d:.45,kind:'bin'})}
 const route=sign(room,'→  本日撤退路线  →',7.5,.095,-5.3,3.0,.4,{color:'#7c9e81',size:35});route.rotation.x=-Math.PI/2;
 const matObj=box(room,2.5,.02,1.2,0x72a38a,10.2,.09,-6.55,.13);const floorSign=sign(room,'下班大吉',10.2,.11,-6.55,2.0,.55,{color:'#e5edc8',size:43});floorSign.rotation.x=-Math.PI/2;
 mergeStatic(room);
}
function mergeStatic(root){root.updateMatrixWorld(true);const groups=new Map(),leave=[];root.traverse(o=>{if(!o.isMesh)return;if(o.material.transparent){leave.push(o);return}let key=o.material.uuid;let entry=groups.get(key);if(!entry){entry={material:o.material,geos:[]};groups.set(key,entry)}let geom=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();geom.applyMatrix4(o.matrixWorld);entry.geos.push(geom)});const glass=[];for(const o of leave){o.updateWorldMatrix(true,false);let n=o.clone();n.geometry=o.geometry.clone().applyMatrix4(o.matrixWorld);n.position.set(0,0,0);n.rotation.set(0,0,0);n.scale.set(1,1,1);glass.push(n)}root.clear();for(const {material,geos}of groups.values()){let merged=mergeGeometries(geos,false);let m=new T.Mesh(merged,material);m.castShadow=true;m.receiveShadow=true;root.add(m);geos.forEach(g=>g.dispose())}glass.forEach(o=>root.add(o))}
// Joint-local vertex colours keep the outfit, eyes, ID card and hair at one draw call per joint.
function oeJoint(parent,x=0,y=0,z=0){
 const group=new T.Group();group.position.set(x,y,z);parent.add(group);return group;
}
function oeBake(joint,gloss=.66){
 const pieces=[],tmp=new T.Matrix4(),col=new T.Color();
 joint.updateWorldMatrix(true,true);
 const local=joint.matrixWorld.clone().invert();
 joint.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
  g.applyMatrix4(tmp.multiplyMatrices(local,o.matrixWorld));
  g.deleteAttribute('uv');
  col.copy(o.material.color);
  const a=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<a.length;i+=3){a[i]=col.r;a[i+1]=col.g;a[i+2]=col.b}
  g.setAttribute('color',new T.BufferAttribute(a,3));pieces.push(g);
 });
 joint.clear();if(!pieces.length)return;
 let whole=mergeGeometries(pieces,false);pieces.forEach(g=>g.dispose());
 mesh(whole,mat(0xffffff,{vertexColors:true,roughness:gloss}),joint);
}
function oeStroke(group,c,r,pts){
 let path=new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v)));
 return mesh(new T.TubeGeometry(path,Math.max(6,pts.length*3),r,6,false),mat(c),group);
}
function oePearl(parent,a,b,c,col,x,y,z){
 let key='oe-jewel';
 if(!geo.has(key)){let geom=new T.SphereGeometry(1,12,8);geo.set(key,geom);cachedGeometries.add(geom)}
 const m=mesh(geo.get(key),mat(col),parent,x,y,z);m.scale.set(a,b,c);return m;
}
function makePerson(kind='player',roleIndex=role){
 const boss=kind==='boss',mate=kind==='colleague',hero=kind==='player',cap=hero&&roleIndex===0,cat=hero&&roleIndex===2,headset=mate||(hero&&roleIndex===1);
 const skin=boss?0xe49c70:mate?0xf4b78d:cat?0xffc39f:cap?0xffbe85:0xeaa678;
 const hair=boss?0x393138:mate?0x76403a:cat?0x482c3d:cap?0x442622:0x2c2534;
 const shine=boss?0x504247:mate?0x8b493f:cat?0x5f3646:cap?0x573026:0x453342;
 const coat=boss?0xc4392e:mate?0x6663ba:[0xf68619,0x219994,0xe75a83][roleIndex];
 const trim=boss?0x8f2827:mate?0x3f3989:cap?0xbc4e0e:cat?0xb43863:0x136369;
 const accent=boss?0xffca5c:mate?0xffb35a:cap?0x086456:cat?0xf9b3b2:0xff9233;
 const ink=0x2a2431,cream=0xfff3d8,pants=boss?0x33344a:mate?0x413653:0x253b47;
 let obj=new T.Group(),body=oeJoint(obj),trunk=oeJoint(body,0,.69),head=oeJoint(trunk,0,.91,.015);
 let outfit=oeJoint(trunk),face=oeJoint(head),eyeJoint=oeJoint(head,0,-.041,0);
 const legs=[],arms=[],knees=[],elbows=[],boots=[];
 // Each part has a real pivot at the hip, knee, shoulder or elbow.
 sphere(outfit,.273,.154,.182,pants,0,.022,0);
 box(outfit,.575,.524,.386,coat,0,.316,0,.165);
 sphere(outfit,.288,.169,.191,coat,0,.185,.003);
 box(outfit,.548,.075,.368,trim,0,.108,0,.037);
 cyl(outfit,.112,.120,.20,skin,0,.594,0,18);
 sphere(outfit,.184,.073,.143,cream,0,.536,.014);
 for(let s of [-1,1]){
  const lapel=box(outfit,.11,.151,.036,cream,.065*s,.472,.177,.017);lapel.rotation.z=-s*.65;
  if(hero){
   const strap=box(outfit,.064,.305,.061,accent,s*.218,.371,.16,.03);strap.rotation.z=s*.11;
   box(outfit,.074,.041,.025,cream,s*.208,.288,.194,.011);
  }
 }
 if(boss){
  sphere(outfit,.052,.055,.037,0x303144,0,.46,.204);
  box(outfit,.080,.224,.047,0x303144,0,.326,.207,.022);
  box(outfit,.087,.028,.021,0xffbe48,0,.298,.233,.01);
  for(let s of [-1,1])box(outfit,.092,.267,.036,trim,s*.111,.38,.185,.018).rotation.z=-s*.46;
 }else{
  if(hero){
   box(outfit,.45,.472,.211,accent,0,.33,-.233,.092);
   box(outfit,.354,.207,.084,trim,0,.274,-.333,.042);
   box(outfit,.295,.018,.032,cream,0,.320,-.376,.009);
   box(outfit,.036,.06,.027,0xffb453,.086,.288,-.386,.012);
  }
  for(let s of [-1,1])oeStroke(outfit,0x264655,.009,[[s*.128,.55,.115],[s*.090,.425,.213],[.043+s*.014,.318,.222]]);
  let id=oeJoint(outfit,.052,.232,.23);id.rotation.z=.155;
  box(id,.149,.168,.019,cream,0,0,0,.009);box(id,.15,.043,.022,accent,0,.062,0,.01);
  box(id,.044,.032,.023,0x263746,0,.091,0,.009);oePearl(id,.024,.028,.009,0x3c7b76,-.033,-.008,.012);
  for(let i=0;i<3;i++)box(id,.046,.009,.01,0x496674,.029,.012-i*.02,.012,.003);
  box(id,.111,.012,.01,0x78938b,0,-.054,.012,.004);
 }
 oeBake(outfit);
 // A rounded skull, separate cheeks, layered fringe and an undercut behind the ears.
 sphere(face,.439,.426,.418,skin,0,0,0);
 sphere(face,.455,.357,.421,hair,0,.105,-.057);
 sphere(face,.393,.297,.303,hair,0,-.038,-.144);
 for(let s of [-1,1]){
  oePearl(face,.092,.111,.078,skin,s*.424,-.073,.019);
  oePearl(face,.049,.059,.025,0xdb7758,s*.459,-.077,.079);
  sphere(face,.092,.208,.147,hair,.36*s,.106,.108).rotation.z=s*.133;
  // Small cheek ovals follow the slope of the face.
  let blush=oePearl(face,.061,.024,.012,cat?0xf5817a:0xee865f,s*.245,-.128,.325);
  blush.rotation.order='YXZ';blush.rotation.y=s*.62;blush.rotation.x=.33;
  let ec=oeJoint(eyeJoint,s*.16,0,.392);ec.rotation.y=s*.265;
  oePearl(ec,.053,.079,.023,0x30212a,0,0,0);
  oePearl(ec,.037,.025,.012,0x80402b,0,-.04,.015);
  oePearl(ec,.016,.018,.012,0xfffcf1,-.014,.028,.023);
  oePearl(ec,.008,.008,.005,0xffdda0,.019,-.03,.025);
  const by=boss?.096:.083,tilt=boss?.038:cap?-.011:0;
  oeStroke(face,hair,boss?.022:.016,[[s*.096,by-tilt,.399],[s*.162,by+.018,.379],[s*.216,by+tilt,.352]]);
 }
 oePearl(face,.048,.036,.039,boss?0xeb865c:0xf69c71,0,-.118,.403);
 if(boss){
  for(const s of [-1,1]){
   let ring=mesh(new T.TorusGeometry(.122,.013,7,25),mat(ink),face,s*.158,-.044,.424);ring.scale.y=.84;ring.rotation.y=s*.191;
   oeStroke(face,ink,.011,[[s*.267,-.004,.4],[s*.398,-.004,.235],[s*.452,.012,.048]]);
   oePearl(face,.084,.038,.034,hair,s*.066,-.175,.388).rotation.z=-s*.235;
  }
  oeStroke(face,ink,.014,[[-.04,-.031,.445],[0,-.017,.450],[.04,-.031,.445]]);
  oeStroke(face,0x682f29,.011,[[-.06,-.241,.342],[0,-.221,.357],[.06,-.241,.342]]);
 }else{
  oeStroke(face,0x78302a,.013,[[-.087,-.182,.372],[-.048,-.211,.362],[.006,-.219,.359],[.064,-.201,.366],[.094,-.165,.373]]);
  oePearl(face,.012,.013,.01,0xa8462e,.092,-.164,.374);
 }
 const bangs=cap?[[-.266,.203,.238,.119,.142,.106,-.32],[-.117,.212,.325,.131,.104,.087,.15],[.06,.232,.333,.155,.096,.089,.19],[.228,.219,.264,.122,.135,.103,.34]]:
  [[-.29,.217,.217,.13,.173,.122,-.48],[-.168,.248,.3,.154,.125,.124,.53],[.006,.257,.333,.166,.124,.116,.31],[.185,.245,.291,.158,.123,.122,-.17],[.312,.158,.194,.089,.149,.095,.34]];
 for(const [i,[x,y,z,w,h,d,rot]] of bangs.entries())sphere(face,w,h,d,i===1?shine:hair,x,y,z).rotation.z=rot;
 if(cap){
  const hat=oeJoint(face,0,.162,-.012);hat.rotation.z=.05;hat.rotation.x=-.073;
  // Soft crown with contrast piping, visor, raised circular side patch and a little clock insignia.
  const dome=mesh(new T.SphereGeometry(1,32,15,0,Math.PI*2,0,Math.PI/2),mat(0x078973),hat,0,.006,0);
  dome.scale.set(.488,.342,.472);
  const band=cyl(hat,.489,.488,.064,accent,0,.005,0,36);band.scale.z=.963;
  sphere(hat,.429,.043,.321,0x045247,0,-.024,.345);
  sphere(hat,.43,.04,.323,0x07816b,0,-.006,.348);
  oePearl(hat,.054,.034,.05,accent,0,.35,0);
  for (let s of [-1,1])oeStroke(hat,0x066b5a,.006,[[s*.27,.032,.392],[s*.245,.168,.345],[s*.148,.286,.202],[0,.35,0]]);
  let logo=oeJoint(hat,0,.145,.431);logo.rotation.x=-.51;
  oePearl(logo,.106,.103,.020,cream,0,0,0);
  oePearl(logo,.078,.076,.012,0xf8a130,0,0,.015);
  oeStroke(logo,accent,.013,[[0,.049,.026],[0,0,.03],[.04,-.019,.027]]);
 }else if(cat){
  sphere(face,.455,.229,.423,0xe4658b,0,.265,-.038);
  for(const s of [-1,1]){
   let ear=oeJoint(face,s*.281,.422,-.022);ear.rotation.z=-s*.24;
   mesh(new T.ConeGeometry(.164,.352,12),mat(trim),ear);
   mesh(new T.ConeGeometry(.104,.228,12),mat(0xffccbf),ear,0,.013,.068);
   sphere(face,.125,.244,.139,hair,s*.365,-.079,-.094);
  }
  let lob=oeJoint(face,0,.245,.369);lob.rotation.x=-.42;
  oePearl(lob,.071,.063,.022,cream,0,0,.012);
  for(let j=-1;j<2;j++)oePearl(lob,.018,.021,.012,trim,j*.028,.018-Math.abs(j)*.012,.035);
  oePearl(lob,.023,.018,.012,trim,0,-.016,.035);
 }else if(headset){
  const band=mesh(new T.TorusGeometry(.49,.041,8,30,Math.PI),mat(0x263d47),face,0,.006,-.034);
  for(const s of [-1,1]){
   sphere(face,.111,.172,.154,ink,s*.458,-.047,-.018);
   oePearl(face,.080,.148,.123,accent,s*.507,-.044,-.018);
   oePearl(face,.028,.074,.069,cream,s*.562,-.043,-.018);
  }
  if(mate)sphere(face,.195,.193,.199,hair,0,.29,-.366);
 }else{
  for(let i=0;i<4;i++)sphere(face,.19,.111,.179,i===2?shine:hair,-.199+i*.12,.378-i*.012,.122).rotation.z=-.34;
  for(let s of [-1,1])oePearl(face,.064,.135,.086,0x938581,s*.399,.047,.137);
 }
 oeBake(face,.67);oeBake(eyeJoint,.28);
 let prop=null;
 if(hero){
  prop=oeJoint(trunk,.493,.768,.163);prop.rotation.set(-.21,.96,-.08);
  box(prop,.169,.319,.057,0x25343a,0,0,0,.027);box(prop,.138,.275,.018,0x3f9884,0,0,.024,.009);
  oePearl(prop,.022,.022,.01,ink,-.043,.104,.038);oeBake(prop);prop.visible=false;
 }
 for(let side of [-1,1]){
  let a=oeJoint(trunk,side*.295,.452,0);
  box(a,.188,.27,.228,coat,0,-.069,0,.084);
  sphere(a,.094,.096,.115,coat,0,.001,0);
  oeBake(a);
  let e=oeJoint(a,0,-.202,0);
  box(e,.167,.20,.192,coat,0,-.068,0,.071);
  box(e,.168,.071,.185,trim,0,-.136,0,.034);
  oePearl(e,.096,.110,.095,skin,0,-.221,0);
  oePearl(e,.047,.065,.054,skin,-side*.047,-.197,.066);
  if(!hero&&side===-1){
   let file=oeJoint(e,.07,-.167,.131);file.rotation.set(.068,.31,-.22);
   box(file,.398,.466,.087,boss?0xf19428:0x36465d,0,0,0,.025);
   box(file,.361,.428,.023,cream,0,0,.048,.011);
   box(file,.165,.058,.041,0x546465,0,.211,.06,.017);
   for(let j=0;j<4;j++)box(file,.241-(j%2)*.072,.022,.012,j?0x9cafad:0xe43632,-.02,.114-j*.063,.063,.006);
  }
  oeBake(e);arms.push(a);elbows.push(e);
  let l=oeJoint(body,side*.128,.74,0);
  box(l,.217,.319,.244,pants,0,-.094,0,.096);oeBake(l);
  let knee=oeJoint(l,0,-.219,0);
  box(knee,.201,.267,.217,pants,0,-.076,0,.081);
  box(knee,.205,.073,.221,0x385364,0,-.145,0,.033);
  box(knee,.172,.084,.167,cream,0,-.2,0,.035);
  oeBake(knee);
  let foot=oeJoint(knee,0,-.229,.002);
  box(foot,.238,.166,.348,boss?0x49322d:cream,0,-.051,.054,.078);
  box(foot,.239,.069,.364,boss?ink:0xe6c69e,0,-.125,.055,.032);
  box(foot,.184,.078,.077,accent,0,-.047,-.108,.03);
  for(let j=0;j<2;j++)box(foot,.118,.020,.024,accent,0,.024-j*.008,.067+j*.044,.009);
  box(foot,.027,.055,.129,accent,side*.111,-.053,.025,.013).rotation.x=-.29;
  oeBake(foot);legs.push(l);knees.push(knee);boots.push(foot);
 }
 // Adult proportions: longer legs, tailored shoulders and a restrained head size.
 trunk.position.y=.87;trunk.scale.set(1.13,1.2,1.08);head.position.y=.84;head.scale.set(.68,.58,.7);
 for(const l of legs){l.position.y=.92;l.scale.y=1.29;}
 const seat=hero?chair(obj,0,-.047,0,accent):null;
 if(seat){oeBake(seat);seat.visible=false}
 const shade=shadow(obj,0,.025,.463,.304,.19);if(shade)shade.position.y=.084;
 obj.userData={body,trunk,head,arms,legs,kind,chair:seat,eyeJoint,knees,boots,elbows,prop,hero,roleIndex};
 dynamic.add(obj);
 return obj;
}
function animatePerson(obj,steps,moving,angle,dashing=false,hide=false,phoneActive=phoneLeft>0){
 const {body,trunk,head,arms,legs,kind,chair:seat,eyeJoint,knees,boots,elbows,prop,hero,roleIndex}=obj.userData;
 const t=worldTime,menu=mode==='menu'&&hero,call=hero&&!menu&&phoneActive&&!hide&&!dashing;
 const jog=moving&&!dashing&&!hide,phase=steps*(hero?1:.89),sway=Math.sin(phase),breath=Math.sin(t*2.38),bounce=jog?.056*Math.abs(sway):.004*breath;
 const blink=(t+roleIndex*.73+(hero?0:1.14))%4.83;
 eyeJoint.scale.y=blink>4.63?Math.max(.05,Math.abs(blink-4.728)*10):1;
 obj.rotation.y=angle;
 body.position.set(jog?.028*Math.cos(phase):0,bounce,0);
 body.scale.setScalar(hide?.75:1);
 trunk.rotation.set(hide?.65:dashing?-.23:jog?.209:menu?-.021+.017*breath:0,jog?-.138*sway:menu?-.133:0,dashing?.127:jog?-.052*sway:menu?.022*Math.cos(t*1.52):0);
 head.rotation.set(menu?-.149+.025*breath:hide?-.179:dashing?.122:jog?-.264-.028*Math.cos(phase*2):-.093,menu?.162+.094*Math.sin(t*1.17):jog?.089*sway:0,call?-.145:menu?-.07+.036*Math.cos(t*1.52):.025*breath);
 if(prop)prop.visible=call;
 if(seat){seat.visible=dashing&&!hide;seat.rotation.y=dashing?.22*Math.sin(t*12):0}
 for(let j=0;j<2;j++){
  let side=j?1:-1,wave=Math.sin(phase+j*Math.PI),swing=jog?wave:0;
  let thigh=hide?-1.31:dashing?-1.44+(j?.13:-.07):jog?.72*swing-.16:menu?side*.099:0;
  let bend=hide?2.01:dashing?.52+(j?.21:0):jog?.119+Math.max(0,Math.cos(phase+j*Math.PI))*.93:.047;
  legs[j].rotation.set(thigh,side*.079,side*(hide?.44:dashing?.16:menu?.074:.041));
  knees[j].rotation.x=bend;
  boots[j].rotation.x=hide?-.37:dashing?.25:jog?-.31*thigh-.43*bend:-thigh-bend;
  let held=call&&j===1,files=!hero&&j===0,rest=menu&&j===0;
  arms[j].rotation.set(held?-.26:files?-.18:hide?-.93:dashing?-.63:jog?-.81*swing:rest?.087:-.021+side*.052*breath,0,held?1.15:side*(rest?.26:hide?.21:dashing?.72:jog?.22:.122));
  elbows[j].rotation.set(held?-.25:files?-.57:hide?-.85:dashing?-.57:jog?-.688:rest?-.81:-.195,0,held?1.77:0);
 }
}
function makeStamp(x,z,index,label){let p=new T.Group();p.position.set(x,0,z);dynamic.add(p);let ring=new T.Mesh(new T.TorusGeometry(.38,.025,6,32),new T.MeshBasicMaterial({color:0xffbf62,transparent:true,opacity:.75}));ring.rotation.x=-Math.PI/2;ring.position.y=.16;p.add(ring);let glow=new T.Mesh(new T.CircleGeometry(.49,32),new T.MeshBasicMaterial({color:0xffd79a,transparent:true,opacity:.25,depthWrite:false}));glow.rotation.x=-Math.PI/2;glow.position.y=.12;p.add(glow);let sheet=new T.Group();sheet.position.y=.9;sheet.rotation.y=.35;sheet.rotation.x=-.1;p.add(sheet);box(sheet,.55,.74,.055,0xfff1ce,0,0,0,.045);box(sheet,.25,.07,.065,0xf29958,0,.31,.01,.02);for(let k=0;k<3;k++)box(sheet,.34-k*.04,.025,.012,0x97b09a,-k*.01,.13-k*.105,.035,.008);let stamp=mesh(new T.TorusGeometry(.08,.018,5,16),mat(0xe57a55),sheet,.1,-.23,.038);const lab=billboard(`${index+1} · ${label}`,'#7c5735','#fff0c6',1.65,.32);lab.position.set(0,1.66,0);p.add(lab);return{x,z,index,label,obj:p,sheet,ring,got:false}}
function resetScene(){disposeUnique(fx);fx.clear();disposeUnique(dynamic);dynamic.clear();particles=[];invitations=[];makeRoom();const spec=levels[level];stamps=spec.stamps.map(([x,z,label],i)=>makeStamp(x,z,i,label));let object=makePerson();player={x:spec.start[0],z:spec.start[1],obj:object,angle:Math.PI/2,hp:3,steps:0,distance:0,hits:0,alarms:0};object.position.set(player.x,0,player.z);enemies=spec.enemies.map(([x,z,kind],i)=>{let obj=makePerson(kind?'colleague':'boss');obj.position.set(x,0,z);let cone=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({color:0xe4a25a,transparent:true,opacity:.115,depthWrite:false,side:T.DoubleSide}));fx.add(cone);return{x,z,kind,obj,cone,angle:0,route:i,routeStep:0,path:[],pathTimer:0,alert:false,meter:0,unseen:0,stun:0,steps:0,range:kind?4.4:5.3,speed:kind?2.65:2.95,lastKnown:{x,z}}});
 dashCD=dashLeft=phoneCD=phoneLeft=invulnerable=0;hiding=null;hideLeft=0;keys={};if(stick){stick.x=0;stick.y=0;stick.id=null;$('joyknob').style.transform=''}lastMove.set(1,0,0);toastTimer=0;$('toast').classList.remove('visible');$('danger').classList.remove('visible');$('phoneAura').classList.remove('visible');$('interaction').classList.remove('visible');remaining=spec.duration;playTime=0;inviteClock=spec.invite;accumulator=0;refreshHUD();
}
function isBlocked(x,z,r=.24){if(x<-11.65+r||x>11.65-r||z<-7.6+r||z>7.6-r)return true;return solids.some(b=>{let nx=clamp(x,b.x-b.w/2,b.x+b.w/2),nz=clamp(z,b.z-b.d/2,b.z+b.d/2);return(x-nx)**2+(z-nz)**2<r*r})}
function lineClear(x,z,tx,tz){let d=Math.hypot(tx-x,tz-z),steps=Math.ceil(d/.2);for(let i=1;i<steps;i++){let k=i/steps;if(solids.some(b=>Math.abs(x+(tx-x)*k-b.x)<b.w/2&&Math.abs(z+(tz-z)*k-b.z)<b.d/2))return false}return true}
function moveEntity(e,dx,dz,r=.25){const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12));let moved=false;for(let i=0;i<n;i++){if(!isBlocked(e.x+dx/n,e.z,r)){e.x+=dx/n;moved=true}if(!isBlocked(e.x,e.z+dz/n,r)){e.z+=dz/n;moved=true}}return moved}
const CELL=.5,NX=47,NZ=31;
let navGrid=null;
function rebuildNav(){navGrid=new Uint8Array(NX*NZ);for(let iz=0;iz<NZ;iz++)for(let ix=0;ix<NX;ix++)navGrid[iz*NX+ix]=isBlocked(-11.5+ix*CELL,-7.5+iz*CELL,.27)?1:0}
function findPath(x,z,tx,tz){const cell=(a,offset,max)=>clamp(Math.round((a+offset)/CELL),0,max-1);let sx=cell(x,11.5,NX),sz=cell(z,7.5,NZ),ex=cell(tx,11.5,NX),ez=cell(tz,7.5,NZ);let start=sz*NX+sx,end=ez*NX+ex;if(navGrid[end]){let found=false;for(let d=1;d<5&&!found;d++)for(let dz=-d;dz<=d&&!found;dz++)for(let dx=-d;dx<=d;dx++){let nx=ex+dx,nz=ez+dz;if(nx>=0&&nx<NX&&nz>=0&&nz<NZ&&!navGrid[nz*NX+nx]){end=nz*NX+nx;found=true;break}}}
 const prev=new Int16Array(NX*NZ);prev.fill(-1);const queue=new Int16Array(NX*NZ);prev[start]=start;queue[0]=start;let head=0,tail=1;while(head<tail){const cur=queue[head++];if(cur===end)break;const ix=cur%NX,iz=(cur/NX)|0;for(const[dx,dz]of[[0,1],[1,0],[0,-1],[-1,0]]){let nx=ix+dx,nz=iz+dz;if(nx<0||nx>=NX||nz<0||nz>=NZ)continue;let next=nz*NX+nx;if(prev[next]>=0||navGrid[next])continue;prev[next]=cur;queue[tail++]=next}}
 if(prev[end]<0)return[];let path=[],at=end;for(let n=0;at!==start&&n<1500;n++){path.push({x:-11.5+(at%NX)*CELL,z:-7.5+Math.floor(at/NX)*CELL});at=prev[at]}return path.reverse()}
function playSound(id){window.SFX?.play(id)}
function setSoundMode(name){window.SFX?.mode(name)}
function showToast(s,style=''){const el=$('toast');el.textContent=s;el.className='toast visible '+style;toastTimer=2.4}
function setMode(next){mode=next;$('menu').classList.toggle('hidden',next!=='menu');$('hud').classList.toggle('hidden',!['playing','countdown','pause'].includes(next));$('controls').classList.toggle('hidden',!['playing','countdown','pause'].includes(next));$('pause').classList.toggle('hidden',next!=='pause');$('results').classList.toggle('hidden',next!=='result');$('mobile').classList.toggle('hidden',!['playing','countdown'].includes(next));$('stage').dataset.mode=next;}
function startGame(){if(coop?.start())return;window.SFX?.unlock();window.SFX?.setEnabled(saved.sound);resetScene();rebuildNav();count=3;countNum=-1;setMode('countdown');setSoundMode('play');$('levelIntro').textContent=`0${level+1} / ${levels[level].name}`;$('hint').textContent=levels[level].tip;$('hint').classList.add('visible');$('countOverlay').classList.remove('hidden');playSound('start');}
function refreshHUD(){if(!player)return;$('levelName').textContent=levels[level].name;$('levelNo').textContent=`第 ${level+1} / 3 关`;$('seconds').textContent=String(Math.ceil(remaining)).padStart(2,'0');$('timeBox').classList.toggle('urgent',remaining<=10);$('clockTime').textContent=`17:59:${String(Math.floor(60-remaining)).padStart(2,'0')}`;$('hearts').innerHTML=[0,1,2].map(i=>`<span class="${i<player.hp?'':'empty'}">♥</span>`).join('');let got=stamps.filter(s=>s.got).length;$('stampCount').textContent=got;$('goals').innerHTML=stamps.map(s=>`<div class="goal ${s.got?'done':''}"><span class="goalcheck">${s.got?'✓':s.index+1}</span><span>${s.label}</span><small>${s.got?'已签收':'待收集'}</small></div>`).join('');$('objectives').classList.toggle('all',got===3);$('goalTitle').textContent=got===3?'电梯已开放，快撤！':'收工三张签字条';let pct=1-dashCD/profiles[role].cool;$('dashFill').style.transform=`scaleX(${clamp(pct,0,1)})`;$('dashState').textContent=dashCD>.05?`${dashCD.toFixed(1)}s`:'就绪';$('dashBtn').classList.toggle('ready',dashCD<=.05);$('phoneState').textContent=phoneCD>.1?`${Math.ceil(phoneCD)}s`:'就绪';$('phoneBtn').classList.toggle('ready',phoneCD<=.1);$('phoneBtn').classList.toggle('active',phoneLeft>0);$('hideState').textContent=hiding?`${hideLeft.toFixed(1)}s`:'靠近工位';$('hideBtn').classList.toggle('active',!!hiding);$('soundBtn').classList.toggle('muted',!saved.sound);$('soundBtn').ariaLabel=saved.sound?'关闭声音':'开启声音';$('mobilePhoneLabel').textContent=phoneCD>.1?Math.ceil(phoneCD)+' 秒':'电话';$('mobileHideLabel').textContent=hiding?'出来':'躲藏';$('mobileDashLabel').textContent=dashCD>.05?dashCD.toFixed(1)+' 秒':'漂移 ↗';$('mobilePhone').disabled=phoneCD>.1||!!hiding;$('mobileDash').disabled=dashCD>.05||!!hiding;}
function dash(){if(coop?.action('dash'))return;if(mode!=='playing'||dashCD>0||hiding)return;dashLeft=profiles[role].duration;dashCD=profiles[role].cool;phoneLeft=0;playSound('dash');spark(player.x,player.z,0xffdc99,9);}
function nearbyDesk(){let best=null,bd=Infinity;for(const d of desks){let nx=clamp(player.x,d.x-d.w/2,d.x+d.w/2),nz=clamp(player.z,d.z-d.d/2,d.z+d.d/2),dist=Math.hypot(player.x-nx,player.z-nz);if(dist<.9&&dist<bd){bd=dist;best=d}}return best}
function leaveHide(){if(!hiding)return;player.x=hiding.exit.x;player.z=hiding.exit.z;hiding=null;hideLeft=0;player.obj.traverse(o=>{if(o.isMesh&&o.material.opacity!==undefined){/* meshes keep original materials */}});playSound('hide');}
function hide(){if(coop?.action('hide'))return;if(mode!=='playing')return;if(hiding){leaveHide();return}let d=nearbyDesk();if(!d){showToast('靠近桌子，再按 E 躲进去');return}hiding={desk:d,exit:{x:player.x,z:player.z}};hideLeft=profiles[role].hide;player.x=d.x;player.z=d.z+.1;phoneLeft=0;dashLeft=0;playSound('hide');showToast('嘘……老板看不见你了。移动 / E 可出来','calm');}
function phone(){if(coop?.action('phone'))return;if(mode!=='playing'||phoneCD>0||hiding)return;phoneCD=12;phoneLeft=3.4;dashLeft=0;playSound('phone');showToast('“喂？客户吗？”　保持慢走，老板暂时放过你。','calm');}
function spark(x,z,color,n=10){for(let j=0;j<n;j++){let obj=mesh(new T.BoxGeometry(.075,.075,.075),new T.MeshBasicMaterial({color}),fx,x,.45,z,false);particles.push({obj,vx:rand(-2.2,2.2),vz:rand(-2.2,2.2),vy:rand(1,3),life:rand(.3,.8),ttl:.8})}}
function addInvite(){const p={x:player.x,z:player.z},group=new T.Group();group.position.set(p.x,.095,p.z);fx.add(group);let disc=new T.Mesh(new T.CircleGeometry(1.45,48),new T.MeshBasicMaterial({color:0xf49b57,transparent:true,opacity:.08,depthWrite:false,side:T.DoubleSide}));disc.rotation.x=-Math.PI/2;group.add(disc);let ring=new T.Mesh(new T.RingGeometry(1.42,1.47,48),new T.MeshBasicMaterial({color:0xf2a055,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;group.add(ring);let label=billboard('会议邀请 · 快离开！','#935535','#fff0d3',2.6,.38);label.position.y=.5;group.add(label);invitations.push({...p,obj:group,disc,ring,life:3.2,active:false,hit:false,label});showToast('有人发起了临时会议，离开橙色圈！','warn');playSound('invite')}
function takeHit(reason='boss'){if(invulnerable>0||mode!=='playing')return;player.hp--;player.hits++;invulnerable=2.8;remaining=Math.max(0,remaining-4);slowShake=.3;dashLeft=phoneLeft=0;spark(player.x,player.z,0xff8f64,18);enemies.forEach(e=>{if(Math.hypot(e.x-player.x,e.z-player.z)<2)e.stun=2.3});playSound('hit');showToast(reason==='invite'?'被拉进会议了！精力 -1，时间 -4 秒':'被塞了新需求！精力 -1，时间 -4 秒','warn');refreshHUD();if(player.hp<=0)finish(false,'caught');}
function updateCone(e){let positions=[],r=e.alert?3.7:e.range,half=e.alert?1.25:.85;for(let i=0;i<28;i++){let a=e.angle-half+i/28*half*2,b=e.angle-half+(i+1)/28*half*2;const len=angle=>{for(let d=.1;d<r;d+=.18)if(!lineClear(e.x,e.z,e.x+Math.sin(angle)*d,e.z+Math.cos(angle)*d))return d;return r};let la=len(a),lb=len(b);positions.push(e.x,.094,e.z,e.x+Math.sin(a)*la,.094,e.z+Math.cos(a)*la,e.x+Math.sin(b)*lb,.094,e.z+Math.cos(b)*lb)}e.cone.geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));e.cone.geometry.computeBoundingSphere();e.cone.material.color.setHex(e.alert?0xf18065:0xdba559);e.cone.material.opacity=e.stun>0?.025:e.alert?.18:.095;}
function updateEnemy(e,dt){if(e.stun>0){e.stun-=dt;e.alert=false;e.meter=0;return}const d=Math.hypot(player.x-e.x,player.z-e.z),angle=Math.atan2(player.x-e.x,player.z-e.z);let diff=Math.atan2(Math.sin(angle-e.angle),Math.cos(angle-e.angle));const sees=!hiding&&phoneLeft<=0&&d<e.range&&(Math.abs(diff)<.96||d<1.25)&&lineClear(e.x,e.z,player.x,player.z);
 if(sees){e.meter=clamp(e.meter+dt*2.3,0,1);e.unseen=0;e.lastKnown={x:player.x,z:player.z};if(e.meter>=1&&!e.alert){e.alert=true;player.alarms++;playSound('alert');showToast(e.kind?'同事想找你聊个需求！':'老板发现你了！借工位绕开他。','warn');}}
 else{e.meter=Math.max(0,e.meter-dt*.55);e.unseen+=dt;if(e.alert&&e.unseen>(hiding?.75:2.6)){e.alert=false;e.pathTimer=0;showToast('甩掉了！继续你的下班计划。','calm')}}
 let route=levels[level].routes[e.route],dest=e.alert?e.lastKnown:route[e.routeStep%route.length];if(!e.alert)dest={x:dest[0],z:dest[1]};if(!e.alert&&Math.hypot(dest.x-e.x,dest.z-e.z)<.6){e.routeStep++;let a=route[e.routeStep%route.length];dest={x:a[0],z:a[1]};e.pathTimer=0}
 e.pathTimer-=dt;if(e.pathTimer<=0){e.path=findPath(e.x,e.z,dest.x,dest.z);e.pathTimer=e.alert?.35:1.4}
 let step=e.path[0];while(step&&Math.hypot(step.x-e.x,step.z-e.z)<.17){e.path.shift();step=e.path[0]}
 if(!step&&Math.hypot(dest.x-e.x,dest.z-e.z)>.23&&lineClear(e.x,e.z,dest.x,dest.z)&&!isBlocked(dest.x,dest.z,.25))step=dest;
 if(step){let dx=step.x-e.x,dz=step.z-e.z,len=Math.hypot(dx,dz),speed=e.speed*(e.alert?1:.58)*(level===2?1.05:1);if(len>.04){moveEntity(e,dx/len*speed*dt,dz/len*speed*dt,.25);let a=Math.atan2(dx,dz),delta=Math.atan2(Math.sin(a-e.angle),Math.cos(a-e.angle));e.angle+=delta*Math.min(1,dt*9);e.steps+=dt*speed*4}}
 e.obj.position.set(e.x,0,e.z);animatePerson(e.obj,e.steps,!!step,e.angle);if(!hiding&&phoneLeft<=0&&d<.62&&invulnerable<=0&&lineClear(e.x,e.z,player.x,player.z))takeHit();}
function updateParticles(dt){
 for(let i=particles.length-1;i>=0;i--){let p=particles[i];p.life-=dt;p.obj.position.x+=p.vx*dt;p.obj.position.z+=p.vz*dt;p.obj.position.y+=p.vy*dt;p.vy-=7*dt;p.obj.rotation.x+=dt*4;p.obj.rotation.y+=dt*6;p.obj.scale.setScalar(Math.max(.01,p.life/.65));if(p.life<=0){fx.remove(p.obj);p.obj.geometry.dispose();p.obj.material.dispose();particles.splice(i,1)}}
}
function update(dt){worldTime+=dt;if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('toast').classList.remove('visible')}
 if(coop?.running){updateCoop(dt);return}
 if(mode==='menu'){if(player){player.obj.position.set(-2.2,0,5.8);player.obj.rotation.y=Math.sin(worldTime*.22)*.12+.35;animatePerson(player.obj,worldTime*.8,false,player.obj.rotation.y)}for(const s of stamps)s.obj.visible=false;if(tag)tag.label.visible=false;return}
 if(mode==='pause')return;
 if(mode==='result'){updateParticles(dt);return}
 if(mode==='countdown'){count-=dt;let n=Math.ceil(count);if(n!==countNum){countNum=n;$('countNumber').textContent=n>0?n:'溜！';$('countCircle').classList.remove('pop');void $('countCircle').offsetWidth;$('countCircle').classList.add('pop');if(n>0)playSound('tick')}if(count<=-.45){$('countOverlay').classList.add('hidden');setMode('playing');showToast('开始行动！三张签字条都在发光。');playTime=0;}return}
 if(mode!=='playing')return;
 playTime+=dt;remaining=Math.max(0,remaining-dt);dashCD=Math.max(0,dashCD-dt);dashLeft=Math.max(0,dashLeft-dt);phoneCD=Math.max(0,phoneCD-dt);phoneLeft=Math.max(0,phoneLeft-dt);invulnerable=Math.max(0,invulnerable-dt);slowShake=Math.max(0,slowShake-dt);
 let sx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)+stick.x,sy=(keys.w||keys.arrowup?1:0)-(keys.s||keys.arrowdown?1:0)-stick.y;let magnitude=Math.hypot(sx,sy);if(magnitude>.08){if(hiding)leaveHide();sx/=Math.max(1,magnitude);sy/=Math.max(1,magnitude);lastMove.copy(right).multiplyScalar(sx).addScaledVector(up,sy).normalize()}
 if(hiding){hideLeft-=dt;if(hideLeft<=0){leaveHide();showToast('躲藏时间到了，快换个工位。')}}
 else if(magnitude>.08||dashLeft>0){let speed=profiles[role].speed*(dashLeft>0?2.8:phoneLeft>0?.48:1);let vx=lastMove.x*speed*dt,vz=lastMove.z*speed*dt;let oldX=player.x,oldZ=player.z;moveEntity(player,vx,vz,.24);let moved=Math.hypot(player.x-oldX,player.z-oldZ);player.distance+=moved;player.steps+=moved*4.2;let a=Math.atan2(lastMove.x,lastMove.z),delta=Math.atan2(Math.sin(a-player.angle),Math.cos(a-player.angle));player.angle+=delta*Math.min(1,dt*16);if(dashLeft>0&&Math.random()<.55)spark(player.x,player.z,0xffdf9b,1)}
 player.obj.position.set(player.x,0,player.z);player.obj.visible=invulnerable<=0||Math.floor(worldTime*12)%2===0;animatePerson(player.obj,player.steps,magnitude>.08,player.angle,dashLeft>0,!!hiding);
 if(hiding){player.obj.position.y=-.18}
 for(const s of stamps){if(s.got)continue;s.sheet.position.y=.96+Math.sin(worldTime*2.5+s.index)*.12;s.sheet.rotation.y+=dt*.65;s.ring.scale.setScalar(1+Math.sin(worldTime*3)*.06);if(!hiding&&Math.hypot(player.x-s.x,player.z-s.z)<.75){s.got=true;dynamic.remove(s.obj);disposeUnique(s.obj);spark(s.x,s.z,0xffc45c,22);showToast(`${s.label} ✓　老板又少了一个留你的理由。`);playSound('pickup');refreshHUD();if(stamps.every(s=>s.got)){playSound('open');showToast('签字全齐！右后方的电梯门开了！','calm');tag.label.material.map.dispose();tag.label.material.map=textTexture('电梯开放 · 快撤！',{color:'#fff1bd',bg:'#397c65',size:31,w:512,h:96});}}}
 const all=stamps.every(s=>s.got);tag.open=lerp(tag.open,all?1:0,Math.min(1,dt*4));tag.dl.position.x=-.57-tag.open*.92;tag.dr.position.x=.57+tag.open*.92;
 if(all&&Math.hypot(player.x-10.3,player.z+7.0)<.92){finish(true);return}
 for(const e of enemies)updateEnemy(e,dt);
 if(levels[level].invite>0){inviteClock-=dt;if(inviteClock<=0&&!hiding){addInvite();inviteClock=levels[level].invite}}
 for(let i=invitations.length-1;i>=0;i--){let inv=invitations[i];inv.life-=dt;inv.disc.material.opacity=inv.life>1.4?.06+(3.2-inv.life)*.08:.4;inv.ring.material.opacity=.6+Math.sin(worldTime*10)*.25;inv.obj.scale.setScalar(inv.life>1.4?1:.98+Math.sin(worldTime*16)*.035);if(inv.life<=1.4&&!inv.active){inv.active=true;inv.disc.material.color.setHex(0xe97054);inv.label.material.map.dispose();inv.label.material.map=textTexture('正在开会……',{color:'#fff6d9',bg:'#c47552',size:32,w:512,h:96});}if(inv.active&&!inv.hit&&!hiding&&Math.hypot(inv.x-player.x,inv.z-player.z)<1.45){inv.hit=true;takeHit('invite')}if(inv.life<=0){fx.remove(inv.obj);disposeUnique(inv.obj);invitations.splice(i,1)}}
 updateParticles(dt);
 const danger=enemies.some(e=>e.alert);$('danger').classList.toggle('visible',danger);$('phoneAura').classList.toggle('visible',phoneLeft>0);setSoundMode(danger?'danger':'play');
 hudClock+=dt;if(hudClock>.10){refreshHUD();enemies.forEach(updateCone);hudClock=0;const nd=nearbyDesk();$('interaction').classList.toggle('visible',!!nd&&!hiding);$('interaction').textContent='E  躲到桌下';if(playTime>7)$('hint').classList.remove('visible');const objective=stamps.find(s=>!s.got);$('navTitle').textContent=objective?`下一份${objective.label}`:'冲向下班电梯';const ox=objective?objective.x:10.3,oz=objective?objective.z:-7,dx=ox-player.x,dz=oz-player.z,dist=Math.hypot(dx,dz);$('navDistance').textContent=`${Math.round(dist*4)} 米`;const arrowX=portraitView?.307*dx-.952*dz:.852*dx-.524*dz,arrowUp=portraitView?-.952*dx-.307*dz:-.524*dx-.852*dz;$('navArrow').style.transform=`rotate(${Math.atan2(arrowX,arrowUp)}rad)`}
 if(remaining<=0)finish(false,'time');
}
function finish(win,reason=''){if(mode!=='playing')return;lastResult={win,reason,time:remaining,elapsed:playTime,stamps:stamps.filter(s=>s.got).length,hits:player.hits,alarms:player.alarms,level,role,distance:player.distance};setMode('result');toastTimer=0;$('toast').classList.remove('visible');$('danger').classList.remove('visible');$('phoneAura').classList.remove('visible');$('hint').classList.remove('visible');$('interaction').classList.remove('visible');const clean=player.hits===0;let rank=win?(clean&&remaining>=40?'S':clean?'A':'B'):'C';lastResult.rank=rank;
 $('resultStamp').textContent=win?'下班认证':'加班鉴定';$('grade').textContent=rank;$('resultTitle').textContent=win?(level===2?'本周，圆满开溜！':'今天，准点开溜！'):(reason==='time'?'下班铃，先走一步。':'被老板截胡了！');$('resultSub').textContent=win?(clean?'电脑一合，快乐就来了。老板连你的衣角都没碰到。':'签字到手，有惊无险。电梯门关上的那一刻，世界都安静了。'):(reason==='time'?'还差最后一段路。记得用漂移穿过长走廊。':'三份新需求耗尽了精力。用桌子挡视线，假装接电话也很管用。');$('statTime').textContent=win?`${remaining.toFixed(1)} 秒`:`${lastResult.stamps} / 3`;$('statTimeLabel').textContent=win?'提前撤离':'签字进度';$('statHits').textContent=`${player.hits} 次`;$('statDistance').textContent=`${Math.round(player.distance*4)} 米`;$('reportLine').textContent=win?(rank==='S'?'“此人下班时的执行力，建议全公司学习。”':'“走之前，他甚至贴心地按住了关门键。”'):'“建议把奔跑的热情，合理分配到明天。”';$('reportAuthor').textContent=win?'—— 电梯目击者':'—— 老板的加班评语';
 $('nextBtn').textContent=win&&level<2?'下一关，继续溜 →':'再来一次 ↻';$('results').classList.toggle('failed',!win);$('resultTicket').textContent=`NO. ${String(saved.wins+1).padStart(4,'0')}  /  ${profiles[role].name}`;
 if(win){saved.wins++;if(level<2)saved.unlocked=Math.max(saved.unlocked,level+1);let prev=saved.bests[level];if(prev===null||prev===undefined||playTime<prev)saved.bests[level]=Math.round(playTime*10)/10;save();$('personalBest').textContent=`本关最佳 ${saved.bests[level]} 秒 · 已累计开溜 ${saved.wins} 次`;setSoundMode('win');playSound('win');for(let i=0;i<6;i++)spark(player.x+rand(-1.5,1.5),player.z+rand(-1,1),[0xffcf75,0x87c6a3,0xf3a38c][i%3],12)}else{$('personalBest').textContent='已解锁关卡与最佳战绩已保留 · 换条路线再试';setSoundMode('lose');playSound('lose')}
 updateMenu();
}
function pause(){if(coop?.running){clearCoopInput();coop.open();return}if(mode==='playing'){setMode('pause');keys={};stick.x=stick.y=0;setSoundMode('pause')}}
function resume(){if(mode==='pause'){setMode('playing');setSoundMode('play');last=performance.now()}}
function goMenu(){if(coop?.inRoom){coop.leave();return}coopSceneReady=false;coopActors.clear();coopInvitations.clear();coopLastPhase='';coopLastSnapshot=null;$('coopHud')?.classList.add('hidden');setMode('menu');$('countOverlay').classList.add('hidden');$('danger').classList.remove('visible');$('phoneAura').classList.remove('visible');$('interaction').classList.remove('visible');$('hint').classList.remove('visible');resetScene();rebuildNav();setSoundMode('menu');updateMenu()}
function updateMenu(){document.querySelectorAll('[data-role]').forEach(el=>{el.classList.toggle('selected',+el.dataset.role===role);el.setAttribute('aria-pressed',+el.dataset.role===role)});document.querySelectorAll('[data-level]').forEach(el=>{let n=+el.dataset.level;el.disabled=n>saved.unlocked;el.classList.toggle('selected',n===level);el.innerHTML=`<span>0${n+1}</span> ${n>saved.unlocked?'🔒 ':''}${['试用期','新需求','周五夜'][n]}`;el.title=n>saved.unlocked?'通关前一关即可解锁':levels[n].name});$('bestNote').textContent=saved.bests[level]!=null?`本关最快 ${saved.bests[level]}s　·　已成功下班 ${saved.wins} 次`:'三关办公室逃生　·　最佳战绩自动保存';}
let portraitView=false,viewAspect=16/9,frameMs=16.7;
const followFocus=new T.Vector3(-9,.65,5.7);
function resize(){const r=$('stage').getBoundingClientRect();if(!r.width||!r.height)return;renderer.setSize(r.width,r.height,false);viewAspect=r.width/r.height;portraitView=viewAspect<.76;camera.aspect=viewAspect;camera.updateProjectionMatrix();const renderScale=renderer.getPixelRatio();composer.setSize(r.width,r.height);aaPass.material.uniforms.resolution.value.set(1/(r.width*renderScale),1/(r.height*renderScale));if(portraitView){right.set(.307,0,-.952);up.set(-.952,0,-.307)}else{right.set(.852,0,-.524);up.set(-.524,0,-.852)}}
function render(){
 requestAnimationFrame(render);let now=performance.now(),rawDelta=(now-last)/1000,delta=clamp(rawDelta,0,.08);last=now;frameMs=lerp(frameMs,rawDelta*1000,.04);accumulator+=delta;let loops=0;
 while(accumulator>=1/60&&loops<5){update(1/60);accumulator-=1/60;loops++}
 portraitPass.enabled=mode==='menu';
 if(mode==='menu'){
  const hero=new T.Vector3(-2.2,1.07,5.8),r=new T.Vector3(.852,0,-.524);
  target.copy(hero).addScaledVector(r,portraitView?0:-1.55);
  if(portraitView)target.y=1.15;
  camera.position.copy(target).add(new T.Vector3(4.5,2.55,7.3));
  camera.fov=portraitView?41:33;
  portraitPass.uniforms.focus.value=camera.position.distanceTo(hero);
 }else{
  const lead=mode==='playing'?lastMove.clone().multiplyScalar(.48):new T.Vector3();
  const desired=new T.Vector3(player.x,.72,player.z).add(lead);
  // Bring the stage toward the office interior at its edges, so exterior floor
  // does not take the same visual weight as the upcoming route.
  desired.x=clamp(desired.x,portraitView?-8.2:-5.4,portraitView?8.2:5.4);desired.z=clamp(desired.z,-4.7,3.4);
  followFocus.lerp(desired,1-Math.exp(-delta*7));target.copy(followFocus);
  camera.position.copy(target).add(portraitView?new T.Vector3(31,29,10):new T.Vector3(19,29,31));
  const halfHeight=portraitView?8.8:viewAspect<1.15?7.4:6.6;
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(halfHeight/camera.position.distanceTo(target)));
 }
 camera.up.set(0,1,0);camera.lookAt(target);camera.updateProjectionMatrix();
 if(slowShake>0){camera.position.x+=Math.sin(worldTime*100)*slowShake*.18;camera.position.y+=Math.cos(worldTime*85)*slowShake*.16}
 renderer.info.reset();renderer.shadowMap.needsUpdate=true;composer.render();
}
const stick={x:0,y:0,id:null,startX:0,startY:0};
function bind(){
 $('startBtn').onclick=()=>startGame();$('resumeBtn').onclick=resume;$('restartBtn').onclick=()=>startGame();$('pauseMenuBtn').onclick=goMenu;$('pauseBtn').onclick=pause;$('menuBtn').onclick=goMenu;$('nextBtn').onclick=()=>{if(coop?.inRoom){coop.open();return}if(lastResult?.win&&level<2)level++;startGame()};$('retryBtn').onclick=()=>{if(coop?.inRoom)coop.open();else startGame()};
 document.querySelectorAll('[data-role]').forEach(el=>el.onclick=()=>{role=+el.dataset.role;saved.role=role;save();window.SFX?.unlock();window.SFX?.setEnabled(saved.sound);playSound('tap');resetScene();updateMenu()});document.querySelectorAll('[data-level]').forEach(el=>el.onclick=()=>{let n=+el.dataset.level;if(n>saved.unlocked)return;level=n;resetScene();updateMenu();playSound('tap')});
 $('soundBtn').onclick=()=>{saved.sound=!saved.sound;window.SFX?.unlock();window.SFX?.setEnabled(saved.sound);save();refreshHUD()};
 $('helpBtn').onclick=()=>{$('help').classList.remove('hidden');if(mode==='playing')pause()};$('helpClose').onclick=()=>{$('help').classList.add('hidden')};$('fullBtn').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('stage').requestFullscreen()}catch{showToast('浏览器暂不支持全屏，放大窗口也能玩。')}};
 $('dashBtn').onclick=dash;$('hideBtn').onclick=hide;$('phoneBtn').onclick=phone;
 $('shareBtn').onclick=downloadReport;
 window.addEventListener('keydown',e=>{if(e.target.closest?.('input,textarea,select'))return;if(e.key==='Escape'&&!$('coopPanel').classList.contains('hidden')){$('coopPanel').classList.add('hidden');$('coopCloseBtn').click();return}if(!$('coopPanel').classList.contains('hidden'))return;let k=e.key.toLowerCase();if([' ','arrowup','arrowdown','arrowleft','arrowright','escape'].includes(k))e.preventDefault();if(k==='escape'){if(!$('help').classList.contains('hidden')){$('help').classList.add('hidden');return}if(mode==='playing')pause();else if(mode==='pause')resume();return}if(k===' '&&!e.repeat){if(mode==='menu'&&$('help').classList.contains('hidden')&&$('coopPanel').classList.contains('hidden'))startGame();else dash()}if(k==='enter'&&!e.repeat&&mode==='menu'&&$('help').classList.contains('hidden'))startGame();if(k==='e'&&!e.repeat)hide();if(k==='q'&&!e.repeat)phone();keys[k]=true;});window.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);window.addEventListener('blur',()=>{keys={};pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 const joy=$('joystick'),knob=$('joyknob');joy.addEventListener('pointerdown',e=>{e.preventDefault();joy.setPointerCapture(e.pointerId);stick.id=e.pointerId;const r=joy.getBoundingClientRect();stick.startX=r.left+r.width/2;stick.startY=r.top+r.height/2;moveStick(e)});joy.addEventListener('pointermove',e=>{if(stick.id===e.pointerId)moveStick(e)});const resetStick=e=>{if(stick.id===e.pointerId){stick.id=null;stick.x=stick.y=0;knob.style.transform='translate(0,0)'}};for(const name of['pointerup','pointercancel','lostpointercapture'])joy.addEventListener(name,resetStick);function moveStick(e){let dx=e.clientX-stick.startX,dy=e.clientY-stick.startY,len=Math.hypot(dx,dy),max=32;if(len>max){dx*=max/len;dy*=max/len}stick.x=dx/max;stick.y=dy/max;knob.style.transform=`translate(${dx}px,${dy}px)`}
 $('mobileDash').addEventListener('pointerdown',e=>{e.preventDefault();dash()});$('mobileHide').addEventListener('pointerdown',e=>{e.preventDefault();hide()});$('mobilePhone').addEventListener('pointerdown',e=>{e.preventDefault();phone()});
 window.addEventListener('resize',resize);new ResizeObserver(resize).observe($('stage'));document.addEventListener('fullscreenchange',resize);
}
async function downloadReport(){if(!lastResult)return;let data={win:lastResult.win,rank:lastResult.rank,role:lastResult.role,name:profiles[lastResult.role].name,level:lastResult.level,stage:levels[lastResult.level].tag,hits:lastResult.hits,elapsed:lastResult.elapsed,time:lastResult.time,distance:Math.round(lastResult.distance*4),stamps:lastResult.stamps,reason:lastResult.reason,title:lastResult.win?(lastResult.rank==='S'?'摸鱼大师':lastResult.rank==='A'?'准点行动派':'有惊无险'):(lastResult.reason==='caught'?(lastResult.stamps===3?'临门一脚':'明天换条路线'):(lastResult.stamps===3?'电梯差一点':'再跑快一点')),quote:lastResult.win?(lastResult.rank==='S'?'下班执行力拉满，建议全公司学习。':'下班前还记得帮大家按住电梯。'):lastResult.reason==='caught'?'老板的需求，比我的腿还快。':lastResult.stamps===3?'签字都拿齐了，明天一定跑更快。':'离准点下班又近了一步。'};let ticket;try{ticket=window.makeTicket(data)}catch(err){console.error('战报制作失败',err);showToast('战报暂时无法制作，重新打开页面再试试。','warn');return}const filename='准点开溜-第'+(data.level+1)+'关-'+data.rank+'级战报.png';ticket.toBlob(async blob=>{if(!blob){showToast('战报暂时无法保存，请再试一次。','warn');return}let file=new File([blob],filename,{type:'image/png'});if(navigator.canShare?.({files:[file]})&&/Android|iPhone|iPad/i.test(navigator.userAgent)){try{await navigator.share({files:[file],title:'我的准点开溜战报',text:'拒绝无效加班。今天准点下班。'});return}catch(err){if(err.name==='AbortError')return}}let href=URL.createObjectURL(blob),link=document.createElement('a');link.href=href;link.download=filename;link.style.display='none';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(href),10000);showToast('战报已保存，今天的下班值得纪念。','calm')},'image/png')}
// Online mode renders authoritative snapshots, keeping the original single
// player simulation separate. Visual interpolation never changes game state.
function clearCoopInput(){keys={};stick.x=stick.y=0;stick.id=null;$('joyknob').style.transform='';}
function coopInput(){
 let sx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)+stick.x;
 let sy=(keys.w||keys.arrowup?1:0)-(keys.s||keys.arrowdown?1:0)-stick.y;
 const len=Math.max(1,Math.hypot(sx,sy));sx/=len;sy/=len;
 const direction=right.clone().multiplyScalar(sx).addScaledVector(up,sy);
 if(direction.lengthSq()>.001)lastMove.copy(direction).normalize();
 return{x:direction.x,z:direction.z};
}
function prepareCoop(state,slot){
 const me=state.players.find(p=>p.slot===slot);if(!me)return;
 level=state.level;role=me.role;coopActors.clear();coopInvitations.clear();resetScene();rebuildNav();
 for(const member of state.players){
  const obj=member.slot===slot?player.obj:makePerson('player',member.role);
  obj.position.set(member.x,0,member.z);
  const color=member.slot===0?0xefcb7e:0x93d9e8;
  const ring=new T.Mesh(new T.RingGeometry(.43,.48,40),new T.MeshBasicMaterial({color,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.09;obj.add(ring);
  const label=new T.Sprite(new T.SpriteMaterial({map:textTexture(`${member.slot+1}P ${member.name}${member.slot===slot?' · 你':''}`,{color:member.slot===0?'#f2d39e':'#b2e5ee',bg:'#173238',size:48,w:512,h:128}),depthTest:false}));label.scale.set(2.2,.45,1);label.position.y=2.75+member.slot*.85;obj.add(label);
  coopActors.set(member.slot,{obj,target:member,label,ring});
 }
 followFocus.set(me.x,.72,me.z);coopSceneReady=true;coopLastPhase='';coopLastSnapshot=null;
 window.SFX?.unlock();window.SFX?.setEnabled(saved.sound);$('pause').classList.add('hidden');$('help').classList.add('hidden');
}
function receiveCoop(state,previous,slot){
 if(state.phase==='lobby'){
  if(coopSceneReady){coopSceneReady=false;coopActors.clear();coopInvitations.clear();setMode('menu');$('countOverlay').classList.add('hidden');$('danger').classList.remove('visible');$('phoneAura').classList.remove('visible');$('hint').classList.remove('visible');$('interaction').classList.remove('visible');$('coopHud').classList.add('hidden');role=saved.role;resetScene();rebuildNav();updateMenu();setSoundMode('menu');}
  coopLastPhase='lobby';coopLastSnapshot=state;return;
 }
 if(!coopSceneReady||level!==state.level||state.phase==='countdown'&&coopLastPhase!=='countdown'&&coopLastPhase!=='playing')prepareCoop(state,slot);
 const me=state.players.find(p=>p.slot===slot);if(!me)return;
 remaining=state.remaining;playTime=state.elapsed;Object.assign(player,{x:me.x,z:me.z,hp:me.hp,hits:me.hits,steps:me.steps,distance:me.distance,angle:me.angle,alarms:me.alarms});
 dashCD=me.dashCD;dashLeft=me.dashLeft;phoneCD=me.phoneCD;phoneLeft=me.phoneLeft;hideLeft=me.hideLeft;hiding=me.hiding?{online:true}:null;invulnerable=me.invulnerable;
 for(const member of state.players){const actor=coopActors.get(member.slot);if(actor)actor.target=member;}
 for(let i=0;i<state.enemies.length;i++){if(enemies[i])Object.assign(enemies[i],{...state.enemies[i],netTarget:state.enemies[i]});}
 let countGot=0;
 for(const record of state.stamps){const local=stamps[record.index];if(!local)continue;if(record.got)countGot++;if(record.got&&!local.got){local.obj.visible=false;spark(local.x,local.z,0xecc477,13);if(coopLastSnapshot?.phase==='playing'){playSound('pickup');showToast(`${record.label}已收齐 · 全队共享`,'calm');}}local.got=record.got;local.obj.visible=!record.got;}
 if(countGot===3&&coopLastSnapshot?.stamps?.some(s=>!s.got)){playSound('open');showToast('签字齐了！两个人都要进入电梯。','calm');}
 tag.label.visible=true;
 if(tag.netAll!==(countGot===3)){tag.netAll=countGot===3;tag.label.material.map.dispose();tag.label.material.map=textTexture(countGot===3?'电梯开放 · 等两人到齐':'收齐签字后开放',{color:'#fff1bd',bg:'#29493d',size:29,w:512,h:96});}
 const oldMe=coopLastSnapshot?.players?.find(p=>p.slot===slot);
 if(oldMe&&oldMe.hits<me.hits){playSound('hit');slowShake=.2;showToast('被塞了新需求！精力 -1，团队时间 -4 秒','warn');}
 if(oldMe&&oldMe.dashLeft<=0&&me.dashLeft>0){playSound('dash');spark(me.x,me.z,0xefce8c,8);}
 if(oldMe&&oldMe.phoneLeft<=0&&me.phoneLeft>0)playSound('phone');
 if(oldMe&&oldMe.hiding!==me.hiding)playSound('hide');
 if(state.phase==='countdown'){
  setMode('countdown');$('countOverlay').classList.remove('hidden');$('levelIntro').textContent=`双人协作 / ${levels[level].name}`;
  const n=Math.max(1,Math.ceil(state.countdown));if(countNum!==n){countNum=n;$('countNumber').textContent=n;playSound('tick');}
 }else if(state.phase==='playing'){
  if(coopLastPhase!=='playing'){$('countOverlay').classList.add('hidden');setMode('playing');showToast('搭档就位！签字共享，两人都要进电梯。');$('hint').textContent='共享签字，精力各自计算 · 两人都进电梯才算成功';$('hint').classList.add('visible');}
 }else if(state.phase==='result'&&coopLastPhase!=='result')showCoopResult(state);
 refreshHUD();$('goalTitle').textContent=countGot===3?'两位搭档都要进电梯':'合作收齐三张签字';
 $('coopHud').classList.toggle('hidden',state.phase==='result');
 const mate=state.players.find(p=>p.slot!==slot);
 if(mate)$('coopHud').textContent=`${state.room} · ${mate.name} ${mate.escaped?'已进电梯':mate.hiding?'躲藏中':`${'♥'.repeat(Math.max(0,mate.hp))} · ${Math.round(Math.hypot(mate.x-me.x,mate.z-me.z)*4)}米`}${me.escaped?' · 等搭档撤离':''}`;
 coopLastPhase=state.phase;coopLastSnapshot=state;
}
function updateCoop(dt){
 coop.tick();if(!coopSceneReady||!coopLastSnapshot)return;const state=coopLastSnapshot,alpha=1-Math.exp(-dt*18);
 for(const actor of coopActors.values()){
  const p=actor.target,desired=new T.Vector3(p.x,p.hiding?-.18:0,p.z),old=actor.obj.position.clone();
  if(old.distanceTo(desired)>2.5)actor.obj.position.copy(desired);else actor.obj.position.lerp(desired,alpha);
  const da=Math.atan2(Math.sin(p.angle-actor.obj.rotation.y),Math.cos(p.angle-actor.obj.rotation.y));
  animatePerson(actor.obj,p.steps,old.distanceTo(desired)>.025&&!p.escaped,actor.obj.rotation.y+da*alpha,p.dashLeft>0,p.hiding,p.phoneLeft>0);
  actor.obj.visible=p.invulnerable<=0||Math.floor(worldTime*12)%2===0;actor.label.visible=true;actor.ring.material.opacity=p.escaped?.25:.8;
 }
 for(const e of enemies){if(!e.netTarget)continue;const p=e.netTarget,delta=Math.atan2(Math.sin(p.angle-e.obj.rotation.y),Math.cos(p.angle-e.obj.rotation.y));e.obj.position.lerp(new T.Vector3(p.x,0,p.z),alpha);animatePerson(e.obj,p.steps,p.stun<=0,e.obj.rotation.y+delta*alpha);updateCone(e);}
 for(const s of stamps){if(s.got)continue;s.sheet.position.y=.96+Math.sin(worldTime*2.5+s.index)*.12;s.sheet.rotation.y+=dt*.65;s.ring.scale.setScalar(1+Math.sin(worldTime*3)*.06);}
 const all=state.stamps.every(s=>s.got);tag.open=lerp(tag.open,all?1:0,1-Math.exp(-dt*4));tag.dl.position.x=-.57-tag.open*.92;tag.dr.position.x=.57+tag.open*.92;
 const seen=new Set();
 for(const invitation of state.invitations||[]){
  seen.add(invitation.id);let visual=coopInvitations.get(invitation.id);
  if(!visual){const obj=new T.Group(),disc=new T.Mesh(new T.CircleGeometry(1.45,40),new T.MeshBasicMaterial({color:0xe9a05f,transparent:true,opacity:.2,depthWrite:false,side:T.DoubleSide})),ring=new T.Mesh(new T.RingGeometry(1.41,1.47,40),new T.MeshBasicMaterial({color:0xedb97a,transparent:true,opacity:.8,side:T.DoubleSide}));disc.rotation.x=ring.rotation.x=-Math.PI/2;obj.position.set(invitation.x,.1,invitation.z);obj.add(disc,ring);fx.add(obj);visual={obj,disc,ring};coopInvitations.set(invitation.id,visual);}
  visual.disc.material.color.setHex(invitation.active?0xec775b:0xe9a05f);visual.disc.material.opacity=invitation.active?.4:.13;visual.ring.material.opacity=.65+Math.sin(worldTime*9)*.2;
 }
 for(const[id,v]of coopInvitations)if(!seen.has(id)){fx.remove(v.obj);disposeUnique(v.obj);coopInvitations.delete(id);}
 updateParticles(dt);slowShake=Math.max(0,slowShake-dt);
 if(state.phase!=='playing')return;
 const danger=state.enemies.some(e=>e.alert);$('danger').classList.toggle('visible',danger);$('phoneAura').classList.toggle('visible',phoneLeft>0);setSoundMode(danger?'danger':'play');
 const me=state.players.find(p=>p.slot===coop.slot),objective=state.stamps.find(s=>!s.got),dx=(objective?.x??10.3)-player.x,dz=(objective?.z??-7)-player.z;
 $('navTitle').textContent=me?.escaped?'你已撤离，等待搭档':objective?`下一份${objective.label}`:'一起进入下班电梯';$('navDistance').textContent=me?.escaped?'搭档抵达后自动结算':`${Math.round(Math.hypot(dx,dz)*4)} 米`;
 $('navArrow').style.transform=`rotate(${Math.atan2(right.x*dx+right.z*dz,up.x*dx+up.z*dz)}rad)`;
 $('interaction').classList.toggle('visible',!!nearbyDesk()&&!hiding&&!me?.escaped);$('interaction').textContent='E  躲到桌下';if(playTime>7)$('hint').classList.remove('visible');
 if(!coop.connected)$('coopHud').textContent='连接中断 · 正在重连，输入已停止';
}
function showCoopResult(state){
 clearCoopInput();setMode('result');$('countOverlay').classList.add('hidden');for(const id of['danger','phoneAura','hint','interaction','toast'])$(id).classList.remove('visible');
 const win=!!state.result?.win,hits=state.players.reduce((n,p)=>n+p.hits,0),distance=state.players.reduce((n,p)=>n+p.distance,0),alarms=state.players.reduce((n,p)=>n+(p.alarms||0),0),rank=win?(hits===0&&remaining>=30?'S':hits===0?'A':'B'):'C';
 lastResult={win,reason:state.result?.reason||'',rank,time:remaining,elapsed:playTime,stamps:state.stamps.filter(s=>s.got).length,hits,alarms,level,role,distance};
 $('resultStamp').textContent=win?'双人认证':'协作复盘';$('grade').textContent=rank;$('resultTitle').textContent=win?'两个人，一起准点下班！':'搭档，下次一起走。';
 $('resultSub').textContent=win?'签字共享，互相照应。两位搭档都成功赶上了电梯。':state.result?.reason==='time'?'时间到了。分头拿签字，再一起冲向电梯。':'有一位搭档精力耗尽了。借工位挡住视线，接电话时也能慢慢撤退。';
 $('statTimeLabel').textContent=win?'提前撤离':'签字进度';$('statTime').textContent=win?`${remaining.toFixed(1)} 秒`:`${lastResult.stamps} / 3`;$('statHits').textContent=`${hits} 次`;$('statDistance').textContent=`${Math.round(distance*4)} 米`;
 $('reportLine').textContent=win?'“最好的下班计划，是两个人都不落下。”':'“下一次，换一条路，也别忘了等搭档。”';$('reportAuthor').textContent='—— 双人下班行动组';$('resultTicket').textContent=`ROOM ${state.room} / CO-OP`;$('personalBest').textContent='双人战绩独立结算 · 单人最佳纪录保持不变';$('nextBtn').textContent='返回房间，准备下一局';$('retryBtn').textContent='返回联机房间';$('results').classList.toggle('failed',!win);setSoundMode(win?'win':'lose');playSound(win?'win':'lose');
}
function initCoop(){
 coop=createCoopClient({role:()=>role,level:()=>level,input:coopInput,clearInput:clearCoopInput,state:receiveCoop,left:()=>{role=saved.role;$('retryBtn').textContent='重玩本关';goMenu();}});
}

// Development diagnostics are available only when explicitly requested in the URL.
if(new URLSearchParams(location.search).has('debug'))window.__office={get state(){return{cooperative:coop?.snapshot,localSlot:coop?.slot,mode,level,role,remaining,playTime,player:{x:player.x,z:player.z,hp:player.hp,hits:player.hits},stamps:stamps.map(s=>({x:s.x,z:s.z,got:s.got})),enemies:enemies.map(e=>({x:e.x,z:e.z,alert:e.alert,path:e.path})),hiding:!!hiding,dashCD,phoneCD,solids:solids.map(v=>({...v})),desks:desks.map(v=>({x:v.x,z:v.z,w:v.w,d:v.d})),renderer:{...renderer.info.render,...renderer.info.memory}}},start:startGame,pause,resume,goMenu,action:{dash,hide,phone},setPlayer(x,z){player.x=x;player.z=z},selectLevel(n){level=clamp(n,0,2);resetScene();rebuildNav()},path:findPath,blocked:isBlocked,advance:dt=>{for(let t=0;t<dt;t+=1/60)update(1/60)},finish,screen(x,z){let v=new T.Vector3(x,.4,z).project(camera);return{x:(v.x+1)/2*canvas.clientWidth,y:(1-v.y)/2*canvas.clientHeight}},key(k,v){keys[k]=v}};
bind();resetScene();rebuildNav();updateMenu();setMode('menu');resize();initCoop();render();
