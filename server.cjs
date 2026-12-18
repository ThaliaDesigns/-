'use strict';
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const crypto=require('node:crypto');
const simulation=require('./simulation.cjs');

const ROOM_ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const fail=(status,message)=>Object.assign(new Error(message),{status});
const json=(res,status,data)=>{if(res.writableEnded)return;res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(data));};
function integer(value,min,max,label,fallback){
 if(value===undefined&&fallback!==undefined)return fallback;
 if(!Number.isInteger(value)||value<min||value>max)throw fail(400,label+'无效。');return value;
}
function playerName(value,fallback){
 if(value===undefined||value==='')return fallback;
 if(typeof value!=='string')throw fail(400,'昵称格式无效。');
 return [...value.replace(/[\u0000-\u001f\u007f-\u009f<>]/g,'').trim()].slice(0,12).join('')||fallback;
}
async function readBody(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw fail(415,'请求必须使用 JSON。');
 if(Number(req.headers['content-length']||0)>4096){req.resume();throw fail(413,'请求内容过大。');}
 const data=await new Promise((resolve,reject)=>{
  const chunks=[];let size=0,oversize=false;
  req.on('data',chunk=>{size+=chunk.length;if(size>4096){if(!oversize){oversize=true;reject(fail(413,'请求内容过大。'));}return;}chunks.push(chunk);});
  req.on('end',()=>{if(!oversize)resolve(Buffer.concat(chunks).toString('utf8'));});
  req.on('error',()=>reject(fail(400,'请求传输中断。')));
  req.on('aborted',()=>reject(fail(400,'请求传输中断。')));
 });
 let body;try{body=JSON.parse(data||'{}');}catch{throw fail(400,'JSON 格式无效。');}
 if(!body||typeof body!=='object'||Array.isArray(body))throw fail(400,'请求内容格式无效。');
 return body;
}
function defaultHtml(){
 const candidates=[process.env.GAME_HTML,path.resolve(__dirname,'../play/准点开溜.html'),path.resolve(__dirname,'../../outputs/准点开溜.html'),path.resolve(__dirname,'../outputs/准点开溜.html')].filter(Boolean);
 return candidates.find(p=>fs.existsSync(p))||candidates[1];
}
function createServer(options={}){
 const rooms=new Map(),sessions=new Map(),rateLimits=new Map();
 const htmlPath=options.htmlPath||defaultHtml(),maxRooms=options.maxRooms||100,sessionTTL=options.sessionTTL||60_000;
 let interval=null,closed=false;
 function rate(key,max,window=60_000){
  const now=Date.now();let record=rateLimits.get(key);if(!record||record.until<now){record={until:now+window,count:0};rateLimits.set(key,record);}
  if(++record.count>max)throw fail(429,'操作太频繁，请稍后重试。');
 }
 function newCode(){let code;do{code=Array.from(crypto.randomBytes(6),b=>ROOM_ALPHABET[b%ROOM_ALPHABET.length]).join('');}while(rooms.has(code));return code;}
 function state(room){return simulation.snapshot(room.game,room.code);}
 function send(session,value){
  const stream=session.stream;if(!stream||stream.destroyed||stream.writableEnded)return;
  // A slow reader cannot accumulate an unbounded number of game snapshots.
  if(stream.writableLength>128*1024){stream.destroy();return;}
  stream.write('event: state\ndata: '+JSON.stringify(value)+'\n\n');
 }
 function broadcast(room){const value=state(room);for(const session of room.members)if(session)send(session,value);}
 function attach(room,slot,name,role){
  const token=crypto.randomBytes(24).toString('base64url'),session={token,room,slot,stream:null,lastSeen:Date.now(),inputWindow:0,inputCount:0};
  room.members[slot]=session;room.game.players[slot]=simulation.makePlayer(slot,name,role);sessions.set(token,session);return session;
 }
 function destroyRoom(room,reason='房间已关闭。'){
  const value={...state(room),phase:'lobby',closed:true,notice:reason};
  for(const session of room.members)if(session){sessions.delete(session.token);send(session,value);if(session.stream)session.stream.end();session.stream=null;}
  rooms.delete(room.code);
 }
 function leave(session){
  const room=session.room;sessions.delete(session.token);
  if(session.slot===0){destroyRoom(room,'房主已离开，房间已关闭。');return;}
  const stream=session.stream;session.stream=null;room.members[session.slot]=null;room.game.players[session.slot]=null;
  simulation.disconnectGame(room.game);room.game.notice='队友已离开，等待新搭档加入。';if(stream)stream.end();broadcast(room);
 }
 function authorize(req){
  const token=req.headers['x-session-token'];if(typeof token!=='string'||token.length>128)throw fail(401,'房间会话已失效，请重新加入。');
  const session=sessions.get(token);if(!session)throw fail(401,'房间会话已失效，请重新加入。');session.lastSeen=Date.now();return session;
 }
 function tick(){
  if(closed)return;
  const now=Date.now();
  for(const room of [...rooms.values()]){
   if(now-room.createdAt>2*60*60*1000){destroyRoom(room,'房间已到期，请重新创建。');continue;}
   for(const session of [...room.members])if(session){
    if(session.stream&&now-session.lastSeen>12_000)session.stream.destroy();
    if(!session.stream&&now-session.lastSeen>sessionTTL){leave(session);if(!rooms.has(room.code))break;}
   }
   if(!rooms.has(room.code))continue;
   simulation.updateGame(room.game,.05);broadcast(room);
  }
  for(const [key,value]of rateLimits)if(value.until<now)rateLimits.delete(key);
 }
 const server=http.createServer(async(req,res)=>{
  res.setHeader('x-content-type-options','nosniff');
  try{
   const url=new URL(req.url,'http://localhost');
   if(url.pathname==='/api/events'){
    if(req.method!=='GET')throw fail(405,'请求方法不支持。');
    const token=url.searchParams.get('token'),session=sessions.get(token);
    if(!session)throw fail(401,'房间会话已失效，请重新加入。');
    const previous=session.stream;session.stream=res;session.lastSeen=Date.now();session.room.game.players[session.slot].connected=true;
    res.writeHead(200,{'content-type':'text/event-stream; charset=utf-8','cache-control':'no-store, no-transform','connection':'keep-alive','x-accel-buffering':'no'});
    res.write('retry: 1500\n: connected\n\n');req.socket.setKeepAlive(true,15_000);req.socket.setTimeout(0);
    if(previous&&previous!==res)previous.end();broadcast(session.room);
    res.on('close',()=>{
     if(session.stream!==res)return;session.stream=null;session.lastSeen=Date.now();
     if(sessions.has(session.token)&&session.room.game.players[session.slot]){
      session.room.game.players[session.slot].connected=false;simulation.disconnectGame(session.room.game);broadcast(session.room);
     }
    });return;
   }
   if(url.pathname.startsWith('/api/')){
    if(url.pathname==='/api/health'&&req.method==='GET'){json(res,200,{ok:true,protocol:1});return;}
    if(req.method!=='POST')throw fail(405,'请求方法不支持。');
    const origin=req.headers.origin;
    if(origin){let parsed;try{parsed=new URL(origin);}catch{throw fail(403,'请求来源无效。');}if(parsed.host!==req.headers.host)throw fail(403,'请求来源无效。');}
    const ip=req.socket.remoteAddress||'unknown';rate('api:'+ip,300,1000);
    const body=await readBody(req);
    if(url.pathname==='/api/create'){
     rate('room:'+ip,30);if(rooms.size>=maxRooms)throw fail(503,'服务器房间已满，请稍后再试。');
     const level=integer(body.level,0,2,'关卡',0),role=integer(body.role,0,2,'角色',0),name=playerName(body.name,'房主');
     const code=newCode(),room={code,createdAt:Date.now(),members:[null,null],game:simulation.createGame(level)};rooms.set(code,room);
     const session=attach(room,0,name,role);json(res,201,{token:session.token,room:code,slot:0});return;
    }
    if(url.pathname==='/api/join'){
     rate('join:'+ip,60);if(typeof body.code!=='string'||!/^[A-HJ-NP-Z2-9]{6}$/.test(body.code.trim().toUpperCase()))throw fail(400,'请输入正确的 6 位房间号。');
     const room=rooms.get(body.code.trim().toUpperCase());if(!room)throw fail(404,'房间不存在或已经关闭。');
     if(room.members[1])throw fail(409,'房间已有两位玩家。');if(!['lobby','result'].includes(room.game.phase))throw fail(409,'本局已开始，请等待房主重新开局。');
     const session=attach(room,1,playerName(body.name,'搭档'),integer(body.role,0,2,'角色',1));
     simulation.disconnectGame(room.game);room.game.notice='搭档已加入，双方准备后由房主出发。';broadcast(room);json(res,200,{token:session.token,room:room.code,slot:1});return;
    }
    const session=authorize(req),room=session.room,game=room.game,p=game.players[session.slot];
    if(url.pathname==='/api/leave'){leave(session);json(res,200,{ok:true});return;}
    if(url.pathname==='/api/ping'){json(res,200,{ok:true,now:Date.now(),tick:game.tick});return;}
    if(url.pathname==='/api/input'){
     const now=Date.now();if(now-session.inputWindow>1000){session.inputWindow=now;session.inputCount=0;}if(++session.inputCount>80)throw fail(429,'输入过于频繁。');
     if(!Number.isSafeInteger(body.seq)||body.seq<0||!Number.isFinite(body.x)||!Number.isFinite(body.z))throw fail(400,'移动输入无效。');
     if(Math.abs(body.x)>100||Math.abs(body.z)>100)throw fail(400,'移动方向无效。');
     for(const key of ['dash','phone','hide'])if(body[key]!==undefined&&typeof body[key]!=='boolean')throw fail(400,'技能输入无效。');
     const accepted=simulation.setInput(p,body);json(res,200,{ok:true,accepted});return;
    }
    if(url.pathname==='/api/ready'){
     if(!['lobby','result'].includes(game.phase))throw fail(409,'本局已经开始。');
     if(!p.connected)throw fail(409,'请等待房间连接完成。');if(typeof body.ready!=='boolean')throw fail(400,'准备状态无效。');
     p.ready=body.ready;broadcast(room);json(res,200,{ok:true});return;
    }
    if(url.pathname==='/api/start'||url.pathname==='/api/restart'){
     if(session.slot!==0)throw fail(403,'只有房主可以开始。');
     if(!['lobby','result'].includes(game.phase))throw fail(409,'游戏已开始。');
     if(game.players.filter(Boolean).length!==2||!game.players.every(player=>player&&player.ready&&player.connected))throw fail(409,'需要两位玩家都已连接并准备。');
     const level=integer(body.level,0,2,'关卡',game.level);simulation.startGame(game,level);broadcast(room);json(res,200,{ok:true});return;
    }
    throw fail(404,'接口不存在。');
   }
   if(req.method!=='GET'&&req.method!=='HEAD')throw fail(405,'请求方法不支持。');
   if(url.pathname==='/favicon.ico'){res.writeHead(204);res.end();return;}
   let pathname;try{pathname=decodeURIComponent(url.pathname);}catch{throw fail(400,'网址无效。');}
   if(!['/','/index.html','/准点开溜.html'].includes(pathname))throw fail(404,'页面不存在。');
   let html;try{html=fs.readFileSync(htmlPath);}catch{throw fail(503,'找不到游戏文件。请先运行构建，再启动联机服务。');}
   res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-cache','content-length':html.length});res.end(req.method==='HEAD'?undefined:html);
  }catch(error){if(!res.headersSent)json(res,error.status||500,{error:error.status?error.message:'服务器暂时无法处理请求。'});else if(!res.writableEnded)res.end();}
 });
 server.requestTimeout=10_000;server.headersTimeout=15_000;server.keepAliveTimeout=5_000;
 server.on('listening',()=>{if(options.autoTick!==false&&!interval){interval=setInterval(tick,50);interval.unref();}});
 const originalClose=server.close.bind(server);
 server.close=function(callback){closed=true;if(interval)clearInterval(interval);for(const session of sessions.values())if(session.stream)session.stream.end();return originalClose(callback);};
 // Not exposed over HTTP. Tests can use a deterministic clock without fake
 // client commands that could bypass authority in a deployed server.
 server.coop={rooms,sessions,tick,simulation};
 return server;
}
module.exports={createServer};
if(require.main===module){
 const port=Number(process.env.PORT||8080),host=process.env.HOST||'0.0.0.0',gameArg=process.argv.find(v=>v.startsWith('--game='));
 const server=createServer({htmlPath:gameArg?path.resolve(gameArg.slice(7)):undefined});
 server.on('error',error=>{console.error(error.code==='EADDRINUSE'?'端口已被使用。请设置 PORT 环境变量后重试。':error.message);process.exitCode=1;});
 server.listen(port,host,()=>{
  const address=server.address();console.log('\n准点开溜 · 双人协作服务已启动\n');console.log('本机：http://localhost:'+address.port+'/');
  for(const list of Object.values(os.networkInterfaces()))for(const nic of list||[])if(nic.family==='IPv4'&&!nic.internal)console.log('局域网：http://'+nic.address+':'+address.port+'/');
  console.log('\n两位玩家打开同一个服务地址，一人创建房间，另一人输入 6 位房间号加入。\n双方准备后，由房主开始。按 Ctrl+C 停止服务。\n');
 });
 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
}
