import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {networkInterfaces} from 'node:os'
import {randomUUID,randomInt} from 'node:crypto'
import {WebSocketServer} from 'ws'
import qr from 'qrcode-terminal'
import {create,add,step,fillBots,thinkBots,activate,seedField} from './docs/sim.js'
const port=Number(process.env.PORT||8787), rooms=new Map(), seats=new Map()
const mime={html:'text/html',css:'text/css',js:'text/javascript',txt:'text/plain'}
const server=http.createServer(async(req,res)=>{
 const path=req.url.split('?')[0].replace(/^\//,'')||'index.html'
 if(!/^[\w.-]+\.(js|css|html|txt)$/.test(path)){res.writeHead(404).end();return}
 try{const body=await readFile(new URL('docs/'+path,import.meta.url));res.writeHead(200,{'Content-Type':mime[path.split('.').pop()]+'; charset=utf-8','Cache-Control':'no-cache'}).end(body)}catch{res.writeHead(404).end()}
})
const wss=new WebSocketServer({server,maxPayload:2048,verifyClient:({origin,req})=>!origin||['http://','https://'].some(s=>origin===s+req.headers.host)})
const send=(ws,obj)=>{if(ws?.readyState===1)ws.send(JSON.stringify(obj))}
function drop(s){if(!s)return;const r=s.room;r.members.delete(s.id);seats.delete(s.token);delete r.world.players[s.id];if(r.world.host===s.id)r.world.host=r.members.keys().next().value;if(!r.members.size)rooms.delete(r.code)}
const valid=(v,n)=>Number.isInteger(v)&&v>=0&&v<n
const num=(x,k=1)=>Number.isFinite(x)?Math.max(-k,Math.min(k,x)):0
wss.on('connection',ws=>{
 let s,quota=240,since=Date.now()
 const error=msg=>send(ws,{type:'error',msg})
 ws.on('error',()=>ws.terminate())
 ws.on('close',()=>{if(s?.ws===ws){s.ws=null;s.until=Date.now()+15000;s.input={}}})
 ws.on('message',raw=>{
  if(Date.now()-since>1000){since=Date.now();quota=240}if(--quota<0)return
  let m;try{m=JSON.parse(raw)}catch{return}if(!m||typeof m!=='object')return
  if(m.type==='ping')return send(ws,{type:'pong',t:m.t})
  if(!s&&m.type==='join'){
   if(m.token){const prev=seats.get(m.token);if(!prev||prev.ws||prev.until<Date.now())return error('重连席位已失效');s=prev;s.ws=ws}
   else{
    if(!valid(m.hero,5)||![0,1,2,3,6,9].includes(m.gun)||![4,5,8].includes(m.blade))return error('配装无效')
    if(m.custom){if(typeof m.custom!=='string'||!/^\d{4}$/.test(m.custom)||m.code)return error('请输入四位数字');if(rooms.has(m.custom))return error('房间号已被使用')}
 let r=rooms.get(m.code)
    if(m.code&&!r)return error('房间不存在')
    if(!m.code){let code=m.custom;if(!code)do{code=String(randomInt(1000,10000))}while(rooms.has(code));if(rooms.size>=128)return error('服务器繁忙');r={code,practice:!!m.practice,world:create(!!m.practice,m),members:new Map()};rooms.set(code,r)}
    if(r.members.size>=8||r.world.winner)return error('房间已满或本局已结束')
    const id=randomUUID().slice(0,8),token=randomUUID();s={id,token,ws,room:r,input:{},seq:0};seats.set(token,s);r.members.set(id,s)
    r.world.host??=id;activate(r.world);fillBots(r.world,r.members.size);add(r.world,id,String(m.name||'行者').trim().slice(0,10)||'行者',m.hero,m.gun,m.blade).secondary=m.secondary===1?1:0
   }
   s.cursor=0;const r=s.room;return send(ws,{type:'joined',id:s.id,token:s.token,code:r.code,practice:r.practice})
  }
  if(!s)return
  if(m.type==='leave'){drop(s);s=null;ws.close();return}
  const p=s.room.world.players[s.id]
  if(m.type==='infinite'&&s.room.practice){s.room.world.infinite=!!m.value;return}
  if(m.type==='equip'&&s.room.practice&&!p.dead&&!p.guard&&!p.sheathe&&valid(m.hero,5)&&[0,1,2,3,6,9].includes(m.gun)&&[4,5,8].includes(m.blade)&&Date.now()-(s.equipped||0)>500){
 const w=s.room.world;activate(w);const q=add(w,p.id,p.name,m.hero,m.gun,m.blade);for(const k of ['x','y','z','yaw','pitch','score','ground','airJump','deaths'])q[k]=p[k];q.secondary=m.secondary===1?1:0;q.slot=valid(m.slot,3)?m.slot:0;s.equipped=Date.now();if(valid(m.demo,5))seedField(w,q,m.demo);return}
   if(m.type==='bots'&&s.id===s.room.world.host&&valid(m.count,8)&&valid(m.level,3)){const r=s.room;r.world.count=m.count;r.world.level=m.level;activate(r.world);fillBots(r.world,r.members.size);return}
  if(m.type==='loadout'&&p.dead>0&&[0,1,2,3,6,9].includes(m.gun)&&[4,5,8].includes(m.blade)){if(valid(m.hero,5))p.nextHero=m.hero;p.nextSecondary=m.secondary===1?1:0;p.nextGun=m.gun;p.nextBlade=m.blade}
  if(m.type!=='i'||!Number.isSafeInteger(m.seq)||m.seq<=s.seq)return
  const a=s.input;s.seq=m.seq;s.last=Date.now();s.input={x:num(m.x),z:num(m.z),yaw:num(m.yaw,1e5),pitch:num(m.pitch,1.52),slot:m.slot===2?2:m.slot===1?1:0}
  for(const k of ['sprint','fire','aim','slide','reload'])s.input[k]=!!m[k]
  for(const k of ['jump','skill','quick','pulse','parry'])s.input[k]=!!(a[k]||m[k])
  // Preserve short taps between simulation ticks without repeating on release.
  for(const k of ['fire','slide','reload'])if(m[k])(s.taps??={})[k]=true
 })
})
let tick=0,next=performance.now()
function run(){tick++;const now=Date.now()
 for(const r of rooms.values()){
  const w=r.world,inputs={},ack={}
  for(const s of r.members.values()){
   if(!s.ws&&s.until<now){drop(s);continue}
   const p=w.players[s.id];inputs[s.id]=s.ws&&now-s.last<400?{...s.input,...s.taps}:{x:0,z:0,yaw:p.yaw,pitch:p.pitch,slot:p.slot};s.taps=null;ack[s.id]=s.seq
  }
  if(!r.members.size)continue
  activate(w);fillBots(w,r.members.size);thinkBots(w,inputs);const wait=!r.practice&&Object.keys(w.players).length<2
  if(!w.winner){if(wait)w.idle=(w.idle||0)+1/60;step(w,inputs)}
  for(const s of r.members.values()){s.input.jump=s.input.skill=s.input.quick=s.input.pulse=s.input.parry=false}
  if(tick%3===0){const state={...w,gone:undefined};for(const s of r.members.values())if(s.ws?.readyState===1&&s.ws.bufferedAmount<131072){send(s.ws,{type:'s',w:state,ack,wait,offset:s.cursor,changes:w.gone.slice(s.cursor)});s.cursor=w.gone.length}w.events.length=0}
  if(w.winner){r.end??=now+12000;if(now>r.end)for(const s of r.members.values()){drop(s);s.ws?.close()}}
 }
}
setInterval(()=>{const now=performance.now();if(now-next>200)next=now;while(next<=now){run();next+=1000/60}},4)
server.listen(port,process.env.HOST||'0.0.0.0',()=>{
 console.log('WUXING  /  http://localhost:'+port)
 if(process.env.HOST!=='127.0.0.1')for(const n of Object.values(networkInterfaces()).flat())if(n.family==='IPv4'&&!n.internal){const url=`http://${n.address}:${port}`;console.log(url);qr.generate(url,{small:true})}
})
