export const $=id=>document.getElementById(id)
export const cfg={mode:matchMedia('(pointer: coarse)').matches||/Android|iPhone|iPad/i.test(navigator.userAgent)?'触控':'键鼠',art:'工业写实',recoil:'标准',punch:true,assist:'标准',quality:'自动',sprintMode:navigator.maxTouchPoints?'自动':'长按',adsMode:navigator.maxTouchPoints?'切换':'长按',sniper:34,sens:100,zoom:60,size:100,left:true,right:true,tilt:!navigator.maxTouchPoints,stats:false,sound:true,...JSON.parse(localStorage.wxOfflineOptions||'{}')}
export const mobile=()=>cfg.mode==='触控'
export let yaw=0,pitch=0,slot=0
let parry=false,runLatch=false,sniping=false,pulse=false,quick=false,active=false,joyX=0,joyZ=0,scope=false,jump=false,skill=false,tap=false
const keys=new Set(),pointers=new Map(),pressed=k=>keys.has(k)||[...pointers.values()].some(p=>p.a===k)
export function reset(){focusId=null;drag=1;flick=0;runLatch=false;quick=pulse=parry=false;keys.clear();pointers.clear();joyX=joyZ=0;scope=jump=skill=tap=false;$('stick').firstChild.style.transform=''}
export function spawn(p){reset();yaw=p.yaw;pitch=p.pitch;slot=p.slot}
export function lock(){if(!mobile()&&active&&!document.pointerLockElement)$('world').requestPointerLock()?.catch(()=>{})}
function layout(){document.body.classList.toggle('mobile',mobile());$('touch').hidden=!mobile();$('lf').hidden=!cfg.left;$('rf').hidden=!cfg.right;document.body.style.setProperty('--size',cfg.size/100)}
for(const [key,title,choices] of [['mode','操作',['键鼠','触控']],['assist','辅助瞄准',['关闭','轻微','标准','强']],['art','画风（重载）',['工业写实','原版']],['quality','画质',['自动','低','中','高']],['adsMode','开镜方式',['长按','切换']],['sprintMode','疾跑方式',['长按','切换','自动']],['sens','腰射灵敏度',[20,200]],['zoom','普通瞄准',[5,180]],['sniper','狙击镜',[5,180]],['size','触控大小',[75,120]],['left','左侧开火'],['right','右侧开火'],['tilt','镜头侧倾'],['stats','性能数据'],['recoil','射击震动',['关闭','轻微','标准','强']],['punch','受击震动'],['sound','声音']]){
 const l=document.createElement('label'),select=choices&&typeof choices[0]==='string',el=document.createElement(select?'select':'input');l.textContent=title
 if(select){for(const c of choices)el.add(new Option(c,c));el.value=cfg[key]}
 else if(choices){el.type='range';[el.min,el.max]=choices;el.value=cfg[key]}
 else{el.type='checkbox';el.checked=cfg[key]}
 const value=document.createElement('output');value.textContent=el.value
 el.oninput=()=>{value.textContent=el.value;cfg[key]=select?el.value:choices?+el.value:el.checked;if(!cfg.left&&!cfg.right)cfg[key]=el.checked=true;localStorage.wxOfflineOptions=JSON.stringify(cfg);layout();reset();if(key==='art')$('artHint').hidden=false};l.append(el);if(el.type==='range')l.append(value);$('options').append(l)
}
layout()
export function playing(v){active=v;reset();document.body.classList.toggle('playing',v);$('hud').hidden=!v;$('lobby').hidden=v;if(!v)document.exitPointerLock?.()}
function settings(){reset();document.exitPointerLock?.();$('exit').hidden=!active;$('panel').showModal()}
document.querySelectorAll('.settings').forEach(b=>b.onclick=settings);$('close').onclick=()=>{$('panel').close();lock()};$('resume').onclick=lock
const paused=()=>!active||$('setup').open||$('range').open||$('panel').open||document.hidden||innerHeight>innerWidth||!$('death').hidden||!$('end').hidden
const ready=()=>!paused()&&(mobile()||document.pointerLockElement)
function turn(x,y,touch=false){flick=Math.max(flick,Math.hypot(x,y));const d=(touch&&Math.hypot(x,y)<15?drag:1)*(scope?(sniping?cfg.sniper:cfg.zoom):cfg.sens)*.01*(touch?3/Math.max(340,innerHeight):.0024);yaw-=d*x;pitch=Math.max(-1.52,Math.min(1.52,pitch-d*y))}
window.addEventListener('keydown',e=>{if(!active||$('setup').open||$('range').open||$('panel').open)return;if(e.code==='KeyP')return settings();if(!ready())return;e.preventDefault();keys.add(e.code);if(e.repeat)return;if(e.code.startsWith('Shift')&&cfg.sprintMode==='切换')runLatch=!runLatch;if(e.code==='Space')jump=true;if(e.code==='KeyV')quick=true;if(e.code==='KeyE')pulse=true;if(e.code==='KeyQ')skill=true;if(e.code==='Digit1')slot=0;if(e.code==='Digit2')slot=2;if(e.code==='Digit3')slot=1})
window.addEventListener('keyup',e=>keys.delete(e.code))
let lastMotion=0,lastSpeed=0,lockAt=0
 document.addEventListener('pointerlockchange',()=>{lockAt=performance.now();lastMotion=lastSpeed=0})
 window.addEventListener('mousemove',e=>{
   if(!ready()||mobile())return
   const now=performance.now(),x=e.movementX,y=e.movementY,n=Math.hypot(x,y)
   if(!n||!Number.isFinite(n))return
   const dt=Math.max(1,Math.min(16,now-lastMotion)),limit=Math.max(105,dt*14,lastSpeed*dt*5)
   if((now-lockAt<55&&n>85)||n>Math.max(innerWidth,innerHeight)*.85)return
   const gain=n>limit?limit/n:1
   lastMotion=now;lastSpeed=.65*lastSpeed+.35*n*gain/dt
   turn(x*gain,y*gain)
 })
window.addEventListener('wheel',()=>{if(ready()&&!mobile())slot=(slot+(e.deltaY>0?2:1))%3})
window.addEventListener('mousedown',e=>{if(!ready()||mobile())return;if(e.button===0){keys.add('fire');tap=true}if(e.button===2&&slot===1){parry=true;return}if(e.button===2&&slot!==2)scope=cfg.adsMode==='切换'?!scope:true})
window.addEventListener('mouseup',e=>{if(e.button===0)keys.delete('fire');if(e.button===2&&cfg.adsMode==='长按')scope=false})
window.addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('pointerlockchange',reset);document.addEventListener('visibilitychange',reset);window.addEventListener('blur',reset);window.addEventListener('resize',reset)
function joy(x,y){const b=$('stick').getBoundingClientRect(),r=b.width*.42,dx=x-b.left-b.width/2,dy=y-b.top-b.height/2,f=Math.max(r,Math.hypot(dx,dy));joyX=dx/f;joyZ=-dy/f;$('stick').firstChild.style.transform=`translate(${joyX*r}px,${-joyZ*r}px)`}
$('hud').onpointerdown=e=>{
 if(!mobile()||paused()||e.target.closest('.settings,#kit'))return
 const x=e.clientX,y=e.clientY,a=e.target.dataset.action||(e.target.closest('#stick')?'joy':'look');e.preventDefault();$('hud').setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x,y,a});if(a==='joy')joy(x,y);if(a==='jump')jump=true;if(a==='pulse')pulse=true;if(a==='skill')skill=true;if(a==='fire')tap=true;if(a==='dash'&&cfg.sprintMode==='切换')runLatch=!runLatch;if(a==='aim'&&slot===1)parry=true;else if(a==='aim'&&slot!==2)scope=cfg.adsMode==='切换'?!scope:true;if(a==='swap')slot=slot===1?0:1;if(a==='side')slot=slot===2?0:2
}
$('hud').onpointermove=e=>{const p=pointers.get(e.pointerId);if(!p)return;const x=e.clientX,y=e.clientY;if(p.a==='joy')joy(x,y);if(['look','fire','aim'].includes(p.a))turn(x-p.x,y-p.y,true);p.x=x;p.y=y}
$('hud').onpointerup=$('hud').onpointercancel=$('hud').onlostpointercapture=e=>{if(pointers.get(e.pointerId)?.a==='joy'){joyX=joyZ=0;$('stick').firstChild.style.transform=''}if(pointers.get(e.pointerId)?.a==='aim'&&cfg.adsMode==='长按')scope=false;pointers.delete(e.pointerId)}
export function sample(p,arena){
 $('resume').hidden=!!(mobile()||document.pointerLockElement||paused());if(slot===2)scope=false;$('aim').hidden=slot===2
 if(slot===1)scope=false
 const on=!!ready(),x=mobile()?joyX:+keys.has('KeyD')-keys.has('KeyA'),z=mobile()?joyZ:+keys.has('KeyW')-keys.has('KeyS')
 sniping=slot===0&&(p.gun===3||p.gun===6)
 const run=cfg.sprintMode==='自动'?Math.hypot(x,z)>.86:cfg.sprintMode==='切换'?runLatch:pressed('dash')||keys.has('ShiftLeft')||keys.has('ShiftRight')
 $('dash').hidden=cfg.sprintMode==='自动';$('dash').classList.toggle('on',run);$('aim').classList.toggle('on',scope)
 const input={parry:on&&parry,pulse:on&&pulse,quick:on&&quick,yaw,pitch,slot,x:on?x:0,z:on?z:0,sprint:on&&run,jump:on&&jump,skill:on&&skill,fire:on&&(tap||pressed('fire')),aim:on&&scope,slide:on&&(pressed('slide')||keys.has('ControlLeft')||keys.has('KeyC')),reload:on&&(pressed('reload')||keys.has('KeyR')||(!slot&&p.ammo===0))};jump=skill=tap=false;quick=pulse=parry=false;assist(arena,p,input);return input
}

import {visible} from './sim.js'
var focusId=null,drag=1,flick=0
function assist(w,p,i){
 const strength=({'轻微':.5,'标准':1,'强':1.45})[cfg.assist]||0,fast=flick>14;flick=0;drag=1
 let best=null,score=Infinity
 if(strength&&mobile()&&ready()&&!fast&&!p.dead&&!p.slot&&!i.slot&&!p.reload&&!p.lock&&!i.skill){
 const cone=(i.aim?((p.gun===3||p.gun===6)?.026:.088):.117)*(strength*.3+.7)
 for(const q of Object.values(w.players)){
 if(q===p||q.dead||q.hp<=0)continue
 const x=p.x-q.x,z=p.z-q.z,d=Math.hypot(x,z),dy=q.y-p.y-.48
 if(d<.6||d>[52,34,19,85,0,0,95][p.gun])continue
 const dx=Math.atan2(x,z)-yaw,ax=Math.atan2(Math.sin(dx),Math.cos(dx)),ay=Math.atan2(dy,d)-pitch,err=Math.hypot(ax*Math.cos(pitch),ay),cost=err*(focusId===q.id?.72:1)
 if(err>cone||cost>=score||!visible(w,p,{x:q.x,y:q.y-.48,z:q.z}))continue
 best={ax,ay,err,id:q.id};score=cost
 }
 }
 focusId=best?.id;const cross=$('cross');cross.style.color=best?'#72ffcf':''
 if(!best)return
 drag=1-strength*.27
 if(!i.aim&&!i.fire)return
 const factor=Math.min(.165*strength,((p.gun===3||p.gun===6)&&i.aim?.002:.011)*strength/Math.max(.0001,best.err))
 i.yaw=yaw+=best.ax*factor;i.pitch=pitch=Math.max(-1.52,Math.min(1.52,pitch+best.ay*factor))
}
