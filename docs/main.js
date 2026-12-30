import {$,cfg,mobile,playing,lock,sample,spawn,yaw,pitch,reset} from './input.js'
import {init} from './view.js'
import {activate,fillBots,thinkBots,move,elementNames,over,feed,letters,seedField} from './sim.js'
import {VERSION,BUILD,CHANGELOG,versionLine} from './version.js'
$('version').textContent=versionLine
$('changelogList').innerHTML=CHANGELOG.map(c=>`<li><b>v${c.v}</b><small>${c.date} · ${c.title}</small>${c.notes.map(n=>`<span>· ${n}</span>`).join('')}</li>`).join('')
const heroes=[['金','砺锋','正面突击','金铠','护盾 +60，持续 3 秒','滑墙时枪伤 −10%','#ffde8b'],['木','青萝','垂直突袭','牵藤','双充能 · 40 米钩爪','蹬墙跳更高','#93ff91'],['水','沧流','变向游击','流闪','双充能 · 突进 7 米','滑铲减速更慢','#79dcff'],['火','赤烬','爆破追击','炎爆','半径 5 米，100–120 伤害','破盾后加速','#ff926b'],['土','岩垒','地形控制','岩壁','前方竖墙 6 秒，可蹬跳','地面提前回盾','#f4b982']]
const weapons=['步枪','冲锋枪','霰弹枪','狙击枪','武士刀','长剑','重型狙击枪',,'匕首','滋崩'],details=['步枪 · 2× 镜 / 爆头 ×1.85','冲锋枪 · 近距 285 DPS','霰弹 · 4 米内最高 170','狙击 · 爆头一枪 / 身体两枪','弹反 0.5 秒 · 2.4 米','横扫 · 3 米','重狙 · 全身一枪 / 间隔 2.4 秒',,'匕首 · 背刺 ×1.75','磁弦束 · 预热 0.6 秒后爆发'],mags=[30,40,6,5,0,0,3,0,0,5]
let secondary=0,nextSide=0,hosting=false;let hero=2,gun=0,blade=4,weapon=0,view,toastTimer
function toast(text,ms=2500){$('msg').hidden=false;$('msg').textContent=text;clearTimeout(toastTimer);if(ms)toastTimer=setTimeout(()=>$('msg').hidden=true,ms)}
try{view=init($('world'))}catch(e){toast('3D 启动失败，请开启硬件加速并使用支持 WebGL 2 的浏览器。'+e.message,0);throw e}
function btn(parent,html,action){const b=document.createElement('button');b.innerHTML=html;b.onclick=action;$(parent).append(b);return b}
const descriptions=['刃阵切割 · 易伤 15%','缠足减速 52% · 禁滑铲','水浪击退 · 湿寒减速 22%','喷火灼烧 · 触地撞墙留焰','震荡击飞 · 减速禁滑铲']
$('secondary').onchange=()=>{secondary=+$('secondary').value;weapon=secondary?10:7};function choose(){document.documentElement.style.setProperty('--a',heroes[hero][6]);const [a,n,,s,d,p]=heroes[hero];$('identity').textContent=`${a} · ${n}　 Q ${s}　 E ${elementNames[hero]}`;$('info').textContent=`${d} ｜ ${descriptions[hero]} ｜ 被动：${p}`;$('desc').textContent=details[gun]+'　/　'+details[blade];for(const [key,k] of [['heroes',hero],['guns',gun===9?5:gun===6?4:gun],['blades',blade===8?2:blade-4]])[...$(key).children].forEach((b,i)=>b.classList.toggle('on',i===k))}
heroes.forEach(([a,b,c,,,,color],i)=>btn('heroes',`<b style="--c:${color}">${a}</b><span>${b}</span><small>${c}</small>`,()=>{hero=i;choose()}))
weapons.forEach((w,i)=>btn((i<4||i===6||i===9)?'guns':'blades',w,()=>{if(i<4||i===6||i===9)gun=i;else blade=i;weapon=i;choose()}));choose()
$('nick').value=localStorage.wxNick||'行者'+Math.floor(100+Math.random()*900);$('code').oninput=()=>{$('code').value=$('code').value.replace(/\D/g,'');$('join').textContent=$('code').value?'局域网 · 加入房间':'局域网 · 创建房间'}
let audio
// Event-driven, procedurally synthesized with Web Audio only: sharp air crack (light)
// and slower low boom (heavy). No samples or external assets.
let gunNoise
function gunshot(k){if(!audio||!cfg.sound||audio.state!=='running')return
 const heavy=k===6,t=audio.currentTime
 if(!gunNoise){gunNoise=audio.createBuffer(1,Math.floor(audio.sampleRate*.7),audio.sampleRate);const data=gunNoise.getChannelData(0);for(let j=0;j<data.length;j++)data[j]=(Math.random()*2-1)*Math.pow(1-j/data.length,1.4)}
 const src=audio.createBufferSource(),hp=audio.createBiquadFilter(),lp=audio.createBiquadFilter(),g=audio.createGain()
 src.buffer=gunNoise;hp.type='highpass';hp.frequency.value=heavy?480:1700;lp.type='lowpass';lp.frequency.setValueAtTime(heavy?6500:9500,t);lp.frequency.exponentialRampToValueAtTime(heavy?620:1800,t+(heavy?.42:.16))
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(heavy?.72:.46,t+.003);g.gain.exponentialRampToValueAtTime(.0001,t+(heavy?.48:.21));src.connect(hp).connect(lp).connect(g).connect(audio.destination);src.start(t);src.stop(t+(heavy?.5:.23))
 if(heavy){sound(112,.46,.34,27);sound(2450,.11,.095,260)}
 else{sound(190,.20,.24,52);sound(3100,.09,.11,740)}
}
function sound(f,len=.08,vol=.05,end=40){if(!audio||!cfg.sound)return;const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;o.type='triangle';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+len);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g).connect(audio.destination);o.start();o.stop(t+len)}
const streaks=new Map()
let ws,id,token,w,me,code,seq=0,events=[],pending=[],history={},at=0,wait=false,ping=0,retry=0,hitUntil=0,hurtUntil=0,ng,nb,dead=false
import {create,step,add,visible} from './sim.js'
let arena,botInputs={},counter=0
function localSend(m){if(m.type==='loadout'&&me?.dead){me.nextSecondary=m.secondary;me.nextHero=m.hero;me.nextGun=m.gun;me.nextBlade=m.blade;me.nextSecondary=m.secondary}}
function localPlay(practice){local=true;$('kit').hidden=!practice;
 try{audio??=new AudioContext();audio.resume()}catch{}
 localStorage.wxNick=$('nick').value;id='self';arena=create(practice,options(false));arena.infinite=practice&&infinite;counter=0;botInputs={};
 const p=add(arena,id,$('nick').value||'旅人',hero,gun,blade);p.secondary=secondary;p.secondary=secondary;p.x=0;p.z=15;p.yaw=0
 if(!practice)fillBots(arena,1)
 playing(true);lock();snapshot({w:arena,wait:false,ack:{self:0}});acc=0
}
function localStep(){if(arena.winner||$('range').open)return;counter++;const inputs={self:sample(me,arena)};thinkBots(arena,inputs)
 step(arena,inputs);if(counter%3===0||arena.winner||!!me.dead!==dead){snapshot({w:arena,ack:{self:0},wait:false});arena.events.length=0}
}

let local=false
const send=m=>{if(local)return localSend(m);if(ws?.readyState===1)ws.send(JSON.stringify(m))}
function back(){$('feed').replaceChildren();$('tags').replaceChildren();$('targets').hidden=true;$('roomConfig').hidden=true;$('kit').hidden=true;send({type:'leave'});ws?.close();ws=null;local=false;arena=null;id=token=w=me=null;pending=[];events=[];seq=retry=0;history={};dead=false;$('death').hidden=$('end').hidden=true;$('panel').close();playing(false);$('join').disabled=$('train').disabled=false}
document.querySelectorAll('.back').forEach(b=>b.onclick=back)
function connect(practice){
 if(!token){if(!practice&&$('code').value&&$('code').value.length!==4)return toast('请输入四位房间码');localStorage.wxNick=$('nick').value;try{audio??=new AudioContext();audio.resume()}catch{}$('join').disabled=$('train').disabled=true;playing(true);lock();toast('连接天井…')}
 const sock=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host)
 sock.onopen=()=>{if(ws===sock)send({type:'join',...options(true),name:$('nick').value,hero,gun,blade,secondary,practice,infinite:practice?infinite:false,custom:hosting?$('code').value:'',code:practice||hosting?'':$('code').value,token})}
 sock.onclose=()=>{if(ws!==sock||w?.winner)return;if(token&&++retry<=12){toast('连接中断，正在重连…');setTimeout(()=>{if(ws===sock)connect(practice)},850)}else{back();toast('连接失败，请检查服务和网络')}}
 sock.onmessage=e=>{if(ws!==sock)return;const m=JSON.parse(e.data)
  if(m.type==='joined'){({id,token,code}=m);retry=0;$('msg').hidden=true;pending=[];return}
  if(m.type==='error'){back();toast(m.msg);return}
  if(m.type==='pong'){ping=Math.round(performance.now()-m.t);return}
  if(m.type==='s'){const a=m.offset?w.gone:[];if(m.offset!==a.length)return sock.close();for(const n of m.changes)a.push(n);m.w.gone=a;snapshot(m)}
 }
}
$('multi').onclick=()=>{if(fileMode){$('lan').showModal();return}hosting=!!$('code').value;if(hosting&&$('code').value.length!==4)return toast('请填写四位房号或留空');connect(true)}
if(location.hostname.endsWith('.github.io')||location.hostname==='github.io'){for(const key of ['multi','hostRoom','join','code'])$(key).style.setProperty('display','none','important');$('train').parentElement.style.setProperty('grid-template-columns','1fr 1fr','important');$('nick').style.width='100%'}
$('train').onclick=()=>localPlay(true);$('bots').onclick=()=>localPlay(false)
const fileMode=location.protocol==='file:'
$('hostRoom').onclick=()=>{if(!$('code').value)return toast('先填入想用的四位房间号');hosting=true;connect(false)};if(fileMode)$('hostRoom').hidden=true;$('join').onclick=()=>{hosting=false;if(fileMode){$('lan').showModal();return}connect(false)}
if(fileMode){$('join').textContent='局域网联机　↗';$('code').hidden=true;$('nick').style.width='100%'}
$('go').onclick=()=>{const ip=$('host').value.trim().replace(/^http:\/\//,'').split(':')[0];if(!/^(192\.168|10\.\d{1,3}|172\.(1[6-9]|2\d|3[01])|127\.0)\.\d{1,3}\.\d{1,3}$/.test(ip)||ip.split('.').some(v=>+v>255)){$('hint').textContent='请填写主机窗口显示的局域网 IPv4 地址';return}location.href='http://'+ip+':8787/'}
$('cancel').onclick=()=>$('lan').close()
weapons.forEach((name,i)=>btn('regear',name,()=>{if(i<4||i===6||i===9)ng=i;else nb=i;submitGear();gear()}))
let nh
$('deathSide').onchange=()=>{nextSide=+$('deathSide').value;submitGear()};function submitGear(){send({type:'loadout',secondary:nextSide,hero:nh,gun:ng,blade:nb})}
heroes.forEach(([a,b],i)=>btn('rehero',a+' · '+b,()=>{nh=i;submitGear();gear()}))
function gear(){[...$('rehero').children].forEach((b,i)=>b.classList.toggle('on',i===nh));[...$('regear').children].forEach((b,i)=>b.classList.toggle('on',(i>=7?i+1:i)===ng||(i>=7?i+1:i)===nb))}
function snapshot(m){const now=performance.now(),p=m.w.players[id];if(!p)return
 activate(m.w);history=w?.players||{};at=now;w=m.w;wait=m.wait
 if(!me||dead&&!p.dead){prior.clear();document.documentElement.style.setProperty('--a',heroes[p.hero][6]);spawn(p);pending=[];streaks.clear();hitUntil=0;$('hit').textContent=''}
 if(p.dead&&!dead){reset();document.exitPointerLock?.();nextSide=p.secondary;$('deathSide').value=nextSide;nh=p.hero;ng=p.gun;nb=p.blade;gear()}
 dead=!!p.dead;$('death').hidden=!dead||!!w.winner
 if(dead)$('respawn').textContent=`${Math.ceil(p.dead)} 秒后重生 · 可换英雄和武器`
 $('kit').hidden=!w.practice;$('roomConfig').hidden=w.practice||local||w.host!==id;$('targets').hidden=!w.control;if(w.control)$('targets').textContent=w.points.map(a=>{const d=Math.atan2(p.x-a.x,p.z-a.z)-p.yaw;return ['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(d*4/Math.PI)%8+8)%8]+a.name+' '+(a.contested?'争夺中':a.progress?Math.floor(a.progress/1.5)+'%':a.owner===id?'我方':w.players[a.owner]?.name||'中立')+' '+Math.round(Math.hypot(a.x-p.x,a.z-p.z))+'m'}).join('  |  ')
 for(const e of w.events)if(e.type==='kill'){const row=document.createElement('div'),label=k=>(w.players[k]?.name||'行者')+' #'+k.slice(0,5);row.textContent=label(e.id)+'  ▸ 击杀  '+label(e.target);row.style.color=e.id===id?'#7fffd2':e.target===id?'#ff9a76':'#fff';const log=$('feed');log.prepend(row);if(log.children.length>4)log.lastChild.remove();setTimeout(()=>row.remove(),4350)}
 if(w.winner){document.exitPointerLock?.();$('end').hidden=false;$('result').textContent=w.winner+' 获胜';return}
 const oldMe=local?null:me;pending=pending.filter(i=>i.seq>m.ack[id]);me=p
 for(const i of pending)move(w,me,i)
 const small=oldMe&&!p.dead&&!oldMe.dead&&Math.hypot(oldMe.x-me.x,oldMe.y-me.y,oldMe.z-me.z)<.65
 for(const k of ['x','y','z']){correction[k]=small?Math.max(-.22,Math.min(.22,correction[k]+oldMe[k]-me[k])):0;if(small&&prior.has(id))prior.get(id)[k]+=me[k]-oldMe[k]}
 let hit=0,fired=false,bestHit=null,melee=false
 for(const e of w.events){if(e.type==='hit'&&e.target===id)hurtUntil=now+190;if(e.type==='firework'&&Math.hypot(e.x-p.x,e.y-p.y,e.z-p.z)<50){sound(190,.42,.17,32);sound(1450,.29,.066,210)}
   if(e.id!==id)continue
   if(e.type==='shot'&&e.blade)melee=true
  if(e.type==='debuff'){const k=$('condition');k.textContent=['裂甲 · 易伤','缚藤 · 缠足','涌潮 · 湿寒','焚流 · 灼烧','震岳 · 震荡'][e.h];k.style.color=heroes[e.h][6];k.animate([{opacity:1},{opacity:1,offset:.68},{opacity:0}],{duration:1250})}if(e.type==='wind')sound([770,420,340,126,98][e.h],e.h===3?.88:.28,.14,[1080,630,810,54,29][e.h]);if(e.type==='resonate'){toast(e.msg,1400);sound(290,.23,.14,1130)}if(e.type==='error')toast(e.msg,850);if(e.type==='shot'){fired=true;const k=e.rocket?10:p.slot===2?(p.secondary===1?10:7):p.slot?p.blade:p.gun;if(e.rocket)sound(410,.48,.08,1560);else if(!e.blade&&!e.charged&&!e.smart&&(k===3||k===6))gunshot(k)};if(e.type==='skill')sound([480,330,700,155,105][p.hero],.32,.13,[1220,760,140,43,32][p.hero]);if(e.type==='hit'){
   if(!bestHit||e.kill||(!bestHit.kill&&(e.broken||e.damage>bestHit.damage)))bestHit=e
   const prev=streaks.get(e.target)
   hit=(prev&&now<=prev.until?prev.total:0)+e.damage
   streaks.set(e.target,{total:hit,until:now+1500})
  }
  if(e.type==='charging')sound(180,.6,.087,1450);if(e.type==='blast'){sound(159,.43,.32,27);sound(332,.15,.11,51)}if(e.type==='guard')sound(360,.14,.067,1260)
  if(e.type==='parried'){$('parryFlash').animate([{opacity:1,transform:'scale(.76)'},{opacity:0,transform:'scale(1.08)'}],{duration:360});toast(e.melee?'反斩 · 格挡重置':'逆射 · 格挡重置',600);sound(2380,.24,.13,1090);sound(1350,.37,.1,720)}
  if(e.type==='stab'){toast('背刺  ×1.75',710);sound(330,.17,.2,55)}
  if(e.type==='kill'){killCue();streaks.delete(e.target);toast('击倒　'+w.players[e.target]?.name,1100)}
 }
 if(hit){$('hit').textContent=Math.ceil(hit-1e-7);hitUntil=now+1500;impact(bestHit,now,melee)}
 if(fired){const k=p.slot===2?(p.secondary===1?10:7):p.slot?p.blade:p.gun;if(p.slot!==1&&mobile()&&cfg.recoil!=='关闭'&&navigator.vibrate&&now-lastBuzz>105){lastBuzz=now;navigator.vibrate(Math.round([11,7,25,27,0,0,41,12,33,32,38][k]*({'轻微':.52,'标准':1,'强':1.4})[cfg.recoil]))}if(k!==3&&k!==6)sound([170,220,120,90,620,430,66,480,810,880,104][k],[.1,.08,.25,.35,.14,.2,.52,.14,.09,.31,.36][k],.16)}
 events.push(...w.events);if(events.length>150)events.splice(0,events.length-150)
 const t=Math.max(0,480-Math.floor(w.time-(w.idle||0)));$('top').textContent=w.practice?(local?'单人训练':'训练房 '+code+' · '+Object.values(w.players).filter(a=>!a.bot).length+'/8')+' / '+(w.court?'天井':'沙井'):`${local?(w.control?'离线占点':'离线混战'):'房间 '+code+' · '+Object.keys(w.players).length+'/8'}　${wait?'等待对手':Math.floor(t/60)+':'+String(t%60).padStart(2,'0')}　${w.control?p.points+' / 100':p.score+' / 20'}`
 $('scores').textContent=Object.values(w.players).sort((a,b)=>w.control?b.points-a.points:b.score-a.score).map(q=>`${q.id===id?'▸ ':''}${q.name} #${q.id.slice(0,5)}　${w.control?q.points:q.score}`).join('\n')
 $('health').style.width=p.hp/1.5+'%';$('shield').style.width=p.shield/1.5+'%';$('hp').textContent=`＋ ${Math.ceil(p.hp)}　◈ ${Math.ceil(p.shield)}${p.armor?' +'+Math.ceil(p.armor):''}`
 $('pulse').textContent=p.channel?'施':p.ec?Math.ceil(p.ec):'阵';$('pulse').classList.toggle('on',!!p.link&&!p.ec);$('elem').textContent=(mobile()?'阵 ':'E ')+elementNames[p.hero]+' '+(p.channel?'施法中':p.ec?Math.ceil(p.ec)+'s':p.link?'连携 '+Math.ceil(p.link)+'s':'就绪')+(p.bind?' · 缠足':'')+(p.burn?' · 灼烧':'')+(p.tremor?' · 震荡':'')+(p.chill?' · 湿寒':'')+(p.slow?' · 缓速':'')+(p.fragile?' · 易伤':'')+(p.surge?' · 疾速':'');$('skill').textContent=`${mobile()?'技':'Q'}　${heroes[p.hero][3]}　${p.cd?Math.ceil(p.cd)+'s':'就绪'}`;$('cast').textContent=p.cd?Math.ceil(p.cd):heroes[p.hero][0]
 if([1,2].includes(p.hero)){$('skill').textContent='Q '+heroes[p.hero][3]+' '+p.charges+'/2'+(p.cd?' · '+Math.ceil(p.cd)+'s':'');$('cast').textContent=p.charges?heroes[p.hero][0]+p.charges:Math.ceil(p.cd)}
 $('side').textContent=p.slot===2?'主':'副';$('ammo').textContent=p.slot===2&&p.secondary===1?'烟花火箭筒  '+(p.reload?'装填中':p.rockAmmo+' / 2'):p.slot===2?'智慧手枪  '+(p.reload?'装填中':p.side+' / 12'):p.slot?weapons[p.blade]:weapons[p.gun]+'   '+(p.reload?'装填中':p.ammo+' / '+mags[p.gun]);const katana=p.slot===1&&!p.quick;$('reload').hidden=p.slot===1;$('aim').hidden=(p.slot===1&&!katana)||p.slot===2;$('aim').textContent=katana?(p.guard?'御':p.guardCD?p.guardCD.toFixed(1):'反'):'镜';if(katana)$('ammo').textContent+='  ·  '+(p.sheathe?'收刀 '+p.sheathe.toFixed(2)+'s':p.guard?'架刀中':p.guardCD?'弹反 '+p.guardCD.toFixed(1)+'s':p.blade===4?'右键弹反':'精准弹反 0.2s');$('swap').textContent=p.slot===1?'枪':'刃';$('motion').textContent=p.sheathe?'弹反落空 · 收刀':p.charge?'磁弦蓄能 '+Math.round(p.charge*100)+'%':p.hover?'滞空 · 跳跃刷新':p.slot===2&&p.secondary===1?(p.recovery>0?'发射间隔 '+p.recovery.toFixed(1)+'s':''):p.slot===2?(p.reload?'':p.scan>=.999?'追踪已锁定':p.tracking?'锁定 '+Math.floor(p.scan*100)+'%':'扫描中 · 32 m'):p.gun===6&&!p.slot&&p.recovery>0?'重狙上膛 '+p.recovery.toFixed(1)+'s':p.wall?'// 滑墙':p.hook?'牵藤 · 跳跃脱钩':p.slide?'滑铲':''
}
let quality=mobile()?0:1,scale=mobile()?.85:1,last=0,acc=0,frames=[],measure=0,slow=0,fast=0
const opt={scale:1};let frameCount=0
function report(now){const sorted=frames.slice().sort((a,b)=>a-b),p95=sorted[Math.floor(sorted.length*.95)]||0,fps=Math.round(frames.length*1000/(now-measure));frames=[];measure=now
 const {calls,tris}=view.stats();$('stats').textContent=cfg.stats?`${fps} FPS  P95 ${Math.round(p95)}ms  ${ping}ms  ${calls} calls  ${tris} △  ${Math.round(opt.scale*100)}%`:''
 if(w&&!local)send({type:'ping',t:now});slow=fps<60*.84?slow+1:0;fast=fps>=60*.96?fast+1:0
 if(!w||cfg.quality!=='自动'||now-lastResize<10000){slow=fast=0;return}
  const oq=quality,os=scale;if(slow>=3){if(quality)quality--;else scale=Math.max(.65,scale-.1);slow=0}if(fast>=16&&fps>70){if(scale<1)scale=Math.min(1,scale+.05);else if(quality<(mobile()?1:2))quality++;fast=0}if(oq!==quality||os!==scale)lastResize=now
}
const correction={x:0,y:0,z:0};const prior=new Map(),eyeFrame={};let lastResize=-10000
function beforeTick(p){let a=prior.get(p.id);if(!a){a={};prior.set(p.id,a)}a.x=p.x;a.y=p.y;a.z=p.z;a.dead=p.dead}
function interpolate(p,out,t){const a=prior.get(p.id);if(!a||a.dead||p.dead||Math.abs(a.x-p.x)+Math.abs(a.y-p.y)+Math.abs(a.z-p.z)>1.8)return out;out.x=a.x+(p.x-a.x)*t;out.y=a.y+(p.y-a.y)*t;out.z=a.z+(p.z-a.z)*t;return out}
// Interpolate only visual clocks. Never advance simulation ammo or cooldowns here.
const clocks=new Map()
function poseTime(key,raw,elapsed,subTick,offline){
 if(!raw){clocks.delete(key);return 0}
 const prev=clocks.get(key)
 let value=raw
 if(offline)value=Math.max(.00001,raw-subTick)
 else if(prev&&raw<=prev.raw+.001){
  const advance=Math.min(.1,elapsed*.001),predicted=prev.value-advance
  const error=predicted-(raw-.025)
  value=Math.max(.00001,Math.min(prev.value,predicted-Math.max(-advance*.25,Math.min(advance*.25,error*advance*6))))
 }
 if(!offline)clocks.set(key,{raw,value})
 return value
}
function frame(now){requestAnimationFrame(frame)
 const elapsed=now-last;last=now;frames.push(elapsed);if(now-measure>=1000)report(now)
 if(!w||!me){view.preview(hero,weapon);return}
 acc=Math.min(acc+elapsed,100)
 while(acc>=1000/60){acc-=1000/60;if(local){for(const actor of Object.values(w.players))beforeTick(actor);localStep();continue}beforeTick(me);if(w.winner||ws?.readyState!==1)continue;const i={type:'i',seq:++seq,...(range.open?{yaw:me.yaw,pitch:me.pitch,slot:me.slot}:sample(me,w))};send(i);pending.push(i);if(pending.length>15)pending.shift();move(w,me,i)}
 me.yaw=yaw;me.pitch=pitch
 const blend=acc*.06,alpha=Math.max(0,Math.min(1,(now-at)/50)),players={...w.players};for(const [key,p] of Object.entries(players)){const q=history[key];if(local&&key!==id){players[key]=interpolate(p,{...p},blend);continue}if(key===id||!q||q.dead||p.dead)continue;const a=players[key]={...p};for(const c of ['x','y','z','pitch','yaw'])a[c]=q[c]+(p[c]-q[c])*alpha}
 opt.quality=cfg.quality==='自动'?quality:['低','中','高'].indexOf(cfg.quality);opt.scale=cfg.quality==='自动'?scale:1;opt.tilt=cfg.tilt;opt.recoil=({'关闭':0,'轻微':.44,'标准':1,'强':1.52})[cfg.recoil]??1;opt.punch=cfg.punch&&mobile()
 players[id]=interpolate(me,Object.assign(eyeFrame,me),blend);for(const k of ['x','y','z']){eyeFrame[k]+=correction[k];correction[k]*=Math.exp(-elapsed*.032)}if(!range.open&&!w.winner&&!me.dead){
  eyeFrame.reload=poseTime('reload',me.reload,elapsed,acc*.001,local)
  const ch=me.channel,remaining=poseTime('cast',ch?(ch.dur-ch.tick)/60:0,elapsed,acc*.001,local)
  if(ch)eyeFrame.channel={...ch,tick:ch.dur-remaining*60}
 }else clocks.clear()
 view.render({...w,players},eyeFrame,events,opt);events.length=0;frameCount++
 $('scope').hidden=!view.scoped();const box=$('autoLock'),target=players[me.tracking];box.hidden=true;if(me.slot===2&&!me.dead&&target&&!target.dead){const [x,y,z]=view.project(target);if(z<1&&z>0){box.hidden=false;box.style.left=x+'%';box.style.top=y+'%';box.style.color=me.scan>=.999?'#46ffce':'#ffcb5a';box.style.transform='translate(-50%,-50%) scale('+(1.5-me.scan*.5)+')'}}$('cross').classList.toggle('hip',me.gun===0&&me.slot===0&&!me.aim);const mark=me.slot===2?(me.secondary===1?'⊕':'·'):me.slot?'◇':me.gun===2?'◯':me.aim?'·':'+';const crossMark=me.slot===0&&me.gun===0&&me.aim?'':mark;if($('cross').textContent!==crossMark)$('cross').textContent=crossMark;$('hit').hidden=now>hitUntil;$('hurt').style.opacity=now<hurtUntil?1:0
}
requestAnimationFrame(frame)

let lastBuzz=-1000,lastImpact=-1000,noise
function impact(e,now,melee){
 const major=e.kill||e.broken||e.head||e.damage>=50
 if(!major&&now-lastImpact<68)return
 lastImpact=now
 const color=e.kill?'#ff533c':e.broken?'#4beaff':e.head?'#ffca50':e.shield?'#83ebff':'#fff3d6'
 const label=e.kill?'击 倒':e.broken?'破 盾':e.head?'爆 头':e.damage>=50?'重 击':''
 const mark=$('impact'),hit=$('hit');mark.style.color=hit.style.color=color
 mark.animate([{opacity:1,transform:'scale(1.55)'},{opacity:1,transform:'scale(.88)',offset:.26},{opacity:0,transform:'scale(1.1)'}],{duration:major?285:157})
 hit.animate([{scale:major?'1.65':'1.28'},{scale:'1'}],{duration:160})
 if(label){const tag=$('tag');tag.textContent=label;tag.style.color=color;tag.animate([{opacity:1,transform:'translate(-50%,8px)'},{opacity:1,offset:.58},{opacity:0,transform:'translate(-50%,-5px)'}],{duration:470})}
 if(cfg.punch&&mobile()&&navigator.vibrate&&(major||melee))navigator.vibrate(melee?(e.kill?[30,26,20]:[18,12,10]):(e.kill?[24,35,18]:14))
 if(!audio||!cfg.sound)return
 const t=audio.currentTime
 if(!noise){noise=audio.createBuffer(1,Math.floor(audio.sampleRate*.22),audio.sampleRate);const data=noise.getChannelData(0);for(let j=0;j<data.length;j++)data[j]=Math.random()*2-1}
 const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();src.buffer=noise;filter.type='bandpass';filter.frequency.value=e.broken?4800:e.shield?2800:1350;gain.gain.setValueAtTime(major?.3:.17,t);gain.gain.exponentialRampToValueAtTime(.001,t+(major?.17:.064));src.connect(filter).connect(gain).connect(audio.destination);src.start(t)
 sound(e.shield?1360:780,.085,.093,420);sound(major?152:106,major?.24:.11,major?.25:.14,36)
 if(e.broken||e.kill){sound(e.kill?410:2080,.28,.12,e.kill?95:630);sound(e.kill?720:2770,.18,.09,e.kill?1220:920)}
}

const range=$('range');let demo=-1;let pick
function openRange(){if(!w?.practice||!me||range.open||$('panel').open)return
 reset();document.exitPointerLock?.();demo=-1;$('trainingSide').value=me.secondary;$('infinite').checked=infinite;selectDemo();pick=[me.hero,me.gun,me.blade,me.quick?me.returnSlot:me.slot];redraw();range.showModal()}
function redraw(){
 for(const [i,ids] of [[0,[0,1,2,3,4]],[1,[0,1,2,3,6,9]],[2,[4,5,8]],[3,[0,2,1]]]){
 const group='pick'+i;$(group).replaceChildren();for(const n of ids){const text=i===0?heroes[n][0]+'·'+heroes[n][1]:i===3?['1 主枪','3 近战','2 副武器'][n]:weapons[n];const b=btn(group,text,()=>{pick[i]=n;if(i===1)pick[3]=0;if(i===2)pick[3]=1;redraw()});b.classList.toggle('on',pick[i]===n)}
 }
 $('rangeInfo').textContent='E '+elementNames[pick[0]]+' · '+descriptions[pick[0]]+' ｜ 克'+letters[over[pick[0]]]+' 生'+letters[feed[pick[0]]]+' ｜ '+heroes[pick[0]][3]+' · '+heroes[pick[0]][4]
}
$('infinite').onchange=()=>{infinite=$('infinite').checked;localStorage.wxInfinite=infinite?'1':'0';if(arena?.practice)arena.infinite=infinite;else if(!local)send({type:'infinite',value:infinite});toast(infinite?'训练场：无限弹药 · 无冷却':'训练场：常规补给')}
$('kit').onclick=openRange
window.addEventListener('keydown',e=>{if(e.code==='KeyB'&&!e.repeat&&w?.practice){e.preventDefault();if(range.open){range.close();lock()}else openRange()}})
$('keep').onclick=()=>{range.close();lock()}
$('equip').onclick=()=>{if(!w?.practice)return
 ;[hero,gun,blade]=pick;weapon=pick[3]===1?blade:gun;choose()
 if(me.sheathe||me.guard||me.dead)return toast('请等待动作结束')
 if(!local){secondary=+$('trainingSide').value;$('secondary').value=secondary;send({type:'equip',hero,gun,blade,secondary,slot:pick[3],demo});range.close();lock();return}
 const p=add(arena,id,me.name,hero,gun,blade);for(const k of ['x','y','z','yaw','pitch','score','ground','airJump'])p[k]=me[k]
 p.secondary=secondary=+$("trainingSide").value;$("secondary").value=secondary;p.slot=pick[3];arena.fields=[];arena.fires=[];arena.rocks=[];if(demo>=0)seedField(arena,p,demo);arena.events.length=0;arena.rounds.length=0;events.length=0;me=null;range.close();snapshot({w:arena,wait:false,ack:{self:0}});lock();toast(heroes[hero][1]+' / '+[weapons[gun],weapons[blade],secondary?'烟花火箭筒':'智慧手枪'][p.slot],850)
}

function selectDemo(){$('seed').replaceChildren();for(let n=-1;n<5;n++){const b=btn('seed',n<0?'不放阵':letters[n],()=>{demo=n;selectDemo()});b.classList.toggle('on',n===demo)}}

function killCue(){if(!audio||!cfg.sound)return
 const t=audio.currentTime
 for(const [offset,from,to,span,amp] of [[0,180,39,.29,.28],[.024,1810,820,.104,.096],[.118,1160,2020,.195,.105]]){
 const osc=audio.createOscillator(),gain=audio.createGain(),at=t+offset;osc.type='sine';osc.frequency.setValueAtTime(from,at);osc.frequency.exponentialRampToValueAtTime(to,at+span);gain.gain.setValueAtTime(.0001,at);gain.gain.linearRampToValueAtTime(amp,at+.005);gain.gain.exponentialRampToValueAtTime(.0001,at+span);osc.connect(gain).connect(audio.destination);osc.start(at);osc.stop(at+span+.01)
 }}

const config={map:'sand',mode:'ffa',level:1,count:4,lan:0}
let infinite=localStorage.wxInfinite==='1'
const options=net=>({map:config.map,mode:config.mode,level:config.level,count:net?config.lan:config.count})
function configure(room){$('roomConfig').hidden=!room;$('setup').dataset.room=room?'1':'0';$('setup').showModal();$('panel').close();$('mapSettings').hidden=room;$('lanBots').value=room?w.count:config.lan;$('level').value=room?w.level:config.level;$('amount').value=config.count;$('map').value=config.map;$('type').value=config.mode}
$('custom').onclick=()=>configure(false);$('roomConfig').onclick=()=>configure(true)
$('apply').onclick=()=>{const level=+$('level').value,count=+$('lanBots').value;if($('setup').dataset.room==='1'){send({type:'bots',level,count});$('setup').close();lock();return}Object.assign(config,{map:$('map').value,mode:$('type').value,count:+$('amount').value,lan:count,level});$('setup').close();summary()}
function summary(){$('custom').textContent=(config.map==='sand'?'沙井':'天井')+' · '+(config.mode==='ffa'?'混战':'占点')+' · '+['简单','普通','困难'][config.level]+' ⚙';$('bots').textContent='人机 '+config.count+' 人'}summary()
