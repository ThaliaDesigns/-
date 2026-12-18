// The server owns the world. This client sends controls, receives snapshots,
// and manages room membership; it never submits positions, health or pickups.
export function createCoopClient(hooks){
 const $=id=>document.getElementById(id);
 let token='',slot=-1,snapshot=null,stream=null,connected=false,seq=Date.now(),pending={},lastInput=0,inflight=false,joining=false,generation=0,lastStateAt=0,opening=false,heartBusy=false;
 const baseTitle=document.title;
 const stored=()=>{try{return JSON.parse(sessionStorage.getItem('office.coop')||'null')}catch{return null}};
 const remember=()=>{try{if(token)sessionStorage.setItem('office.coop',JSON.stringify({token,slot}));else sessionStorage.removeItem('office.coop')}catch{}};
 const message=s=>{$('coopError').textContent=s||''};
 const panel=show=>{$('coopPanel').classList.toggle('hidden',!show);opening=show;hooks.clearInput();};
 async function api(route,data={},session=token){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6500);
  try{
   const response=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json',...(session?{'x-session-token':session}:{})},body:JSON.stringify(data),signal:controller.signal});
   const text=await response.text();let json;try{json=JSON.parse(text)}catch{throw new Error('联机服务未启动，请用“启动联机.cmd”打开显示的网址。')}
   if(!response.ok)throw Object.assign(new Error(json.error||'操作没有完成，请重试。'),{status:response.status});return json;
  }catch(error){if(error.name==='AbortError')throw new Error('连接超时，请确认两人打开了同一个联机网址。');throw error}finally{clearTimeout(timer)}
 }
 function updateLobby(){
  $('coopConnect').classList.toggle('hidden',!!token);$('coopRoom').classList.toggle('hidden',!token);
  if(!token)return;
  $('coopRoomCode').textContent=snapshot?.room||'连接中';
  const root=$('coopPlayers');root.replaceChildren();
  for(let i=0;i<2;i++){
   const p=snapshot?.players?.find(p=>p.slot===i),line=document.createElement('div');line.className='coopPlayer'+(!p?' is-empty':'');
   const name=document.createElement('strong');name.className='coopPlayerName';name.textContent=p?`${p.name}${i===slot?'（你）':''}${i===0?' · 房主':''}`:'等待搭档加入';
   const state=document.createElement('span');state.className='coopPlayerState'+(p?.ready?' is-ready':'');state.textContent=p?(p.connected?(p.ready?'已准备':'未准备'):'连接中'):'空位';line.append(name,state);root.append(line);
  }
  const me=snapshot?.players?.find(p=>p.slot===slot),all=snapshot?.players?.length===2&&snapshot.players.every(p=>p.connected&&p.ready);
  const active=['countdown','playing'].includes(snapshot?.phase);$('coopReadyBtn').hidden=active;
  $('coopReadyBtn').textContent=me?.ready?'取消准备':'准备好了';$('coopReadyBtn').setAttribute('aria-pressed',!!me?.ready);$('coopReadyBtn').disabled=!connected||!['lobby','result'].includes(snapshot?.phase);
  $('coopStartBtn').hidden=slot!==0||active;$('coopStartBtn').disabled=!connected||!all;
  $('coopStartBtn').textContent=snapshot?.phase==='result'?'再来一局':'一起开溜';
  $('coopStatus').textContent=!connected?'正在重新连接，当前行动已停止…':active?'联机对局会继续计时。关闭面板，与搭档一起撤离。':snapshot?.players?.length<2?'把邀请链接发给搭档，等待第二位玩家。':!all?'两人都准备好后，由房主开始。':slot===0?'搭档已就位，可以开始了。':'等待房主开始行动。';
 }
 function connect(){
  stream?.close();const run=++generation;connected=false;updateLobby();
  stream=new EventSource('/api/events?token='+encodeURIComponent(token));
  stream.addEventListener('state',event=>{
   if(run!==generation)return;
   let state;try{state=JSON.parse(event.data)}catch{return}
   if(state.closed){leave().then(()=>{open();message(state.notice||'房间已关闭，请重新组队。')});return}
   lastStateAt=performance.now();const previous=snapshot;snapshot=state;connected=true;message('');
   if(state.phase==='lobby')panel(true);else if(previous?.phase!==state.phase)panel(false);
   hooks.state(state,previous,slot);updateLobby();document.title=`${state.room} · 双人准点开溜`;
  });
  stream.onerror=()=>{
   if(run!==generation)return;connected=false;hooks.clearInput();updateLobby();
   if(snapshot?.phase!=='lobby'){$('coopHud').textContent='连接中断，正在重连…';}
  };
 }
 async function join(kind){
  if(joining)return;
  if(!/^https?:$/.test(location.protocol)){message('请先运行“启动联机.cmd”，然后打开显示的网址。');return}
  joining=true;message('');$('coopCreateBtn').disabled=$('coopJoinBtn').disabled=true;
  try{
   const name=$('coopName').value.trim()||'下班搭档',code=$('coopCode').value.trim().toUpperCase();
   if(kind==='join'&&!/^[A-Z0-9]{6}$/.test(code))throw new Error('请输入 6 位房间号。');
   const result=await api(kind,{name,role:hooks.role(),level:hooks.level(),code},'');token=result.token;slot=result.slot;snapshot=null;seq=Date.now();pending={};remember();connect();updateLobby();
  }catch(error){message(error.message||'无法连接联机服务。')}finally{joining=false;$('coopCreateBtn').disabled=$('coopJoinBtn').disabled=false}
 }
 async function leave(){
  const previousToken=token;++generation;stream?.close();stream=null;token='';snapshot=null;connected=false;slot=-1;pending={};remember();document.title=baseTitle;panel(false);updateLobby();hooks.left();
  if(previousToken)try{await api('leave',{},previousToken)}catch{}
 }
 async function perform(route,data){try{message('');await api(route,data)}catch(error){message(error.message);if(error.status===401)await leave();else panel(true)}}
 function open(){
  message('');$('coopOffline').classList.toggle('hidden',/^https?:$/.test(location.protocol));panel(true);updateLobby();
 }
 $('coopOpenBtn').onclick=open;$('coopCloseBtn').onclick=()=>panel(false);
 $('coopCreateBtn').onclick=()=>join('create');$('coopJoinBtn').onclick=()=>join('join');
 $('coopCode').addEventListener('input',e=>e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6));
 $('coopReadyBtn').onclick=()=>perform('ready',{ready:!snapshot?.players?.find(p=>p.slot===slot)?.ready});
 $('coopStartBtn').onclick=()=>perform(snapshot?.phase==='result'?'restart':'start',{});
 $('coopLeaveBtn').onclick=leave;
 $('coopCopyBtn').onclick=async()=>{
  if(!snapshot)return;const url=new URL(location.href);url.search='';url.searchParams.set('room',snapshot.room);
  // A localhost invitation is intentionally called out: other devices need the
  // LAN/public origin displayed by the server launcher.
  try{await navigator.clipboard.writeText(url.href);$('coopStatus').textContent=/^(localhost|127\.0\.0\.1)$/.test(url.hostname)?'邀请已复制。同一台电脑可直接用；其他设备请使用启动窗口中的局域网网址。':'邀请链接已复制，发给搭档即可。'}catch{$('coopStatus').textContent='邀请地址：'+url.href}
 };
 $('coopName').value=(()=>{try{return localStorage.getItem('office.coop.name')||''}catch{return ''}})();
 $('coopName').addEventListener('change',()=>{try{localStorage.setItem('office.coop.name',$('coopName').value.slice(0,12))}catch{}});
 window.addEventListener('blur',()=>{hooks.clearInput();sendInput(true)});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){hooks.clearInput();sendInput(true)}});
 async function sendInput(force=false){
  if(!token||!connected||snapshot?.phase!=='playing'||inflight)return;
  const now=performance.now();if(!force&&now-lastInput<48)return;lastInput=now;
  const movement=opening||document.hidden?{x:0,z:0}:hooks.input(),actions=pending;pending={};inflight=true;const session=token;
  try{await api('input',{seq:++seq,...movement,...actions},session)}catch(error){if(error.status===401&&token===session)await leave();}finally{inflight=false}
 }
 const retry=stored();if(retry?.token&&/^https?:$/.test(location.protocol)){token=retry.token;slot=retry.slot;api('ping').then(()=>connect()).catch(()=>{token='';slot=-1;remember()})}
 setInterval(async()=>{
  if(!token||heartBusy)return;heartBusy=true;const session=token,run=generation;
  try{await api('ping',{},session)}catch(error){
   if(session===token&&run===generation){
    connected=false;hooks.clearInput();updateLobby();stream?.close();
    if(error.status===401){await leave();open();message('房间会话已失效，请重新创建或加入。')}
    else setTimeout(()=>{if(token===session&&generation===run)connect()},1500);
   }
  }finally{heartBusy=false}
 },2000);
 const invite=new URLSearchParams(location.search).get('room');if(invite){$('coopCode').value=invite.toUpperCase().slice(0,6);open()}
 return {
  get inRoom(){return !!token},get snapshot(){return snapshot},get slot(){return slot},get connected(){return connected&&performance.now()-lastStateAt<4000},get blocked(){return opening||!connected},
  get running(){return !!token&&snapshot&&snapshot.phase!=='lobby'},
  tick(){sendInput()},action(name){if(token){if(connected&&snapshot?.phase==='playing'&&!opening){pending[name]=true;sendInput(true)}return true}return false},
  open,leave,start(){if(token){open();return true}return false},
  clear(){pending={};sendInput(true)},
 };
}
