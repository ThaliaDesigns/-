'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const sim=require('./simulation.cjs');

// These bots have the same abilities as a browser client: normalized directional
// input and one-shot skill buttons. Positions, enemies and pickups are untouched.
function segmentClear(game,x,z,tx,tz){
 const steps=Math.max(1,Math.ceil(Math.hypot(tx-x,tz-z)/.1));
 for(let i=0;i<=steps;i++){const t=i/steps;if(sim.blocked(game,x+(tx-x)*t,z+(tz-z)*t,.25))return false;}
 return true;
}
function direction(game,p,target){
 const path=sim.findPath(game,p.x,p.z,target.x,target.z);
 if(segmentClear(game,p.x,p.z,target.x,target.z))path.push(target);
 let next=path[0]||target;
 for(const point of path){if(segmentClear(game,p.x,p.z,point.x,point.z))next=point;else break;}
 const dx=next.x-p.x,dz=next.z-p.z,distance=Math.hypot(dx,dz);
 return {x:distance>.03?dx/distance:0,z:distance>.03?dz/distance:0,distance};
}
function play(level){
 const game=sim.createGame(level),orders=level===2?[[0,2],[1]]:[[0],[2,1]];
 game.players=[sim.makePlayer(0,'路线甲',0),sim.makePlayer(1,'路线乙',1)];
 for(const p of game.players){p.connected=true;p.ready=true;}
 sim.startGame(game,level);
 const positions=game.players.map(p=>({x:p.x,z:p.z}));
 for(let frame=0;frame<1500&&game.phase!=='result';frame++){
  for(const p of game.players){
   if(p.escaped)continue;
   const assigned=orders[p.slot].find(index=>!game.stamps[index].got);
   const target=assigned===undefined?{x:10.3,z:-7}:game.stamps[assigned];
   const steering=direction(game,p,target);
   const threat=game.enemies.some(e=>e.stun<=0&&Math.hypot(e.x-p.x,e.z-p.z)<3.1&&sim.lineClear(game,e.x,e.z,p.x,p.z));
   const phone=threat&&p.phoneCD<=0;
   const dash=!phone&&p.phoneLeft<=0&&p.dashCD<=0&&steering.distance>3;
   sim.setInput(p,{seq:frame,x:steering.x,z:steering.z,phone,dash});
  }
  sim.updateGame(game,.05);
 }
 return {game,positions};
}
for(let level=0;level<3;level++)test('two players win level '+(level+1)+' using only routed direction/skill input',t=>{
 const {game,positions}=play(level);
 t.diagnostic(JSON.stringify({level:level+1,result:game.result,elapsed:game.elapsed,remaining:game.remaining,players:game.players.map(p=>({hp:p.hp,hits:p.hits,distance:p.distance,x:p.x,z:p.z})),stamps:game.stamps.map(s=>s.got)}));
 assert.equal(game.result?.win,true,'a complete co-op route must be winnable');
 assert.ok(game.stamps.every(s=>s.got));assert.ok(game.players.every(p=>p.escaped&&p.distance>10));
 assert.ok(game.players.every((p,i)=>Math.hypot(p.x-positions[i].x,p.z-positions[i].z)>10));
});
