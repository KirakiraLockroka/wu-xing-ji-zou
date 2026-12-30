import {buildVoxel} from './terrain.js'
import * as T from './three.module.js'
import {walls,visible} from './sim.js'

import {cfg} from './input.js'
const realism=cfg.art==='工业写实'
let seed=24689;function rnd(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
function patina(ctx,floor){if(!realism)return
 const {width:w,height:h}=ctx.canvas;ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.shadowBlur=0;ctx.setLineDash([])
 for(let i=0;i<(floor?3800:700);i++){const x=rnd()*w,y=rnd()*h;ctx.fillStyle=rnd()<.7?'#30261b18':'#ffffee21';ctx.fillRect(x,y,1+rnd()*3,floor?1+rnd()*8:4+rnd()*83)}
 if(!floor)for(let j=0;j<8;j++){const x=(j%4)*192,y=Math.floor(j/4)*384;const g=ctx.createLinearGradient(x,y,x,y+384);g.addColorStop(0,'#20190fa8');g.addColorStop(.14,'#17161308');g.addColorStop(.83,'#41382b0a');g.addColorStop(1,'#211a1099');ctx.fillStyle=g;ctx.fillRect(x,y,192,384);for(let k=0;k<36;k++){ctx.fillStyle='#52321923';ctx.fillRect(x+(k%2?12:174)+rnd()*6,y+14,1+rnd()*2,rnd()**3*94)}}
 for(let i=0;i<1100;i++){ctx.strokeStyle=i%3?'#17151221':'#fffddb4a';ctx.lineWidth=rnd()*1.5;ctx.beginPath();const x=rnd()*w,y=rnd()*h;ctx.moveTo(x,y);ctx.lineTo(x+rnd()*32,y+rnd()*8-4);ctx.stroke()}
 const data=ctx.getImageData(0,0,w,h),p=data.data;const tile=new Float32Array(65536);for(let i=0;i<tile.length;i++)tile[i]=rnd()-.5
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){let m=0;for(let k=1;k<=6;k++)m+=tile[(((y>>k)&255)<<8)+((x>>k)&255)]*11
 const dust=(rnd()-.5)*33+m,gray=(p[i]+p[i+1]+p[i+2])*.17+dust;p[i]=p[i]*.44+gray+5;p[i+1]=p[i+1]*.435+gray;p[i+2]=p[i+2]*.42+gray-4}
 ctx.putImageData(data,0,0);ctx.restore()}
const PI=Math.PI, TAU=PI*2, V=T.Vector3, clamp=T.MathUtils.clamp
const steel=0x43596b, dark=0x182338, rubber=0x0b1524, ivory=0xe3edf1, orange=0xff6722, mint=0x54ffda
const suits=[0xf2f0db,0x16b88a,0x277de6,0xdc3831,0xc98038]
const neon=[0xffd252,0x77ff96,0x56e8ff,0xff9931,0xffd07b]
const metal=realism?new T.MeshStandardMaterial({vertexColors:true,metalness:.36,roughness:.5}):new T.MeshPhongMaterial({vertexColors:true,shininess:36,specular:0x303641})
const flat=new T.MeshLambertMaterial({vertexColors:true})
const paint=new T.MeshBasicMaterial({vertexColors:true})
const unit=new T.BoxGeometry(), cylinder=unit, oct=unit
const yAxis=new V(0,1,0)
function put(parent,obj,x=0,y=0,z=0){obj.position.set(x,y,z);parent.add(obj);return obj}
function mesh(parent,g,m,x,y,z){return put(parent,new T.Mesh(g,m),x,y,z)}
// Build rigid parts once, baking local transforms and paint into a single vertex stream.
class Batch {
  constructor(){this.p=[];this.c=[];this.col=new T.Color();this.mat=new T.Matrix4();this.v=new V()}
  color(c){this.col.set(c);if(realism)this.col.lerp(new T.Color().setScalar(this.col.r*.28+this.col.g*.6+this.col.b*.12),.32);return this}
  point(x,y,z){this.v.set(x,y,z).applyMatrix4(this.mat);this.p.push(this.v.x,this.v.y,this.v.z);this.c.push(this.col.r,this.col.g,this.col.b)}
  add(g,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    this.color(c);this.mat.makeRotationFromEuler(new T.Euler(rx,ry,rz)).scale(new V(w,h,d)).setPosition(x,y,z)
    const a=g.attributes.position,idx=g.index?.array
    for(let i=0;i<(idx?idx.length:a.count);i++){const j=idx?idx[i]:i;this.point(a.getX(j),a.getY(j),a.getZ(j))}
  }
  box(...args){this.add(unit,...args)}
  cyl(c,x,y,z,r,h,rx=0,ry=0,rz=0){this.add(unit,c,x,y,z,r*2,h,r*2,rx,ry,rz)}
  // Chamfered armour with a narrower lower rim.
  shell(c,x,y,z,w,h,d,taper=.83,rx=0,ry=0,rz=0){this.add(unit,c,x,y,z,w,h,d,rx,ry,rz)}
  build(mat=metal){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.computeVertexNormals();g.computeBoundingSphere();return new T.Mesh(g,mat)
  }
}
function canvasMap(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map
}
function radial(shadow){return canvasMap(128,128,ctx=>{
  const g=ctx.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,shadow?'#000c':'#fff');g.addColorStop(.38,shadow?'#0007':'#fff5');g.addColorStop(1,shadow?'#0000':'#fff0');ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
})}
function lightRig(scene){
  scene.add(new T.HemisphereLight(realism?0xcbdced:0xe4f7ff,realism?0x897b6d:0xaab2cb,realism?1.42:1.78))
  put(scene,new T.DirectionalLight(realism?0xffdfb1:0xfff0d9,realism?3.35:2.12),-5,9,-6)
  put(scene,new T.DirectionalLight(realism?0xb3c7e2:0x80edff,realism?.63:1.32),3,2,5)
}
const arsenal=new Map(), roster=new Map()
// Weapon grip at the origin, muzzle along -Z. Same silhouette for hands, lobby and remote players.
// Rail-mounted reflex sight. All distances are in receiver-local coordinates.
function reflex(model){
  const body=new Batch(),metal=0x374653
  body.shell(rubber,0,.213,.005,.146,.032,.155,.85)
  body.box(steel,0,.231,.005,.117,.016,.142)
  for(const s of [-1,1]){
    body.box(dark,s*.073,.233,.008,.024,.069,.116)
    body.box(orange,s*.073,.243,.067,.014,.005,.004)
    for(const z of [-.027,.04])body.cyl(steel,s*.089,.223,z,.012,.014,0,0,PI/2)
    body.cyl(steel,s*.071,.222,.069,.009,.008,PI/2)
    body.cyl(rubber,s*.071,.222,.074,.004,.004,PI/2)
  }
  const sight=put(model,new T.Group(),0,.197,0)
  put(sight,body.build(),0,-.197,0)
  const frame=put(sight,new T.Group(),0,.109,.014)
  function rim(r,w,z,depth,color){
    const ring=new T.Shape();ring.absarc(0,0,r,0,TAU,false)
    const hole=new T.Path();hole.absarc(0,0,r-w,0,TAU,true);ring.holes.push(hole)
    put(frame,new T.Mesh(new T.ExtrudeGeometry(ring,{depth,curveSegments:18,bevelSize:.001,bevelThickness:.001,bevelSegments:1}),new T.MeshStandardMaterial({color,roughness:.48,metalness:.36})),0,0,z)
  }
  rim(.082,.012,-.05,.095,0x26303a);rim(.084,.014,.045,.009,0x121921);rim(.076,.004,.054,.002,0x687987);rim(.07,.003,-.036,.006,0x137587)
  put(frame,new T.Mesh(new T.CircleGeometry(.07,64),new T.MeshBasicMaterial({color:0x2dcddb,transparent:true,opacity:.085,depthWrite:false,side:T.DoubleSide})),0,0,.021)
  const dot=new T.MeshBasicMaterial({color:0xff3014,toneMapped:false})
  put(frame,new T.Mesh(new T.CircleGeometry(.0016,24),dot),0,0,.024)
  for(let j=0;j<4;j++)put(frame,new T.Mesh(new T.RingGeometry(.012,.0132,14,1,.22+j*PI/2,PI/2-.44),dot),0,0,.024)
  for(const x of [-1,1])put(frame,new T.Mesh(new T.BoxGeometry(.013,.0013,.001),dot),x*.026,0,.024)
  sight.scale.setScalar(.58)
}
function weapon(k){
  if(arsenal.has(k))return arsenal.get(k)
  if(k===8){const g=new Batch();g.cyl(rubber,0,0,0,.031,.245);for(let n=0;n<6;n++)g.cyl(steel,0,-.092+n*.034,0,.033,.012);g.shell(dark,0,.135,0,.17,.038,.064);g.box(0xff5840,0,.146,0,.125,.016,.069);g.shell(steel,0,.306,0,.062,.30,.03,1.34);g.shell(ivory,0,.523,0,.003,.14,.009,21);g.box(0xff6033,-.033,.3,.002,.01,.282,.029);g.box(dark,0,.295,.018,.013,.22,.005);const model=g.build();arsenal.set(k,model);return model}
  if(k===10){
    const g=new Batch(),red=0xca3338,gold=0xffbe36
    g.box(rubber,0,-.017,0,.085,.23,.095);g.box(steel,0,.039,-.08,.129,.088,.45)
    g.box(dark,0,.125,-.272,.157,.143,.89);g.box(red,0,.127,-.284,.165,.16,.58)
    for(const z of [-.702,-.607,-.485,-.119,.036,.167])g.box(z===-.607||z===-.119?gold:steel,0,.128,z,.195,.185,.037)
    for(const s of [-1,1]){
      g.box(gold,.085*s,.129,-.329,.01,.021,.29);g.box(ivory,.092*s,.13,-.33,.008,.078,.078)
      g.box(red,.098*s,.13,-.33,.006,.041,.041);g.box(dark,s*.087,.128,-.722,.026,.19,.072)
      g.box(dark,0,.128+.082*s,-.722,.164,.027,.072);g.box(steel,s*.047,.241,-.013,.016,.064,.05)
      g.box(gold,s*.047,.265,.015,.01,.012,.013)
    }
    g.box(gold,0,.242,-.605,.016,.045,.016);g.box(rubber,0,.128,-.72,.152,.148,.018)
    const built=g.build();arsenal.set(10,built);return built
  }
  if(k===9){
    const g=new Batch(),plasma=0x55ecff,brass=0xe69254
    g.shell(dark,0,.07,-.145,.171,.195,.46,.82);g.shell(steel,0,.093,.128,.135,.162,.24,.91)
    g.shell(rubber,0,-.044,.053,.08,.23,.097,.79,-.21);g.cyl(plasma,0,.108,-.55,.025,.53,PI/2)
    for(const side of [-1,1]){
      g.shell(ivory,side*.081,.103,-.565,.061,.132,.52,.81)
      g.box(plasma,side*.112,.126,-.55,.008,.021,.398)
      g.box(steel,side*.085,.15,-.861,.058,.061,.155)
      for(let n=0;n<5;n++)g.box(brass,side*.081,.052,-.128-n*.049,.024,.106,.023,-.28)
      g.box(dark,side*.046,.199,-.01,.024,.058,.067);g.box(plasma,side*.046,.22,.025,.014,.014,.008)
    }
    for(const z of [-.39,-.64,-.79])g.cyl(steel,0,.11,z,.051,.032,PI/2)
    g.box(plasma,0,.176,-.025,.045,.01,.065);const model=g.build();arsenal.set(k,model);return model
  }
  if(k===7){const g=new Batch();g.shell(rubber,0,0,.024,.073,.237,.115,.86,-.19);g.shell(steel,0,.105,-.094,.092,.101,.325);g.box(ivory,0,.152,-.109,.096,.048,.288);g.cyl(dark,0,.124,-.251,.047,.102,PI/2);g.cyl(mint,0,.124,-.28,.049,.014,PI/2);g.cyl(rubber,0,.124,-.307,.025,.015,PI/2);g.box(dark,0,.194,.008,.098,.065,.049);g.box(mint,0,.198,.034,.059,.015,.005);for(const s of [-1,1]){g.box(mint,s*.048,.116,-.112,.006,.012,.199);for(let j=0;j<4;j++)g.box(dark,s*.049,.153,-.021-j*.024,.005,.045,.012,-.23)}const m=g.build();arsenal.set(7,m);return m}
  const a=new Batch(), color=[ivory,orange,0xac3030,0x22b5ae,orange,mint,0xd6aa54][k]
  if((k===4||k===5||k===8)){
    const sword=k===5, edge=sword?mint:0xffb428
    a.cyl(dark,0,.015,0,.023,.35)
    for(let i=-4;i<5;i++)a.cyl(i%2?steel:color,0,i*.034,0,.024,.014)
    a.cyl(color,0,-.169,0,.028,.028)
    a.shell(steel,0,.176,0,sword?.28:.14,.035,.09)
    a.shell(edge,0,.195,0,.095,.025,.053)
    for(let i=0;i<8;i++){
      const u=i/8,x=sword?0:.087*u*u,w=(sword?.093:.053)*(1-.35*u),y=.259+.117*i,angle=sword?0:-.168*u
      a.shell(steel,x,y,0,w,.12,.025,1.03,0,0,angle)
      a.box(edge,x-w*.42,y,0,w*.19,.122,.022,0,0,angle)
      a.box(ivory,x+w*.42,y,0,w*.16,.122,.019,0,0,angle)
      if(sword)a.box(edge,x,y,0,.012,.121,.028)
    }
    a.shell(edge,sword?0:.079,1.187,0,sword?.002:.008,.117,.004,sword?32:4,0,0,sword?0:-.22)
  }else{
    const L=[.64,.4,.63,.88,0,0,1.15][k], scope=(k===3||k===6), pump=k===2
    a.shell(rubber,0,-.025,.021,.068,.209,.095,.84,.23)
    a.shell(dark,0,.089,-.085,.103,.129,.45)
    a.shell(color,0,.143,-.112,.116,.084,.424,.93)
    a.box(steel,0,.11,.18,.077,.084,.27)
    a.shell(dark,0,.077,.309,.094,.151,.072,.8,-.14)
    a.box(steel,0,.108,-L*.61,.084,.099,L*.67)
    a.cyl(rubber,0,.125,-L*.65,.033,L*.94,PI/2)
    a.cyl(steel,0,.125,-L*1.1,.043,.123,PI/2)
    a.cyl(color,0,.125,-L*1.14,.045,.026,PI/2)
    a.cyl(rubber,0,.125,-L*1.1-.061,.023,.004,PI/2)
    if(pump)a.shell(rubber,0,.013,-.159,.082,.135,.127,.88,-.18)
    a.shell(color,0,.087,-L*.66,.109,.111,L*.38)
    a.box(dark,0,.184,-.1,.064,.019,.388)
    for(let i=0;i<9;i++)a.box(steel,0,.197,.061-i*.039,.069,.013,.02)
    for(const s of [-1,1]){
      a.box(dark,s*.056,.132,-.098,.009,.052,.228)
      a.box(mint,s*.062,.134,-.034,.006,.016,.081)
      for(let i=0;i<5;i++)a.box(rubber,s*.054,.095,-L*.76+i*.028,.01,.067,.013,-.31)
      if(pump)for(let i=0;i<4;i++)a.cyl(orange,s*.064,.131,-.196+i*.041,.017,.082)
      if(!scope&&k!==0)a.box(dark,s*.032,.224,.029,.013,.052,.041)
    }
    if(k===6){a.cyl(steel,0,.125,-.91,.054,.53,PI/2);a.cyl(rubber,0,.125,-1.37,.042,.09,PI/2);a.cyl(color,0,.125,-1.349,.057,.024,PI/2);a.box(steel,0,.125,-1.23,.135,.145,.23);for(let j=0;j<5;j++)a.box(rubber,0,.125,-1.15-j*.035,.139,.092,.018);for(let s of [-1,1]){a.box(color,.068*s,.104,-.37,.028,.14,.43);a.box(dark,.068*s,.035,-.7,.034,.28,.042,0,0,s*.43)}}
    if(scope){
      a.box(rubber,0,.235,-.072,.071,.077,.14)
      a.cyl(dark,0,.274,-.091,.058,.355,PI/2)
      for(const z of [-.254,-.165,-.031,.078])a.cyl(steel,0,.274,z,.068,.046,PI/2)
      a.cyl(0x034558,0,.274,.103,.052,.008,PI/2)
      a.cyl(mint,0,.274,.087,.069,.012,PI/2)
      a.cyl(rubber,0,.342,-.08,.031,.043)
    }else{
      a.box(dark,0,.19,-L*.84,.021,.064,.025);a.box(orange,0,.224,-L*.84,.016,.016,.016)
    }
    if(pump)a.cyl(dark,0,.049,-.493,.036,.346,PI/2)
  }
  const model=a.build();if(k===0)reflex(model);if(![2,4,5,8].includes(k))model.add(cartridge(k));arsenal.set(k,model);return model
}
const clips=new Map()
// A loaded magazine carries its top rounds in plain view; a spent one shows only the follower.
function cartridge(k,loaded){
  const key=loaded?k+'+':k
  if(clips.has(key))return clips.get(key).clone()
  const g=new Batch(),cell=k===9,rocket=k===10,shell=k===2,pistol=k===7
  if(shell||rocket){const r=shell?.023:.064;g.cyl(shell?0xe54725:0xb22d24,0,0,0,r,shell?.1:.35,PI/2);g.cyl(0xf9bc55,0,0,shell?.046:.15,r*1.05,shell?.021:.036,PI/2);if(rocket)g.cyl(steel,0,0,-.19,.048,.055,PI/2)}else{
    const w=pistol?.057:k===6?.101:.079,d=pistol?.073:k===1?.082:.119,h=pistol?.15:k===1?.265:.207
    g.box(cell?steel:dark,0,0,0,w,h,d);g.box(rubber,0,-h/2,0,w+.012,.025,d+.012)
    for(const s of [-1,1]){for(let i=0;i<4;i++)g.box(steel,s*w/2,.045-i*.03,0,.006,.013,d*.75);g.box(cell?0x46edff:loaded?0xffab48:0x5c4326,s*(w/2+.004),-.018,0,.008,h*.62,.013)}
    if(k<=1&&loaded)g.box(0xffa528,0,.049,0,w+.007,.022,d+.006);g.box(cell?mint:0xffb344,0,h*.51,0,w*.69,.021,d*.9)
    // A full magazine shows its top rounds above the feed lips; a spent one shows the bare follower and a dull window.
    if(loaded&&!cell)for(let i=0;i<2;i++){const x=(i?1:-1)*w*.19,y=h*.5+.014+i*.004
      g.box(0xe9b44c,x,y,d*.13,.017,.017,d*.62);g.box(0xd8703a,x,y,-d*.36,.012,.012,d*.24);g.box(0xf7dc8a,x,y+.008,d*.13,.006,.004,d*.5)}
  }
  const m=g.build();m.name='magazine';m.position.set(0,pistol?-.065:-.066,pistol?.031:cell?-.205:-.157);m.rotation.x=pistol?-.19:-.16;clips.set(key,m);return m.clone()
}
function soldier(i){
   if(roster.has(i))return roster.get(i)
   const a=new Batch(),l=new Batch(),r=new Batch(),h=new Batch(),suit=suits[i],glow=neon[i],trim=[0xf3ba54,0xa1e9a2,0x7bcde7,0xf07438,0xe0b68b][i]
   const box=(c,x,y,z,w,H,d)=>a.box(c,x,y,z,w,H,d)
   // Flat crown, deep visor, segmented chest and respirator on a 4 cm armour grid.
   box(rubber,0,1.135,0,.418,.51,.295);box(steel,0,1.205,0,.462,.34,.321)
   box(suit,0,1.346,-.022,.49,.192,.333);box(dark,0,1.427,.014,.32,.105,.257)
   box(dark,0,.89,0,.407,.119,.323);box(trim,0,.899,-.183,.12,.082,.05)
   for(let j=0;j<3;j++)box(j===1?rubber:steel,0,.99+.073*j,-.16,.31,.064,.054)
   box(dark,0,1.283,-.208,.18,.174,.046);box(glow,0,1.287,-.235,.088,.088,.019)
   box(ivory,0,1.294,-.249,.033,.033,.012)
   box(dark,0,1.63,-.005,.366,.3,.344);box(suit,0,1.754,-.004,.397,.094,.373)
   box(steel,0,1.813,.017,.303,.03,.3);box(rubber,0,1.651,-.18,.348,.107,.057)
   box(glow,0,1.651,-.214,.268,.032,.017);box(trim,0,1.705,-.202,.352,.029,.034)
   box(steel,0,1.53,-.168,.227,.113,.088);box(rubber,0,1.532,-.214,.121,.067,.03)
   for(let j=-1;j<2;j++)box(j===0?glow:steel,j*.032,1.532,-.234,.015,.046,.012)
   for(const s of [-1,1]){
     box(suit,s*.155,1.572,-.166,.059,.072,.086);box(dark,s*.206,1.642,.013,.058,.138,.134)
     box(glow,s*.242,1.644,.013,.015,.069,.068);box(trim,s*.16,1.383,-.206,.116,.034,.062)
     box(suit,s*.173,1.282,-.192,.138,.112,.05);box(dark,s*.182,.931,-.174,.094,.113,.059)
     box(steel,s*.134,1.243,.198,.174,.389,.14);box(suit,s*.134,1.254,.273,.123,.262,.032)
     box(glow,s*.134,1.254,.294,.039,.181,.014)
     box(rubber,s*.31,1.245,.005,.147,.322,.205)
     box(suit,s*.325,1.397,-.026,i===4?.293:.228,i===4?.241:.174,.313)
     box(trim,s*.336,1.309,-.032,i===4?.29:.218,.052,.32)
     box(steel,s*.31,1.132,-.122,.166,.179,.315);box(suit,s*.291,1.145,-.252,.172,.149,.166)
     box(glow,s*.294,1.145,-.34,.122,.031,.018);box(rubber,s*.202,1.121,-.345,.154,.141,.133)
     // Element-specific silhouette: prongs, sprigs, fins, flame crests or stone pauldrons.
     if(i===0){for(let j=0;j<3;j++)box(j===2?glow:trim,s*(.129+.041*j),1.793+j*.05,-.119,.059,.072,.078);box(trim,s*.38,1.487,-.006,.124,.061,.23)}
     if(i===1){for(let j=0;j<5;j++){const x=.244+.044*(2-Math.abs(j-2));box(j%2?suit:trim,s*x,1.53-j*.084,.173,.078,.095,.103)}box(glow,s*.14,1.835,.1,.062,.086,.061)}
     if(i===2){for(let j=0;j<3;j++){box(j===1?trim:suit,s*.16,1.664+.063*j,.183+.051*j,.051,.079,.087);box(j===2?trim:suit,s*(.217+.026*j),.864-.144*j,.158,.084,.164,.058)}}
     if(i===3)for(let j=0;j<4;j++)box(j%2?trim:suit,s*(.25+j*.054),1.49-j*.052,.184,.062,.357,.112)
     if(i===4){box(steel,s*.126,1.81,0,.067,.053,.347);box(trim,s*.412,1.342,-.017,.064,.24,.329);box(steel,s*.454,1.374,-.024,.035,.115,.175)}
     const leg=s===1?r:l
     leg.box(dark,0,-.209,0,.184,.411,.221);leg.box(suit,s*.027,-.205,-.015,.166,.221,.232)
     leg.box(steel,0,-.415,-.059,.198,.134,.183);leg.box(trim,0,-.414,-.152,.117,.042,.013)
     leg.box(dark,0,-.598,.003,.171,.315,.192);leg.box(suit,0,-.605,-.086,.153,.226,.096)
     leg.box(glow,0,-.573,-.139,.099,.029,.014);leg.box(rubber,0,-.783,-.045,.193,.118,.311)
     leg.box(steel,0,-.835,-.042,.201,.038,.326)
   }
   h.box(dark,0,0,.156,.111,.119,.376);h.box(suit,0,.003,.157,.124,.127,.206)
   h.box(steel,0,.008,.252,.136,.145,.057);h.box(glow,0,.011,.08,.129,.137,.024)
   h.box(rubber,0,.017,-.065,.118,.125,.13)
   for(let j=0;j<4;j++)h.box(j===0?trim:steel,0,.063,-.113+j*.029,.123,.063,.024)
   const parts=[a.build(),l.build(),r.build(),h.build()];roster.set(i,parts);return parts
 }
function avatar(hero,k){
  const root=new T.Group(),[b,l,r]=soldier(hero)
  const torso=put(root,b.clone()),left=put(root,l.clone(),-.112,.856,0),right=put(root,r.clone(),.112,.856,0)
  left.rotation.z=-.107;right.rotation.z=.107
  const gun=put(torso,weapon(k).clone(),-.177,1.116,-.35)
  gun.rotation.set((k<4||k===6||k===9||k===10)?-.28:-.21,(k<4||k===6||k===9||k===10)?-.94:0,(k<4||k===6||k===9||k===10)?.07:.48,'YXZ')
  return {root,torso,left,right,gun,hero,k}
}
function floorTexture(){
  return canvasMap(2560,2048,c=>{
    c.scale(25.6,25.6);c.translate(50,40)
    const rect=(x,z,w,d,col)=>{c.fillStyle=col;c.fillRect(x,z,w,d)}
    rect(-50,-40,100,80,'#53667b')
    for(let i=-10;i<10;i++)for(let j=-8;j<8;j++){
      const x=i*5,z=j*5
      rect(x+.03,z+.03,4.94,4.94,(i+j)%2?'#93a6b4':'#98abb9')
      rect(x+.04,z+.03,4.9,.045,'#cddae4');rect(x+.03,z+.04,.04,4.9,'#cddae4')
      for(const u of [.17,4.76])for(const v of [.17,4.76])rect(x+u,z+v,.072,.072,'#54687a')
      if((i+j*7)%3===0)for(let k=0;k<9;k++)rect(x+.36+k*.091,z+.38,.052,.39,'#667d8f')
    }
    for(const s of [-1,1]){
      for(const x of [2.52,8.64,16,30,46]){
        rect(s*x,-40,.17,80,x===8.64?'#ff842e':'#d8e3e8')
        for(let j=-8;j<8;j++)rect(s*(x+.34),j*5,.084,2,'#455f74')
      }
      c.save();c.scale(s,s)
      for(let z=10;z<38;z+=4){
        c.fillStyle='#e5eff6';c.beginPath();c.moveTo(-.8,z);c.lineTo(0,z-.6);c.lineTo(.8,z);c.lineTo(.8,z+.29);c.lineTo(0,z-.31);c.lineTo(-.8,z+.29);c.fill()
      }
      c.restore()
    }
    for(const r of [4.4,4.7,5.23,5.57]){c.beginPath();c.arc(0,0,r,0,TAU);c.strokeStyle=r===4.7?'#ff7d20':'#ecf8ff';c.lineWidth=r===4.7?.35:.094;c.stroke()}
    c.beginPath();c.arc(0,0,5,0,TAU);c.setLineDash([.08,.18]);c.lineWidth=.32;c.stroke()
    // Pre-bake directional shadows and contact occlusion; no dynamic shadow passes.
    c.beginPath()
    for(const {x,y,z,w,h,d} of walls){
      const u=x-w/2,v=z-d/2,a=(y+h/2)*.51,b=(y+h/2)*.64
      c.moveTo(u,v);c.lineTo(u+w,v);c.lineTo(u+w+a,v+b);c.lineTo(u+w+a,v+d+b);c.lineTo(u+a,v+d+b);c.lineTo(u,v+d);c.closePath()
    }
    c.fillStyle='#132a4659';c.fill()
    c.shadowColor='#182b48';c.shadowBlur=22
    for(const {x,y,z,w,h,d} of walls)if(y-h/2<.2)rect(x-w/2,z-d/2,w,d,'#172836');patina(c,true)
  })
}
function facade(){
  const map=canvasMap(768,768,c=>{
    const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
    rect(0,0,768,768,'#26384d')
    for(let i=0;i<4;i++)for(let j=0;j<2;j++){
      c.save();c.translate(i*192,j*384)
      const g=c.createLinearGradient(0,0,0,384);g.addColorStop(0,'#f6fbfb');g.addColorStop(1,'#a6b9c9')
      rect(2,2,188,380,g);rect(3,3,184,3,'#fff');rect(3,380,185,2,'#637d90')
      for(const u of [12,174])for(const v of [15,362])rect(u,v,5,6,'#60778a')
      if((i+j)%3===0){rect(28,327,136,22,'#5a6f84');for(let k=0;k<15;k++)rect(31+k*9,329,5,18,'#263348')}
      if(i===1){rect(33,32,35,11,'#33485e');rect(33,49,65,4,'#54677b');rect(75,32,12,11,'#ff6e19')}
      c.restore()
    }
  patina(c,false)});map.wrapS=map.wrapT=T.RepeatWrapping;return map
}
function arena(scene){
  scene.background=new T.Color(0xbfe4fa);scene.fog=new T.FogExp2(0xb7d6ed,.012)
  if(realism){scene.fog=new T.FogExp2(0xd4c9b6,.014);const sky=canvasMap(1024,512,c=>{const g=c.createLinearGradient(0,0,0,512);g.addColorStop(0,'#385371');g.addColorStop(.34,'#839cb1');g.addColorStop(.51,'#ffeed2');g.addColorStop(1,'#baa692');c.fillStyle=g;c.fillRect(0,0,1024,512);for(let i=0;i<84;i++){const x=rnd()*1024,y=90+rnd()*150;for(let j=0;j<18;j++){c.fillStyle='#fffaf013';c.beginPath();c.ellipse(x+rnd()*96,y+rnd()*12,7+rnd()*37,2+rnd()*7,0,0,TAU);c.fill()}}});const dome=mesh(scene,new T.SphereGeometry(133,36,24),new T.MeshBasicMaterial({map:sky,side:T.BackSide,fog:false,depthWrite:false}));dome.renderOrder=-1;scene.background=new T.Color(0xbbcbd5)}
  const floorMap=floorTexture();const floor=mesh(scene,new T.PlaneGeometry(100,80),realism?new T.MeshStandardMaterial({map:floorMap,roughness:.87,bumpMap:floorMap,bumpScale:.018}):new T.MeshLambertMaterial({map:floorMap}));floor.rotation.x=-PI/2
  if(walls[4]?.voxel){floor.material.color.set(0xe0b57a);scene.fog=new T.FogExp2(0xf4d4aa,.011);return buildVoxel(T,scene,walls)}
  const a=new Batch(),e=new Batch(),faces=new Batch(),uv=[],marks=new Batch(),muv=[]
  const atlas=canvasMap(1024,1024,c=>{
    for(let i=0;i<8;i++){
      const x=i%2*512,y=Math.floor(i/2)*256
      c.fillStyle='#12283a';c.fillRect(x,y,512,256);c.fillStyle=i%2?'#ff7726':'#45f6d5';c.fillRect(x+16,y+18,14,220)
      c.font='italic 900 187px Arial';c.fillStyle='#f4fcff';c.fillText('0'+(i+1),x+51,y+188)
      c.font='bold 25px Arial';c.fillText('SECTOR',x+318,y+85);c.fillText('WX   /   5',x+318,y+119)
      c.fillStyle=i%2?'#ff7726':'#45f6d5';for(let j=0;j<7;j++)c.fillRect(x+317+j*20,y+146,12,39)
    }
  })
  walls.forEach(({x,y,z,w,h,d},i)=>{
    const tall=h>=6, border=i<4, base=y-h/2, top=y+h/2, c=(i%2===0)?orange:0x088c92
    const start=faces.p.length/3
    faces.box(tall?0xffffff:0x8196aa,x,y,z,w,h,d)
    for(let j=start;j<faces.p.length/3;j++){
      const side=Math.floor((j-start)/6), u=unit.attributes.uv,idx=unit.index.array[(j-start)%36]
      uv.push(u.getX(idx)*(side<2?d:w)/8,u.getY(idx)*(side===2||side===3?d:h)/8)
    }
    const band=(yy,hh,color,offset=.036,batch=a)=>batch.box(color,x,yy,z,w+offset,hh,d+offset)
    band(base+h*.086,Math.min(h*.17,.98),dark);band(top-.116,.21,steel,.055);band(top-.259,.084,c,.05)
    if(tall){
      band(base+.52,.22,c,.06);band(top-1.4,1.14,dark);band(top-1.82,.075,mint,.054,e)
      if(h>10){band(top-3.35,1.27,steel);band(top-3.33,.95,0x155475,.052)}
      if(border){band(5.1,.84,steel);band(5.28,.11,ivory,.06)}
    }else band(base+h*.72,.14,c,.057)
    for(const axis of [0,1])for(const s of [-1,1]){
      const len=axis?d:w,rad=(axis?w:d)*.5, count=Math.ceil(len/(tall?6:4))
      const panel=(u,v,ww,hh,col,dep=.075,batch=a)=>{
        if(axis)batch.box(col,x+s*rad,v,z+u,dep,hh,ww)
        else batch.box(col,x+u,v,z+s*rad,ww,hh,dep)
      }
      for(let j=0;j<=count;j++){
        const u=(len-(tall?.42:.19))*(j/count-.5)
        panel(u,y,tall?.29:.15,h,steel,.13)
        panel(u,top-.27,tall?.39:.17,.43,dark,.15)
        if(tall)panel(u,base+1.62,.12,2.14,c,.156)
        if(j===count)continue
        const mid=len*((j+.5)/count-.5)
        if(len>1.9)panel(mid,top-.114,len/count*.62,.048,i%2?mint:0xffc172,.084,e)
        if(tall&&len>3){
          panel(mid,top-1.35,len/count*.79,.41,0x427991,.096)
          for(let m=-1;m<=1;m++)panel(mid+m*.22,1.02,.109,.21,dark)
          if(j%3===1||count===1){
            const k=(i+j)%8,xx=k%2/2,yy=1-Math.floor(k/2)/4
            marks.mat.makeRotationY((axis?PI/2:0)+(s<0?PI:0)).setPosition(x+(axis?s*(rad+.056):0)+(!axis?mid:0),Math.min(h*.49,6.8),z+(!axis?s*(rad+.056):0)+(axis?mid:0))
            for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){marks.point((u-.5)*3.28,(v-.5)*1.64,0);muv.push(xx+u*.5,yy+(v-1)*.25)}
          }
        }
      }
    }
  })
  const surface=facade();const panel=faces.build(realism?new T.MeshStandardMaterial({map:surface,vertexColors:true,metalness:.09,roughness:.78,bumpMap:surface,bumpScale:.011}):new T.MeshLambertMaterial({map:surface,vertexColors:true}));panel.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));scene.add(panel)
  const labels=marks.build(new T.MeshBasicMaterial({map:atlas}));labels.geometry.setAttribute('uv',new T.Float32BufferAttribute(muv,2));scene.add(labels)
  // Skyline and orbital gantries outside the play volume.
  for(let i=0;i<64;i++){
    const t=i*TAU/64,x=82*Math.cos(t),z=79*Math.sin(t),h=28+14*Math.sin(t*17)+11*Math.cos(t*9)
    a.box(i%3?steel:ivory,x,h*.5,z,7,h,8);a.box(dark,x,h-.77,z,7.2,1.15,8.2)
    e.box(i%3?mint:orange,x,h-1.66,z,7.23,.36,8.23);a.box(steel,x,h+2,z,.23,8,.23)
  }
  for(let i=0;i<48;i++){
    const t=TAU*i/48,x=32*Math.sin(t),z=32*Math.cos(t),y=30+z*.17
    a.box(steel,x,y,z,4.15,.68,1.32,0,t);e.box(i%6?mint:orange,x,y-.36,z,3.73,.074,.61,0,t)
    if(i%6===0)a.box(ivory,x,y,z,2.82,1.2,3.3,0,t)
  }
  scene.add(a.build(flat),e.build(paint))
}
function studio(shadowMap,flareMap){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(31,1,.02,75)
  lightRig(scene);scene.background=new T.Color(0x0c1929);scene.fog=new T.Fog(0x0c1929,4.7,13)
  const a=new Batch(),b=new Batch(),dial=new Batch(),deck=new Batch()
  for(let j=-8;j<=8;j++){
    a.box(0x1c3040,j*.89,1,-3,.85,8,.3);a.box(0x112030,j*.89,1,-2.74,.69,6,.24)
    b.box(0x395669,j*.89,1,-2.61,.023,6,.012)
    for(let k=-4;k<5;k++)a.box(0x3c5462,j*.89,1+k*.62,-2.55,.83,.015,.033)
    deck.box(0x172737,j*.77,-.166,0,.75,.17,9)
  }
  for(const s of [-1,1]){
    a.box(0x283646,s*1.46,1,-1.55,.24,5,.44,0,0,-s*.26)
    b.box(0x447688,s*1.4,1,-1.29,.026,5,.022,0,0,-s*.26)
    for(let i=0;i<3;i++)b.box(orange,s*(1.29+i*.039),.42+i*.154,-1.29,.205,.079,.034,0,0,-s*.26)
  }
  for(let j=0;j<96;j++){
    const t=TAU*j/96, x=Math.sin(t),y=Math.cos(t)
    dial.box(ivory,x*1.131,y*1.131,0,.009,j%8?.03:.102,.01,0,0,-t)
    if(j%16<12)dial.box(ivory,x*1.053,y*1.053,0,.072,j%16<2?.034:.006,.01,0,0,-t)
    deck.box(0x567982,x*.94,-.005,y*.94,.045,.017,.041,0,t)
  }
  const accent=new T.MeshBasicMaterial(),glow=new T.SpriteMaterial({map:flareMap,blending:T.AdditiveBlending,depthWrite:false,transparent:true})
  const halo=put(scene,new T.Sprite(glow),0,1,-1.42);halo.scale.setScalar(4.8)
  const wheel=put(scene,dial.build(accent),0,1,-.85)
  scene.add(a.build(flat),b.build(paint),deck.build(flat))
  mesh(scene,new T.CylinderGeometry(1.08,1.13,.09,64),new T.MeshPhongMaterial({color:0x334b61}),0,-.054,0)
  mesh(scene,new T.CylinderGeometry(1.107,1.107,.034,64),accent,0,-.069,0)
  const sh=mesh(scene,new T.PlaneGeometry(1.65,.92),new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false}),0,.001,0);sh.rotation.x=-PI/2
  const key=put(scene,new T.DirectionalLight(0xfff3dd,1.48),-2,3,5)
  const rim=put(scene,new T.DirectionalLight(mint,3),2,2,-4)
  let model,start
  return {scene,cam,pose(hero,k,t){
    if(!model||model.hero!==hero||model.k!==k){
      if(model)scene.remove(model.root)
      model=avatar(hero,k);scene.add(model.root);start=t
      accent.color.set(neon[hero]);glow.color.copy(accent.color).multiplyScalar(.62);rim.color.copy(accent.color)
    }
    const enter=Math.min(1,(t-start)*4)
    model.root.rotation.y=PI+.24+.13*Math.sin(t*.78)+(1-enter)**3*.64
    model.torso.position.y=.009*Math.sin(2.75*t);model.torso.rotation.x=.009*Math.sin(t*2)
    model.left.rotation.x=.16;model.right.rotation.x=-.16;wheel.rotation.z=t*.103
    cam.position.set(0,1.22,Math.max(5.21,3.5/cam.aspect));cam.lookAt(0,.668,0)
  }}
}
function pool(scene,geometry,material,count){
  const instance=new T.InstancedMesh(geometry,material,count),obj=new T.Object3D(),color=new T.Color()
  instance.count=0;instance.frustumCulled=false;scene.add(instance);instance.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return {reset(){instance.count=0},add(c,x,y,z,w,h,d,quat){
    if(instance.count===count)return
    obj.position.set(x,y,z);obj.scale.set(w,h,d);if(quat)obj.quaternion.copy(quat);else obj.quaternion.identity()
    obj.updateMatrix();instance.setMatrixAt(instance.count,obj.matrix);instance.setColorAt(instance.count++,color.set(c))
  },update(){instance.visible=!!instance.count;if(instance.visible){instance.instanceMatrix.needsUpdate=true;instance.instanceColor.needsUpdate=true}}}
}
function effects(scene,shadowMap){
  const pyros=pool(scene,unit,new T.MeshBasicMaterial(),540),bursts=[],rainbow=[0xff365b,0x3bfff7,0xffd236,0xa369ff,0x77ff41]
  const lines=pool(scene,unit,new T.MeshBasicMaterial(),2304),shards=pool(scene,unit,new T.MeshBasicMaterial(),320)
  const borders=pool(scene,unit,new T.MeshBasicMaterial(),1900)
  const rings={reset:borders.reset,update:borders.update,add(c,x,y,z,w,h,d){
    const n=w<1?6:10,dx=w*1.64/n,dz=d*1.64/n,size=clamp(dx*.7,.043,.24)
    for(let i=0;i<n;i++)for(const s of [-1,1]){const v=i+.5-n*.5
      borders.add(c,x+v*dx,y,z+s*d*.82,size,size*.46,size)
      borders.add(c,x+s*w*.82,y,z+v*dz,size,size*.46,size)
    }
  }}
  const rocks=pool(scene,unit,new T.MeshLambertMaterial(),920)
  const shadows=pool(scene,unit,new T.MeshBasicMaterial({color:0x15212b,transparent:true,opacity:.36,depthWrite:false}),32)
  const fire=pool(scene,unit,new T.MeshBasicMaterial(),620),stems=pool(scene,unit,new T.MeshBasicMaterial(),2048)
  const sparks=pool(scene,unit,new T.MeshBasicMaterial(),256),paths=pool(scene,unit,new T.MeshBasicMaterial(),180),casts=[]
  const colors=[0xffc846,0x79ff72,0x34cfff,0xff551c,0xffac5c]
  const pools=[fire,stems,sparks,paths,lines,shards,rings,rocks,shadows],dir=new V(),rot=new T.Quaternion(),list=[]
  function beam(c,x,y,z,end,r){
    const dx=end.x-x,dy=end.y-y,dz=end.z-z,length=Math.hypot(dx,dy,dz);if(!length)return
    const n=clamp(Math.ceil(length/(r>.033?.091:.16)),1,110),w=clamp(r*1.6,.026,.155)
    for(let j=0;j<n;j++){const s=(j+.5)/n;lines.add(c,x+dx*s,y+dy*s,z+dz*s,w,w,w)}
  }
  return function(world,me,events,t,cam,q){
    for(const p of pools)p.reset()
    for(const p of Object.values(world.players))if(!p.dead){
      if(p.id!==me.id&&p.ground)shadows.add(0xffffff,p.x,p.y+.016,p.z,.72,.012,.57)
      if(p.hook){const o=p.id===me.id?new V(-.26,-.23,-.42).applyQuaternion(cam.quaternion).add(cam.position):new V(p.x,p.y+1.3,p.z);beam(0x4cff87,o.x,o.y,o.z,p.hook,.04)}
      if(p.ward||p.boost){const c=p.ward?neon[0]:orange;rings.add(c,p.x,p.y+.08,p.z,.6,.6,.6);if(p!==me)rings.add(c,p.x,p.y+1+.6*Math.sin(t*4),p.z,.61,.61,.61)}
    }
    for(const b of world.rocks){
       if(b.gone)continue
       const {x,y,z,w,h,d}=b,nx=Math.max(1,Math.round(w)),ny=Math.max(1,Math.round(h)),nz=Math.max(1,Math.round(d)),sx=w/nx,sy=h/ny,sz=d/nz
       for(let ix=0;ix<nx;ix++)for(let iy=0;iy<ny;iy++)for(let iz=0;iz<nz;iz++){
         const X=x+sx*(ix+.5-nx/2),Y=y+sy*(iy+.5-ny/2),Z=z+sz*(iz+.5-nz/2)
         const j=Math.abs(Math.floor(X*13+Y*3+Z*7))%4,damaged=b.maxHp&&b.hp<b.maxHp*.5
         rocks.add(damaged?0x78402d:[0xbd7748,0xc58b5b,0xaa623a,0x995330][j],X,Y,Z,sx*.978,sy*.979,sz*.978)
         if(!damaged&&(iy===ny-1||j===2))rocks.add(0xffcd67,X,Y+sy*.31,Z,sx*1.012,sy*.075,sz*1.012)
       }
    }
    for(const {x,y,z} of world.fires){
      rings.add(orange,x,y+.042,z,3,3,3)
      for(let j=0;j<(q?44:21);j++){
        const r=2.88*Math.sqrt((j*7.159%10)/10),a=j*2.4,f=(t*1.81+j*.61)%1
        shards.add(f>.48?orange:0xffc237,x+r*Math.cos(a),y+.17+f*.63,z+r*Math.sin(a),.16*(1-f),.45*(1-f),.16*(1-f))
      }
    }
    for(const ev of events){
      const player=world.players[ev.id]
      if(ev.type==='parried'){list.push({...ev.point,t,burst:true,big:true,c:0xffe99c,life:.26});if(ev.end&&!ev.melee)list.push({start:ev.point,x:ev.end.x,y:ev.end.y,z:ev.end.z,t,c:0xffed84,life:.18});continue}
       if(ev.type==='blast'){list.push({...ev,t,life:.58,blast:true});continue}if(ev.type==='blocked')list.push({...ev.point,t,burst:true,c:0xa6edff,life:.18})
       if(ev.charged){list.push({start:new V(ev.x,ev.y-.18,ev.z),x:ev.tx,y:ev.ty,z:ev.tz,t,c:0xff8f48,life:.21});list.push({x:ev.tx,y:ev.ty,z:ev.tz,t,c:0x7af9ff,life:.32,burst:true,big:true});continue}
       if(ev.smart||ev.rocket)continue
      if(ev.type==='shot'&&ev.blade){
        if(ev.id!==me.id)list.push({cut:true,style:ev.combo,x:ev.x,y:ev.y-.44,z:ev.z,angle:ev.yaw,t,life:ev.blade===8?.15:ev.blade===4?.21:.3,c:ev.blade===8?0xff5634:ev.blade===4?0xffb428:mint})
        continue
      }else if(ev.type==='shot'){
        const start=ev.id===me.id?new V(me.aim?.001:.178,me.aim?-.044:-.14,-.61).applyQuaternion(cam.quaternion).add(cam.position):new V(ev.x,ev.y-.23,ev.z)
        list.push({start,x:ev.tx,y:ev.ty,z:ev.tz,t,c:player?.slot?mint:0xffd582,life:.134})
       }else if(ev.type==='hit'&&ev.target!==me.id){
        const v=world.players[ev.target];if(!v||ev.damage<1&&!ev.kill&&!ev.broken)continue
        const pos=ev.point||{x:v.x,y:v.y+1.2,z:v.z}
        list.push({...pos,t,burst:true,big:ev.kill||ev.broken||ev.damage>=50,c:ev.kill?0xff5230:ev.broken?0x30eaff:ev.head?0xffc234:ev.shield?0x70eeff:0xff9036,life:ev.broken||ev.kill?.38:.22})
      }else if(ev.type==='skill'&&player)list.push({x:player.x,y:player.y+.08,z:player.z,t,c:neon[player.hero],life:.46,skill:true})
      else if(ev.type==='kill'){const v=world.players[ev.target];if(v)list.push({x:v.x,y:v.y+.95,z:v.z,t,c:orange,life:.55})}
    }
    if(list.length>76)list.splice(0,list.length-76)
    for(let i=list.length-1;i>=0;i--){
      const f=list[i],u=(t-f.t)/f.life,{x,y,z,c,start}=f
      if(u>=1){list.splice(i,1);continue}
      if(f.blast){const size=Math.sin(Math.sqrt(u)*PI),r=5*(1-(1-u)**3);rings.add(0xffb32a,x,y+.03,z,r,r,r);rings.add(0xff5620,x,y+.12,z,r*.76,r*.76,r*.76)
         for(let j=0;j<(q?48:24);j++){const a=j*2.4,dy=Math.sin(j*7.13),s=(.25+.65*(1-u))*size,spread=r*(.36+.48*Math.abs(Math.cos(j*1.37)));fire.add(j%4===0?0xffed99:j%2?0xff7319:0xed3612,x+Math.sin(a)*spread,y+dy*spread*.75+u,z+Math.cos(a)*spread,s,s*1.6,s)}continue}
       if(f.cut){
        const reach=f.c===mint?1.64:1.42,end=Math.min(1,u*1.53),start=Math.max(0,(u-.19)/.81)
        let prev
        for(let j=0;j<=16;j++){if(f.style===2)break;const st=start+(end-start)*j/16,s=f.style===1?1-st:st,a=f.angle+(s-.5)*2.14,pt={x:x-Math.sin(a)*reach,y:y+.19-.38*s+.12*Math.sin(s*PI),z:z-Math.cos(a)*reach};if(f.style===3){pt.x=x-Math.sin(f.angle)*reach;pt.z=z-Math.cos(f.angle)*reach;pt.y=y+1.35-2.05*s}if(prev)beam(c,prev.x,prev.y,prev.z,pt,.056*Math.sin(PI*(j-.5)/16));prev=pt}
        continue
      }
      if(f.burst){
        const n=f.big?(q?26:16):(q?12:8),reach=(f.big?1.74:1.02)*Math.sqrt(u+.04)
        for(let j=0;j<n;j++){const a=j*2.4+t*0.35,dx=Math.cos(a),dy=Math.sin(a),dz=Math.sin(j*43),s=reach*(.55+.45*(j%5)/4),r=(1-u)*(f.big?.061:.043),color=j%3?c:0xffffff
          const end={x:x+dx*s,y:y+dy*s-u*u*.52,z:z+dz*s*.8};beam(color,x+dx*s*.62,y+dy*s*.62-u*u*.52,z+dz*s*.5,end,r)
          if(f.big)shards.add(color,end.x,end.y,end.z,r*1.4,r*2.8,r)
        }
        if(u<.28){const size=(.28-u)*(f.big?1.23:.72);shards.add(0xffffff,x,y,z,size,size,size)}
        continue
      }
      if(f.skill){const r=.45+u*2.33;rings.add(c,x,y+u*.25,z,r,r,r)}
      else if(start&&u<.59)beam(c,start.x,start.y,start.z,f,.014*(1-u))
      const size=(start?.041:.11)*(1-u)
      for(let j=0;j<(start?(q?5:2):16);j++){
        const a=j*2.4,r=u*(start?.47:1.55)
        shards.add(c,x+Math.sin(a)*r,y+Math.sin(j*5)*r+.25*r,z+Math.cos(a)*r,size,size*1.91,size)
      }
    }
    function rod(c,x,y,z,X,Y,Z,w){const n=clamp(Math.ceil(Math.hypot(X-x,Y-y,Z-z)/w),1,14),s=Math.max(w,.06);for(let j=0;j<n;j++){const v=j/n;stems.add(c,x+(X-x)*v,y+(Y-y)*v,z+(Z-z)*v,s,s,s)}}
    for(const v of Object.values(world.players))if(!v.dead&&v.id!==me.id){
 const tint=v.burn?0xff6920:v.bind?0x65f982:v.tremor?0xffb362:v.chill?0x76daff:v.fragile?0xffdc54:0
 if(tint)for(let j=0;j<9;j++){const a=j*2.4+t*4,r=.41,h=v.bind?.17+j*.09:(t*1.75+j*.39)%1.84;fire.add(tint,v.x+r*Math.sin(a),v.y+h,v.z+r*Math.cos(a),.052,v.burn?.21:.096,.052)}
 }
 for(const p of Object.values(world.players))if(p.channel){
      const {tick,dur,h,end}=p.channel,u=tick/dur,c=colors[h],local=p.id===me.id
      const start=local?new V(-.21,-.11,-.48).applyQuaternion(cam.quaternion).add(cam.position):new V(p.x,p.y+1.21,p.z)
      const n=h===3?(q?58:34):16
      for(let j=0;j<n;j++){
        const s=h===3?(j/n+t*2.1)%1:(j+1)/n*Math.min(1,u*1.74),a=2.4*j+t*9,r=s*(h===3?.61:.21)
        const x=start.x+(end.x-start.x)*s+Math.cos(a)*r,y=start.y+(end.y-start.y)*s,z=start.z+(end.z-start.z)*s+Math.sin(a)*r
        if(h===3){const sz=(.079+.46*s)*(q?1:1.22);fire.add(j%4===0?0xffec83:j%3?0xff7413:0xd73010,x,y+Math.sin(a)*r,z,sz,sz*1.28,sz)}
        if(h===0&&j%4===0){rod(c,x,y,z,x-.08,y+.35,z,.065);fire.add(0xfff2cb,x-.08,y+.35,z,.09,.13,.09)}
        if(h===1){rod(0x25984f,x,y-.45,z,x+.17,y+.26,z,.046);sparks.add(c,x,y+.25,z,.16,.08,.13)}
        if(h===2){rings.add(c,x,y,z,.32+s,.32+s,.32+s);fire.add(0xcaffff,x,y,z,.19,.15,.19)}
        if(h===4){const l=.14+.24*Math.abs(Math.sin(a));stems.add(j%3?0x96593b:c,x,Math.max(.01,y-1),z,l,l*1.62,l)}
      }
    }
    for(const field of world.fields||[]){const {x,y,z,h,r,life}=field,c=colors[h],radius=r*Math.min(1,life*3),n=q?26:15,base=Math.max(.05,y-.82)
      if(h===2)for(let j=0;j<4;j++){const wave=radius*((t*.67+j*.25)%1);rings.add(j%2?c:0xbaffff,x,base+.035*j,z,wave,1,wave)}
      for(let j=0;j<n;j++){const a=j*TAU/n+(h===0?t*1.5:0),dx=Math.cos(a),dz=Math.sin(a),X=x+dx*radius,Z=z+dz*radius,wave=.5+.5*Math.sin(t*5+j*3.7)
        if(h===0){const y1=base+.35+.43*wave;rod(c,X,y1,Z,X+.48*dz,y1+.14,Z-.48*dx,.055);sparks.add(0xfff8bd,X,y1,Z,.075,.33,.075)}
        if(h===1){const ht=.56+.55*wave;rod(0x247c4d,X,base,Z,X-dx*.36,base+ht,Z-dz*.36,.085);fire.add(c,X-dx*.36,base+ht,Z-dz*.36,.16,.31,.15);rod(0x329855,X,base,Z,x+dx*.4,base+.04,z+dz*.4,.035)}
        if(h===2)fire.add(c,X,base+wave*.68,Z,.045,.12,.045)
        if(h===4){stems.add(j%3?0x9c6541:0xffb660,X,base+wave*.24,Z,.32,.38+.76*wave,.34);rod(c,x,base,z,X,base+.02,Z,.037)}
      }
      if(h===3||field.bonus===3){for(let j=0;j<n*3;j++){
        const v=(j*.384+t*1.35)%1,a=j*2.4,r1=radius*Math.sqrt((j*.618)%1),sx=Math.cos(a)*r1,sz=Math.sin(a)*r1,b=field.normal,sz1=(1-v)*.33+.06
        const X=x+(b==='x'?0:sx),Y=Math.max(.04,y+(b==='x'?sx:b==='z'?sz:0))+.07+v*1.24,Z=z+(b==='z'?0:sz)
        fire.add(v<.3?0xffdf56:v<.65?0xff7716:0xdf3911,X,Y,Z,sz1,sz1*2.42,sz1)
      }}
      sparks.add(c,x,y+.1+.14*Math.sin(4*t),z,.18,.33,.18)
    }
    for(const ev of events)if(ev.type==='skill'&&ev.hero!==3&&ev.end)casts.push({...ev,t})
    for(let n=casts.length-1;n>=0;n--){const e=casts[n],h=e.hero,b=e.end,a=e.origin,c=colors[h],u=(t-e.t)/[.82,.6,.52,.54,.82][h]
      if(u>=1){casts.splice(n,1);continue}
      const fade=1-u,who=world.players[e.id],size=.09*fade
      if(h===0&&who){for(let j=0;j<18;j++){const ang=j*2.4+u*4,r=.61+.21*fade;paths.add(j%3?c:0xfff6c5,who.x+Math.cos(ang)*r,who.y+.08+(j%6)*.22+u*.7,who.z+Math.sin(ang)*r,.112*fade,.37*fade,.092*fade)}continue}
      if(h===4){for(let j=0;j<26;j++){const d=(j/25-.5)*6.4,side=(j%2?1:-1)*(.63+u*.58),height=4*u*fade*(.7+2.2*Math.abs(Math.sin(j*6.7)));paths.add(j%3?0xb9784c:c,b.x+(e.across?d:side),.05+height,b.z+(e.across?side:d),.16*fade,.34*fade,.17*fade)}continue}
      const span=Math.max(1,Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)),steps=Math.min(52,Math.ceil(span*4))
      for(let j=0;j<=steps;j++){const s=j/steps,ang=12*s+u*7,r=h===2?.56+.35*u:h===1?.14:.09,x=a.x+(b.x-a.x)*s+Math.sin(ang)*r,y=a.y+(b.y-a.y)*s+Math.cos(ang)*r-.27*(1-s),z=a.z+(b.z-a.z)*s+Math.cos(ang)*r
        if(h===3&&s>u*3.8)break
        sparks.add(j%4?c:0xffffff,x,y,z,size,size*(h===1?2.6:1.42),size)
        if(h===2&&j%2===0)paths.add(c,x,y-.44,z,.028*fade,.42*fade,.028*fade)
      }
      if(h===3){const s=Math.min(1,u*3.8),r=s<1?.24:.78*fade;sparks.add(0xffcb62,a.x+(b.x-a.x)*s,a.y+(b.y-a.y)*s-.27*(1-s),a.z+(b.z-a.z)*s,r,r,r)}
    }
    for(const p of Object.values(world.players))if(p.beam&&!p.dead&&p.gun===9&&p.slot===0){
      const local=p.id===me.id,origin=local?new V(p.aim?.012:.119,p.aim?-.102:-.133,-.87).applyQuaternion(cam.quaternion).add(cam.position):new V(p.x,p.y+1.34,p.z)
      const dest=p.beam,r=.012+.034*p.charge,c=p.charge>.72?0xff8a37:0x6bebff
      beam(c,origin.x,origin.y,origin.z,dest,r)
      for(let j=0;j<5;j++){const u=(t*3+j*.2)%1;sparks.add(0xffffff,origin.x+(dest.x-origin.x)*u,origin.y+(dest.y-origin.y)*u,origin.z+(dest.z-origin.z)*u,r*1.6,r*1.6,r*1.6)}
      sparks.add(c,dest.x,dest.y,dest.z,r*4,r*4,r*4)
    }
    for(const cp of world.points||[]){const col=cp.contested?0xffbf26:cp.owner===me.id?mint:cp.owner?0xff4b32:0xffffff;rings.add(col,cp.x,.065,cp.z,4.5,1,4.5);rings.add(col,cp.x,.18,cp.z,4.4,1,4.4);paths.add(col,cp.x,2.4,cp.z,.05,4.8,.05);sparks.add(col,cp.x,4.8,cp.z,.4,.68,.4)}
 for(const b of world.rounds||[]){const d=b.dir;beam(b.target?0x27ffdd:0xffc436,b.x-d.x*.67,b.y-d.y*.67,b.z-d.z*.67,b,.041);sparks.add(0xfaffff,b.x,b.y,b.z,.072,.072,.072)}
    pyros.reset()
    for(const r of world.rockets||[]){const color=rainbow[r.tint];for(let k=0;k<13;k++){
      const s=k*.13,width=k===0?.182:k===1?.14:.077*(1-k/14)
      pyros.add(k===0?color:k<4?0xffffff:k%2?0xff9027:color,r.x-r.dir.x*s,r.y-r.dir.y*s,r.z-r.dir.z*s,width,width,width)
    }}
    for(const ev of events)if(ev.type==='firework')bursts.push({...ev,t})
    if(bursts.length>6)bursts.splice(0,bursts.length-6)
    for(let i=bursts.length-1;i>=0;i--){const b=bursts[i],u=(t-b.t)/.83;if(u>=1){bursts.splice(i,1);continue}
      const n=q?44:23,base=4.5*(1-(1-u)**4)
      for(let j=0;j<n;j++){const a=j*2.39996,dy=(j+.5)*2/n-1,dxz=Math.sqrt(1-dy*dy),col=rainbow[(b.tint+(j%3)*2)%5]
        for(let l=0;l<(q?3:2);l++){const D=base*(.94-l*.103+.055*Math.sin(j*19)),size=(.156-l*.033)*(1-u)
          pyros.add(l===0&&u<.21?0xfffbe0:col,b.x+D*dxz*Math.sin(a),b.y+D*dy-u*u*2.65,b.z+D*dxz*Math.cos(a),size,size,size)
        }
      }
    }
    pyros.update()
    for(const p of pools)p.update()
  }
}
export function init(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:matchMedia('(pointer:fine)').matches&&innerWidth*innerHeight<2400000,alpha:false,powerPreference:'high-performance'})
  if(realism){renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06}renderer.autoClear=false;renderer.info.autoReset=false
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(74,1,.12,180)
  const overlay=new T.Scene(),viewCam=new T.PerspectiveCamera(63,1,.024,5)
  const shadowMap=radial(true),flareMap=radial(false),lobby=studio(shadowMap,flareMap)
  const actors=new Map(),fx=effects(scene,shadowMap)
  lightRig(overlay)
  const ambient=put(scene,new T.HemisphereLight(0xc1dcff,0xb29a8a,1.57)),sun=put(scene,new T.DirectionalLight(0xffdfb6,2.55),-52,67,-37)
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-68,right:68,top:64,bottom:-64,near:1,far:180});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00018;sun.shadow.normalBias=.035;sun.shadow.autoUpdate=false
  const burstLight=put(scene,new T.PointLight(0xffad51,0,7,1.6)),gunLight=put(overlay,new T.PointLight(0xffc176,0,1.4,1.5),-.08,.02,-.7)
  let lastShadow=-10,lastEdits=-1,lastMatch=null
  const sky=mesh(scene,new T.SphereGeometry(145,40,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{zen:{value:new T.Color()},horizon:{value:new T.Color()}},vertexShader:'varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 ray;uniform vec3 zen,horizon;void main(){vec3 d=normalize(ray);float a=max(dot(d,normalize(vec3(-52.,67.,-37.))),0.);vec3 col=mix(horizon,zen,pow(clamp(d.y,0.,1.),.62));col+=vec3(1.,.74,.39)*(.5*pow(a,14.)+.67*pow(a,155.)+2.*smoothstep(.9993,.9996,a));gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
  }` }));sky.renderOrder=-3
  const rig=put(overlay,new T.Group()),flash=put(rig,new T.Group())
  const flareBlocks=new Batch();flareBlocks.box(0xfff4ae,0,0,0,.185,.185,.185)
  for(let i=0;i<7;i++){const a=i*2.4;flareBlocks.box(i%2?0xffac37:0xffdc65,.157*Math.cos(a),.157*Math.sin(a),-.044*i,.083,.083,.083)}
  flash.add(flareBlocks.build(paint))
  const arms=put(rig,new T.Group())
  // Sample the same grip and edge transforms for the weapon and its trailing ribbon.
  const ghost=new T.Object3D(),edgePt=new V(),count=36
  const trail=put(overlay,new T.Group()),edgePixels=pool(trail,unit,new T.MeshBasicMaterial({transparent:true,opacity:.75,depthWrite:false}),144)
  trail.visible=false
  function pose(obj,s,long){if(style===1)s=1-s
    if(style===2){const reach=Math.sin(s*PI*.5);obj.position.set(.27-.20*reach,-.27+.14*reach,-.35-.65*reach);obj.rotation.set(-1.51,-.055,-.5,'YXZ');return}
    if(style===3){obj.position.set(.12,.11-.45*s,-.51);obj.rotation.set(.18-1.86*s,.055,.06,'YXZ');return}
    const a=(s-.5)*(long?2.58:2.22)
    obj.position.set(.08-.33*s+.095*Math.cos(s*PI),-.254+.038*Math.sin(PI*s),-.48+.05*Math.cos(s*PI))
    obj.rotation.set(-1.22+(long?-.07:.09)*Math.cos(s*PI),a,.09,'YXZ')
  }
  function slash(age,k){const long=k===5,u=age/(k===8?.20:long?.49:.34);trail.visible=false
    if(u<0||u>=1)return
    const s=Math.min(1,u/.53),ease=s*s*(3-2*s),tail=Math.max(0,(u-.19)/.59)
    const mix=Math.min(1,u/.08,(1-u)/.34),blend=mix*mix*(3-2*mix)
    pose(ghost,ease,long);rig.position.lerp(ghost.position,blend);rig.quaternion.slerp(ghost.quaternion,blend)
    if(u<.06||u>=.78||style===2)return
    trail.visible=true;edgePixels.reset()
    for(let n=1;n<count;n++){
      const v=n/count,phase=tail+(ease-tail)*v,weight=Math.sin(PI*v)**.62,fade=weight*Math.min(1,(.78-u)*5,u*10)
      pose(ghost,phase,long)
      for(let j=0;j<3;j++){
        const l=(k===8?.59:1.21)-[k===8?.14:.25,.09,0][j]*weight,sz=(k===8?.028:.053)*fade
        edgePt.set(long||k===8?0:.079*(l/1.21)**2,l,0).applyQuaternion(ghost.quaternion).add(ghost.position)
        edgePixels.add(j===2?0xfff6ef:long?mint:k===8?0xff5238:orange,edgePt.x,edgePt.y,edgePt.z,sz,sz,sz)
      }
    }edgePixels.update()
  }
  let style=0,shock=-10,strength=0,flip=1
  const reactions=new Map(),pendingHolds=new Map(),flashes=[0x76eaff,0xff783b,0xffffff].map(c=>{const m=metal.clone();m.emissive.set(c);m.emissiveIntensity=1.15;return m})
  let support,castStart=-10,castPower=0,castHero=0,kickTime=-10,kickSide=1,kickValue=0
  let hitHold=0,holdAt=.075,hitHoldAt=-1,hitJolt=0,meleeHold=0
  const gestures=new Map(),palm=put(overlay,new T.Group()),sigil=put(overlay,new T.Group())
  const gloveBody=new Batch();gloveBody.box(dark,0,-.012,0,.112,.122,.067);gloveBody.box(steel,0,-.126,.071,.111,.2,.096,-.57);gloveBody.box(ivory,0,-.075,.036,.126,.049,.097,-.57)
  for(let j=0;j<4;j++){const x=(j-1.5)*.027;gloveBody.box(rubber,x,.072,0,.022,.083-.009*Math.abs(j-1.6),.027);gloveBody.box(steel,x,.064,.012,.022,.027,.017)}
  gloveBody.box(steel,.061,.004,0,.033,.075,.045,0,0,-.74);palm.add(gloveBody.build())
  const runeMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false}),coreMat=runeMat.clone(),glyph=new Batch(),inner=new Batch()
  for(let s of [-1,1])for(let j=-4;j<=4;j++){
    const a=j*.021,b=.102;glyph.box(0xffffff,a,b*s,0,.015,.015,.015);glyph.box(0xffffff,b*s,a,0,.015,.015,.015)
    if(j%2===0){inner.box(0xffffff,a*.65,.059*s,0,.019,.014,.016);inner.box(0xffffff,.059*s,a*.65,0,.014,.019,.016)}
  }
  sigil.add(glyph.build(runeMat));const rune=put(sigil,inner.build(coreMat))
  const seed=mesh(sigil,unit,coreMat);seed.scale.setScalar(.046)
  const motes=pool(overlay,unit,new T.MeshBasicMaterial({transparent:true,opacity:.84,depthWrite:false}),48)
  let clip,fresh,slidePart,reloadArmMesh
  const reloadArms=new Map(),armDirection=new V(),armRotation=new T.Quaternion(),axisZ=new V(0,0,1),pivot=new V(),spare=new V(),hand=new V(),well=new V(0,-.066,-.157),belt=new V(.13,-.68,-.26),grip=new V(-.034,-.026,-.266),latchPoint=new V(-.101,.106,-.046)
  function reloadArm(i){
    if(!reloadArms.has(i)){
      const a=new Batch()
      a.box(suits[i],0,0,.47,.109,.112,.62)
      a.box(steel,0,0,.12,.125,.133,.046)
      a.box(neon[i],0,0,.082,.117,.126,.015)
      reloadArms.set(i,a.build())
    }
    return reloadArms.get(i).clone()
  }
  const reloadTime=[1.6,1.45,.55,2.2,0,0,3.6,1.45,0,2.5,2.6]
  const latch=new Batch();latch.box(steel,0,0,0,.045,.027,.069);latch.box(orange,-.021,0,.015,.009,.031,.018);const slideModel=latch.build()
  let stabTime=-10,clangTime=-10,guardPose=0;const stabTimes=new Map();let wallBlend=0,wallSide=1,slideBlend=0,reloadEase=0,shownRise=0,shownDrift=0
  const brace=put(overlay,new T.Group()),braceModel=new Batch()
  braceModel.box(steel,0,-.15,.095,.109,.30,.111,-.59);braceModel.box(dark,0,-.038,.018,.117,.079,.092,-.53);braceModel.box(mint,0,-.022,.061,.108,.014,.009)
   braceModel.box(rubber,0,.041,0,.114,.13,.054);braceModel.box(steel,0,.051,.032,.094,.082,.023)
   for(let j=0;j<4;j++){const dx=(j-1.5)*.028;braceModel.box(dark,dx,.14,0,.023,.104-.012*Math.abs(j-1.5),.027);braceModel.box(ivory,dx,.123,.015,.022,.025,.006)}
   braceModel.box(rubber,-.065,.04,-.004,.032,.092,.042,0,0,.61);brace.add(braceModel.build())
  let rightHand,cycle=0,scoped=false
  const bolt=put(rig,new T.Group(),0,.151,-.07),knob=new Batch()
  knob.cyl(steel,0,0,0,.031,.18,PI/2);knob.cyl(ivory,.089,0,0,.012,.154,0,0,PI/2);knob.cyl(rubber,.163,0,0,.028,.055,0,0,PI/2);knob.cyl(orange,.178,0,0,.029,.009,0,0,PI/2);bolt.add(knob.build())
  const brass=mesh(rig,cylinder,new T.MeshBasicMaterial({color:0xffbd53}));brass.scale.set(.011,.065,.011)
  const smooth=(s,a,b)=>T.MathUtils.smoothstep(s,a,b)
  let gait=0,pace=0;let active=-1,suit=-1,sync,mapParts=[],mapReady=false,last=0,lastRaw=0,roll=0,ads=0,bob=0,shot=-100,swap=-100
  function size(cam,q=1,scale=1){
    const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight
    const ratio=Math.min(devicePixelRatio,[1,1.25,1.7][q],Math.sqrt([1.35e6,2.1e6,3.6e6][q]/(w*h)))*scale
    const rw=Math.round(w*ratio),rh=Math.round(h*ratio)
    if(canvas.width!==rw||canvas.height!==rh)renderer.setSize(rw,rh,false)
    cam.aspect=w/h;cam.updateProjectionMatrix();renderer.info.reset();renderer.clear()
  }
  function hands(p,t,dt,k){
    if(active!==k&&active>=0&&suit===p.hero&&p.lock>.19&&!p.quick){rig.position.y-=dt*1.55;rig.rotation.x-=dt*2.7;flash.visible=trail.visible=false;viewCam.aspect=camera.aspect;viewCam.updateProjectionMatrix();renderer.clearDepth();renderer.render(overlay,viewCam);return}
    if(active!==k||suit!==p.hero){
      active=k;suit=p.hero;swap=p.quick?t-1:t;if(!p.quick)shot=-100;support=null;arms.clear();arms.add(weapon(k).clone())
      const glove=soldier(p.hero)[3]
      const right=rightHand=put(arms,glove.clone(),0,-.067,.069);right.rotation.x=(k===4||k===5||k===8)?1.32:.25;if((k===4||k===5||k===8))right.position.set(.018,-.045,.015)
      clip=null;fresh=null;slidePart=null;reloadEase=0;reloadArmMesh=null
      if(reloadTime[k]){clip=arms.getObjectByName('magazine')||put(arms,cartridge(k));fresh=put(arms,cartridge(k,k<=1));fresh.visible=false;slidePart=put(arms,slideModel.clone(),-.071,.124,-.046);slidePart.visible=![2,7,10].includes(k)}
      if(reloadTime[k]){const left=support=put(arms,glove.clone(),-.034,-.026,k===1?-.162:-.266);left.rotation.set(.41,-.73,-.31,'XYZ')}
      if(k<=1){reloadArmMesh=put(arms,reloadArm(p.hero))}
      flash.position.set(0,.126,-[.78,.52,.77,1.05,0,0,1.42,.34,0,.94,.79][k])
    }
    const knife=(k===4||k===5||k===8),age=t-shot-meleeHold,fire=Math.max(0,1-age/.117),swing=knife?Math.sin(PI*Math.min(1,age/.34)):0
    const phase=p.reload&&reloadTime[k]?clamp(1-p.reload/reloadTime[k],0,1):1
    reloadEase=smooth(phase,0,.17)-smooth(phase,.82,1)
    const load=reloadEase,draw=Math.max(0,1-(t-swap)*5.4),drift=1-ads
    const speed=Math.min(1,Math.hypot(p.vx,p.vz)/8)*drift
    const velocity=Math.hypot(p.vx,p.vz),onFoot=p.ground&&!p.slide&&!p.dead
    gait=T.MathUtils.damp(gait,onFoot&&!p.aim&&!p.reload&&age>(knife?.25:.16)&&!p.lock&&!p.hook?clamp((velocity-6.6)/3.25,0,1):0,age<.33?38:13,dt)
    if(onFoot)pace+=dt*Math.min(velocity,11)*1.47
    bob+=dt*(5+speed*9)
    rig.position.set(.219*drift+.014*speed*Math.cos(bob*.5)-swing*.52,-.312+ads*.018+.012*speed*Math.sin(bob)+load*.19-draw*.235,-.335+.068*fire-.114*ads-load*.255)
    rig.rotation.set(.081*fire+.15*load-.44*draw,.137*drift+.44*load,-.066*drift-.78*load,'YXZ')
    trail.visible=false;if(knife){rig.position.set(.26,-.31-draw*.22,-.45);rig.rotation.set(-.78,-.17,-.06,'YXZ');slash(age,k);const drawPhase=clamp((t-swap)/.30,0,1);if(drawPhase<1){rig.rotateZ(-TAU*(1-(1-drawPhase)**2));rig.position.z-=.17*Math.sin(PI*drawPhase);rig.position.y+=.14*Math.sin(PI*drawPhase)}}
    flash.visible=!knife&&fire>.5;flash.scale.setScalar(.55*fire)
    const sniper=k===3||k===6,up=smooth(cycle,.14,.28)-smooth(cycle,.72,.87),pull=smooth(cycle,.27,.45)-smooth(cycle,.57,.74),work=smooth(cycle,.05,.23)-smooth(cycle,.77,.94)
    bolt.visible=sniper;brass.visible=sniper&&cycle>.39&&cycle<.72
    if(sniper){
      bolt.position.z=-.07+pull*.153;bolt.rotation.z=up*.94
      rig.rotation.z+=work*.69;rig.rotation.x+=work*.18;rig.rotation.y+=work*.48;rig.position.x-=work*.057;rig.position.y-=work*.096;rig.position.z-=work*.37
      rightHand.position.set(.152*Math.cos(up*.94)*work,-.067+(.158+.132*Math.sin(up*.94))*work,.069+(.152*pull-.103)*work)
      rightHand.rotation.x=.25+.42*work;rightHand.rotation.z=up*.72
      const s=(cycle-.39)/.33;brass.position.set(.075+.74*s,.19+.32*Math.sin(PI*s),.04-.21*s);brass.rotation.set(7*s,0,11*s)
    }
    if(gait>.001&&!scoped&&(!sniper||cycle>=.95)){
      const wave=Math.sin(pace),bounce=Math.cos(pace*2)
      rig.position.x+=gait*(.034*wave-(knife?.025:.054));rig.position.y+=gait*(.018*bounce-.039);rig.position.z+=gait*(.023*Math.cos(pace)-.044)
      rig.rotation.x+=gait*(-.13+.052*bounce);rig.rotation.y+=gait*((knife?-.18:.6)+.075*wave);rig.rotation.z+=gait*((knife?-.24:.28)+.076*wave)
    }
    const a=t-castStart,h=castHero,u=p.channel?p.channel.tick/p.channel.dur:clamp(a/[.61,.48,.36,.49,.69][h],0,1),out=smooth(u,0,.32),release=smooth(u,.54,1),power=castPower=out-release
    const allow=p.wall&&!p.dead&&!p.reload&&!p.channel&&!p.aim&&power<.10&&!p.quick&&(!knife||age>.48)
    if(allow)wallSide=p.wall
    wallBlend=T.MathUtils.damp(wallBlend,allow?1:0,19,dt);slideBlend=T.MathUtils.damp(slideBlend,p.slide?1:0,15,dt)
    brace.visible=wallBlend>.018&&!p.dead&&!scoped
    if(brace.visible){const s=wallSide;brace.scale.x=s;brace.position.set(s*(viewCam.aspect*.61*.58-.124+.22*(1-wallBlend)),-.039-.33*(1-wallBlend)+Math.cos(pace)*.009,-.58);brace.rotation.set(-.29,s*.55,s*-.22,'YXZ')}
    if(support){
      const f=phase
      support.visible=power<.12&&wallBlend<.2
      if(k<=1){
        if(!p.reload){clip.visible=false;fresh.visible=true;fresh.position.set(0,-.066,-.157);fresh.rotation.set(-.16,0,0);support.position.set(-.034,-.026,k===1?-.162:-.266);support.rotation.set(.41,-.73,-.31);reloadArmMesh.visible=false;slidePart.position.z=-.046}else{
        const empty=p.ammo===0
        const reach=smooth(f,.076,.32),pull=smooth(f,.292,.49),turn=smooth(f,.424,.622),seat=smooth(f,.56,.732),away=smooth(f,.715,.895),home=smooth(f,.841,1)
        const wave=Math.sin(PI*turn),release=empty?smooth(f,.70,.817)-smooth(f,.817,.965):0
        rig.position.y+=load*.084+.016*Math.sin(PI*seat)-.012*release
        rig.position.z-=load*.092
        rig.rotation.z+=load*.20+.09*wave
        pivot.set(.142*turn,-.215*pull+.215*seat,-.034*turn).add(well)
        spare.set(-.142,-.092*(1-turn),-.067*(1-turn)-.023*wave+.034*turn).add(pivot)
        if(empty)spare.set(0,-.34+.274*seat,-.157+.04*(1-seat))
        fresh.position.copy(belt).lerp(spare,empty?smooth(f,.235,.58):reach)
        fresh.rotation.set(-.16+.2*wave,-.22*(1-turn),.27*(1-turn)+.23*wave)
        fresh.visible=f>(empty?.235:.075)
        if(empty){
          const fall=smooth(f,.1,.44)
          clip.position.set(.09*fall,-.98*fall,-.08*fall).add(well)
          clip.rotation.set(-.16+fall*1.8,.25*fall,-.72*fall);clip.visible=f<.44
        }else{
          clip.position.copy(pivot).lerp(belt,away)
          clip.rotation.set(-.16-.18*wave,.16*turn,-.36*turn-.28*away);clip.visible=f<.9
        }
        const start=smooth(f,0,.135)
        hand.copy(fresh.position).lerp(clip.position,empty?0:reach*(.46+.54*seat))
        hand.y-=.124;hand.z+=.024
        if(empty)hand.lerp(latchPoint,release)
        support.position.copy(grip).lerp(hand,start*(1-home))
        support.rotation.set(.41,-.73,-.31)
        const blend=smooth(f,0,.11)*(1-smooth(f,.855,1))
        const dir=armDirection.set(.23,-.94,.12).sub(support.position).normalize()
        support.quaternion.slerp(armRotation.setFromUnitVectors(axisZ,dir),blend)
        support.rotateZ(blend*(.36-.83*turn))
        reloadArmMesh.visible=support.visible&&blend>.01
        reloadArmMesh.position.copy(support.position);reloadArmMesh.quaternion.copy(support.quaternion);reloadArmMesh.scale.z=blend*1.65
        slidePart.position.z=-.046+release*.07;rig.rotation.x+=release*.06
        }
      }else{
      const pistol=k===7,round=k===2,tube=k===10,feed=!round&&!tube,base=pistol?-.065:-.066,slotZ=pistol?.031:k===9?-.205:-.157
      const grab=smooth(f,0,.12)-smooth(f,.34,.42),pull=smooth(f,.14,.34),drop=smooth(f,.40,.66),rise=smooth(f,.50,.72),seat=smooth(f,.72,.88)
      const rack=smooth(f,.88,.94)-smooth(f,.94,1),boltPull=smooth(f,.90,.96)-smooth(f,.96,1)
      const follow=Math.min(1,grab+smooth(f,.46,.60)-smooth(f,.84,.94))
      support.visible=power<.12&&wallBlend<.2&&(pistol||round?follow>.01||rack>.01:true)
      support.position.set(-.034,-.026,k===1?-.162:-.266);support.rotation.set(.41,-.73,-.31)
      clip.visible=feed?f<.68:f>.09&&f<.81
      clip.position.set(-.105*pull-.22*drop,base-pull*.345-1.5*drop*drop,slotZ+.056*pull+.06*drop)
      clip.rotation.set((pistol?-.19:-.16)+pull*.28+drop*2.6,drop*1.4,-pull*.19-drop*1.1)
      if(round||tube){const insert=smooth(f,.16,.71);clip.position.set(-.12*(1-insert),tube?.128:-.29+.29*insert,tube?-.998+.49*insert:-.13-.05*insert);clip.rotation.set(0,0,0)}
      if(feed){const u=1-rise,ax=-.26*u,ay=-.5+.21*rise,az=-.26+.09*rise
        fresh.visible=f>.50&&f<.999
        fresh.position.set(ax,ay+(base-ay)*seat,az+(slotZ-az)*seat);fresh.rotation.set((pistol?-.19:-.16)-.5*u,0,-.3*u)}
      const held=feed&&f>=.46?fresh:clip
      support.position.lerp(new V(held.position.x-.045,held.position.y-.045,held.position.z+.012),follow)
      if(feed&&!sniper){support.position.lerp(new V(-.101,.106,-.046+boltPull*.14),rack);slidePart.position.z=-.046+boltPull*.14}
      support.rotation.z-=follow*.52;support.rotation.x+=(sniper?0:rack*.92)
      rig.position.y+=.023*Math.sin(PI*seat);rig.rotation.x+=(sniper?0:boltPull*.05)
      }
    }
    rig.position.x-=wallBlend*(wallSide===1?.31:.018);rig.position.y-=.04*wallBlend+.039*slideBlend;rig.rotation.z+=wallSide*.28*wallBlend-.27*slideBlend*(1-ads);rig.rotation.y-=wallBlend*(wallSide===1?.24:0)
    if(k===8){rig.position.y+=.05;rig.position.z+=.065;rig.rotation.x+=.19}
    motes.reset();palm.visible=sigil.visible=power>.005&&!p.dead
    if(palm.visible){
      const x=[-.19,-.19,-.27,-.22,-.25][h],y=[-.022,.016,-.06,-.035,-.06][h],z=[-.42,-.67,-.49,-.63,-.52][h],color=[0xffbb2e,0x74ff67,0x1ebaff,0xff4c11,0xff9330][h]
      palm.position.set(-.39+(x+.39)*power+(h===2?.17*Math.sin(PI*u*2):0),-.49+(y+.49)*power+(h===4?.14*Math.sin(PI*u):0),-.32+(z+.32)*power)
      palm.rotation.set([-.14,-.94,-.6,-.44,-.17][h]*power,.35*power,[1.12,-.38,1.42,.38,-.1][h]*power,'YXZ')
      if(p.channel){const t1=Math.sin(PI*u),sweep=Math.sin(2*PI*u)
      if(h===0){palm.position.x+=sweep*.18;palm.rotation.z+=u*3.1}
      if(h===1){palm.position.y+=.1*sweep;palm.position.z-=t1*.18;palm.rotation.y+=sweep*.85}
      if(h===2){palm.position.x+=.11*sweep;palm.position.y-=.08*Math.cos(u*TAU);palm.rotation.z+=u*TAU}
      if(h===3){palm.position.set(-.26+.014*Math.sin(t*26),-.14+.009*Math.cos(t*29),-.55);palm.rotation.set(-1.12,.43,-.22);sigil.visible=false}
      if(h===4){palm.position.y+=.19*sweep;palm.rotation.x+=1.2*sweep}
      }
      sigil.position.copy(palm.position);sigil.position.y+=.086;sigil.position.z-=.075;sigil.rotation.z=5*u;sigil.scale.setScalar(.65+.56*power)
      runeMat.color.set(color);runeMat.opacity=power;coreMat.color.set(color).lerp(new T.Color(0xffffff),.58);coreMat.opacity=power;rune.rotation.z=-8*u;seed.rotation.y=12*u
      for(let j=0;j<25;j++){const f=(u*2+j*.618)%1,theta=2.4*j+u*7,r=.075+f*.124,s=.009*(1-f)*power
        motes.add(j%4?color:0xffffff,sigil.position.x+Math.cos(theta)*r,sigil.position.y+Math.sin(theta)*r+(h===3?f*.16:0),sigil.position.z-f*.17,s,s*(h===2?4:1.9),s)}
      rig.position.y-=power*.072;rig.position.x+=power*.067;rig.rotation.z-=power*.24
    }
    motes.update()
    if(k===0&&ads>.001){const u=smooth(ads,.32,1);rig.position.x*=1-u;rig.position.y+=(-.26022-rig.position.y)*u;rig.position.z+=(-.42-rig.position.z)*u;rig.rotation.x*=1-u;rig.rotation.y*=1-u;rig.rotation.z*=1-u}
    const ageK=t-kickTime,impulse=knife?0:kickValue*Math.exp(-ageK*19)
    rig.position.z+=impulse*.057;rig.rotation.x+=impulse*.082;rig.rotation.z+=kickSide*.042*impulse;rig.position.x+=kickSide*.008*impulse
    guardPose=T.MathUtils.damp(guardPose,p.guard?1:0,p.guard?42:24,dt)
    if(knife&&p.sheathe){const a=Math.sin(PI*p.sheathe/.45);rig.position.y-=.36*a;rig.position.x+=.12*a;rig.rotation.z-=1.05*a;rig.rotation.x-=.68*a;trail.visible=false}
    if(knife&&guardPose>.005){const u=guardPose,kick=Math.max(0,1-(t-clangTime)/.15);trail.visible=false;rig.position.lerp(new V(.315,-.139+.04*kick,-.68+.1*kick),u);rig.rotation.x+=(-.6-rig.rotation.x)*u;rig.rotation.z+=(1.32+.17*kick-rig.rotation.z)*u;rig.rotation.y*=1-u}
    if(k===8&&t-stabTime<.205){const u=(t-stabTime)/.205,reach=smooth(u,.08,.42)-smooth(u,.58,1),wind=Math.sin(PI*u);trail.visible=false
      rig.position.set(.26-.225*wind,-.26+.205*wind-.145*reach,-.385-.49*reach);rig.rotation.set(-.59-1.3*reach,-.16+.24*wind,-.06-2.34*wind,'YXZ')}
    rig.visible=!p.dead&&!scoped
    if(!rig.visible&&!palm.visible)return
    viewCam.aspect=camera.aspect;viewCam.updateProjectionMatrix();renderer.clearDepth();renderer.render(overlay,viewCam)
  }
  return {
    project(p){const pt=new V(p.x,p.y+1.08,p.z).project(camera);return [(1+pt.x)*50,(1-pt.y)*50,pt.z]},scoped(){return scoped},preview(hero=0,k=0){
      size(lobby.cam,1);lobby.pose(hero,k,performance.now()*.001);renderer.render(lobby.scene,lobby.cam)
    },
    render(world,me,events=[],options={}){
      if(mapReady!==world.match){
 if(mapReady){for(const a of mapParts){scene.remove(a);a.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry&&o.geometry!==unit&&o.geometry!==oct)o.geometry.dispose();if(o.material&&![flat,metal,paint].includes(o.material)){o.material.map?.dispose();o.material.dispose()}})}}
 const old=scene.children.length;scene.background=new T.Color(world.court?0xb9def6:0xffe4be);scene.fog=new T.FogExp2(scene.background,.009);sky.material.uniforms.zen.value.set(world.court?0x3979b4:0x5598c9);sky.material.uniforms.horizon.value.copy(scene.background);sun.color.set(world.court?0xfff0dc:0xffdeb0);sync=buildVoxel(T,scene,walls,world.court);mapParts=scene.children.slice(old);mapReady=world.match
 }
 if(sync)sync(walls,world)
      const raw=performance.now()*.001,rdt=Math.min(.1,raw-lastRaw);lastRaw=raw
      const t=raw,dt=Math.min(.06,Math.max(0,t-last)),q=options.quality??1,k=me.slot===2?(me.secondary===1?10:7):me.slot?me.blade:me.gun
      last=t
      if(hitHold>0&&t-shot-meleeHold>=holdAt){const use=Math.min(hitHold,rdt);hitHold-=use;meleeHold+=use}
      for(const e of events){
        if(e.type==='skill'||e.type==='wind'){gestures.set(e.id,t);if(e.id===me.id){castStart=t;castHero=me.hero}}
      }
      if(events.some(e=>e.type==='shot'&&e.id===me.id&&!e.blade)&&me.slot!==1){kickTime=t;kickSide*=-1;kickValue=([.83,.33,1.07,1.24,0,0,1.65,.64,0,1.08,1.45][k]||0)*(options.recoil??1)}
      if(me.dead){castStart=kickTime=-10;hitHold=0;meleeHold=0;pendingHolds.clear()}
      for(const e of events){if(e.type==='stab'){stabTimes.set(e.id,t);if(e.id===me.id)stabTime=t}if(e.type==='parried'&&e.id===me.id)clangTime=t}
       const kt=t-kickTime,recoil=kickValue*Math.exp(-kt*18)*Math.sin(kt*43)*(me.aim?.37:1)
      for(const e of events)if(e.type==='hit'){
          const a=world.players[e.id],p=world.players[e.target];if(!a||!p)continue
          const prev=reactions.get(e.target);if(prev&&t-prev.t<.085&&!e.kill&&!e.broken&&e.damage<2)continue
          const dir=Math.atan2(p.x-a.x,p.z-a.z)-p.yaw,force=e.kill?1:e.broken?.86:e.head?.69:Math.min(.87,.25+e.damage*.009)
          reactions.set(e.target,{t,force,dir,side:prev?-prev.side:1,kill:e.kill,mat:flashes[e.broken?2:e.shield?0:1]})
          if(e.target===me.id||e.id===me.id){shock=t;flip*=-1;strength=force*(e.target===me.id?1:.63)}
       }
       if(events.some(e=>e.type==='shot'&&e.id===me.id)){shot=t;meleeHold=0;hitHold=0}
       for(const s of events)if(s.type==='shot'&&s.blade){
         let stop=0,jolt=0
         for(const e of events)if(e.type==='hit'&&e.id===s.id&&e.damage>=4){
           const v=e.kill?.115:e.broken?.095:e.head?.09:.07+Math.min(.028,e.damage*.0003)
           if(v>stop){stop=v;jolt=e.kill?1:e.broken?.8:e.head?.72:Math.min(.62,.34+e.damage*.0026)}
         }
         if(!stop)continue
         const at=(s.blade===8?.20:s.blade===5?.49:.34)*.22
         pendingHolds.set(s.id,{stop,used:0,holdAt:at})
         if(s.id===me.id){hitHold=Math.max(hitHold,stop);holdAt=at;hitHoldAt=t;hitJolt=options.recoil===0?0:jolt*(options.recoil??1)}
       }
       const pulse=options.punch?strength*Math.max(0,1-(t-shock)/.14)**2:0
       const sniper=k===3||k===6
       if(events.some(e=>e.type==='shot'&&e.id===me.id))shot=t
       cycle=sniper&&active===k&&!me.dead?clamp(1-(me.recovery||0)/(k===6?2.4:1),0,1):1
       const working=sniper&&cycle>.04&&cycle<.91
       ads=T.MathUtils.damp(ads,me.aim&&me.slot!==1&&!working?1:0,27,dt)
       scoped=sniper&&me.aim&&!me.dead&&ads>.61
      roll=T.MathUtils.damp(roll,options.tilt?me.wall*.064+(me.slide?.019:0):0,11,dt)
      camera.fov=74+pulse*1.4+recoil*.72-ads*(sniper?54:k===0?74-2*Math.atan(Math.tan(37*PI/180)/2)*180/PI:19);size(camera,q,options.scale??1)
      shownRise=T.MathUtils.damp(shownRise,me.rise,45,dt);shownDrift=T.MathUtils.damp(shownDrift,me.drift,45,dt)
      camera.position.set(me.x,me.y+1.6,me.z);const slashTime=(t-shot-meleeHold)/(k===8?.20:k===5?.49:.34),swingWeight=me.slot===1&&slashTime>=0&&slashTime<1?Math.sin(PI*slashTime)**2*(options.recoil??1):0,sign=me.combo===0?1:me.combo===1?-1:0
       const joltAge=hitJolt>0?t-hitHoldAt:1,jolt=hitJolt>0&&joltAge>=0&&joltAge<.17?hitJolt*(1-joltAge/.17)**2:0
       camera.rotation.set(me.pitch+shownRise-(me.combo===3?.042:.012)*swingWeight-jolt*.026,me.yaw+shownDrift+sign*.039*swingWeight,roll+sign*.045*swingWeight+flip*pulse*.016+recoil*kickSide*.009+jolt*.014*flip,'YXZ')
      for(const [id,v] of actors)if(!world.players[id]||(world.players[id].dead&&t-(reactions.get(id)?.t??-1)>.56)){scene.remove(v.root);actors.delete(id)}
      for(const p of Object.values(world.players)){
        const r=reactions.get(p.id),age=r?t-r.t:10
         if(p.id===me.id||(p.dead&&(!r?.kill||age>.56)))continue
        const weaponIndex=p.slot===2?(p.secondary===1?10:7):p.slot?p.blade:p.gun
        let v=actors.get(p.id)
        if(!v||v.hero!==p.hero||v.k!==weaponIndex){
          if(v)scene.remove(v.root)
          v=avatar(p.hero,weaponIndex);actors.set(p.id,v);v.root.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});scene.add(v.root)
        }
        const velocity=Math.hypot(p.vx,p.vz),run=Math.min(1,velocity/9.5),sprint=p.ground&&!p.slide&&velocity>7.4&&!p.aim&&world.time-p.lastShot>.32
         v.power=T.MathUtils.damp(v.power||0,sprint?1:0,14,dt);v.phase=(v.phase||0)+dt*Math.min(velocity,11)*1.47
         const wave=Math.sin(v.phase),stride=p.slide?.63:p.ground?wave*run*(.57+.29*v.power):.41
        v.root.position.set(p.x,p.y,p.z);v.root.rotation.set(0,p.yaw,p.wall*.105,'YXZ')
        v.left.rotation.x=stride;v.right.rotation.x=-stride
        v.root.position.y+=p.ground&&!p.slide?.062*run*Math.abs(wave):0
         v.torso.position.y=0;v.torso.rotation.x=p.slide?.118:-.19*v.power
         v.root.rotateY(.12*wave*v.power);v.root.rotateZ(.047*wave*v.power)
        const u=age/.26,kick=r&&u<1?r.force*(1-u)**2*Math.min(1,.45+u*7):0
         v.torso.material=age<.068?r.mat:metal
         v.torso.rotation.z=0;v.torso.position.x=v.torso.position.z=0
         if(kick){const dx=Math.sin(r.dir)*kick,dz=Math.cos(r.dir)*kick
           v.torso.rotation.x+=dz*.45;v.torso.rotation.z=(-dx*.42+r.side*.19*kick)
           v.torso.position.z=-.85*v.torso.rotation.x;v.torso.position.x=.85*v.torso.rotation.z;v.torso.position.y-=kick*.12
           v.left.rotation.x+=kick*.35;v.right.rotation.x-=kick*.26
         }
         if(p.dead){const fall=Math.min(1,age/.43);v.root.rotation.x+=Math.cos(r.dir)*fall*1.45;v.root.rotation.z-=Math.sin(r.dir)*fall*1.45;v.root.position.y+=.28*Math.sin(fall*PI)-Math.max(0,age-.43)*4}
         v.gun.rotation.y=(weaponIndex<4||weaponIndex>=6)?-.18:0;v.gun.position.z=-.35;v.gun.rotation.x=p.pitch+kick*.46-v.power*.29;v.gun.rotation.z=.22*v.power+.08*v.power*wave
        const ph=pendingHolds.get(p.id);if(ph){const el=world.time-p.lastShot-ph.used;if(el>=ph.holdAt){const use=Math.min(ph.stop-ph.used,dt);ph.used+=use;if(ph.used>=ph.stop-1e-6)pendingHolds.delete(p.id)}}else if(pendingHolds.size>32)pendingHolds.clear()
        if((weaponIndex===4||weaponIndex===5||weaponIndex===8)){const u=(world.time-p.lastShot-(ph?.used||0))/(weaponIndex===8?.20:weaponIndex===4?.34:.49);v.gun.rotation.x-=.42;if(u>=0&&u<1){const a=Math.min(1,u/.53),f=Math.sin(PI*u);v.gun.rotation.order='YXZ';v.gun.rotation.y=(a-.5)*2.5*Math.min(1,(1-u)*4);v.gun.rotation.x-=1.1*f;v.torso.rotation.y=(a-.5)*.9*f;if(p.combo===1){v.gun.rotation.y*=-1;v.torso.rotation.y*=-1}if(p.combo>=2){v.torso.rotation.y=0;v.gun.rotation.y=0;v.gun.rotation.x=p.pitch+(p.combo===2?-1.5: .12-1.95*a)*Math.min(1,(1-u)*4);v.gun.position.z=-.35-(p.combo===2?.56*f:0)}}else v.torso.rotation.y=0}
      }
      for(const e of events)if(e.type==='shot'&&e.id===me.id){shot=t;style=e.combo??0}
      for(const [id,start] of gestures){const v=actors.get(id),u=(t-start)/.52;if(u>=1){gestures.delete(id);continue}if(v){const weight=Math.sin(PI*u);v.torso.rotation.z+=.16*weight;v.gun.rotation.x-=.53*weight;v.gun.position.z-=.14*weight}}
       for(const [id,v] of actors){const p=world.players[id];if(p.sheathe){v.gun.rotation.set(-1.62,0,-.6,'YXZ')}else if(p.guard){v.gun.rotation.set(-.49,0,1.32,'YXZ');v.gun.position.z=-.5}else if(v.k===8&&t-stabTimes.get(id)<.2){const s=Math.sin((t-stabTimes.get(id))/.2*PI);v.gun.rotation.set(-1.52,0,-2.1*s,'YXZ');v.gun.position.z=-.35-.51*s;v.torso.rotation.x-=.19*s}}
       fx(world,me,events,t,camera,q)
      sky.position.copy(camera.position)
      sun.castShadow=q>0;ambient.intensity=q?1.62:1.88;sun.intensity=q?2.62:1.85
      if(sun.castShadow&&(lastMatch!==world.match||lastEdits!==world.gone?.length||t-lastShadow>(q===2?0:.033))){sun.shadow.needsUpdate=true;lastShadow=t;lastEdits=world.gone?.length;lastMatch=world.match}
      if(!sun.castShadow)lastShadow=-10
      const pulseLight=me.dead?0:Math.max(0,1-kt/.105);burstLight.position.set(0,0,-1.15).applyQuaternion(camera.quaternion).add(camera.position);burstLight.intensity=q?pulseLight*9:0;gunLight.intensity=pulseLight*.53
      for(const [id,v] of actors){const p=world.players[id];if(p?.reload&&reloadTime[v.k]){const f=1-p.reload/reloadTime[v.k],r=Math.sin(PI*f);v.gun.rotation.z-=.84*r;v.gun.rotation.x+=.36*r}}
      renderer.render(scene,camera);const tags=document.getElementById('tags');let idx=0
 for(const p of Object.values(world.players))if(!p.dead&&p.id!==me.id){const v=new V(p.x,p.y+2.16,p.z).project(camera);if(Math.abs(v.x)>1||Math.abs(v.y)>1||Math.abs(v.z)>1||!visible(world,me,p))continue
 let node=tags.children[idx++];if(!node){node=document.createElement('span');tags.append(node)}const name=p.name+' #'+p.id.slice(0,5);if(node.textContent!==name)node.textContent=name;node.style.left=(v.x+1)*50+'%';node.style.top=(1-v.y)*50+'%'}while(tags.childElementCount>idx)tags.lastChild.remove();hands(me,t,dt,k)
    },
    stats(){const {calls,triangles}=renderer.info.render;return {calls,tris:triangles}}
  }
}
