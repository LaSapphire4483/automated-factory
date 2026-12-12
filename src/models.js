import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const geometries=new Map(), paints=new Map()
export const navy=0x344860, snow=0xfffdf0, orange=0xff812c, gold=0xffc537, teal=0x16b8a2
function shape(type){
 if(!geometries.has(type)){
  const g= type==='soft'?new RoundedBoxGeometry(1,1,1,1,0.12):
    type==='rock'?new T.DodecahedronGeometry(.55):
    type==='gem'?new T.IcosahedronGeometry(.62):
    type==='cone'?new T.CylinderGeometry(.03,.5,1,9):
    type==='taper'?new T.CylinderGeometry(.34,.5,1,12):
    type==='round'?new T.CylinderGeometry(.5,.5,1,16):
    new T.BoxGeometry()
  geometries.set(type,g)
 }
 return geometries.get(type)
}
export function group(parent,x=0,y=0,z=0){
 const g=new T.Group()
 parent?.add(g);g.position.set(x,y,z)
 return g
}
export function part(parent,color,x,y,z,w,h,d,type='box'){
 if(!paints.has(color))paints.set(color,new T.MeshStandardMaterial({color,roughness:.83,flatShading:true}))
 const obj=new T.Mesh(shape(type),paints.get(color))
 obj.position.set(x,y,z);obj.scale.set(w,h,d)
 obj.receiveShadow=obj.castShadow=true
 parent.add(obj)
 return obj
}
// Share one draw call per geometry for the island, including vegetation that can be cleared.
export function batch(root){
 const buckets=new Map(),tiles=new Map()
 root.updateMatrixWorld()
 root.traverse(obj=>{
 if(!obj.isMesh)return
 if(!buckets.has(obj.geometry)) buckets.set(obj.geometry,[])
 buckets.get(obj.geometry).push(obj)
 })
 root.clear()
 const mat=new T.MeshStandardMaterial({flatShading:true,roughness:1})
 for(const [geometry,objects] of buckets){
  const mesh=new T.InstancedMesh(geometry,mat,objects.length)
  mesh.castShadow=mesh.receiveShadow=true
  objects.forEach((obj,i)=>{
   mesh.setMatrixAt(i,obj.matrixWorld)
   mesh.setColorAt(i,obj.material.color)
   let id=obj.parent?.userData.tile
   if(id){
    if(!tiles.has(id))tiles.set(id,[])
    tiles.get(id).push([mesh,i,obj.matrixWorld])
   }
  })
  root.add(mesh)
 }
 const hidden=new T.Matrix4().makeScale(0,0,0)
 return (id,visible)=>{
 for(const [mesh,i,matrix] of tiles.get(id)||[]){
  mesh.setMatrixAt(i,visible?matrix:hidden)
  mesh.instanceMatrix.needsUpdate=true
 }
 }
}
export function arrow(g,y=.2,x=.32,c=snow){
 for(let i of [-1,1])part(g,c,x,y,i*.065,.19,.028,.06).rotation.y=i*.73
}
export function machine(k){
 const g=group(), rotor=group(g)
 const box=(...args)=>part(g,...args)
 const color=[gold,navy,0xf36137,teal,0x478afa,0x9564de,0xf6a12a][k]
 if(k===1||k===6){
  box(navy,0,.125,0,1,.15,.72,'soft')
  for(let i of [-1,1]){
   box(k===6?gold:0xc3d7df,0,.2,.34*i,.99,.12,.075,'soft')
   for(let j of [-1,1])box(orange,j*.34,.08,i*.3,.14,.15,.11)
  }
  for(let i=-2;i<=2;i++)box(0x64758a,.2*i,.2,0,.17,.03,.59)
  arrow(g,.225,.18,gold)
  if(k===6)for(let i of [-1,1]){
   let a=group(g);a.rotation.y=i*Math.PI/2;arrow(a,.24,.18)
  }
 }else{
 box(navy,0,.092,0,.96,.18,.92,'soft')
 box(color,0,.21,0,.89,.16,.85,'soft')
 box(snow,-.05,.39,0,.74,.32,.77,'soft')
 for(let i of [-1,1]){
  box(navy,-.07,.39,i*.39,.43,.16,.025)
  box(0x79dfed,-.11,.41,i*.405,.28,.069,.022)
  box(color,-.34,.4,i*.385,.09,.31,.05)
 }
 box(navy,.345,.315,0,.12,.28,.46,'soft')
 box(0x203049,.41,.29,0,.02,.19,.35)
 if(k===0){
  for(let i of [-1,1]){
   box(gold,-.19,.79,i*.31,.15,.57,.105,'soft')
   box(navy,-.18,.87,i*.31,.17,.1,.12)
  }
  box(orange,-.1,1.065,0,.55,.13,.82,'soft')
  box(gold,-.1,1.14,0,.44,.08,.72,'soft')
  part(rotor,navy,0,.8,0,.13,.55,.13,'round')
  for(let i=0;i<4;i++)part(rotor,i%2?gold:navy,0,.57+i*.09,0,.39,.075,.39,'taper')
  box(navy,-.29,1.24,0,.18,.14,.18,'round')
 }else if(k===2){
  box(color,0,.61,0,.81,.25,.83,'soft')
  for(let z of [-.18,.18]){
   box(navy,-.18,.92,z,.29,.6,.29,'taper')
   box(snow,-.18,1.06,z,.25,.09,.25,'round')
   box(color,-.18,1.22,z,.29,.1,.29,'round')
   box(navy,-.18,1.278,z,.19,.024,.19,'round')
  }
  for(let z of [-.15,0,.15])box(gold,.412,.61,z,.03,.13,.08)
 }else if(k===3){
  box(teal,0,.63,0,.93,.18,.92,'soft')
  for(let i of [-1,1])box(0x218a86,i*.2,.76,0,.05,.12,.54)
  box(teal,0,.85,0,.72,.16,.44,'soft')
  box(snow,0,.94,0,.1,.02,.38)
  arrow(g,.96,.13)
  box(navy,-.33,.95,-.3,.04,.62,.04)
  box(orange,-.185,1.18,-.3,.3,.19,.035)
 }else{
  box(color,0,.6,0,.87,.16,.83,'soft')
  for(let i of [-1,1])box(navy,-.24,.83,i*.3,.14,.5,.11)
  box(color,-.08,1.11,0,.66,.18,.8,'soft')
  part(rotor,snow,0,.92,0,.28,.24,.28,'round')
  part(rotor,gold,0,.81,0,.47,.095,.48,'soft')
  box(navy,-.08,1.24,0,.42,.1,.42,'round')
 }
 if(k!==3)arrow(g,.57,.37,navy)
 }
 return {g,rotor}
}
export function cargo(i){
 const g=group()
 const color=[0x637b9b,orange,0xd5e7f6,0xff9966,gold,0xf66c28,0x856aff][i]
 if(i<2)part(g,color,0,0,0,.34,.32,.33,'rock')
 else if(i<4)part(g,color,0,0,0,.32,.17,.26,'soft')
 else{
 part(g,color,0,0,0,.33,.22,.33,'round')
 part(g,navy,0,.12,0,.15,.05,.15,'round')
 if(i===4)for(let a=0;a<3;a++)part(g,color,0,0,0,.39,.16,.09).rotation.y=a*Math.PI/3
 if(i===5)part(g,navy,0,0,0,.34,.04,.34,'round')
 }
 return g
}
