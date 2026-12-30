// Two rotationally balanced voxel arenas. No renderer dependencies in server map data.
const pointsFor=court=>[[-31,court?11:0,'A'],[0,0,'M'],[31,court?-11:0,'B']].map(([x,z,name])=>({x,y:0,z,name}))
export function voxelMap(court=false){
  const walls=[],spawns=[]
  const block=(x,z,w,h,d,base=0,tag='wall')=>walls.push({x,y:base+h*.5,z,w,h,d,voxel:true,tag})
  // Keep the four perimeter indices and bounds shared by all collision paths.
  block(-50.5,0,1,20,82,0,'edge');block(50.5,0,1,20,82,0,'edge')
  block(0,-40.5,100,20,1,0,'edge');block(0,40.5,100,20,1,0,'edge')
  for(const sign of [-1,1]){
    const solid=(x,z,w,h,d,base=0,tag)=>block(x*sign,z*sign,w,h,d,base,tag)
    // 1.2 m destructibles. Faces with hazard bars are breakable; all others are structural.
    function stack(x,z,n,rows,alongZ=false,hp=55){
      const u=1.2
      for(let level=0;level<rows;level++)for(let j=0;j<n;j++){
        const offset=(j-(n-1)/2)*u
        solid(x+(alongZ?0:offset),z+(alongZ?offset:0),u,u,u,u*level,'crate')
        walls[walls.length-1].hp=hp
      }
    }
    for(const x of [-38,-13,13,38])spawns.push({x:x*sign,z:36*sign})
    spawns.push({x:46*sign,z:20*sign},{x:-46*sign,z:12*sign})
    if(!court){
      // Ochre reservoir: long outer lanes, sunken central route and double arched gates.
      for(const u of [-1,1]){
        solid(u*13,14,5,11,16);solid(u*22,15,2,8,14)
        solid(u*18.25,16,5.5,1,4,7,'span');solid(u*18.25,20,5.5,3.7,3)
        solid(u*31,18,5,4,4);solid(u*38,12,4,9,13)
        solid(u*36,28,6,5,4);solid(u*24,28,11,7,4)
        solid(u*9,28,4,6,4);solid(u*5,28,4,2,4,4,'span')
      }
      solid(0,28,6,10,4);solid(0,28,4,2,3,10,'cap')
      solid(43,0,6,13,8);solid(43,0,4,2,5,13,'cap');solid(43,0,2,2,3,15,'cap')
      solid(20,0,5,9,7);solid(16,0,3,4.5,4);solid(10,0,3,6,6)
      solid(27,5,3,2.3,3);solid(-44,29,3,6,4)
      stack(0,19,5,2);stack(7.6,8,4,3,true);stack(29,11,5,2)
      stack(-31,9,5,2);stack(37,0,5,3,true,70);stack(13,-4.5,4,2)
      stack(43,19,4,2,true);stack(-17,24,4,2);stack(6,23,4,2)
      stack(-41,22,4,3);stack(26,-12,3,3,true);stack(19,32,5,2)
    }else{
      // Jet turbine: a central high-speed wall-run, suspended decks and staggered side courts.
      solid(10,3,1.5,10,23);solid(19,-5,1.5,15,29);solid(28,5,1.5,18,23)
      solid(10,-24,1.5,8,14);solid(28,-22,1.5,10,13)
      solid(14.5,5,7.5,1,5,6,'span');solid(23.5,-2,7.5,1,4,8,'span')
      solid(14.5,10,4,2.4,4);solid(22.5,-8,4,3,4)
      solid(36,1,9,5,10);solid(36,8,5,2.5,4);solid(36,-6,5,2.5,4)
      solid(44,-4,2,13,8);solid(44,-4,1.5,3,6,13,'cap')
      solid(0,30,15,8,3);solid(22,29,9,6,3);solid(-37,27,11,6,3)
      solid(37,27,11,3,3);solid(23,22,5,6,4)
      stack(0,19,5,2);stack(7,11,4,3,true);stack(14,19,6,2)
      stack(23,6,4,3,true,70);stack(14,-13,4,3);stack(-33,19,4,2,true)
      stack(42,15,5,2,true);stack(32,21,5,2);stack(7,-24,3,3,true)
      stack(24,-15,3,3,true);stack(45,31,5,2);stack(-31,32,4,2)
    }
  }

  const v={walls:[],grid:new Map(),spawns,points:pointsFor(court),dirty:new Set(),bits:[]}
  for(let x=-51;x<=50;x++)for(let z=-41;z<=40;z++)for(let y=-4;y<0;y++)put(v,key(x,y,z),y===-4?'bed':'soil')
  for(const b of walls)for(let x=Math.round(b.x-b.w/2);x<Math.round(b.x+b.w/2);x++)for(let z=Math.round(b.z-b.d/2);z<Math.round(b.z+b.d/2);z++)for(let y=Math.round(b.y-b.h/2);y<Math.round(b.y+b.h/2);y++)put(v,key(x,y,z),b.tag)
  Object.defineProperty(v.walls,'terrain',{value:v});return v
}
export const key=(x,y,z)=>(y+5)*16384+(x+60)*128+z+50
export function put(v,k,tag){let b=v.grid.get(k);if(!b){b={x:((k>>7)&127)-59.5,y:(k>>14)-4.5,z:(k&127)-49.5,w:1,h:1,d:1,k,voxel:true};v.grid.set(k,b);v.walls.push(b)}
 b.tag=tag;b.gone=false;b.hp=tag==='bed'?null:tag==='crate'?55:tag==='soil'?60:80;return b}
export function editCell(v,n){const k=Math.abs(n),b=n<0?put(v,k,'soil'):v.grid.get(k);if(!b||b.tag==='bed')return
 if(n>0){b.gone=true;if(v.live&&v.bits.length<60)v.bits.push(b)}
 for(const [i,j] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]])v.dirty.add(Math.floor((b.x+i)/10)*128+Math.floor((b.z+j)/10)+50)
}
export function buildVoxel(T,scene,walls,court){
 const v=walls.terrain,meshes=new Map(),mat=new T.MeshLambertMaterial({vertexColors:true}),c=new T.Color(),wave=new T.Vector4(0,0,0,0)
 mat.onBeforeCompile=s=>{s.uniforms.wave={value:wave};s.vertexShader='uniform vec4 wave;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n float r=distance(position.xz,wave.xy); float u=.8-wave.z-r*.022; if(u>0.) transformed.y+=.32*max(0.,1.-r/9.)*min(1.,wave.z*4.)*sin(u*29.);')}
 const faces=[[1,0,0,0,1,0,0,0,1],[-1,0,0,0,0,1,0,1,0],[0,1,0,0,0,1,1,0,0],[0,-1,0,1,0,0,0,0,1],[0,0,1,1,0,0,0,1,0],[0,0,-1,0,1,0,1,0,0]]
 function rebuild(id){const X=Math.floor(id/128)*10,Z=(id-Math.floor(id/128)*128-50)*10,P=[],C=[],N=[],I=[]
 for(let x=X;x<X+10;x++)for(let z=Z;z<Z+10;z++)for(let y=-4;y<21;y++){
 const b=v.grid.get(key(x,y,z));if(!b||b.gone)continue
 const above=v.grid.get(b.k+16384),roof=!above||above.gone,soil=b.tag==='soil',edge=b.tag==='edge',crate=b.tag==='crate',stripe=(Math.abs(x)===32||Math.abs(z)===25),tall=y>1
 let color=b.tag==='bed'?0x263043:soil?(y< -1?(court?0x435160:0x926144):stripe?(court?0x91c3c4:0xf2cf90):(court?0x647e90:0xd4a163)):crate?(court?0xe57a29:0xbe4227):roof||y===0?0x272936:y%6===4?(court?0x39d6ec:0x158787):edge?(court?0x405873:0x976346):tall&&y%6===3&&Math.abs(x+z)%4===1?0x27323a:court?0x8ca6b9:0xe0ad6e
 c.set(color).multiplyScalar(.87+.16*(.5+.5*Math.sin(b.k*127.6)))
 for(const [a,d,e,i,j,k,l,m,n] of faces){const other=v.grid.get(b.k+a*128+d*16384+e);if(other&&!other.gone)continue
 const h=P.length/3;for(const [u,r] of [[-1,-1],[1,-1],[1,1],[-1,1]]){P.push(b.x+(a+i*u+l*r)*.5,b.y+(d+j*u+m*r)*.5,b.z+(e+k*u+n*r)*.5);N.push(a,d,e);const outside=b.k+a*128+d*16384+e,du=(i*128+j*16384+k)*u,dv=(l*128+m*16384+n)*r,solid=id=>{const z=v.grid.get(id);return z&&!z.gone?1:0},ao=1-.16*(solid(outside+du)+solid(outside+dv))-.095*solid(outside+du+dv);C.push(c.r*ao,c.g*ao,c.b*ao)}I.push(h,h+1,h+2,h,h+2,h+3)} }
 const g=new T.BufferGeometry();for(const [name,arr] of [['position',P],['color',C],['normal',N]])g.setAttribute(name,new T.Float32BufferAttribute(arr,3));g.setIndex(I)
 let mesh=meshes.get(id);if(mesh){mesh.geometry.dispose();mesh.geometry=g}else{mesh=new T.Mesh(g,mat);mesh.castShadow=mesh.receiveShadow=true;meshes.set(id,mesh);scene.add(mesh)}mesh.visible=!!I.length}
 for(let x=-6;x<=5;x++)for(let z=-5;z<=4;z++)rebuild(x*128+z+50);v.live=true;v.dirty.clear();v.bits=[]
 const dust=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial({color:court?0x91afbd:0xc49053}),150),o=new T.Object3D(),particles=[];dust.frustumCulled=false;dust.count=0;scene.add(dust)
 const markers=pointsFor(court).map(p=>{const m=new T.Mesh(new T.RingGeometry(4.25,4.42,48),new T.MeshBasicMaterial({color:p.name==='M'?0xffcc41:p.name==='A'?0x45ffe2:0xff613a,side:T.DoubleSide}));m.rotation.x=-Math.PI/2;scene.add(m);return m})
 return (_,w)=>{for(const id of v.dirty)rebuild(id);v.dirty.clear();const q=w.quakes?.at(-1);wave.set(q?.x||0,q?.z||0,q?.life||0,0);markers.forEach((m,i)=>{const p=w.points?.[i];m.visible=!!p;if(p)m.position.set(p.x,p.y+.04,p.z)})
 const now=performance.now()/1000;for(const b of v.bits)for(let i=0;i<5&&particles.length<150;i++)particles.push({b,t:now,x:Math.random()*6-3,z:Math.random()*6-3,y:Math.random()*5});v.bits.length=0;dust.count=0
 for(let i=particles.length-1;i>=0;i--){const {b,t,x,y,z}=particles[i],a=now-t;if(a>.52){particles.splice(i,1);continue}o.position.set(b.x+x*a,b.y+y*a-10*a*a,b.z+z*a);o.rotation.set(a*7,i,a*11);o.scale.setScalar(.18*(1-a/.52));o.updateMatrix();dust.setMatrixAt(dust.count++,o.matrix)}if(dust.count)dust.instanceMatrix.needsUpdate=true}
}
