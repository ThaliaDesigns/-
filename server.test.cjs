'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {once}=require('node:events');
const {createServer}=require('./server.cjs');
const sim=require('./simulation.cjs');

function connectedGame(level=0){const game=sim.createGame(level);game.players=[sim.makePlayer(0,'A',0),sim.makePlayer(1,'B',1)];for(const p of game.players){p.connected=true;p.ready=true;}return game;}
function advance(game,duration){for(let t=0;t<duration-.00001;t+=.05)sim.updateGame(game,.05);}

test('authoritative movement normalizes input, stops at walls/desks and expires stale directions',()=>{
 const game=connectedGame();game.phase='playing';game.enemies=[];const p=game.players[0];
 p.x=-11.3;p.z=4;sim.setInput(p,{seq:0,x:-100,z:0});advance(game,1);assert.ok(p.x>=-11.41-.0001,'wall cannot be crossed');
 p.x=-6.6;p.z=-1.2;for(let i=1;i<20;i++){sim.setInput(p,{seq:i,x:0,z:-1});sim.updateGame(game,.05);}assert.ok(p.z>=-1.51,'desk cannot be crossed');
 p.x=-9;p.z=5.7;sim.setInput(p,{seq:22,x:1,z:0});advance(game,1);assert.ok(p.x<=-7.5,'stale input stops after 400 ms');
 const x=p.x;sim.setInput(p,{seq:21,x:-1,z:0,dash:true});assert.equal(p.seq,22);assert.equal(p.x,x);assert.equal(p.actions.dash,false);
});
test('both players collect shared stamps and both must reach the elevator',()=>{
 const game=connectedGame();game.phase='playing';game.enemies=[];
 game.players[0].x=game.stamps[0].x;game.players[0].z=game.stamps[0].z;
 game.players[1].x=game.stamps[1].x;game.players[1].z=game.stamps[1].z;
 sim.updateGame(game,.05);assert.deepEqual(game.stamps.map(s=>s.got),[true,true,false]);
 game.players[1].x=game.stamps[2].x;game.players[1].z=game.stamps[2].z;sim.updateGame(game,.05);assert.equal(game.stamps.every(s=>s.got),true);
 game.players[0].x=10.3;game.players[0].z=-7;sim.updateGame(game,.05);assert.equal(game.players[0].escaped,true);assert.equal(game.phase,'playing');
 const escapedX=game.players[0].x;sim.setInput(game.players[0],{seq:1,x:-1,z:0,dash:true});sim.updateGame(game,.05);assert.equal(game.players[0].x,escapedX);
 game.players[1].x=10.3;game.players[1].z=-7;sim.updateGame(game,.05);assert.equal(game.phase,'result');assert.equal(game.result.win,true);
});
test('skills, enemy collision, time expiry and disconnect transitions are authoritative',()=>{
 const game=connectedGame(),p=game.players[0];game.phase='playing';game.enemies=[];
 sim.setInput(p,{seq:0,x:0,z:0,phone:true});sim.updateGame(game,.05);assert.equal(p.phoneLeft,3.4);assert.equal(p.phoneCD,12);
 sim.setInput(p,{seq:1,x:0,z:0,dash:true});sim.updateGame(game,.05);assert.equal(p.dashLeft,sim.PROFILES[0].duration);assert.equal(p.phoneLeft,0);
 p.x=-6.6;p.z=-1.2;p.dashLeft=0;sim.setInput(p,{seq:2,x:0,z:0,hide:true});sim.updateGame(game,.05);assert.equal(p.hiding,true);assert.equal(p.x,-6.6);
 sim.setInput(p,{seq:3,x:1,z:0});sim.updateGame(game,.05);assert.equal(p.hiding,false);assert.ok(!sim.blocked(game,p.x,p.z));
 sim.disconnectGame(game);assert.equal(game.phase,'lobby');assert.equal(game.players.every(p=>!p.ready),true);
 game.phase='playing';game.remaining=.01;sim.updateGame(game,.05);assert.equal(game.result.reason,'time');
 const caught=connectedGame();caught.phase='playing';caught.players[0].hp=1;caught.players[0].x=caught.enemies[0].x;caught.players[0].z=caught.enemies[0].z;sim.updateGame(caught,.05);assert.equal(caught.result.win,false);assert.equal(caught.result.reason,'caught');
});
test('snapshot hides authority-only input/path/session state',()=>{
 const game=connectedGame();sim.setInput(game.players[0],{seq:17,x:1,z:0});const s=sim.snapshot(game,'ABC234');assert.equal(s.room,'ABC234');assert.equal(s.players.length,2);assert.equal(s.players[0].ackSeq,17);assert.ok(!('input'in s.players[0]));assert.ok(!('path'in s.enemies[0]));assert.ok(!('solids'in s));
});

test('HTTP + SSE room lifecycle, isolation and validation',async t=>{
 const server=createServer({autoTick:false});server.listen(0,'127.0.0.1');await once(server,'listening');
 const url='http://127.0.0.1:'+server.address().port,streams=[];
 t.after(async()=>{for(const stream of streams)stream.controller.abort();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));});
 async function request(route,body={},token,extra={}){
  const res=await fetch(url+route,{method:'POST',headers:{'content-type':'application/json',...(token?{'x-session-token':token}:{}),...extra.headers},body:extra.raw===undefined?JSON.stringify(body):extra.raw});
  return {status:res.status,body:await res.json()};
 }
 async function events(token){
  const controller=new AbortController(),res=await fetch(url+'/api/events?token='+token,{signal:controller.signal});assert.equal(res.status,200);
  const reader=res.body.getReader(),decoder=new TextDecoder();let pending='';
  const result={controller,async next(){for(;;){const end=pending.indexOf('\n\n');if(end>=0){const data=pending.slice(0,end);pending=pending.slice(end+2);const line=data.split('\n').find(s=>s.startsWith('data: '));if(line)return JSON.parse(line.slice(6));continue;}const part=await reader.read();if(part.done)throw Error('SSE closed');pending+=decoder.decode(part.value,{stream:true});}}};streams.push(result);return result;
 }
 const host=await request('/api/create',{name:'房主',level:0,role:0});assert.equal(host.status,201);assert.match(host.body.room,/^[A-HJ-NP-Z2-9]{6}$/);
 const code=host.body.room,hostToken=host.body.token,hostStream=await events(hostToken);assert.equal((await hostStream.next()).players[0].connected,true);
 const early=await request('/api/start',{},hostToken);assert.equal(early.status,409);
 assert.equal((await request('/api/join',{code:'000000'})).status,400);assert.equal((await request('/api/join',{code:'AAAAAA'})).status,404);
 const guest=await request('/api/join',{code,name:'搭档',role:2});assert.equal(guest.status,200);const guestToken=guest.body.token,guestStream=await events(guestToken);assert.equal((await guestStream.next()).players.length,2);
 assert.equal((await request('/api/join',{code,name:'第三人'})).status,409);
 const other=await request('/api/create',{name:'隔壁房'});assert.notEqual(other.body.room,code);assert.equal(server.coop.rooms.get(other.body.room).game.players.filter(Boolean).length,1);
 assert.equal((await request('/api/ready',{ready:true},hostToken)).status,200);assert.equal((await request('/api/start',{},hostToken)).status,409);
 assert.equal((await request('/api/ready',{ready:true},guestToken)).status,200);assert.equal((await request('/api/start',{},guestToken)).status,403);
 assert.equal((await request('/api/start',{},hostToken)).status,200);const room=server.coop.rooms.get(code);assert.equal(room.game.phase,'countdown');advance(room.game,3.1);assert.equal(room.game.phase,'playing');
 assert.equal((await request('/api/input',{seq:0,x:1,z:0},guestToken)).status,200);const before=room.game.players[1].x;server.coop.tick();assert.ok(room.game.players[1].x>before);assert.equal(server.coop.rooms.get(other.body.room).game.phase,'lobby');
 assert.equal((await request('/api/input',{seq:0,x:1,z:0},guestToken)).body.accepted,false);
 assert.equal((await request('/api/input',{seq:1,x:'bad',z:0},guestToken)).status,400);
 assert.equal((await request('/api/input',{seq:1,x:1,z:0,dash:'yes'},guestToken)).status,400);
 assert.equal((await request('/api/input',{seq:1,x:1,z:0},'nope')).status,401);
 assert.equal((await request('/api/ready',{},hostToken,{raw:'{'})).status,400);
 assert.equal((await request('/api/ready',{},hostToken,{raw:JSON.stringify({large:'x'.repeat(5000)})})).status,413);
 assert.equal((await request('/api/ready',{},hostToken,{headers:{'content-type':'text/plain'}})).status,415);
 assert.equal((await request('/api/ping',{},hostToken,{headers:{origin:'https://evil.example'}})).status,403);
 const badEvents=await fetch(url+'/api/events?token=nope');assert.equal(badEvents.status,401);
 const traversal=await fetch(url+'/%2e%2e%2fserver.cjs');assert.equal(traversal.status,404);
 guestStream.controller.abort();await new Promise(resolve=>setTimeout(resolve,30));assert.equal(room.game.players[1].connected,false);assert.equal(room.game.phase,'lobby');assert.equal(room.game.players.every(p=>!p.ready),true);
 const reconnected=await events(guestToken);assert.equal((await reconnected.next()).players[1].connected,true);
 assert.equal((await request('/api/leave',{},guestToken)).status,200);assert.equal(room.game.players[1],null);assert.equal((await request('/api/ping',{},guestToken)).status,401);
 const next=await request('/api/join',{code,name:'新搭档'});assert.equal(next.status,200);
 assert.equal((await request('/api/leave',{},hostToken)).status,200);assert.equal(server.coop.rooms.has(code),false);assert.equal((await request('/api/ping',{},next.body.token)).status,401);
});
