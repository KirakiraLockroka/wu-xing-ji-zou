import {voxelMap,key,editCell} from './terrain.js'
// Shared fixed-tick arena. Coordinates in metres, velocities in m/s, timers in seconds.
const dt = 1 / 60, radius = .36, height = 1.8
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n))
const finite = n => Number.isFinite(n) ? n : 0
const decay = n => n > dt + 1e-8 ? n - dt : 0
const box = (x,y,z,w,h,d) => ({x,y,z,w,h,d})
const eye = p => ({x:p.x, y:p.y+1.6, z:p.z})
function forward(p) {
  const c = Math.cos(p.pitch)
  return {x:-Math.sin(p.yaw)*c, y:Math.sin(p.pitch), z:-Math.cos(p.yaw)*c}
}
function along(a,b,t) {
  return {x:a.x+b.x*t, y:a.y+b.y*t, z:a.z+b.z*t}
}
// Slab intersection; d must be a unit direction for the result to be in metres.
function intersect(o,d,b) {if(b.gone)return Infinity;
  let near=0, far=Infinity
  for (const [axis,size] of [['x','w'],['y','h'],['z','d']]) {
    const delta=b[axis]-o[axis], half=b[size]/2, v=d[axis]
    if (Math.abs(v)<1e-8) {
      if (Math.abs(delta)>half) return Infinity
      continue
    }
    const a=(delta-half)/v, c=(delta+half)/v
    near=Math.max(near,Math.min(a,c))
    far=Math.min(far,Math.max(a,c))
    if (near>far) return Infinity
  }
  return near
}
function solidDistance(world,o,d) {
  let t=trace(o,d)?.distance??Infinity
  for (const b of world.rocks) t=Math.min(t,intersect(o,d,b))
  return t
}
// The open court separates two rotationally symmetric freerunning lanes.
export let walls = [box(-50.5,10,0,1,20,82),box(50.5,10,0,1,20,82),
  box(0,10,-40.5,100,20,1),box(0,10,40.5,100,20,1)]
let spawns=[]
for (const s of [-1,1]) {
  const block=(x,z,w,h,d,y=0)=>walls.push(box(x*s,y+h/2,z*s,w,h,d))
  block(10,3,1.5,8,23)
  block(19,-5,1.5,14,29)
  block(28,5,1.5,18,23)
  block(28,-22,1.5,10,13)
  block(10,-24,1.5,8,14)
  // Both halves of the broken bridge have two stepping approaches.
  block(6,-8*s,7,.8,4,4.2)
  block(7,-13*s,4,2.4,4)
  block(14.5,-8*s,5,2.5,4)
  block(36,1,9,4.5,10)
  block(36,8,5,2.2,4)
  block(36,-6,5,2.2,4)
  for (const z of [-26,24]) {
    block(39,z,10,2.2,2); block(43,z+3,2,2.2,5)
    block(19,z+3,7,1.3,2)
  }
  block(4,29,8,2.4,2); block(7,26,2,2.4,5)
  block(45,0,2,1.2,7)
  for(const [x,z] of [[46,35],[-36,34],[13,34],[24,13],[46,-17],[-14,18]]) spawns.push({x:x*s,z:z*s})
}
// Static broad phase: the expanded cells include the largest single tick displacement.
const original={walls,spawns,cells:new Map()};let cells=original.cells
const cache=new Map()
export function activate(w){
 if(!w.voxel){({walls,spawns,cells}=original);return}
 if(!w.geo){const key=w.match;let v=cache.get(key);if(!v){v=voxelMap(w.court);v.cells=new Map();v.applied=0;cache.set(key,v);if(cache.size>2)cache.delete(cache.keys().next().value)}Object.defineProperty(w,'geo',{value:v})}
 const v=w.geo;({walls,spawns,cells}=v);while(v.applied<w.gone.length)editCell(v,w.gone[v.applied++])
}
function cell(x,y,z){if(x< -51||x>50||z< -41||z>40||y< -4||y>20)return;const b=walls.terrain.grid.get(key(x,y,z));return b&&!b.gone?b:null}
function trace(o,d){let x=Math.floor(o.x),y=Math.floor(o.y),z=Math.floor(o.z),distance=0
 const i=Math.sign(d.x),j=Math.sign(d.y),k=Math.sign(d.z),dx=Math.abs(1/d.x),dy=Math.abs(1/d.y),dz=Math.abs(1/d.z)
 let a=i?(x+(i>0)-o.x)/d.x:Infinity,b=j?(y+(j>0)-o.y)/d.y:Infinity,c=k?(z+(k>0)-o.z)/d.z:Infinity
 for(let n=0;n<320&&distance<=165;n++){const block=cell(x,y,z);if(block)return {block,distance};if(a<=b&&a<=c){distance=a;a+=dx;x+=i}else if(b<=c){distance=b;b+=dy;y+=j}else{distance=c;c+=dz;z+=k}}}
// Heavy sniper k6: a straight ray passes thin destructible cover but normal
// solid walls (>= 2 m of continuous material) still stop it. Each pierced cover
// object keeps its own damage, diluted 15% per object pierced before it:
// 100% -> 85% -> 72.25% ... (floor 25%). Players in line are struck too: the
// first player takes 100%, each further pierced cover/shooter pass dilutes the
// next target by 15%. Other weapons are unchanged.
const pierceDecay=.85
// Ray interval [near,far] inside a solid box, or null.
function span(o,d,b){if(b.gone)return null
  let near=0,far=Infinity
  for(const [ax,sz] of [['x','w'],['y','h'],['z','d']]){
    const delta=b[ax]-o[ax],half=b[sz]/2,v=d[ax]
    if(Math.abs(v)<1e-8){if(Math.abs(delta)>half)return null;continue}
    const a=(delta-half)/v,c=(delta+half)/v
    near=Math.max(near,Math.min(a,c));far=Math.min(far,Math.max(a,c))
    if(near>far)return null
  }
  return {near,far}
}
function firstSolid(w,o,d,limit){ // nearest rock/voxel in [0,limit]
  let best=null
  for(const r of w.rocks){const sp=span(o,d,r);if(sp&&sp.near<=limit+1e-6&&(!best||sp.near<best.near))best={b:r,...sp}}
  const h=trace(o,d)
  if(h&&h.block.voxel&&!h.block.gone&&h.distance<=limit+1e-6&&(!best||h.distance<best.near))
    best={b:h.block,near:h.distance,far:farVoxel(w,o,d,h.block,h.distance)}
  return best
}
function farVoxel(w,o,d,block,near){ // exit distance of the contiguous voxel run
  let far=near,x=Math.floor(o.x+d.x*(near+1e-4)),y=Math.floor(o.y+d.y*(near+1e-4)),z=Math.floor(o.z+d.z*(near+1e-4)),last=null
  for(let n=0;n<32;n++){const c=cell(x,y,z);if(!c||c===last)break;last=c
    const sp=span(o,d,c);if(!sp)break;far=Math.max(far,sp.far);x=Math.floor(o.x+d.x*(far+1e-4));y=Math.floor(o.y+d.y*(far+1e-4));z=Math.floor(o.z+d.z*(far+1e-4))}
  return far
}
function heavyRay(w,origin,d,shooter){ // shooter excluded, full penetration path up to 160 m
  const players=[];for(const q of Object.values(w.players))if(q!==shooter&&!q.dead&&intersect(origin,d,body(q))>1e-4){const t=intersect(origin,d,body(q));if(t<=160)players.push({q,t})}
  players.sort((a,b)=>a.t-b.t)
  const events=[],seen=new Set,seenWalls=new Set;let t=0,limit=160,guard=0
  const passPlayers=at=>{for(const pl of players)if(pl.t>t+1e-6&&pl.t<at-1e-6&&!seen.has(pl.q.id))
    {seen.add(pl.q.id);events.push({kind:'player',p:pl.q,t:pl.t})}}
  while(t<limit-1e-5&&guard++<48){
    const from=along(origin,d,t),remain=limit-t
    const h=trace(from,d)
    const geo=firstSolid(w,from,d,Math.min(remain,solidDistance(w,from,d)))
    // first thing on the ray: rock/voxel at near, or bare trace wall, or open air
    const hit=geo|| (h&&h.distance<remain? {b:h.block,near:h.distance,far:h.distance}:null)
    if(!hit){passPlayers(limit);t+=remain;break}
    const at=t+hit.near,thick=Math.min(hit.far-hit.near,remain-hit.near)
    passPlayers(at)
    if(!seenWalls.has(hit.b)){seenWalls.add(hit.b);events.push({kind:'wall',b:hit.b,t:at,depth:thick})}
    // a solid run of 2 m or more stops the shot; thinner cover is pierced
    if(thick>=2-1e-3){limit=at;break}
    t=at+Math.max(thick,1e-4)
  }
  for(const pl of players)if(pl.t<=limit+1e-6&&!seen.has(pl.q.id)){seen.add(pl.q.id);events.push({kind:'player',p:pl.q,t:pl.t})}
  events.sort((a,b)=>a.t-b.t)
  return {events,end:Math.min(limit,160),dilution:idx=>Math.max(.25,Math.pow(pierceDecay,idx))}
}
function chip(w,o,d,dist,dmg){for(const b of w.rocks)if(Math.abs(intersect(o,d,b)-dist)<.002){damageBlock(w,b,dmg);return}const hit=trace(o,d);if(hit&&Math.abs(hit.distance-dist)<.002)damageBlock(w,hit.block,dmg)}
function nearby(world,p){const a=world.rocks.slice();for(let x=Math.floor(p.x)-1;x<=Math.floor(p.x)+1;x++)for(let z=Math.floor(p.z)-1;z<=Math.floor(p.z)+1;z++)for(let y=Math.floor(p.y)-2;y<=Math.floor(p.y)+3;y++){const b=cell(x,y,z);if(b)a.push(b)}return a}
function groundAt(x,z){for(let y=19;y>=-4;y--)if(cell(Math.floor(x),y,Math.floor(z)))return y+1;return -3}
function support(x,z){let h=-3;for(const i of [-.35999,.35999])for(const j of [-.35999,.35999])h=Math.max(h,groundAt(x+i,z+j));return h}
function change(w,n){w.gone.push(n);editCell(w.geo,n);w.geo.applied=w.gone.length}
function settle(w,q){const angle=Math.random()*6.283,phase=Math.random()*6,boost=Math.random()<.5?-1:1
 for(let x=Math.floor(q.x)-5;x<=q.x+5;x++)for(let z=Math.floor(q.z)-5;z<=q.z+5;z++){
 const u=x+.5-q.x,v=z+.5-q.z,r=Math.hypot(u,v);if(r>5||x< -50||x>=50||z< -40||z>=40)continue
 const sign=(u*Math.cos(angle)+v*Math.sin(angle)+Math.sin(phase+v*1.2)*.95>0?1:-1)*boost
 let h=groundAt(x,z);if(Math.abs(h-q.y)>5.5)continue
 const depth=r<3&&Math.random()<.67?2:1
 for(let j=0;j<depth;j++)if(sign<0&&h> -3){change(w,key(x,--h,z))}else if(sign>0&&h<20){if(w.rocks.some(b=>overlaps(b,box(x+.5,h+.5,z+.5,1,1,1))))break;change(w,-key(x,h++,z))}
 }
 for(const p of Object.values(w.players)){if(p.dead)continue;for(let n=0;n<24;n++){const b=nearby(w,p).find(b=>overlaps(body(p),b));if(!b)break;p.y=b.y+b.h/2;p.vy=Math.max(0,p.vy)}}
}
const mags=[30,40,6,5,0,0,3,0,0,5], reloads=[1.6,1.45,.55,2.2,0,0,3.6,0,0,2.5]
const delays=[.1,1/15,.55,1,.4,.58,2.4,.19,.22], damage=[20,19,10,200,75,105,400,30,49]
const cds=[14,9,7,12,16]
const range=[[30,60,.75],[12,30,.55],[7,18,.35]]
export function create(practice=false,options={}) {
  const world={practice,players:Object.create(null),fires:[],rocks:[],rounds:[],fields:[],time:0,events:[],winner:''}
  Object.assign(world,{match:Math.random().toString(36).slice(2),voxel:true,court:options.map!=='sand',quakes:[],gone:[],control:!practice&&options.mode==='control',count:!practice&&Number.isInteger(options.count)?clamp(options.count,0,7):0,level:[0,1,2].includes(options.level)?options.level:1,infinite:!!(practice&&options.infinite)});activate(world)
 world.points=world.control?(world.voxel?world.geo.points:[{name:'A',x:-32,y:0,z:15},{name:'M',x:0,y:0,z:0},{name:'B',x:32,y:0,z:-15}]).map(a=>({...a,progress:0,owner:'',taking:'',clock:0})):[]
 if (practice) for (let i=0;i<3;i++) {
    const p=add(world,`bot${i}`,`移动靶 ${i+1}`,i,0,4)
    p.bot=true; p.lane=i; spawn(world,p)
  }
  return world
}
function chooseSpawn(world,p) {
  if(p.bot) return {x:(p.lane-1)*4,z:8-6*p.lane}
  if(world.practice){for(const x of [0,-3,3,-6,6,-8,8,1.5])if(!Object.values(world.players).some(a=>a!==p&&!a.dead&&Math.hypot(a.x-x,a.z-15)<1.3))return {x,z:15}}
  let best, bestValue=-Infinity
  const others=Object.values(world.players).filter(q=>q!==p && !q.dead)
  for (const point of spawns) {
    let nearest=150, visible=0
    for (const q of others) {
      const dx=point.x-q.x,dz=point.z-q.z,dy=-q.y
      const len=Math.hypot(dx,dy,dz)||.001
      nearest=Math.min(nearest,len)
      const dir={x:dx/len,y:dy/len,z:dz/len}, view=forward(q)
      if(view.x*dir.x+view.y*dir.y+view.z*dir.z>.45 && solidDistance(world,eye(q),dir)>=len) visible++
    }
    const value=nearest-visible*200-(nearest<4?1000:0)
    if(value>bestValue){best=point;bestValue=value}
  }
  return best
}
function spawn(world,p) {
  activate(world);const {x,z}=chooseSpawn(world,p)
 if(Number.isInteger(p.nextHero)&&p.nextHero!==p.hero){p.hero=p.nextHero;p.cd=0;p.charges=2}delete p.nextHero;p.charges??=2
  if(Number.isInteger(p.nextGun)&&p.nextGun>=0&&(p.nextGun<4||p.nextGun===6||p.nextGun===9)) p.gun=p.nextGun
  if(p.nextBlade===4||p.nextBlade===5||p.nextBlade===8) p.blade=p.nextBlade
  p.secondary=p.nextSecondary??p.secondary??0;delete p.nextSecondary;delete p.nextGun; delete p.nextBlade
  Object.assign(p,{x,y:support(x,z),z,vx:0,vy:0,vz:0,yaw:world.practice?0:Math.atan2(x,z),pitch:0,
    hp:150,shield:150,armor:0,ward:0,boost:0,side:12,rockAmmo:2,scan:0,tracking:null,ammo:mags[p.gun],slot:0,reload:0,
    dead:0,wall:0,slideBuffer:0,jumpBuffer:0,wallTime:0,blocked:null,ground:true,slide:0,slid:false,airJump:true,
    hook:null,aim:false,bind:0,chill:0,burn:0,tremor:0,burnTick:0,botClock:0,rise:0,drift:0,burst:0,channel:null,ec:0,link:0,slow:0,fragile:0,surge:0,quick:0,quickBuffer:0,sheathe:0,attempt:false,guard:0,guardCD:0,guardWait:0,hover:0,charge:0,beam:null,beamTicks:0,combo:-1,lastSlash:-99,lastShot:-99,lastHit:-99,lock:0,recovery:0})
}
export function add(world,id,name,hero=0,gun=0,blade=4) {
  const p={id,name,hero,gun,blade,cd:0,score:0,points:0}
  spawn(world,p)
  world.players[id]=p
  return p
}
function overlaps(a,b) {if(b.gone)return false;
  return Math.abs(a.x-b.x)<(a.w+b.w)/2-1e-7 && Math.abs(a.z-b.z)<(a.d+b.d)/2-1e-7 && Math.abs(a.y-b.y)<(a.h+b.h)/2-1e-7
}
function body(p,r=radius) { return box(p.x,p.y+height/2,p.z,2*r,height,2*r) }
function axisMove(p,blocks,axis,amount) {
  if (!amount) return true
  const positive=amount>0, size=axis==='x'?'w':axis==='z'?'d':'h'
  const extent=axis==='y'?(positive?height:0):radius
  p[axis]+=amount
  let free=true
  for(const b of blocks) if(overlaps(body(p),b)) {
    p[axis]=b[axis]+(positive?-1:1)*(b[size]/2+extent)
    free=false
  }
  if(axis==='y'&&p.y< -3) { p.y=-3; free=false }
  // The outer rim remains a boundary even after launching above its top.
  if(axis!=='y') {
    const limit=(axis==='x'?50:40)-radius
    if(Math.abs(p[axis])>limit) {p[axis]=Math.sign(p[axis])*limit;free=false}
  }
  if(!free) p['v'+axis]=0
  return free
}
// Tag a face by its coordinates rather than by array index: timed rocks can disappear.
function contact(p,blocks,c,s) {
  for(const b of blocks) {
    if(!overlaps(body(p,radius+.18),b)) continue
    const dx=p.x-b.x,dz=p.z-b.z
    const nx=Math.abs(dx)>=b.w/2+radius-1e-6?Math.sign(dx):0
    const nz=Math.abs(dz)>=b.d/2+radius-1e-6?Math.sign(dz):0
    const side=-(nx*c-nz*s)
    if(Math.abs(side)<.55||Math.abs(nx)+Math.abs(nz)!==1) continue
    const key=`${b.x}/${b.z}/${nx}/${nz}`
    if(p.blocked!==key) return {nx,nz,key,side:Math.sign(side)}
  }
}
function wish(p,i) {
  const x=clamp(finite(i.x),-1,1), z=clamp(finite(i.z),-1,1)
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw),len=Math.max(1,Math.hypot(x,z))
  return {x:(x*c-z*s)/len,z:(-x*s-z*c)/len,c,s}
}
export function move(world,p,i={}) {
  if(p.dead) return
  if(Number.isFinite(i.yaw)) p.yaw=i.yaw
  if(Number.isFinite(i.pitch)) p.pitch=clamp(i.pitch,-1.55,1.55)
  // k7 (smart pistol, secondary slot) has no right-click scope; tracking stays.
  const scoped=p.slot===2&&p.secondary!==1?false:!!i.aim
  p.aim=!p.channel&&!p.quick&&scoped&&p.slot!==1&&!p.reload
  const blocks=nearby(world,p), {x,z,c,s}=wish(p,i)
  // Sniper k3/k6: no movement penalty while cycling the bolt (reload>0); the
  // animation, fire rate and ordinary ADS slow-down are untouched. k7 has no
  // right-click scope but keeps its smart tracking.
  const speed=(p.aim?4:i.sprint?(p.slot===1&&p.blade===8?11.3:10):6.5)*(p.boost?1.12:1)*(p.bind?.48:p.slow?.72:p.chill?.78:1)*(p.surge?1.22:1)
  const face=!p.ground && contact(p,blocks,c,s)
  p.wall=0
  if(p.ground) {p.blocked=null;p.airJump=true;p.wallTime=0}
  if(i.slide&&!p.slid&&!p.slide)p.slideBuffer=.16
  if(i.jump)p.jumpBuffer=.12
  p.slideBuffer=decay(p.slideBuffer||0);p.jumpBuffer=decay(p.jumpBuffer||0)
  if(p.jumpBuffer&&(p.ground||p.airJump||p.hook||face)){i={...i,jump:true};p.jumpBuffer=0}
  if(p.ground&&p.slideBuffer&&!p.bind&&!p.tremor&&!p.slide&&Math.hypot(p.vx,p.vz)>5) {
    p.slideBuffer=0;const factor=18/Math.hypot(p.vx,p.vz)
    p.vx*=factor;p.vz*=factor;p.slide=1.06
  }
  p.slid=!!i.slide
  if(p.slide) {
    const vel=Math.hypot(p.vx,p.vz),delta=Math.atan2(p.vx*z-p.vz*x,p.vx*x+p.vz*z),rot=vel>1&&(x||z)?clamp(delta,-.022,.022):0
    const svx=p.vx*Math.cos(rot)-p.vz*Math.sin(rot);p.vz=p.vx*Math.sin(rot)+p.vz*Math.cos(rot);p.vx=svx
    const drag=Math.exp(-.82*dt*(p.hero===2?.7:1))
    p.vx*=drag;p.vz*=drag;p.slide=decay(p.slide)
  } else {
    // A wall kick needs enough lateral carry to cross the 7.5 m lanes.
    const accel=p.ground ? .35 : p.hook ? .012 : p.blocked ? .028 : .047
    p.vx+=(x*speed-p.vx)*accel; p.vz+=(z*speed-p.vz)*accel
  }
  p.vy-=25*dt
  if(face && !p.hook && (i.z>0||i.jump)) {
    p.wallTime+=dt
    if(p.wallTime>=2-1e-8) {p.blocked=face.key;p.wallTime=0}
    else {
      p.slide=0;p.wall=face.side
      p.vy=Math.max(-1.4,p.vy+20*dt)
      if(face.nx) {p.vx=-face.nx; p.vz=-Math.sign(c)*10}
      else {p.vz=-face.nz;p.vx=-Math.sign(s)*10}
    }
  }
  if(i.jump) {
    p.slide=0
    if(p.hook) {p.hook=null;p.vy=Math.max(8,p.vy)}
    else if(p.wall) {
      p.vx+=face.nx*19;p.vz+=face.nz*19;p.vy=10*(p.hero===1?1.15:1)
      p.wall=0;p.wallTime=0;p.blocked=face.key
    } else if(p.ground||p.airJump) {
      if(!p.ground) p.airJump=false
      p.vy=12
    }
  }
  if(p.hook) {
    const a=eye(p),h=p.hook,dx=h.x-a.x,dy=h.y-a.y,dz=h.z-a.z
    const dist=Math.hypot(dx,dy,dz)||.001,dir={x:dx/dist,y:dy/dist,z:dz/dist}
    if(dist<1.2||dist>41||solidDistance(world,a,dir)<dist-.1) p.hook=null
    else {
      // Only change radial velocity: tangential momentum produces the swing.
      const radial=(p.vx*dx+p.vy*dy+p.vz*dz)/dist
      const pull=Math.min(48*dt,Math.max(0,19-radial))/dist
      p.vx+=dx*pull;p.vy+=dy*pull;p.vz+=dz*pull
    }
  }
  for(const k of ['vx','vy','vz']) p[k]=clamp(p[k],-32,32)
  axisMove(p,blocks,'x',p.vx*dt);axisMove(p,blocks,'z',p.vz*dt)
  if(p.hover){
     if(i.jump||i.slot!=null&&i.slot!==1){p.guard=p.hover=0}
     else {p.vy=0;p.wall=0;p.hover=decay(p.hover)}
   }
   const falling=p.vy<0
  p.ground=!axisMove(p,blocks,'y',p.vy*dt)&&falling
  if(p.ground) p.wall=0
}
function cast(world,p,i) {
  const fail=msg=>world.events.push({type:'error',id:p.id,msg})
  if(p.cd&&(![1,2].includes(p.hero)||p.charges<=0)) return fail('技能冷却中')
  const origin=eye(p), d=forward(p), t=solidDistance(world,origin,d)
  let blast;switch(p.hero) {
    case 0: p.armor=60; p.ward=3; break
    case 1:
      if(t>40||t<1.2) return fail('40 米内没有可用锚点')
      p.hook=along(origin,d,t);break
    case 2: {
      const v=wish(p,i), blocks=nearby(world,p)
      const len=Math.hypot(v.x,v.z)
      const x=len?v.x/len:-v.s,z=len?v.z/len:-v.c
      for(let n=0;n<35;n++) {
        if(!axisMove(p,nearby(world,p),'x',x*.2)||!axisMove(p,nearby(world,p),'z',z*.2)) break
      }
      break
    }
    case 3: {
      let impact=Math.min(t,45)
      for(const q of Object.values(world.players))if(q!==p&&!q.dead)impact=Math.min(impact,intersect(origin,d,body(q)))
      blast=along(origin,d,Math.max(0,impact-.055))
      demolish(world,blast,3.75,120);ignite(world,blast,p.id)
      world.events.push({type:'blast',id:p.id,...blast})
      for(const q of Object.values(world.players)){
        if(q===p||q.dead)continue
        const mid={x:q.x,y:clamp(blast.y,q.y+.15,q.y+1.65),z:q.z},dist=gap(blast,mid)
        if(dist>5)continue
        if(dist>.01&&solidDistance(world,blast,{x:(mid.x-blast.x)/dist,y:(mid.y-blast.y)/dist,z:(mid.z-blast.z)/dist})<dist-.025)continue
        hurt(world,p,q,Math.round(120-20*clamp((dist-1)/4,0,1)),mid)
      }break
    }
    case 4: {
      const across=Math.abs(d.z)>Math.abs(d.x),x=p.x-4*Math.sin(p.yaw),z=p.z-4*Math.cos(p.yaw)
      const baseY=groundAt(x,z),r=box(x,baseY+2,z,across?6:1,4,across?1:6)
      const starts=world.practice?[{x:0,z:15},...[-1,0,1].map(n=>({x:n*4,z:2-n*6}))]:spawns
      if(Math.abs(x)+r.w/2>=50||Math.abs(z)+r.d/2>=40||
        walls.concat(world.rocks).some(b=>overlaps(b,r))||
        Object.values(world.players).some(q=>!q.dead&&overlaps(body(q,1),r))||
        starts.some(q=>overlaps(body({...q,y:0},1.2),r))) return fail('岩壁位置受阻或靠近出生点')
      for(let i=-2.5;i<3;i++)for(let j=.5;j<4;j++)world.rocks.push({...box(x+(across?i:0),j+baseY,z+(across?0:i),1,1,1),hp:80,maxHp:80,id:p.id,life:6});blast=r;break
    }
    default:return
  }
  p.link=3;if(p.hero===1||p.hero===2){p.charges--;if(!p.cd)p.cd=cds[p.hero]}else p.cd=cds[p.hero];const end=[eye(p),p.hook,eye(p),blast,blast][p.hero];world.events.push({type:'skill',id:p.id,hero:p.hero,origin,end:{x:end.x,y:end.y,z:end.z},across:end.w===6})
}
function hurt(world,p,q,n,point=null,head=false) {
  if(!p||q.dead||p===q) return
  if(q.fragile)n*=1.15;const before=q.shield, dmg=Math.min(n,q.hp+q.shield+q.armor)
  const ward=Math.min(q.armor,n);q.armor-=ward;n-=ward
  const absorbed=Math.min(q.shield,n);q.shield-=absorbed;n-=absorbed
  q.hp=Math.max(0,q.hp-n);q.lastHit=world.time
  if(before&&!q.shield&&p.hero===3&&!p.dead) p.boost=2
  world.events.push({type:'hit',id:p.id,target:q.id,damage:dmg,point,head,shield:!!(before||ward),broken:!!before&&!q.shield,kill:q.hp<1e-7})
  if(q.hp<1e-7) {
    q.hover=q.charge=q.beamTicks=q.guard=0;q.beam=null;q.channel=null;q.hp=0;q.dead=3;q.deaths=(q.deaths||0)+1
    q.ward=q.boost=q.slide=q.wall=q.armor=q.reload=0;q.hook=null;q.aim=false
    p.score++
    world.events.push({type:'kill',id:p.id,target:q.id})
  }
}
function spreadDir(p,angle) {
  if(!angle) return forward(p)
  const theta=Math.random()*2*Math.PI,r=Math.sqrt(Math.random())*angle
  return forward({yaw:p.yaw+Math.cos(theta)*r,pitch:p.pitch+Math.sin(theta)*r})
}
function climb(p,k){const force=[.0064,.0026,.013,.016,0,0,.023,.005][k]*(p.aim?.72:1)
 p.rise=Math.min(k===0?.044:.028,p.rise+force);p.drift=clamp(p.drift*.76+Math.sin(++p.burst*1.81)*force*.39,-.004,.004)}
function shoot(world,p,w) {
  const origin=eye(p)
  const angle=(w===3||w===6)?0:w===0?(p.aim?.0015:.023+Math.min(.012,p.burst*.0015)+(p.ground?0:.009)):[.003,.008,.055][w]*(p.aim?.5:1)
  const hits=new Map()
  for(let n=0;n<(w===2?10:1);n++) {
    const d=spreadDir({yaw:p.yaw+p.drift,pitch:clamp(p.pitch+p.rise,-1.55,1.55)},angle)
    if(w===6){ // Heavy sniper k6: finite penetration, see heavyRay above.
      // Each victim/cover already passed on this ray dilutes everything after
      // it: first target 400, next 340, then 289, ... (floor 25%).
      const ray=heavyRay(world,origin,d),dilute=ray.dilution;let passed=0;const pierced=new Set()
      for(const ev of ray.events){
        if(ev.kind==='player'){
          const pt=along(origin,d,ev.t),head=pt.y-ev.p.y>=1.45
          let dmg=damage[w]*dilute(passed++)
          if(ev.p.wall&&ev.p.hero===0)dmg*=.9
          const prior=hits.get(ev.p);hits.set(ev.p,{sum:(prior?.sum||0)+dmg,end:pt,head})
        }else if(!ev.b.gone&&!pierced.has(ev.b)){
          damageBlock(world,ev.b,damage[w]*dilute(passed++));pierced.add(ev.b)
        }
      }
      world.events.push({type:'shot',id:p.id,...origin,tx:ray.end.x,ty:ray.end.y,tz:ray.end.z})
      continue
    }
    let target=null,dist=Math.min(160,solidDistance(world,origin,d))
    for(const q of Object.values(world.players)) {
      if(q===p||q.dead) continue
      const t=intersect(origin,d,body(q))
      if(t<dist){dist=t;target=q}
    }
    const end=along(origin,d,dist);if(!target)chip(world,origin,d,dist,damage[w])
    world.events.push({type:'shot',id:p.id,...origin,tx:end.x,ty:end.y,tz:end.z})
    if(target) {
      let dmg=damage[w]+(w===2?7*clamp((7-dist)/3,0,1):0)
      if(range[w]) {
        const [start,stop,min]=range[w]
        dmg*=1-(1-min)*clamp((dist-start)/(stop-start),0,1)
      }
      if(end.y-target.y>=1.45) dmg*=[1.85,1.35,1,2,1,1,1][w]
      if(target.wall&&target.hero===0) dmg*=.9
      const prior=hits.get(target);hits.set(target,{sum:(prior?.sum||0)+dmg,end,head:w!==2&&end.y-target.y>=1.45})
    }
  }
  for(const [q,n] of hits) if(!deflect(world,p,q,n.sum,false))hurt(world,p,q,n.sum,n.end,n.head)
}
function swing(world,p,w) {
  p.combo=world.time-p.lastSlash>1.3?0:(p.combo+1)%4;p.lastSlash=world.time
  const o=eye(p), d=forward(p),reach=(w===8?1.72:w===4?2.4:3)+(p.combo===2?.65:0)
  // Brief, collision-checked lunge; never rotate the actual input axes.
   let best=null,score=-Infinity
   for(const q of Object.values(world.players)){
     if(q===p||q.dead)continue
     const dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z,len=Math.hypot(dx,dy,dz)||.001
     if(len>reach+.62||Math.abs(dy)>1.7)continue
     const towards={x:dx/len,y:dy/len,z:dz/len},dot=d.x*towards.x+d.y*towards.y+d.z*towards.z
     if(dot<.78||dot-len*.04<=score||solidDistance(world,o,towards)<len)continue
     best={towards,len};score=dot-len*.04
   }
   if(best){
     const pull=clamp(best.len-reach*.77,0,.64),v=best.towards,blocks=nearby(world,p)
     for(let j=0;j<4&&pull>0;j++){
       if(!axisMove(p,blocks,'x',v.x*pull/4)||!axisMove(p,blocks,'z',v.z*pull/4))break
     }
     Object.assign(o,eye(p));const mix={x:d.x+v.x*.9,y:d.y+v.y*.9,z:d.z+v.z*.9},l=Math.hypot(mix.x,mix.y,mix.z)
     d.x=mix.x/l;d.y=mix.y/l;d.z=mix.z/l
   }
   const end=along(o,d,reach)
  world.events.push({type:'shot',id:p.id,...o,blade:w,yaw:p.yaw,combo:p.combo})
  const victims=[]
  for(const q of Object.values(world.players)) {
    if(q===p||q.dead) continue
    const x=q.x-p.x,y=q.y-p.y,z=q.z-p.z,dist=Math.hypot(x,y,z)||.001
    if(dist>reach||(d.x*x+d.y*y+d.z*z)/dist<(p.combo===2?.94:p.combo===3?.75:w===8?.81:w===4?.72:.17)) continue
    if(solidDistance(world,o,{x:x/dist,y:y/dist,z:z/dist})>=dist) victims.push({q,dist})
  }
  victims.sort((a,b)=>a.dist-b.dist)
  for(const {q,dist} of victims) {const rear=w===8&&((q.x-p.x)*-Math.sin(q.yaw)+(q.z-p.z)*-Math.cos(q.yaw))>dist*.53;if(!deflect(world,p,q,damage[w],true)){
   if(rear)world.events.push({type:'stab',id:p.id,target:q.id})
   hurt(world,p,q,damage[w]*(rear?1.75:1))
  };if(w!==5||p.combo===2) break}
}
function arcPulse(world,p){
  const origin=eye(p),d=forward(p),tick=++p.beamTicks,final=tick>=37
  let target=null,dist=Math.min(160,solidDistance(world,origin,d))
  for(const q of Object.values(world.players)){
    if(q===p||q.dead)continue
    const len=intersect(origin,d,body(q));if(len<dist){target=q;dist=len}
  }
  const end=along(origin,d,dist)
  p.beam=end;p.charge=tick/37
  if(!final&&(tick-1)%6!==0)return
  const head=!!(final&&target&&end.y-target.y>=1.45)
  const power=final?(head?187.5:125):9
  if(target){
    const heat=target.wall&&target.hero===0?power*.9:power
    if(!deflect(world,p,target,heat,false))hurt(world,p,target,heat,end,head)
  }else if(dist<160&&typeof chip==='function')chip(world,origin,d,dist,power)
  if(final){
    p.beam=null;p.charge=p.beamTicks=0;p.lastShot=world.time;p.rise=.018;p.drift=0
    world.events.push({type:'shot',id:p.id,charged:true,...origin,tx:end.x,ty:end.y,tz:end.z})
  }
}
function weapon(world,p,i) {
  p.lock=decay(p.lock)
  p.recovery-=dt
  if(p.beamTicks){
    if(p.channel||p.slot!==0||i.slot!=null&&i.slot!==0||p.gun!==9||i.quick){p.beam=null;p.charge=p.beamTicks=0}
    else {arcPulse(world,p);return}
  }
  if(p.guard)return;if(p.quick){p.quick=decay(p.quick);if(!p.quick)p.slot=p.returnSlot;return}
  if(i.quick)p.quickBuffer=.24
  if(p.quickBuffer>0){p.quickBuffer=decay(p.quickBuffer);if(p.lock||p.recovery>1e-8)return;p.quickBuffer=0;
    p.scan=0;p.tracking=null;p.returnSlot=p.slot;p.slot=1;p.aim=false;p.reload=0;p.quick=p.blade===8?.20:p.blade===4?.35:.50;p.recovery=delays[p.blade];p.lastShot=world.time;swing(world,p,p.blade);return
  }
  if((i.slot===0||i.slot===1||i.slot===2)&&i.slot!==p.slot) {
    p.scan=0;p.tracking=null;p.slot=i.slot;p.combo=-1;p.lastSlash=-99;p.lock=.3;p.reload=0;p.aim=false
  }
  if(p.lock) return
  if(p.slot===2)return p.secondary===1?launchFirework(world,p,i):smart(world,p,i)
  const w=p.slot?p.blade:p.gun
  if(p.reload) {
    p.reload=decay(p.reload)
    if(!p.reload) {
      if(w===2) {
        if(++p.ammo<mags[w]) p.reload=reloads[w]
      } else p.ammo=mags[w]
    }
    if(w===2&&p.ammo&&i.fire) p.reload=0
    if(p.reload) return
  }
  if(!p.slot&&(!p.ammo||(i.reload&&p.ammo<mags[w]&&!i.fire))) {
    p.reload=reloads[w];p.aim=false;return
  }
  if(i.fire&&p.recovery<=1e-8) {
    if(w===9){p.ammo--;p.recovery=1.4;world.events.push({type:'charging',id:p.id});arcPulse(world,p);return}
    // Carry sub-tick remainder so the sword averages 580 ms, not 583 ms.
    p.recovery=delays[w]+(p.recovery>-dt?p.recovery:0)
    p.lastShot=world.time
    if(p.slot) swing(world,p,w)
    else {p.ammo--;shoot(world,p,w);climb(p,w)}
  }
}
export function step(world,inputs={}) {
  if(world.winner) return;activate(world)
  world.time+=dt
  const all=Object.values(world.players),active=[]
  for(const p of all) {
    if(world.time-p.lastShot>.121){p.rise*=.85;p.drift*=.82;if(p.rise<.00003){p.rise=p.drift=p.burst=0}}
    p.cd=decay(p.cd);if(!p.cd&&[1,2].includes(p.hero)&&p.charges<2){p.charges++;if(p.charges<2)p.cd=cds[p.hero]}for(const k of ["guard","guardCD","guardWait","bind","chill","burn","tremor","ec","link","slow","fragile","surge"])p[k]=decay(p[k])
    if(p.dead) {
      p.dead=decay(p.dead)
      if(!p.dead) spawn(world,p)
      continue
    }
    if(p.burn&&--p.burnTick<=0){p.burnTick=24;hurt(world,world.players[p.igniter],p,6);if(p.dead)continue}
    p.ward=decay(p.ward);p.boost=decay(p.boost)
    if(world.infinite&&world.practice&&!p.bot){p.cd=0;p.ec=0;p.charges=2;p.ammo=mags[p.gun];p.side=12;p.rockAmmo=2;p.reload=0}
    if(!p.ward) p.armor=0
    const i=inputs[p.id]||{}
    if(p.bot) {
      p.botClock+=dt*(p.bind?.48:p.slow?.72:p.chill?.78:1);p.vy-=25*dt;axisMove(p,nearby(world,p),'y',p.vy*dt)
      axisMove(p,nearby(world,p),'x',clamp((p.lane-1)*4+Math.sin(p.botClock*(1+p.lane*.3))*2-p.x,-.08,.08))
      p.yaw=Math.PI
    } else {
      move(world,p,i)
      if(p.guard&&i.slot!=null&&i.slot!==1)p.guard=p.hover=0
      p.sheathe=decay(p.sheathe)
      if(p.attempt&&!p.guard){p.attempt=false;p.sheathe=.45;p.quickBuffer=p.guardWait=0}
      if(p.sheathe)continue
      if(i.parry&&p.slot===1&&!p.quick&&!p.guardCD&&!p.channel)p.guardWait=.15
       if(p.guardWait&&!p.lock&&p.slot===1&&!p.quick&&p.recovery<=.001&&!p.channel){
          p.attempt=true;p.guardWait=0;p.guard=.50;
          if(!p.ground){p.hover=.5;p.vy=0;p.airJump=true;p.wall=0;p.hook=null;p.slide=0}
          p.guardCD=2.2;p.quickBuffer=0;world.events.push({type:'guard',id:p.id})}
       if(p.guard&&i.slot!==undefined&&i.slot!==1)p.guard=p.hover=0
       if(p.guard){active.push([p,{}]);continue}
       if(i.skill&&!p.channel)cast(world,p,i);if(i.pulse&&!p.channel)begin(world,p);if(p.channel)channel(world,p)
      active.push([p,p.channel?{...i,quick:false,fire:false,reload:false}:i])
    }
    if(world.time-p.lastHit+1e-8>=(p.hero===4&&p.ground?3:4)) p.shield=Math.min(150,p.shield+30*dt)
  }
  for(const [p,i] of active) if(!p.dead) weapon(world,p,i)
  wildfire(world);tickFields(world);fly(world);advanceFireworks(world);for(const f of world.fires) {
    for(const q of all) {
      const dy=f.y-clamp(f.y,q.y,q.y+height)
      if(Math.hypot(q.x-f.x,dy,q.z-f.z)<=1.45) hurt(world,world.players[f.id],q,12*dt)
    }
  }
  for(const list of [world.fires,world.rocks,world.quakes]) for(let j=list.length-1;j>=0;j--) {
    list[j].life=decay(list[j].life)
    if(!list[j].life){if(list===world.quakes)settle(world,list[j]);list.splice(j,1)}
  }
  if(!world.practice&&all.length) {
    if(world.control){capture(world,all);return}
    const best=Math.max(...all.map(p=>p.score))
    if(world.time-(world.idle||0)>=480-1e-8||best>=20) world.winner=all.filter(p=>p.score===best).map(p=>p.name||p.id).join('、')
  }
}

export function visible(w,a,b){const o=eye(a),d={x:b.x-a.x,y:b.y-a.y,z:b.z-a.z},n=Math.hypot(d.x,d.y,d.z)||1;return solidDistance(w,o,{x:d.x/n,y:d.y/n,z:d.z/n})>=n}
function direction(o,p){const x=p.x-o.x,y=p.y+1.08-o.y,z=p.z-o.z,len=Math.hypot(x,y,z)||.001;return {x:x/len,y:y/len,z:z/len,len}}
function smart(w,p,i){
 if(p.reload){p.reload=decay(p.reload);if(!p.reload)p.side=12;return}
 if(!p.side||i.reload&&p.side<12&&!i.fire){p.reload=1.45;p.scan=0;p.tracking=null;return}
 const o=eye(p),d=forward({yaw:p.yaw+p.drift,pitch:p.pitch+p.rise});let best=null,cost=Infinity
 for(const q of Object.values(w.players)){
   if(q===p||q.dead)continue
   const v=direction(o,q),dot=d.x*v.x+d.y*v.y+d.z*v.z
   if(v.len>32||dot<.93969)continue
   const c=1-dot+v.len*.00038-(q.id===p.tracking?.016:0)
   if(c<cost&&solidDistance(w,o,v)>v.len-.02){best=q;cost=c}
 }
 if(best?.id!==p.tracking){p.scan=0;p.tracking=best?.id??null}
 if(best)p.scan=Math.min(1,p.scan+dt/(p.aim?.16:.25))
 if(!i.fire||p.recovery>1e-8)return
 p.side--;p.recovery=.19;p.lastShot=w.time
 const target=p.scan>=.999?best:null
 const shot={...o,dir:d,owner:p.id,target:target?.id??null,life:.96}
 climb(p,7);w.rounds.push(shot);w.events.push({type:'shot',id:p.id,smart:true,...o,tx:o.x+d.x,ty:o.y+d.y,tz:o.z+d.z})
}
function fly(w){
 for(let j=w.rounds.length-1;j>=0;j--){
   const b=w.rounds[j],q=w.players[b.target],owner=w.players[b.owner];b.life-=dt
   if(!owner||b.life<=0){w.rounds.splice(j,1);continue}
   const d=b.dir
   if(q&&!q.dead){const v=direction(b,q);if(solidDistance(w,b,v)<v.len-.03)b.target=null
    else {const k=Math.min(1,.23+1.6/v.len);d.x+=(v.x-d.x)*k;d.y+=(v.y-d.y)*k;d.z+=(v.z-d.z)*k;const n=Math.hypot(d.x,d.y,d.z)||1;d.x/=n;d.y/=n;d.z/=n}}
   const travel=46*dt,wall=solidDistance(w,b,d);let dist=Math.min(wall,travel),victim=null
   for(const v of Object.values(w.players)){if(v===owner||v.dead)continue;const n=intersect(b,d,body(v));if(n<dist){dist=n;victim=v}}
   const end=along(b,d,dist)
   if(victim||wall<=travel){if(victim&&!deflect(w,owner,victim,30,false,b.dir))hurt(w,owner,victim,victim.wall&&victim.hero===0?27:30,end);w.rounds.splice(j,1)}else Object.assign(b,end)
 }
}

export const elementNames=['裂甲阵','缚藤阵','涌潮阵','焚流阵','震岳阵'],over=[1,4,3,0,2],feed=[2,3,1,4,0],synergy=['流银','燎原','繁茂','熔岩','铸甲'],letters='金木水火土'
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
function accessible(a,b){const len=gap(a,b);if(len<.04)return true;const dir={x:(b.x-a.x)/len,y:(b.y-a.y)/len,z:(b.z-a.z)/len};return solidDistance({rocks:[]},a,dir)>=len-.04}
function point(w,p){const a=eye(p),d=forward(p);let len=Math.min(24,solidDistance(w,a,d));for(const q of Object.values(w.players))if(q!==p&&!q.dead)len=Math.min(len,intersect(a,d,body(q,.55)))
 for(const f of w.fields){const t=intersect(a,d,box(f.x,f.y,f.z,2,2,2));if(t<len&&gap(a,f)<25&&accessible(a,f))len=gap(a,f)}
 const dest=along(a,d,Math.max(0,len-.18));dest.y=Math.max(-2.92,dest.y);return dest}
export function seedField(w,p,h){if(!w.practice||!Number.isInteger(h)||h<0||h>4)return;w.fields=w.fields.filter(v=>!v.demo);w.fields.push({...point(w,p),h,demo:true,id:'demo',life:45,r:3.25});p.ec=0}
function pulse(w,p,pt,charged){const fail=msg=>w.events.push({type:'error',id:p.id,msg});if(p.ec)return fail('阵术冷却中')
 const h=p.hero,a=eye(p)
 let near=null,distance=4.4
 for(const f of w.fields){const l=gap(pt,f);if(l<distance&&accessible(pt,f)){near=f;distance=l}}
 const other=near?.h,combo=near&&(feed[h]===other||feed[other]===h),counter=near&&over[h]===other
 if(near&&over[other]===h){p.ec=1.2;return fail(letters[other]+'克'+letters[h]+' · 阵术被挡，换个落点')}
 let msg=elementNames[h],bonus=-1,base=[29,26,28,22,32][h],r=charged?4.65:3.4
 if(near){Object.assign(pt,{x:near.x,y:near.y,z:near.z});w.fields.splice(w.fields.indexOf(near),1)
   if(combo){bonus=feed[h]===other?h:other;msg=letters[bonus]+'生'+letters[feed[bonus]]+' · '+synergy[bonus];r+=1}
   else if(counter){msg=letters[h]+'克'+letters[other]+' · 破阵';base+=30}
   else {msg=letters[h]+' · 叠阵';r+=.8}
 }
 if(charged){base+=20;msg='连携 · '+msg}p.link=0;p.ec=charged?5:7
 if(bonus===0){p.surge=4;p.slow=0}
 if(bonus===1)base+=38
 if(bonus===2)p.hp=Math.min(150,p.hp+55)
 if(bonus===4)p.shield=Math.min(150,p.shield+70)
 if(h===2){const n=w.fires.length;w.fires=w.fires.filter(v=>gap(v,pt)>r+1);if(n>w.fires.length)msg+=' · 灭火'}
 if(h===1){const n=w.rocks.length;w.rocks=w.rocks.filter(v=>gap(v,pt)>r+1);if(n>w.rocks.length)msg+=' · 破壁'}
 if(h===4){w.quakes.push({x:pt.x,y:pt.y,z:pt.z,life:.8})}
 if(h===3)ignite(w,pt,p.id)
 if(h===0||h===1)demolish(w,pt,r,h===0?72:42)
 if(h===2)w.fields=w.fields.filter(v=>v.h!==3||gap(v,pt)>r+1)
 const field={...pt,normal:pt.normal,h,id:p.id,r,life:bonus===3?7:5,bonus}
 w.fields.push(field);if(w.fields.length>16)w.fields.shift()
 for(const q of Object.values(w.players)){
  const bodyPoint={x:q.x,y:q.y+1,z:q.z};if(q===p||q.dead||gap(pt,bodyPoint)>r||!accessible(pt,bodyPoint))continue
  let dmg=base
  if(over[h]===q.hero){dmg+=15;msg+=' · '+letters[h]+'克'+letters[q.hero];if(h===3)q.ward=q.armor=0;if(h===0)q.hook=null;if(h===2)q.boost=0}
  
  hurt(w,p,q,dmg);afflict(w,p,q,h,true)
 }
 w.events.push({type:'resonate',id:p.id,h,origin:a,end:pt,r,msg,bonus})
}
function tickFields(w){for(let j=w.fields.length-1;j>=0;j--){const f=w.fields[j];f.life=decay(f.life);if(!f.life){w.fields.splice(j,1);continue}if(f.demo)continue
 const src=w.players[f.id];if(!src)continue
 for(const q of Object.values(w.players)){if(q.dead)continue;const pos={x:q.x,y:q.y+1,z:q.z};if(gap(f,pos)>f.r||!accessible(f,pos))continue
 if(q===src){if(f.h===2)q.surge=.55;continue}
 afflict(w,src,q,f.h,false)
  if(Math.round(f.life*60)%30===15&&f.h!==3)hurt(w,src,q,[6,5,6,0,8][f.h])
 if(f.h===1||f.h===4||f.bonus===3)q.slow=Math.max(q.slow,.36)
 if(f.bonus===3&&Math.round(f.life*60)%30===15)hurt(w,src,q,f.bonus===3?13:9)
 }
}}

function begin(w,p){
 if(p.ec)return w.events.push({type:'error',id:p.id,msg:'阵术冷却中'})
 const h=p.hero,dur=[16,26,21,67,31][h];p.channel={tick:0,dur,from:eye(p),end:point(w,p),charged:!!p.link,h};p.link=0;p.aim=false;p.reload=0
 w.events.push({type:'wind',id:p.id,h})
}
function channel(w,p){const c=p.channel,h=c.h,a=eye(p),d=forward(p),u=++c.tick/c.dur;p.aim=false
 let range=gap(a,c.end),dir={x:(c.end.x-a.x)/(range||1),y:(c.end.y-a.y)/(range||1),z:(c.end.z-a.z)/(range||1)}
 if(h===3){
  const len=solidDistance(w,a,d),reach=Math.min(18,18*u*6);range=Math.min(reach,len);dir=d;c.end=along(a,d,Math.max(.02,range-.06))
  if(len<=reach){const hit=along(a,d,len),b=w.rocks.find(b=>Math.abs(intersect(a,d,b)-len)<.001)||trace(a,d)?.block
   let normal='y';if(b){if(Math.abs(Math.abs(hit.x-b.x)-b.w/2)<.01)normal='x';else if(Math.abs(Math.abs(hit.z-b.z)-b.d/2)<.01)normal='z'}
   c.surface={...along(a,d,Math.max(0,len-.09)),normal}
  }
 }
 const tick=h===3?c.tick%6===1:c.tick===Math.ceil(c.dur*.6)
 if(tick)for(const q of Object.values(w.players)){
  if(q===p||q.dead)continue
  const v={x:q.x,y:q.y+1.1,z:q.z},x=v.x-a.x,y=v.y-a.y,z=v.z-a.z,s=x*dir.x+y*dir.y+z*dir.z
  if(s<0||s>range+.55||Math.hypot(x-s*dir.x,y-s*dir.y,z-s*dir.z)>[.8,1,1.6,.55+s*.095,1.4][h])continue
  const l=gap(a,v);if(solidDistance(w,a,{x:x/l,y:y/l,z:z/l})<l-.05)continue
  if(h===1)q.slow=1.4
  if(h===2&&!q.bot){q.vx+=dir.x*9;q.vz+=dir.z*9}
  if(h===3&&q.hero===0)q.armor=q.ward=0
  if(h===4){q.vy=6;q.ground=false}
  hurt(w,p,q,[14,10,10,7,16][h],v);afflict(w,p,q,h,false)
 }
 if(c.tick<c.dur)return
 p.channel=null
 if(h===3&&!c.surface){p.ec=c.charged?5:7;w.events.push({type:'error',id:p.id,msg:'火流未触及地形 · 无残焰'});return}
 pulse(w,p,h===3?c.surface:c.end,c.charged)
}

function afflict(w,p,q,h,burst){if(q.dead)return
 const k=['fragile','bind','chill','burn','tremor'][h],fresh=!q[k]
 if(fresh)w.events.push({type:'debuff',id:p.id,target:q.id,h})
 q[k]=Math.max(q[k],(burst?[2.6,1.8,2.4,2,1.6]:[1.4,.65,1.4,1.65,.55])[h])
 if(h===1){q.slide=0;if(fresh){q.vx*=.45;q.vz*=.45}}
 if(h===2){q.boost=0;q.surge=0}
 if(h===3){q.igniter=p.id;if(fresh)q.burnTick=24}
 if(h===4){q.slide=0;q.slow=Math.max(q.slow,.85);if(burst||fresh){q.vy=burst?8:5;q.ground=false}}
}

function deflect(w,attacker,defender,damage,melee,dir){
 if(!defender.guard||defender.dead||defender.slot!==1)return false
 const a=eye(defender),b=eye(attacker),f=forward(defender),d=dir?{x:-dir.x,y:-dir.y,z:-dir.z}:{x:b.x-a.x,y:b.y-a.y,z:b.z-a.z},len=Math.hypot(d.x,d.y,d.z)||1
 if((f.x*d.x+f.y*d.y+f.z*d.z)/len<.5)return false
 if(defender.blade!==4&&defender.guard<=.300001){
    hurt(w,attacker,defender,damage*.35,a)
    w.events.push({type:'blocked',id:defender.id,point:along(a,f,.72)})
    return true
  }
  defender.attempt=false;defender.guardCD=0
 const amount=melee?65:Math.min(110,damage*.8),gap=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)||1
 const clear=solidDistance(w,a,{x:(b.x-a.x)/gap,y:(b.y-a.y)/gap,z:(b.z-a.z)/gap})>=gap-.02
 w.events.push({type:'parried',id:defender.id,target:attacker.id,point:along(a,f,.79),end:clear?b:null,melee})
 if(clear&&!attacker.dead)hurt(w,defender,attacker,amount,b)
 return true
}

function capture(w,all){for(const a of w.points){a.y=groundAt(a.x,a.z);const inside=all.filter(p=>!p.dead&&Math.hypot(p.x-a.x,p.z-a.z)<4.5&&Math.abs(p.y-a.y)<3);a.contested=inside.length>1
 if(!w.players[a.owner])a.owner=''
 if(inside.length===1&&inside[0].id!==a.owner){const id=inside[0].id;if(a.taking!==id){a.taking=id;a.progress=0}a.progress++;if(a.progress>=150){a.owner=id;a.progress=0;a.clock=0;a.taking=''}}else if(!a.contested){a.progress=0;a.taking=''}
 if(a.owner&&!a.contested&&!a.progress&&++a.clock>=60){a.clock=0;w.players[a.owner].points++}}
 const top=Math.max(...all.map(p=>p.points));if(top>=100||w.time-(w.idle||0)>=480)w.winner=all.filter(p=>p.points===top).map(p=>p.name).join('、')}
export function fillBots(w,human){if(w.practice)return;activate(w);const count=Math.min(8-human,w.count);for(let j=0;j<7;j++){const id='cpu'+j;if(j>=count){delete w.players[id];continue}if(!w.players[id]){const p=add(w,id,['霜','藤','潮','赤','砾','风','岚'][j]+' · AI',j%5,[0,1,2,0,9,1,2][j],[4,5,8][j%3]);p.cpu=true}}}
function route(w,p,dest){const key=w.gone.length;if(!w.grid||w.grid.rev!==key){const grid={rev:key,blocked:new Uint8Array(2000),routes:new Map()};Object.defineProperty(w,'grid',{value:grid,configurable:true});for(let i=0;i<2000;i++){const x=i%50*2-49,z=Math.floor(i/50)*2-39;if(support(x,z)>0)grid.blocked[i]=1}}
 const pos=v=>clamp(Math.round((v.x+49)/2),0,49)+50*clamp(Math.round((v.z+39)/2),0,39),start=pos(p),end=pos(dest),g=w.grid
 if(!g.routes.has(end)){if(g.routes.size>18)g.routes.clear();const path=new Int16Array(2000).fill(-1),queue=[end];path[end]=end;for(let n=0;n<queue.length;n++){const i=queue[n];for(const j of [i+1,i-1,i+50,i-50])if(path[j]===-1&&!g.blocked[j]&&Math.abs(i%50-j%50)<2){queue.push(j);path[j]=i}}g.routes.set(end,path)}
 const v=g.routes.get(end)[start];return v<0||v===end?dest:{x:v%50*2-49,z:Math.floor(v/50)*2-39}}
export function thinkBots(w,inputs){if(w.practice||w.winner)return;activate(w);if(!w.minds)Object.defineProperty(w,'minds',{value:{}});const all=Object.values(w.players),level=w.level,tick=Math.round(w.time*60)
 for(const p of all){if(!p.cpu||p.dead)continue;const j=+p.id.slice(3),brain=w.minds[p.id]??={};if(!brain.i||tick%[15,8,4][level]===0){let target=null,closest=null,dist=Infinity,near=Infinity;for(const q of all){if(q===p||q.dead)continue;const len=gap(p,q);if(len<near){near=len;closest=q}if(len<dist&&len<[28,43,62][level]&&visible(w,p,q)){target=q;dist=len}}
 const site=w.control?w.points[(j+Math.floor(w.time/35))%3]:null,goal=site||closest||{x:0,z:0},atSite=site&&gap(p,site)<3.3,travel=atSite?goal:route(w,p,goal),enemy=target||travel,aim=Math.atan2(p.x-enemy.x,p.z-enemy.z),err=[.15,.066,.025][level],yaw=aim+(Math.random()-.5)*err,delta=Math.atan2(p.x-travel.x,p.z-travel.z)-yaw
 if(brain.target!==target?.id){brain.target=target?.id;brain.seen=w.time}
 brain.i={yaw,pitch:target?Math.atan2(target.y-p.y-.49,dist)+(Math.random()-.5)*err:0,x:atSite?0:-Math.sin(delta),z:atSite?0:Math.cos(delta),fire:!!target&&w.time-brain.seen>[.6,.28,.12][level]&&Math.random()<[.52,.82,1][level],sprint:level>0,slot:dist<1.75?1:0}}
 const i=inputs[p.id]={...brain.i};i.jump=(tick+j*31)%130===0;i.skill=!p.cd&&i.fire&&(tick+j*11)%61===0;i.pulse=!p.ec&&i.fire&&(tick+j*17)%79===0
 }}

function launchFirework(w,p,i){
  p.tracking=null;p.scan=0
  if(p.reload){p.reload=decay(p.reload);if(!p.reload)p.rockAmmo=2;return}
  if(!p.rockAmmo||i.reload&&p.rockAmmo<2&&!i.fire){p.reload=2.6;p.aim=false;return}
  if(!i.fire||p.recovery>1e-8)return
  const a=eye(p),dir=forward({yaw:p.yaw+p.drift,pitch:clamp(p.pitch+p.rise,-1.55,1.55)})
  p.rockAmmo--;p.recovery=1.05;p.lastShot=w.time;p.rise=.021;p.drift=0
  ;(w.rockets??=[]).push({...a,dir,owner:p.id,ttl:120,tint:Math.floor(w.time*13)%5})
  w.events.push({type:'shot',id:p.id,rocket:true,...a})
}
function advanceFireworks(w){
  if(!w.rockets?.length)return
  for(let j=w.rockets.length-1;j>=0;j--){
    const r=w.rockets[j],p=w.players[r.owner];if(!p){w.rockets.splice(j,1);continue}
    const stepSize=32*dt,d=r.dir
    let distance=solidDistance(w,r,d)
    for(const q of Object.values(w.players))if(q!==p&&!q.dead)distance=Math.min(distance,intersect(r,d,body(q)))
    if(distance>stepSize&&--r.ttl>0){Object.assign(r,along(r,d,stepSize));continue}
    const point=along(r,d,Math.max(0,Math.min(distance,stepSize)-.035))
    w.rockets.splice(j,1)
    w.events.push({type:'firework',id:p.id,...point,tint:r.tint})
    for(const q of Object.values(w.players)){
      if(q===p||q.dead)continue
      const v={x:q.x,y:clamp(point.y,q.y+.1,q.y+1.7),z:q.z},dist=Math.hypot(v.x-point.x,v.y-point.y,v.z-point.z)
      if(dist>4.5)continue
      if(dist>.04&&solidDistance(w,point,{x:(v.x-point.x)/dist,y:(v.y-point.y)/dist,z:(v.z-point.z)/dist})<dist-.03)continue
      hurt(w,p,q,Math.round(155-115*clamp((dist-.7)/3.8,0,1)),v)
    }
    demolish(w,point,4,120)
  }
}

function damageBlock(w,b,n){if(!b.hp||b.gone)return;b.hp-=n;if(b.hp>0)return;if(b.k)change(w,b.k);else{w.rocks.splice(w.rocks.indexOf(b),1);w.events.push({type:'blast',id:b.id,x:b.x,y:b.y,z:b.z})}}
function demolish(w,at,r,n){for(const b of [...w.rocks])if(gap(b,at)<=r)damageBlock(w,b,n);for(let x=Math.floor(at.x-r);x<=at.x+r;x++)for(let y=Math.floor(at.y-r);y<=at.y+r;y++)for(let z=Math.floor(at.z-r);z<=at.z+r;z++){const b=cell(x,y,z);if(b&&gap(b,at)<=r)damageBlock(w,b,n)}}
function ignite(w,at,id,gen=0){if(w.fires.length>=28||w.fires.some(f=>gap(f,at)<1.2)||Math.abs(at.x)>49||Math.abs(at.z)>39)return
 if(w.fields.some(f=>f.h===2&&gap(f,at)<f.r))return
 w.fires.push({x:at.x,y:Math.max(-2.92,at.y),z:at.z,id,life:3.2,gen})}
function wildfire(w){if(!w.fires.length||Math.round(w.time*60)%30)return
 for(const f of [...w.fires]){demolish(w,f,1.65,21);if(f.gen>=3||f.spread)continue;f.spread=true
 let count=0;for(const b of nearby(w,f))if(b.hp&&!b.gone&&gap(b,f)<2.6&&!w.fires.some(a=>gap(a,b)<1.2)){ignite(w,b,f.id,f.gen+1);if(++count===2)break}
 if(f.y<2)for(let j=0;j<2;j++){const a=f.gen*1.7+j*Math.PI+.4,to={x:f.x+1.75*Math.cos(a),z:f.z+1.75*Math.sin(a),y:.1};to.y=groundAt(to.x,to.z)+.1;if(accessible(f,to))ignite(w,to,f.id,f.gen+1)}
 }}
