'use strict';

// The server owns movement, collision, enemy AI, pickups and victory. Clients
// send directions and button presses; they never provide positions or scores.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const PROFILES=[
 {speed:3.65,cool:2.3,duration:.32,hide:4},
 {speed:3.5,cool:3.3,duration:.46,hide:4},
 {speed:3.5,cool:3.1,duration:.34,hide:6}
];
const LEVELS=[
 {name:'新人试用期',duration:60,invite:0,
  tables:[[-6.6,-2.6,3.3,1.65],[-1.3,-2.6,3.3,1.65],[4.7,-2.5,3.3,1.65],[-4.2,3.1,3.5,1.65],[2,3,3.5,1.65]],
  stamps:[[-8.9,-3,'交付确认'],[6.9,-2.6,'工时签字'],[4.6,3.5,'出门审批']],
  enemies:[[0,-.1,0]],routes:[[[-8,-.1],[-1,-5.3],[7,-.1],[7,5.4],[-1,5.6]]]},
 {name:'临时需求来了',duration:60,invite:9,
  tables:[[-6.8,-3,3.3,1.65],[-1.2,-3,3.3,1.65],[5,-3,3.3,1.65],[-6,2.8,3.3,1.65],[.4,2.7,3.3,1.65],[6,3.1,3.2,1.65]],
  stamps:[[-9.1,-3.6,'交付确认'],[7.5,-3.2,'工时签字'],[3.4,3.5,'出门审批']],
  enemies:[[0,0,0],[8.2,1,1]],routes:[[[-8,0],[-2,-5.6],[8,0],[2,5.4]],[[-4,5.4],[8.8,4.9],[8.9,-4.7],[-1,-.1]]]},
 {name:'周五最后一分钟',duration:60,invite:6.5,
  tables:[[-6.5,-2.8,3.6,1.7],[0,-3.1,3.8,1.7],[6.6,-2.7,2.8,1.7],[-6.2,3,3.7,1.7],[0,2.8,3.7,1.7],[6.6,3,2.8,1.7]],
  stamps:[[-9.1,-3.4,'交付确认'],[8.8,3.6,'工时签字'],[2.7,-4.8,'出门审批']],
  enemies:[[2.8,.1,0],[-2.5,5.3,1]],routes:[[[-8,0],[-2,-5.4],[9,.1],[3,5.6]],[[-9,5.4],[-8.9,-5.5],[8,-5.2],[8,5.5]]]}
];

function colliders(level){
 const result=[
  {x:-10.75,z:-5.6,w:1.3,d:2.2,kind:'decor'},
  {x:-7.6,z:-6.85,w:3.5,d:1.2,kind:'decor'},
  {x:1.3,z:-7.24,w:3.1,d:.7,kind:'decor'}
 ];
 for(const [x,z,s] of [[-3.6,-6.2,.7],[3.8,-6.8,.85],[10.8,-.3,1],[-11,.3,.85]])result.push({x,z,w:.55*s,d:.55*s,kind:'plant'});
 for(const [x,z,w,d] of LEVELS[level].tables)result.push({x,z,w:w+.08,d:d+.06,kind:'desk'});
 for(const [x,z] of [[-1,6.9],[9.6,5.2],[-10.8,2.3]])result.push({x,z,w:.45,d:.45,kind:'bin'});
 return result;
}
function blocked(game,x,z,r=.24){
 if(x<-11.65+r||x>11.65-r||z<-7.6+r||z>7.6-r)return true;
 return game.solids.some(b=>{const nx=clamp(x,b.x-b.w/2,b.x+b.w/2),nz=clamp(z,b.z-b.d/2,b.z+b.d/2);return(x-nx)**2+(z-nz)**2<r*r});
}
function lineClear(game,x,z,tx,tz){
 const steps=Math.ceil(Math.hypot(tx-x,tz-z)/.2);
 for(let i=1;i<steps;i++){const t=i/steps;if(game.solids.some(b=>Math.abs(x+(tx-x)*t-b.x)<b.w/2&&Math.abs(z+(tz-z)*t-b.z)<b.d/2))return false;}
 return true;
}
function move(game,entity,dx,dz,r=.24){
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12));
 for(let i=0;i<n;i++){
  if(!blocked(game,entity.x+dx/n,entity.z,r))entity.x+=dx/n;
  if(!blocked(game,entity.x,entity.z+dz/n,r))entity.z+=dz/n;
 }
}

const CELL=.5,NX=47,NZ=31;
function buildNavigation(game){
 game.nav=new Uint8Array(NX*NZ);
 for(let iz=0;iz<NZ;iz++)for(let ix=0;ix<NX;ix++)game.nav[iz*NX+ix]=blocked(game,-11.5+ix*CELL,-7.5+iz*CELL,.27)?1:0;
}
function findPath(game,x,z,tx,tz){
 const cell=(v,offset,max)=>clamp(Math.round((v+offset)/CELL),0,max-1);
 const sx=cell(x,11.5,NX),sz=cell(z,7.5,NZ),ex=cell(tx,11.5,NX),ez=cell(tz,7.5,NZ),start=sz*NX+sx;
 let end=ez*NX+ex;
 if(game.nav[end]){
  let found=false;
  for(let d=1;d<5&&!found;d++)for(let dz=-d;dz<=d&&!found;dz++)for(let dx=-d;dx<=d;dx++){
   const nx=ex+dx,nz=ez+dz;if(nx>=0&&nx<NX&&nz>=0&&nz<NZ&&!game.nav[nz*NX+nx]){end=nz*NX+nx;found=true;break;}
  }
 }
 const previous=new Int16Array(NX*NZ);previous.fill(-1);const queue=new Int16Array(NX*NZ);previous[start]=start;queue[0]=start;
 let head=0,tail=1;
 while(head<tail){
  const current=queue[head++];if(current===end)break;
  const ix=current%NX,iz=(current/NX)|0;
  for(const [dx,dz] of [[0,1],[1,0],[0,-1],[-1,0]]){
   const nx=ix+dx,nz=iz+dz;if(nx<0||nx>=NX||nz<0||nz>=NZ)continue;
   const next=nz*NX+nx;if(previous[next]>=0||game.nav[next])continue;previous[next]=current;queue[tail++]=next;
  }
 }
 if(previous[end]<0)return[];
 const path=[];for(let at=end,n=0;at!==start&&n<1500;n++){path.push({x:-11.5+(at%NX)*CELL,z:-7.5+Math.floor(at/NX)*CELL});at=previous[at];}
 return path.reverse();
}

function makePlayer(slot,name,role){
 return {slot,name,role,connected:false,ready:false,x:-9+slot*.9,z:5.7,angle:Math.PI/2,hp:3,hits:0,steps:0,distance:0,
  dashCD:0,dashLeft:0,phoneCD:0,phoneLeft:0,hideLeft:0,hiding:false,escaped:false,invulnerable:0,alarms:0,
  input:{x:0,z:0},actions:{dash:false,phone:false,hide:false},lastX:1,lastZ:0,inputAge:0,seq:-1,hideExit:null};
}
function createGame(level=0){
 const game={level,phase:'lobby',countdown:3,remaining:60,elapsed:0,tick:0,players:[null,null],result:null,notice:'',invites:0,nextInvite:LEVELS[level].invite,invitations:[],solids:colliders(level),nav:null};
 resetGame(game);return game;
}
function resetGame(game){
 const spec=LEVELS[game.level];game.phase='lobby';game.countdown=3;game.remaining=spec.duration;game.elapsed=0;game.result=null;game.notice='';game.invites=0;game.nextInvite=spec.invite;
 game.stamps=spec.stamps.map(([x,z,label],index)=>({x,z,label,index,got:false}));game.invitations=[];game.solids=colliders(game.level);buildNavigation(game);
 game.enemies=spec.enemies.map(([x,z,kind],route)=>({x,z,kind,route,angle:0,alert:false,stun:0,steps:0,range:kind?4.4:5.3,speed:kind?2.65:2.95,meter:0,unseen:0,path:[],pathTimer:0,routeStep:0,lastKnown:{x,z}}));
 game.players=game.players.map(p=>{if(!p)return null;const fresh=makePlayer(p.slot,p.name,p.role);fresh.connected=p.connected;fresh.ready=p.ready;fresh.seq=p.seq;return fresh;});
}
function startGame(game,level=game.level){game.level=level;resetGame(game);game.phase='countdown';}
function disconnectGame(game){
 game.phase='lobby';game.result=null;game.countdown=3;game.notice='队友连接中断，重新准备后再出发。';
 for(const p of game.players)if(p){p.ready=false;p.input={x:0,z:0};p.actions={dash:false,phone:false,hide:false};}
}
function setInput(player,input){
 if(!Number.isSafeInteger(input.seq)||input.seq<=player.seq)return false;
 player.seq=input.seq;
 let x=input.x,z=input.z;const length=Math.hypot(x,z);if(length>1){x/=length;z/=length;}
 player.input={x,z};player.inputAge=0;
 for(const action of ['dash','phone','hide'])if(input[action]===true)player.actions[action]=true;
 return true;
}
function unhide(p){if(!p.hiding)return;p.x=p.hideExit.x;p.z=p.hideExit.z;p.hiding=false;p.hideLeft=0;p.hideExit=null;}
function deskNear(game,p){
 let best=null,distance=Infinity;
 for(const [x,z,w,d]of LEVELS[game.level].tables){const nx=clamp(p.x,x-w/2,x+w/2),nz=clamp(p.z,z-d/2,z+d/2),dist=Math.hypot(p.x-nx,p.z-nz);if(dist<.9&&dist<distance){best={x,z,w,d};distance=dist;}}
 return best;
}
function updatePlayer(game,p,dt){
 const actions=p.actions;p.actions={dash:false,phone:false,hide:false};
 for(const key of ['dashCD','dashLeft','phoneCD','phoneLeft','invulnerable'])p[key]=Math.max(0,p[key]-dt);
 if(p.escaped)return;
 p.inputAge+=dt;if(p.inputAge>.4)p.input={x:0,z:0};
 const spec=PROFILES[p.role];
 if(actions.hide){
  if(p.hiding)unhide(p);
  else{const desk=deskNear(game,p);if(desk){p.hideExit={x:p.x,z:p.z};p.hiding=true;p.hideLeft=spec.hide;p.x=desk.x;p.z=desk.z+.1;p.dashLeft=p.phoneLeft=0;}}
 }
 if(actions.phone&&p.phoneCD<=0&&!p.hiding){p.phoneCD=12;p.phoneLeft=3.4;p.dashLeft=0;}
 if(actions.dash&&p.dashCD<=0&&!p.hiding){p.dashCD=spec.cool;p.dashLeft=spec.duration;p.phoneLeft=0;}
 const length=Math.hypot(p.input.x,p.input.z);
 if(length>.08){if(p.hiding)unhide(p);p.lastX=p.input.x/length;p.lastZ=p.input.z/length;}
 if(p.hiding){p.hideLeft-=dt;if(p.hideLeft<=0)unhide(p);return;}
 if(length>.08||p.dashLeft>0){
  const speed=spec.speed*(p.dashLeft>0?2.8:p.phoneLeft>0?.48:1),oldX=p.x,oldZ=p.z;
  move(game,p,p.lastX*speed*dt,p.lastZ*speed*dt);
  const dist=Math.hypot(p.x-oldX,p.z-oldZ);p.distance+=dist;p.steps+=dist*4.2;
  const a=Math.atan2(p.lastX,p.lastZ),delta=Math.atan2(Math.sin(a-p.angle),Math.cos(a-p.angle));p.angle+=delta*Math.min(1,dt*16);
 }
}
function finish(game,win,reason){game.phase='result';game.result={win,reason};for(const p of game.players)if(p){p.ready=false;p.input={x:0,z:0};p.actions={dash:false,phone:false,hide:false};}}
function hit(game,p,reason){
 if(p.invulnerable>0||p.escaped||game.phase!=='playing')return;
 p.hp--;p.hits++;p.invulnerable=2.8;p.dashLeft=p.phoneLeft=0;game.remaining=Math.max(0,game.remaining-4);
 for(const e of game.enemies)if(Math.hypot(e.x-p.x,e.z-p.z)<2)e.stun=2.3;
 if(p.hp<=0)finish(game,false,reason==='invite'?'invite':'caught');
}
function updateEnemy(game,e,dt){
 if(e.stun>0){e.stun=Math.max(0,e.stun-dt);e.alert=false;e.meter=0;return;}
 const candidates=game.players.filter(p=>p&&p.connected&&!p.escaped&&!p.hiding&&p.phoneLeft<=0).sort((a,b)=>Math.hypot(a.x-e.x,a.z-e.z)-Math.hypot(b.x-e.x,b.z-e.z));
 const seen=candidates.find(p=>{const d=Math.hypot(p.x-e.x,p.z-e.z),angle=Math.atan2(p.x-e.x,p.z-e.z),diff=Math.atan2(Math.sin(angle-e.angle),Math.cos(angle-e.angle));return d<e.range&&(Math.abs(diff)<.96||d<1.25)&&lineClear(game,e.x,e.z,p.x,p.z)});
 if(seen){e.meter=clamp(e.meter+dt*2.3,0,1);e.unseen=0;e.lastKnown={x:seen.x,z:seen.z};if(e.meter>=1&&!e.alert){e.alert=true;seen.alarms++;}}
 else{e.meter=Math.max(0,e.meter-dt*.55);e.unseen+=dt;if(e.alert&&e.unseen>2.6){e.alert=false;e.pathTimer=0;}}
 const route=LEVELS[game.level].routes[e.route];let dest=e.alert?e.lastKnown:{x:route[e.routeStep%route.length][0],z:route[e.routeStep%route.length][1]};
 if(!e.alert&&Math.hypot(dest.x-e.x,dest.z-e.z)<.6){e.routeStep++;const next=route[e.routeStep%route.length];dest={x:next[0],z:next[1]};e.pathTimer=0;}
 e.pathTimer-=dt;if(e.pathTimer<=0){e.path=findPath(game,e.x,e.z,dest.x,dest.z);e.pathTimer=e.alert?.35:1.4;}
 let next=e.path[0];while(next&&Math.hypot(next.x-e.x,next.z-e.z)<.17){e.path.shift();next=e.path[0];}
 if(!next&&Math.hypot(dest.x-e.x,dest.z-e.z)>.23&&lineClear(game,e.x,e.z,dest.x,dest.z)&&!blocked(game,dest.x,dest.z,.25))next=dest;
 if(next){const dx=next.x-e.x,dz=next.z-e.z,d=Math.hypot(dx,dz),speed=e.speed*(e.alert?1:.58)*(game.level===2?1.05:1);if(d>.04){move(game,e,dx/d*speed*dt,dz/d*speed*dt,.25);const a=Math.atan2(dx,dz),delta=Math.atan2(Math.sin(a-e.angle),Math.cos(a-e.angle));e.angle+=delta*Math.min(1,dt*9);e.steps+=dt*speed*4;}}
 for(const p of candidates)if(Math.hypot(e.x-p.x,e.z-p.z)<.62&&lineClear(game,e.x,e.z,p.x,p.z))hit(game,p,'boss');
}
function updateGame(game,dt){
 game.tick++;
 if(game.phase==='countdown'){
  game.countdown=Math.max(0,game.countdown-dt);
  if(game.countdown<=.00001){game.countdown=0;game.phase='playing';for(const p of game.players)if(p)p.actions={dash:false,phone:false,hide:false};}
  return;
 }
 if(game.phase!=='playing')return;
 game.elapsed+=dt;game.remaining=Math.max(0,game.remaining-dt);
 for(const p of game.players)if(p&&p.connected)updatePlayer(game,p,dt);
 for(const stamp of game.stamps)if(!stamp.got&&game.players.some(p=>p&&p.connected&&!p.hiding&&!p.escaped&&Math.hypot(p.x-stamp.x,p.z-stamp.z)<.75))stamp.got=true;
 if(game.stamps.every(s=>s.got)){
  for(const p of game.players)if(p&&!p.hiding&&Math.hypot(p.x-10.3,p.z+7)<1.35){p.escaped=true;p.input={x:0,z:0};p.dashLeft=p.phoneLeft=0;}
  if(game.players.filter(Boolean).length===2&&game.players.every(p=>p&&p.escaped)){finish(game,true,'escaped');return;}
 }
 for(const e of game.enemies){updateEnemy(game,e,dt);if(game.phase==='result')return;}
 const interval=LEVELS[game.level].invite;
 if(interval>0){game.nextInvite-=dt;if(game.nextInvite<=0){const choices=game.players.filter(p=>p&&p.connected&&!p.hiding&&!p.escaped);if(choices.length){const p=choices[game.invites%choices.length];game.invitations.push({id:++game.invites,x:p.x,z:p.z,life:3.2,active:false,hitSlots:[]});}game.nextInvite=interval;}}
 for(const inv of game.invitations){
  inv.life-=dt;inv.active=inv.life<=1.4;
  if(inv.active)for(const p of game.players)if(p&&!p.hiding&&!p.escaped&&!inv.hitSlots.includes(p.slot)&&Math.hypot(inv.x-p.x,inv.z-p.z)<1.45){inv.hitSlots.push(p.slot);hit(game,p,'invite');}
 }
 game.invitations=game.invitations.filter(inv=>inv.life>0);
 if(game.phase==='playing'&&game.remaining<=0)finish(game,false,'time');
}
const rounded=n=>Math.round(n*10000)/10000;
function snapshot(game,room){
 return {room,phase:game.phase,level:game.level,countdown:rounded(game.countdown),remaining:rounded(game.remaining),elapsed:rounded(game.elapsed),tick:game.tick,notice:game.notice,
  players:game.players.filter(Boolean).map(p=>({slot:p.slot,name:p.name,role:p.role,connected:p.connected,ready:p.ready,ackSeq:p.seq,x:rounded(p.x),z:rounded(p.z),angle:rounded(p.angle),hp:p.hp,hits:p.hits,steps:rounded(p.steps),distance:rounded(p.distance),dashCD:rounded(p.dashCD),dashLeft:rounded(p.dashLeft),phoneCD:rounded(p.phoneCD),phoneLeft:rounded(p.phoneLeft),hideLeft:rounded(p.hideLeft),hiding:p.hiding,escaped:p.escaped,invulnerable:rounded(p.invulnerable),alarms:p.alarms})),
  stamps:game.stamps.map(s=>({...s})),
  enemies:game.enemies.map(e=>({x:rounded(e.x),z:rounded(e.z),angle:rounded(e.angle),kind:e.kind,alert:e.alert,stun:rounded(e.stun),steps:rounded(e.steps),range:e.range})),
  invitations:game.invitations.map(i=>({id:i.id,x:rounded(i.x),z:rounded(i.z),life:rounded(i.life),active:i.active})),result:game.result?{...game.result}:null};
}
module.exports={PROFILES,LEVELS,createGame,makePlayer,startGame,resetGame,disconnectGame,setInput,updateGame,snapshot,blocked,lineClear,move,findPath,deskNear};
