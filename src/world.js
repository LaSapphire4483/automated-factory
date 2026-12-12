import * as T from 'three'
import {dirs,key,land,recipe} from './game'
import {group,part,machine,cargo,arrow} from './models'
import {island} from './island'
function lights(scene){
 scene.add(new T.HemisphereLight(0xfffcfa,0xceebff,1.83))
 const sun=new T.DirectionalLight(0xfff3d7,2.08)
 sun.position.set(-8,15,7)
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:50})
 sun.shadow.mapSize.set(2048,2048)
 sun.shadow.bias=-.00035;sun.shadow.normalBias=.025
 sun.shadow.radius=3
 scene.add(sun)
}
export function world(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,150)
 const center=new T.Vector3()
 const ray=new T.Raycaster(), plane=new T.Plane(new T.Vector3(0,1,0),0)
 const models=new Map(), goods=Array.from({length:7},(_,i)=>cargo(i))
 const machines=Array.from({length:7},(_,i)=>machine(i).g)
 const thumbnails=[]
 const studio=new T.Scene()
 lights(studio)
 renderer.setSize(168,144,false)
 machines.concat(goods).forEach((o,i)=>{
  studio.add(o)
  const scale=i>=7?.32:i===1||i===6?.91:1.03
  const h=i>=7?0:i===1||i===6?.13:.55
  cam.position.set(4,3.4+h,5);cam.lookAt(0,h,0)
  Object.assign(cam,{left:-scale,right:scale,top:scale*.86,bottom:-scale*.86})
  cam.updateProjectionMatrix()
  renderer.render(studio,cam)
  thumbnails.push(canvas.toDataURL())
  studio.remove(o)
 })
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 renderer.shadowMap.autoUpdate=false
 lights(scene)
 const {grid,show,centers,animate}=island(scene)
 const cursor=group(scene)
 const square=part(cursor,0xffffff,0,.022,0,.99,.038,.99)
 square.material=new T.MeshBasicMaterial({transparent:true,opacity:.57})
 const indicator=group(cursor)
 arrow(indicator,.04,.64,0xffffff)
 const ghost=machines.map(o=>{
  const clone=o.clone()
  const mat=new T.MeshStandardMaterial({transparent:true,opacity:.43,depthWrite:false})
  clone.traverse(a=>{if(a.isMesh){a.material=mat;a.castShadow=false}})
  indicator.add(clone)
  clone.userData.paint=mat
  return clone
 })
 let angle,pitch,span,width,height
 function update(){
  const w=span*width/height
  Object.assign(cam,{left:-w/2,right:w/2,top:span/2,bottom:-span/2})
  cam.position.set(Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch)).multiplyScalar(43).add(center)
  cam.lookAt(center);cam.updateProjectionMatrix();cam.updateMatrixWorld()
 }
 function home(){
  angle=.51;pitch=.79;span=width<700?17:Math.max(13,21*height/width)
  center.set(0,0,.58);update()
 }
 function resize(){
  width=innerWidth;height=innerHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.7))
  renderer.setSize(width,height,false)
  if(!span)home();else update()
 }
 resize();window.addEventListener('resize',resize)
 function hit(x,y){
  ray.setFromCamera({x:x/width*2-1,y:1-y/height*2},cam)
  return ray.ray.intersectPlane(plane,new T.Vector3())
 }
 function pick(x,y,building=false){
  const p=hit(x,y)
  if(building){
   const hitModel=ray.intersectObjects([...models.values()].map(v=>v.g))[0]
   if(hitModel){let g=hitModel.object;while(g.parent!==scene)g=g.parent;return [g.position.x,g.position.z]}
  }
  return [Math.round(p.x),Math.round(p.z)]
 }
 function screen(x,z,y=0){
  const v=new T.Vector3(x,y,z).project(cam)
  return [(v.x+1)*width/2,(1-v.y)*height/2]
 }
 function move(dx,dy){
  center.add(hit(0,0).sub(hit(dx,dy))).clampScalar(-10,10);update()
 }
 function zoom(n,x=width/2,y=height/2){
  const old=hit(x,y)
  span=T.MathUtils.clamp(span*n,5,30)
  update()
  center.add(old.sub(hit(x,y))).clampScalar(-10,10);update()
 }
 function spin(x,y=0){
  angle+=x;pitch=T.MathUtils.clamp(pitch+y,.39,1.46);update()
 }
 function sync(s){
  for(const [id,{g,m,load}] of models)if(m!==s.map[id]){
   scene.remove(g,load);show(id,true);models.delete(id)
  }
  for(const [id,m] of Object.entries(s.map)){
   if(!models.has(id)){
    const model=machine(m.k)
    model.g.position.set(m.x,0,m.z)
    scene.add(model.g);show(id,false)
    models.set(id,{...model,m,load:group(scene)})
   }
   models.get(id).g.rotation.y=-m.d*Math.PI/2
  }
  renderer.shadowMap.needsUpdate=true
 }
 function draw(s,time,tool,dir,hover,selected,frac){
  grid.visible=tool>=0
  const at=hover||selected
  cursor.visible=!!at
  if(at){
   const [x,z]=at,r=land(x,z),b=s.map[key(x,z)]
   cursor.position.set(x,0,z)
   const valid=tool===7?!!b:!b&&r!==-2&&(tool!==0||r>=0)
   square.material.color.set(tool<0?0xffffff:valid&&tool!==7?0x7effea:0xff4d40)
   indicator.visible=tool>=0&&tool<7&&!b&&r!==-2
   indicator.rotation.y=-dir*Math.PI/2
   ghost.forEach((g,i)=>{
    g.visible=i===tool
    g.userData.paint.color.set(valid?0x4bffce:0xff6347)
   })
  }
  animate(time)
  for(const {m,rotor,load} of models.values()){
   if(m.k===0&&m.out===null)rotor.rotation.y=time*4
   if((m.k===4||m.k===5)&&recipe(m)&&m.out===null)rotor.position.y=-.13*(1-Math.cos(m.p*6.28))
   load.visible=m.out!==null
   if(load.visible){
    if(load.userData.type!==m.out){
     load.clear();load.add(goods[m.out].clone());load.userData.type=m.out
    }
    const belt=m.k===1||m.k===6
    const t=Math.min(1,m.p+frac*(s.level===3?1.5:1)/8)-.5
    const [a,b]=dirs[(t<0?m.from:null)??m.d]
    load.position.set(m.x+(belt?t:.46)*a,belt?.4:.34,m.z+(belt?t:.46)*b)
    load.rotation.y=time
   }
  }
  renderer.render(scene,cam)
 }
 return {thumbnails,centers,pick,screen,move,zoom,spin,home,sync,draw,get angle(){return angle}}
}
