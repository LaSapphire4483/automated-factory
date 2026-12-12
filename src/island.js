import * as T from 'three'
import {land,key,dirs} from './game'
import {part,group,navy,snow,orange,teal,batch} from './models'
export function island(scene){
 let seed=991
 function rand(){ seed=(seed*16807)%2147483647;return seed/2147483647 }
 const pick=a=>a[Math.floor(rand()*a.length)]
 const ground=group(scene),grid=group(scene)
 const wood=0xab6c45,red=0xfa503b
 const centers=[[-4,-2],[-4,2],[5,-4],[6,3],[-7,-4],[1,7]]
 for(let x=-11;x<=11;x++)for(let z=-11;z<=11;z++){
  const r=land(x,z)
  if(r===-2)continue
  const edge=dirs.some(([a,b])=>land(x+a,z+b)===-2)
  if(edge){
   part(ground,0x80e4de,x,-.54,z,2.05,.04,2.05,'soft')
   part(ground,0xffe3a1,x,-.43,z,1.42,.26,1.42,'soft')
   if(rand()<.42)part(ground,0xbeb7a1,x+rand()-.5,-.27,z+rand()-.5,.86,.48,.78,'rock')
  }
  part(ground,0xcc9763,x,-.24,z,1,.29,1)
  let c=pick([0x9bd761,0xa1db65,0xa5dc67,0x9ed863,0xa2da62])
  part(ground,c,x,-.075,z,1,.15,1)
  const tile=group(ground,x,0,z);tile.userData.tile=key(x,z)
  if(r>=0){
   const main=centers.some(([a,b])=>x===a&&z===b)
   part(tile,r?0xd59a60:0x8d9a91,0,.009,0,.96,.035,.96,'soft')
   for(let n=0;n<9;n++){
    const h=(.2+rand()*.38)*(main?1.55:.94)
    const o=part(tile,pick(r?[0xfd9147,0xdd6533,0xffb666,0xef7839]:[0x697e9b,0xb1cee0,0x8aaaca,0x526b83]),(n%3-1)*.285,h*.24,(Math.floor(n/3)-1)*.29,.38,h,.39,'gem')
    o.rotation.y=rand()*4;o.rotation.z=rand()-.5
   }
  }else{
   const dist=Math.hypot(x,z)
   if(dist>7&&rand()<.53||dist>5.5&&rand()<.12){
    const h=.85+rand()*1.32
    if(z<-6&&x<4&&x>-5){
      part(tile,0x91a590,0,.17,0,1.55,h,1.5,'rock')
      part(tile,0x78bb4e,0,.38,0,1.49,h*.92,1.43,'rock')
    }else{
     part(tile,wood,0,.26,0,.16,.62,.16,'round')
     if(rand()<.63){
      const shades=pick([[0x238d65,0x36ae65,0x66c855],[0x238273,0x239b79,0x38b776],[0x539d38,0x79ba30,0xa4d433]])
      for(let n=0;n<3;n++)part(tile,shades[n],0,.18+h*(.33+n*.212),0,.96-n*.18,h*.56,.96-n*.18,'cone')
     }else{
      let col=pick([0x73c837,0xffb83b,0x3ab563,0xb6d83e,0x36be83])
      part(tile,col,0,h*.6,0,1.1,h*.8,1.07,'rock')
      part(tile,col,.3,h*.45,.24,.64,.75,.69,'rock')
     }
    }
    part(tile,0x66b632,.29,.12,-.31,.52,.48,.5,'rock')
   }else if(dist>5&&rand()<.17){
    for(let n=0;n<3;n++)part(tile,pick([0x61b537,0x81c62f,0x48b858]),rand()*.54-.27,.12,rand()*.4-.2,.47,.3+rand()*.43,.5,'rock')
   }else if(rand()<.38){
    let a=rand()-.5,b=rand()-.5,flower=rand()<.32
    for(let n=0;n<3;n++){
     let u=a+rand()*.32-.16,v=b+rand()*.32-.16
     part(tile,0x79bf3f,u,.05,v,.04,.13,.038).rotation.z=rand()-.5
     if(flower)part(tile,n===1?0xffba22:snow,u,.14,v,.1,.07,.1,'rock')
    }
   }
   for(let j=0;j<3;j++)part(tile,pick([0xbce775,0x8ece52]),rand()-.5,.004,rand()-.5,.05+rand()*.12,.006,.05)
  }
  for(let a of [0,1])part(grid,0xe0ffa5,x+.5*a,.013,z+.5*(1-a),a?.019:1,.01,a?1:.019)
 }
 // Tidal shallows and a working light on the east breakwater.
 let sea=part(scene,0x54cde5,0,-.585,0,160,.1,160)
 sea.material=new T.MeshBasicMaterial({color:0x50cce4})
 for(let i=0;i<650;i++){
  const x=48*rand()-24,z=48*rand()-24
  if(Math.hypot(x,z)<9)continue
  part(ground,pick([0x87e4f5,0x97e9fa,0x53c9ea]),x,-.514,z,.14+rand()*.73,.01,.034+rand()*.05)
 }
 const light=group(ground,8,-.36,-1.7)
 part(light,0x99a6a0,0,0,0,2.5,1.06,2.35,'rock')
 part(light,snow,0,.5,0,1.37,.22,1.37,'round')
 for(let n=0;n<4;n++)part(light,n%2?red:snow,0,.83+.48*n,0,1-.107*n,.49,1-.107*n,'round')
 part(light,navy,0,2.55,0,1,.15,1,'round')
 part(light,0xffdd52,0,2.81,0,.58,.45,.58,'round')
 for(let i of [-1,1])for(let j of [-1,1])part(light,navy,i*.23,2.8,j*.23,.06,.44,.06)
 part(light,red,0,3.24,0,1,.49,1,'cone')
 part(light,navy,0,3.54,0,.065,.36,.065)
 for(let n=0;n<9;n++)part(ground,0xd89354,6.58+n*.21,-.15,-.23,.198,.14,.83)
 for(let x of [6.8,8.2])for(let z of [-.65,.2])part(ground,wood,x,-.26,z,.14,.77,.14,'round')
 const boat=group(scene,-8.5,-.43,5.3)
 boat.rotation.y=-.41
 part(boat,red,0,.04,0,.99,.4,2.05,'soft')
 part(boat,snow,0,.22,0,1,.15,2,'soft')
 part(boat,wood,0,.32,0,.8,.1,1.83,'soft')
 part(boat,snow,0,.55,-.24,.73,.52,.8,'soft')
 part(boat,navy,0,.64,-.24,.75,.19,.82)
 part(boat,teal,0,.85,-.24,.9,.18,1,'soft')
 part(boat,navy,0,1.13,-.48,.09,.59,.09)
 part(boat,orange,.185,1.32,-.48,.36,.22,.035)
 const birds=[]
 for(let j=0;j<5;j++){
  let g=group(scene)
  for(let i of [-1,1])part(g,snow,.02,0,.155*i,.105,.047,.34).rotation.x=i*.38
  birds.push(g)
 }
 batch(grid)
 const show=batch(ground)
 return {show,grid,centers,animate(t){
  boat.position.y=-.43+Math.sin(t*2)*.042;boat.rotation.z=Math.sin(t*1.7)*.06
  birds.forEach((b,i)=>{
   const a=t*.12+i*1.36
   b.position.set(10*Math.sin(a),2.7+i*.32,9*Math.cos(a))
   b.rotation.y=a;b.rotation.z=Math.sin(t*3+i)*.2
  })
 }}
}
